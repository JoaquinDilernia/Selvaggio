import { esMensajeRepetido } from './duplicateGuard.js';
import { generateBotResponse } from './claude.service.js';
import { endsWithQuestion } from './closeGuard.js';
import { parseReasonMarker } from './escalationReasons.js';
import { getKnowledgeBasePrompt, getDocumentosParaEnviar } from './knowledge.service.js';
import {
  getOrCreateConversation,
  appendMessage,
  getConversationHistory,
  updateConversationStatus,
  updateHumanMode,
  updateAssignment,
  dispatchConversation,
  markReopened,
  setUrgentFlag,
  addLabelToConversation,
} from './conversation.service.js';
import { sendWhatsAppMessage, sendInstagramMessage, sendInstagramAttachment, downloadMediaAsBase64, sendWhatsAppDocumentLink, downloadMetaMedia } from './meta.service.js';
import { persistRemoteMedia } from './mediaStore.js';
import { transcribeAudio } from './transcription.service.js';
import { getOrCreateCustomer, buildCustomerContext } from './customer.service.js';
import { getAllLabels, createLabel, resolverEtiqueta } from './label.service.js';
import { getActiveAreas } from './area.service.js';
import { getDb } from './firebase.service.js';
import { toWaContactId } from './phone.js';
import { getDefaultConfig } from '../routes/config.routes.js';
import { isWithinBusinessHours, describirHorario } from './horario.js';

export { isWithinBusinessHours };
import { toolsParaCanal, reservasPrompt, runReservaTool } from './reservas.tools.js';
import { configReservas, normalizarConfigReservas } from './reservas.service.js';
import { documentosTool, documentosPrompt, runDocumentoTool, encolarPdfsAutomaticos } from './documentos.tools.js';
import { sessionHistory } from './sessionHistory.js';
import { parsePayload, registrarRespuesta, respuestaConfirmo, contextoParaBot } from './confirmacionReservas.service.js';

const URGENCY_KEYWORDS = [
  /urgente/i, /urgencia/i, /reclamo/i, /estafa/i, /fraude/i,
  /muy enojad/i, /indignado/i, /hablar con una persona/i, /quiero hablar/i,
];

function buildEscalationMessage(areaName, botConfig = {}) {
  const within = isWithinBusinessHours(botConfig);
  const hoursStr = describirHorario(botConfig);
  const label = areaName ? `*${areaName}*` : 'nuestro equipo';

  if (within) {
    return `Le paso tu consulta a ${label}. Alguien del equipo te escribe en un ratito.`;
  }
  return `Le paso tu consulta a ${label}. Ahora estamos fuera de horario${hoursStr ? ` (atendemos ${hoursStr})` : ''}, así que te escriben apenas retomemos.`;
}

function parseEscalationMarker(text, areas = []) {
  const markers = areas.map(a => ({
    re: new RegExp(`\\[ESCALAR_${a.id.toUpperCase()}\\]`, 'i'),
    assignTo: a.id,
  }));
  // Fallback genérico — no fuerza un área por defecto, queda sin asignar
  // hasta que un agente lo tome manualmente.
  markers.push({ re: /\[ESCALAR\]/i, assignTo: null });

  for (const { re, assignTo } of markers) {
    if (!re.test(text)) continue;
    const withoutLine = text.replace(/^[^\n]*\[ESCALAR[^\]]*\][^\n]*\n?/mi, '').trim();
    const cleanText = withoutLine || text.replace(re, '').trim();
    return { shouldEscalate: true, assignTo, cleanText };
  }
  return { shouldEscalate: false, assignTo: null, cleanText: text };
}

// [LABEL:x] y [NEW_LABEL:x] se tratan igual: si la etiqueta ya existe (sin
// importar mayúsculas/tildes) se usa esa; si no, se crea. Así el bot nunca
// deja etiquetas "huérfanas" ni duplica "Reserva de Mesa" / "reserva de mesa".
async function aplicarEtiquetas(contactId, nombres, labels, yaTiene) {
  const aplicadas = [];
  for (const nombre of new Set(nombres.map(n => n.trim()).filter(Boolean))) {
    try {
      const label = resolverEtiqueta(nombre, labels) ?? await createLabel(nombre);
      if (!labels.some(l => l.id === label.id)) {
        labels.push(label);
        console.log(`[bot] Etiqueta nueva creada por el bot: "${label.name}"`);
      }
      if (yaTiene.includes(label.name) || aplicadas.includes(label.name)) continue;
      await addLabelToConversation(contactId, label.name);
      aplicadas.push(label.name);
    } catch (err) {
      console.error(`[bot] No se pudo aplicar la etiqueta "${nombre}":`, err.message);
    }
  }
  if (aplicadas.length) console.log(`[bot] Etiquetas aplicadas a ${contactId}:`, aplicadas);
}

// Por Instagram el contacto no es un teléfono: el bot pide el celular y con
// eso reserva/pide igual que por WhatsApp (ver toolsParaCanal en reservas.tools).
export const INSTAGRAM_PROMPT = `CANAL: INSTAGRAM (DM).
- Por acá hacés TODO igual que por WhatsApp: reservas de mesa, eventos y La Cava, pedidos de take away, y ver, cambiar o cancelar reservas. No mandes al cliente a la web ni a WhatsApp para eso.
- La diferencia: no tenemos su teléfono. Antes de crear, ver, cambiar o cancelar algo, pedile su celular con código de área (una sola vez, junto con los otros datos; si figura "Celular para reservas y pedidos" en el PERFIL DEL CONTACTO, usalo sin pedirlo) y pasalo en telefono. Contale que ahí le llega por WhatsApp la confirmación de la reserva.
- Para ver, cambiar o cancelar algo que NO hizo por este Instagram (por la web o por WhatsApp), preguntá también a nombre de quién está y pasalo en nombreTitular. Si igual no aparece, derivá al equipo.
- Por acá NO se pueden mandar PDFs (carta, propuesta de La Cava, Degustación): contá en texto lo que incluye y nunca digas que mandaste o vas a mandar un archivo. Si quiere el PDF, que escriba por WhatsApp.
- Mensajes cortos y sin formato: Instagram no muestra negritas (nada de asteriscos).`;

async function enviarDocumento(to, doc, channel = 'whatsapp') {
  const fileName = doc.fileName || `${doc.title}.pdf`;
  try {
    // IG no tiene "documento con nombre": va como adjunto tipo file por URL
    // (la de Storage con token es pública, Meta la baja directo).
    const waMsgId = channel === 'instagram'
      ? (await sendInstagramAttachment(to, 'file', doc.fileUrl), null)
      : await sendWhatsAppDocumentLink(to, doc.fileUrl, fileName);
    await appendMessage(to, {
      role: 'assistant',
      content: `[Archivo: ${fileName}]`,
      mediaType: 'document',
      mediaUrl: doc.fileUrl,
      fileName,
      mimeType: 'application/pdf',
      ...(waMsgId && { waMsgId }),
    });
    console.log(`[bot] PDF "${doc.title}" enviado a ${to}`);
  } catch (err) {
    console.error(`[bot] ERROR enviando PDF "${doc.title}" a ${to}:`, err.response?.data ?? err.message);
  }
}

function parseCloseMarker(text) {
  if (/\[CERRAR\]/i.test(text)) {
    return { shouldClose: true, cleanText: text.replace(/\[CERRAR\]\s*/i, '').trim() };
  }
  return { shouldClose: false, cleanText: text };
}

function parseLabelMarkers(text) {
  const labels = [...text.matchAll(/\[LABEL:([^\]]+)\]/gi)].map(m => m[1].trim());
  const newLabels = [...text.matchAll(/\[NEW_LABEL:([^\]]+)\]/gi)].map(m => m[1].trim());
  const cleanText = text.replace(/\[(NEW_)?LABEL:[^\]]+\]/gi, '').trim();
  return { labels, newLabels, cleanText };
}

// Claude escribe negrita en Markdown estándar (**texto**), pero WhatsApp
// solo reconoce un asterisco de cada lado (*texto*) — con doble asterisco
// el cliente ve los asteriscos literales en vez de texto en negrita.
function toWhatsAppBold(text) {
  return text.replace(/\*\*(.+?)\*\*/g, '*$1*');
}

// WhatsApp suele mandar mensajes de un mismo contacto en ráfagas de a
// segundos (varias burbujas separadas). Cada una llega como un webhook HTTP
// independiente y Express los procesa en paralelo, así que sin esta cola
// dos mensajes casi simultáneos disparan dos llamadas a Claude en paralelo
// con el mismo historial de partida. Serializamos por contactId.
const contactLocks = new Map();

export function processIncomingMessage(msg) {
  // Canonicalizar el teléfono ni bien entra. Meta manda el "from" de los
  // números argentinos a veces con el 9 de celular y a veces sin él; si no
  // lo normalizamos acá, la respuesta del cliente cae en un documento de
  // conversación distinto al de la plantilla que le mandamos y se ve como
  // dos chats separados. Solo aplica a WhatsApp — el "from" de Instagram
  // es un ID de usuario, no un teléfono.
  if (msg.channel === 'whatsapp' && msg.from) {
    const canonical = toWaContactId(msg.from);
    if (canonical) msg = { ...msg, from: canonical };
  }
  const contactId = msg.from;
  const previous = contactLocks.get(contactId) ?? Promise.resolve();
  const current = previous
    .catch(() => {})
    .then(() => processIncomingMessageInternal(msg))
    .finally(() => {
      if (contactLocks.get(contactId) === current) contactLocks.delete(contactId);
    });
  contactLocks.set(contactId, current);
  return current;
}

const REPLY_PREVIEW_MAX = 80;

function resolveReplyTo(history, replyToWaMsgId) {
  if (!replyToWaMsgId) return null;
  const original = history.find(m => m.waMsgId === replyToWaMsgId);
  if (!original) return null;
  const content = original.content ?? '';
  const preview = content.length > REPLY_PREVIEW_MAX
    ? `${content.slice(0, REPLY_PREVIEW_MAX)}…`
    : content;
  return { preview, role: original.role };
}

async function processIncomingMessageInternal(msg) {
  const { channel, from, type, mediaId, mediaUrl, contactName, messageId, replyToWaMsgId } = msg;
  let { text } = msg; // un audio transcripto o un archivo pasan a ser el texto del mensaje
  // Datos del adjunto que se guardan junto al mensaje para que el panel pueda
  // mostrarlo (nombre del archivo, tipo, y la URL de CDN si vino de Instagram).
  // Instagram solo manda una URL de CDN que vence en días: se guarda copia
  // propia (storagePath) para que el panel siga mostrando el archivo.
  const igStored = channel === 'instagram' && mediaUrl && ['image', 'audio', 'document', 'video', 'sticker'].includes(type)
    ? await persistRemoteMedia(mediaUrl)
    : null;
  const mediaFields = {
    mediaId: mediaId ?? null,
    ...(mediaUrl && { mediaUrl }),
    ...(igStored && { storagePath: igStored.path }),
    ...(msg.fileName && { fileName: msg.fileName }),
    ...((msg.mimeType || igStored?.mimeType) && { mimeType: msg.mimeType || igStored.mimeType }),
  };

  let conversation, history, knowledgeBase, customer, availableLabels, configDoc, areas, documentos;
  try {
    [conversation, history, knowledgeBase, customer, availableLabels, configDoc, areas, documentos] = await Promise.all([
      getOrCreateConversation(from, channel, contactName),
      getConversationHistory(from),
      getKnowledgeBasePrompt().catch(() => ''),
      getOrCreateCustomer(from, channel, contactName),
      getAllLabels().catch(() => []),
      getDb().collection('bot-selvaggio_config').doc('bot_config').get().catch(() => ({ exists: false, data: () => ({}) })),
      getActiveAreas().catch(() => []),
      getDocumentosParaEnviar().catch(() => []),
    ]);
  } catch (err) {
    console.error('[bot] Error cargando contexto para', from, err.message);
    return;
  }
  // Copias del mismo mensaje (reentrega de Meta o burbuja repetida): no se
  // guardan ni se contestan. La cola por contacto garantiza que la copia se
  // evalúa recién cuando el original ya quedó en el historial.
  const repetido = esMensajeRepetido(msg, history);
  if (repetido) {
    console.log(`[bot] Mensaje repetido de ${from} (${repetido}) ignorado: ${String(text ?? '').substring(0, 50)}`);
    return;
  }
  // Sin config guardada (o con campos faltantes) se usan los defaults de Selvaggio.
  const botConfig = { ...getDefaultConfig(), ...(configDoc.exists ? configDoc.data() : {}) };
  console.log(`[bot] Contexto cargado para ${from} — humanMode: ${conversation.humanMode}, status: ${conversation.status}`);
  const replyTo = resolveReplyTo(history, replyToWaMsgId);

  // Auto-reopen archived/resolved conversations when a new message arrives → always goes to bot
  const isArchived = ['resolved', 'bot_archived'].includes(conversation.status)
    || conversation.status === 'urgent'; // legacy urgent status
  if (isArchived) {
    const previousStatus = conversation.status;
    await Promise.all([
      updateConversationStatus(from, 'bot'),
      updateHumanMode(from, false),
      updateAssignment(from, null),
      markReopened(from),
    ]);
    conversation.status = 'bot';
    conversation.humanMode = false;
    conversation.assignedTo = null;
    console.log(`[bot] Conversación ${from} reabierta automáticamente desde '${previousStatus}'`);
  }

  // Botón del recordatorio de reserva de las 18 h: se anota en la reserva
  // siempre (aunque esté atendiendo una persona), y si el bot está activo
  // "Confirmo" se contesta solo y modificar/cancelar sigue con Claude.
  const botonReserva = type === 'button' ? parsePayload(msg.buttonPayload) : null;
  const reservaBoton = botonReserva
    ? await registrarRespuesta(botonReserva, from).catch(e => { console.error('[bot] respuesta de confirmación:', e.message); return null; })
    : null;

  if (conversation.humanMode) {
    const SAVEABLE_MEDIA = { image: true, audio: true, video: true, document: true, sticker: true };
    if (SAVEABLE_MEDIA[type]) {
      const contentMap = {
        image:    text?.trim() ? `[Imagen] ${text}` : '[Imagen recibida]',
        audio:    '[Audio recibido]',
        video:    '[Video recibido]',
        document: msg.fileName ? `[Archivo: ${msg.fileName}]` : '[Archivo recibido]',
        sticker:  '[Sticker]',
      };
      const caption = type !== 'image' && text?.trim() ? ` ${text.trim()}` : '';
      await appendMessage(from, {
        role: 'user',
        content: contentMap[type] + caption,
        mediaType: type,
        ...mediaFields,
        contactName,
        messageId,
        ...(replyTo && { replyTo }),
      });
    } else if (text?.trim()) {
      await appendMessage(from, { role: 'user', content: text, contactName, messageId, ...(replyTo && { replyTo }) });
    }
    console.log(`[bot] humanMode activo para ${from} — bot silenciado`);
    return;
  }

  // --- Non-text type handling ---
  // Audio: se transcribe (Whisper) y sigue el flujo normal como si fuera
  // texto. Solo si la transcripción falla se cae al aviso de "no puedo
  // escucharlo" de antes.
  let yaGuardado = false;

  if (botonReserva) {
    await appendMessage(from, { role: 'user', content: text || botonReserva.accion, contactName, messageId, ...(replyTo && { replyTo }) });
    if (botonReserva.accion === 'confirmar') {
      const reply = respuestaConfirmo(reservaBoton);
      await appendMessage(from, { role: 'assistant', content: reply });
      if (channel === 'whatsapp') await sendWhatsAppMessage(from, reply);
      return;
    }
    text = contextoParaBot(botonReserva, reservaBoton);
    yaGuardado = true;
  }
  if (type === 'audio') {
    const transcript = await transcribeIncomingAudio({ mediaId, mediaUrl, stored: igStored });
    if (transcript) {
      await appendMessage(from, { role: 'user', content: '[Audio recibido]', transcript, mediaType: 'audio', ...mediaFields, contactName, messageId, ...(replyTo && { replyTo }) });
      text = `[Audio transcripto] ${transcript}`;
      yaGuardado = true;
      console.log(`[bot] Audio de ${from} transcripto (${transcript.length} chars)`);
    }
  }
  if (type === 'audio' && !yaGuardado) {
    const prevAudios = history.filter(m => m.role === 'user' && m.mediaType === 'audio').length;
    const audioUserMsg = '[Audio recibido]';
    await appendMessage(from, { role: 'user', content: audioUserMsg, mediaType: 'audio', ...mediaFields, contactName, messageId, ...(replyTo && { replyTo }) });

    let reply;
    if (prevAudios >= 1) {
      reply = 'Perdón, los audios no los puedo escuchar. Si preferís, te paso con alguien del equipo.';
      await setUrgentFlag(from, true);
    } else {
      reply = 'Me llegó tu audio, pero no lo puedo escuchar. ¿Me lo escribís así te ayudo?';
    }
    await appendMessage(from, { role: 'assistant', content: reply });
    if (channel === 'whatsapp') await sendWhatsAppMessage(from, reply);
    else if (channel === 'instagram') await sendInstagramMessage(from, reply);
    return;
  }

  // Videos/stickers sin texto: el bot no tiene nada que contestar, pero se
  // guardan igual — antes se descartaban y el agente nunca los veía.
  if ((type === 'video' || type === 'sticker') && !text?.trim()) {
    await appendMessage(from, { role: 'user', content: type === 'video' ? '[Video recibido]' : '[Sticker]', mediaType: type, ...mediaFields, contactName, messageId, ...(replyTo && { replyTo }) });
    return;
  }

  // Archivo (casi siempre un CV en PDF): se guarda y Claude contesta con el
  // contexto de la charla. Antes respondía fijo "no puedo procesarlo", aun
  // después de haberle pedido el CV por la web.
  if (type === 'document') {
    // mediaId se guardaba acá antes — sin él, el archivo (ej: un PDF) quedaba
    // imposible de ver o descargar después desde el panel.
    const docLabel = msg.fileName ? `[Archivo: ${msg.fileName}]` : '[Archivo recibido]';
    await appendMessage(from, { role: 'user', content: text?.trim() ? `${docLabel} ${text.trim()}` : docLabel, mediaType: 'document', ...mediaFields, contactName, messageId, ...(replyTo && { replyTo }) });
    text = `[El cliente mandó un archivo${msg.fileName ? `: ${msg.fileName}` : ''}. No podés abrirlo; respondé según lo que viene hablando.]${text?.trim() ? ` ${text.trim()}` : ''}`;
    yaGuardado = true;
  }

  // --- Image: download and pass to Claude ---
  let imageData = null;
  if (type === 'image') {
    if (mediaId) {
      imageData = await downloadMediaAsBase64(mediaId).catch(() => null);
    } else if (igStored?.mimeType?.startsWith('image/')) {
      imageData = { base64: igStored.buffer.toString('base64'), mimeType: igStored.mimeType };
    } else if (mediaUrl) {
      try {
        const axios = (await import('axios')).default;
        const { data: buffer } = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
        imageData = { base64: Buffer.from(buffer).toString('base64'), mimeType: 'image/jpeg' };
      } catch { /* continue without image */ }
    }
    const userContent = text?.trim() ? `[Imagen] ${text}` : '[Imagen recibida]';
    await appendMessage(from, { role: 'user', content: userContent, mediaType: 'image', ...mediaFields, contactName, messageId, ...(replyTo && { replyTo }) });
  } else if (!yaGuardado) {
    if (!text?.trim()) return;
    const isMediaWithCaption = type === 'video' || type === 'sticker';
    await appendMessage(from, {
      role: 'user',
      content: isMediaWithCaption ? `[Video] ${text}` : text,
      ...(isMediaWithCaption && { mediaType: type, ...mediaFields }),
      contactName, messageId, ...(replyTo && { replyTo }),
    });
  }

  // Detect urgency keywords and flag (as urgent flag, not status change)
  const isUrgent = text && URGENCY_KEYWORDS.some(re => re.test(text));
  if (isUrgent && !conversation.urgent) {
    setUrgentFlag(from, true).catch(() => {});
  }

  const customerContext = buildCustomerContext(customer);

  console.log(`[bot] Llamando a Claude para ${from}`);
  // Los PDFs salen como archivo solo por WhatsApp. Por Instagram un adjunto
  // "file" le llega al cliente como un link raro de Facebook (lookaside.fbsbx /
  // l.facebook.com), no como PDF: ahí el bot cuenta el contenido en texto.
  const docsEnviables = channel === 'whatsapp' ? documentos : [];
  const docsAEnviar = [];
  const toolsUsadas = new Set();
  // Capacidad, mínimo/máximo, precio y seña de La Cava (Gestión → Capacidad).
  const cfgReservas = await configReservas().catch(err => {
    console.error('[bot] No se pudo leer la config de reservas, uso los valores por defecto:', err.message);
    return normalizarConfigReservas(null);
  });
  const reservasTools = toolsParaCanal(channel);
  let botReply;
  try {
    botReply = await generateBotResponse(text ?? '', history, {
      knowledgeBase,
      customerContext,
      availableLabels,
      botConfig,
      imageData,
      areas,
      // Por WhatsApp el contacto ES el teléfono de la reserva; en otros canales
      // las tools piden el celular (toolsParaCanal).
      tools: docsEnviables.length ? [...reservasTools, documentosTool(docsEnviables)] : reservasTools,
      runTool: (name, input) => (toolsUsadas.add(name), name === 'enviar_documento')
        ? runDocumentoTool(input, docsEnviables, docsAEnviar)
        : runReservaTool(name, input, { contactId: from, contactName, channel, botConfig, customer }),
      extraSystem: [reservasPrompt(new Date(), cfgReservas, { channel }), documentosPrompt(docsEnviables), channel === 'instagram' ? INSTAGRAM_PROMPT : ''].filter(Boolean).join('\n\n'),
    });
  } catch (err) {
    console.error(`[bot] Claude falló definitivamente para ${from} tras reintentos:`, err.message);
    const fallbackMsg = 'Estamos con un poco de demora, ya te contestamos.';
    await appendMessage(from, { role: 'assistant', content: fallbackMsg });
    await setUrgentFlag(from, true).catch(() => {});
    if (channel === 'whatsapp') await sendWhatsAppMessage(from, fallbackMsg).catch(() => {});
    else if (channel === 'instagram') await sendInstagramMessage(from, fallbackMsg).catch(() => {});
    return;
  }
  console.log(`[bot] Claude respondió (${botReply.length} chars) para ${from}`);

  // El motivo va primero: puede venir en la misma línea que [ESCALAR_X], que
  // parseEscalationMarker borra entera.
  const { reason: escalationReason, detail: escalationDetail, cleanText: textAfterReason } = parseReasonMarker(botReply);
  const { shouldEscalate: escalarMarcado, assignTo, cleanText: textAfterEscalation } = parseEscalationMarker(textAfterReason, areas);
  // [MOTIVO] solo se pone al derivar: si vino sin [ESCALAR…] (Haiku lo olvida a
  // veces y el cliente quedaba esperando a "alguien del equipo"), se deriva igual.
  const shouldEscalate = escalarMarcado || !!escalationReason;
  if (shouldEscalate && !escalarMarcado) console.log(`[bot] [MOTIVO] sin [ESCALAR] para ${from}: se deriva igual`);
  const { shouldClose: closeMarker, cleanText: textAfterClose } = parseCloseMarker(textAfterEscalation);
  const { labels: botLabels, newLabels: botNewLabels, cleanText: textAfterLabels } = parseLabelMarkers(textAfterClose);
  const cleanText = toWhatsAppBold(textAfterLabels);
  const shouldClose = closeMarker && !endsWithQuestion(cleanText);
  if (closeMarker && !shouldClose) console.log(`[bot] [CERRAR] ignorado para ${from}: la respuesta termina en pregunta`);

  await appendMessage(from, { role: 'assistant', content: cleanText });

  await aplicarEtiquetas(from, [...botLabels, ...botNewLabels], availableLabels, conversation.labels ?? []);

  if (channel === 'whatsapp') {
    if (!cleanText.trim()) {
      console.warn(`[bot] cleanText vacío para ${from} — no se envía a WPP`);
    } else {
      try {
        console.log(`[bot] Enviando WPP a ${from}: ${cleanText.substring(0, 60)}`);
        await sendWhatsAppMessage(from, cleanText);
        console.log(`[bot] WPP enviado OK a ${from}`);
      } catch (sendErr) {
        console.error(`[bot] ERROR enviando WPP a ${from}:`, sendErr.response?.data ?? sendErr.message);
      }
    }
  } else if (channel === 'instagram') {
    if (cleanText.trim()) {
      try {
        await sendInstagramMessage(from, cleanText);
      } catch (sendErr) {
        console.error(`[bot] ERROR enviando IG a ${from}:`, sendErr.response?.data ?? sendErr.message);
      }
    }
  }

  // Respaldo: si se habló de La Cava o de la Degustación y el modelo no mandó el PDF, sale igual.
  for (const doc of encolarPdfsAutomaticos({ docs: docsEnviables, history: sessionHistory(history), userText: text ?? '', reply: cleanText, toolsUsadas, cola: docsAEnviar })) console.log(`[bot] PDF "${doc.title}" encolado automáticamente para ${from}`);

  for (const doc of docsAEnviar) await enviarDocumento(from, doc, channel);

  if (shouldEscalate) {
    await dispatchConversation(from, {
      status: 'escalated',
      humanMode: true,
      assignedTo: assignTo ?? null,
      escalationReason: escalationReason ?? 'otro',
      escalationDetail,
    });
    console.log(`[bot] Escalando ${from} → área: ${assignTo ?? 'sin asignar'} · motivo: ${escalationReason ?? 'otro'}${escalationDetail ? ` (${escalationDetail})` : ''}`);

    const areaName = areas.find(a => a.id === assignTo)?.name ?? null;
    const escalationMsg = buildEscalationMessage(areaName, botConfig);
    try {
      await appendMessage(from, { role: 'assistant', content: escalationMsg });
      if (channel === 'whatsapp') await sendWhatsAppMessage(from, escalationMsg);
      else if (channel === 'instagram') await sendInstagramMessage(from, escalationMsg);
    } catch (err) {
      console.error('[bot] Error enviando mensaje de escalación:', err.message);
    }
  } else if (shouldClose) {
    await updateConversationStatus(from, 'resolved');
    console.log(`[bot] Conversación ${from} resuelta por el bot`);
  }
}

// WhatsApp manda el mediaId; Instagram, una URL directa. null si no se pudo
// transcribir o el audio vino vacío (el llamador cae al aviso de antes).
async function transcribeIncomingAudio({ mediaId, mediaUrl, stored = null }) {
  try {
    let buffer, mimeType;
    if (stored?.buffer) {
      ({ buffer, mimeType } = stored);
    } else if (mediaId) {
      ({ buffer, mimeType } = await downloadMetaMedia(mediaId));
    } else if (mediaUrl) {
      const axios = (await import('axios')).default;
      const res = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
      buffer = Buffer.from(res.data);
      mimeType = res.headers['content-type'] || 'audio/mp4';
    } else {
      return null;
    }
    const transcript = String(await transcribeAudio(buffer, mimeType) ?? '').trim();
    return transcript || null;
  } catch (err) {
    console.error('[bot] No se pudo transcribir el audio:', err.response?.data ?? err.message);
    return null;
  }
}
