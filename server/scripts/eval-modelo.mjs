// Compara dos modelos con charlas REALES de Selvaggio antes de cambiar el del bot.
// Toma mensajes de clientes que el bot contestó, rearma el mismo prompt y las
// mismas herramientas, y hace responder a los dos modelos. Las herramientas de
// consulta leen datos reales; las que escriben (reservas, pedidos, cumpleaños,
// documentos) se SIMULAN: no se crea ni se modifica nada. Un tercer modelo
// (juez) compara las dos respuestas a ciegas.
//
//   node --import dotenv/config scripts/eval-modelo.mjs [--n 50] [--desde 2026-11-24] [--b claude-haiku-5-5] [--cierres]
//
// --cierres: solo mensajes en los que el bot original CERRÓ algo (reserva,
// pedido, Cava, evento confirmados): la parte más delicada.
//
// Resultado: un JSON con todo en --out (por defecto ./eval-<fecha>.json).
process.env.SELVAGGIO_TEST_WRITES = '1'; // red de seguridad: cualquier alta va a colecciones _test

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('n', 50));
const DESDE = new Date(`${arg('desde', '2026-11-24')}T03:00:00Z`);
const MODEL_A = arg('a', 'claude-sonnet-5');
const MODEL_B = arg('b', 'claude-haiku-5-5');
const JUEZ = arg('juez', 'claude-opus-5-5');
const CIERRES = process.argv.includes('--cierres');
const CIERRE_RE = /(qued[óo]|queda|est[áa]) (confirmad|registrad|cargad|reservad|anotad|tomad)|reserva confirmada|pedido (confirmado|registrado)|te (reserv[ée]|anot[ée])|confirmad[oa]s? (tu|la|el|su) (reserva|pedido|lugar)/i;
const OUT = arg('out', `eval-${new Date().toISOString().slice(0, 10)}.json`);

// US$ por millón de tokens: [entrada, salida]. Escritura de caché 1.25x (5 min)
// o 2x (1 h), lectura 0.1x.
const PRECIOS = { 'claude-sonnet-5': [2, 10], 'claude-haiku-5-5': [0.10, 0.50], 'claude-opus-5-5': [4, 20] };

const { initFirebase, getDb } = await import('../src/services/firebase.service.js');
initFirebase();
const db = getDb();
const { buildSystemPrompt } = await import('../src/services/claude.service.js');
const { sessionHistory } = await import('../src/services/sessionHistory.js');
const { getKnowledgeBasePrompt, getDocumentosParaEnviar } = await import('../src/services/knowledge.service.js');
const { buildCustomerContext } = await import('../src/services/customer.service.js');
const { getAllLabels } = await import('../src/services/label.service.js');
const { getActiveAreas } = await import('../src/services/area.service.js');
const { getDefaultConfig } = await import('../src/routes/config.routes.js');
const { toolsParaCanal, reservasPrompt, runReservaTool } = await import('../src/services/reservas.tools.js');
const { configReservas } = await import('../src/services/reservas.service.js');
const { documentosTool, documentosPrompt } = await import('../src/services/documentos.tools.js');
const { INSTAGRAM_PROMPT } = await import('../src/services/bot.service.js');

const ESCRIBEN = new Set(['guardar_cumpleanos', 'crear_reserva_mesa', 'modificar_reserva', 'cancelar_reserva',
  'reservar_evento', 'reservar_cava', 'crear_pedido_takeaway', 'enviar_documento']);

function costo(model, u) {
  const [inp, out] = PRECIOS[model] ?? [0, 0];
  const w1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const w = (u.cache_creation_input_tokens ?? 0) - w1h;
  return ((u.input_tokens ?? 0) * inp + w * inp * 1.25 + w1h * inp * 2
    + (u.cache_read_input_tokens ?? 0) * inp * 0.1 + (u.output_tokens ?? 0) * out) / 1e6;
}

async function api(body) {
  for (let intento = 1; ; intento++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (r.ok) return j;
    if (intento < 5 && (r.status === 429 || r.status >= 500)) { await new Promise(res => setTimeout(res, 2000 * intento)); continue; }
    throw new Error(`${r.status} ${JSON.stringify(j.error ?? j)}`);
  }
}

const texto = (res) => res.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();

// Mismo loop que generateBotResponse, con las escrituras simuladas.
async function responder(model, system, messages, tools, ctx) {
  const msgs = [...messages];
  const llamadas = [];
  let usd = 0;
  const t0 = Date.now();
  for (let ronda = 0; ronda < 6; ronda++) {
    const res = await api({ model, max_tokens: 2048, system, messages: msgs, ...(tools.length && { tools }), cache_control: { type: 'ephemeral' } });
    usd += costo(model, res.usage);
    if (res.stop_reason !== 'tool_use') return { texto: texto(res), llamadas, usd, segundos: (Date.now() - t0) / 1000, stop: res.stop_reason };
    const results = [];
    for (const call of res.content.filter(b => b.type === 'tool_use')) {
      let out;
      if (ESCRIBEN.has(call.name)) out = { ok: true, simulado: true, estado: 'confirmada', ...call.input };
      else out = await runReservaTool(call.name, call.input ?? {}, ctx).catch(e => ({ error: e.message }));
      llamadas.push({ tool: call.name, input: call.input, resultado: JSON.stringify(out).slice(0, 1500) });
      results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(out), ...(out?.error && { is_error: true }) });
    }
    msgs.push({ role: 'assistant', content: res.content });
    msgs.push({ role: 'user', content: results });
  }
  return { texto: '(se alcanzó el máximo de rondas de herramientas)', llamadas, usd, segundos: (Date.now() - t0) / 1000, stop: 'max_rounds' };
}

// ── Muestra: mensajes de clientes que el bot contestó ──
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const TEMA = /reserv|mesa|cava|take|pedido|evento|cumple|lugar|disponib|sábado|viernes|hoy|mañana|seña|pago/i;
const convs = await db.collection('bot-selvaggio_conversations').where('updatedAt', '>=', DESDE).get();
const candidatos = [];
for (const doc of convs.docs) {
  const c = doc.data();
  const msgs = c.messages ?? [];
  const propios = [];
  for (let i = 0; i < msgs.length - 1; i++) {
    const m = msgs[i];
    const ts = m.timestamp?.toMillis?.() ?? 0;
    if (m.role !== 'user' || msgs[i + 1].role !== 'assistant' || ts < DESDE.getTime()) continue;
    const t = (m.transcript ?? m.content ?? '').trim();
    if (!t || /^\[Imagen recibida\]$/.test(t) || m.mediaType === 'image') continue;
    if (CIERRES && !CIERRE_RE.test(msgs[i + 1].content ?? '')) continue;
    propios.push({ contactId: doc.id, channel: c.channel ?? 'whatsapp', contactName: c.contactName, i, ts, texto: t, tema: TEMA.test(t) });
  }
  // Como mucho 2 por charla, para que no domine una sola.
  propios.sort(() => rnd() - 0.5);
  candidatos.push(...propios.slice(0, 2).map(p => ({ ...p, msgs })));
}
candidatos.sort(() => rnd() - 0.5);
const conTema = CIERRES ? candidatos.slice(0, N) : candidatos.filter(c => c.tema).slice(0, Math.ceil(N / 2));
const resto = candidatos.filter(c => !conTema.includes(c)).slice(0, N - conTema.length);
const muestra = [...conTema, ...resto];
console.log(`${candidatos.length} candidatos en ${convs.size} charlas; muestra ${muestra.length} (${conTema.length} de reservas/pedidos)`);

// ── Contexto compartido (igual que bot.service) ──
const [knowledgeBase, availableLabels, configDoc, areas, documentos, cfgReservas] = await Promise.all([
  getKnowledgeBasePrompt().catch(() => ''), getAllLabels().catch(() => []),
  db.collection('bot-selvaggio_config').doc('bot_config').get(), getActiveAreas().catch(() => []),
  getDocumentosParaEnviar().catch(() => []), configReservas(),
]);
const botConfig = { ...getDefaultConfig(), ...(configDoc.exists ? configDoc.data() : {}) };

const JUEZ_SISTEMA = (fijo) => `Sos un evaluador de un chatbot de atención al cliente de Selvaggio (wine bar). Vas a comparar dos respuestas, A y B, al mismo mensaje de un cliente real. No sabés qué modelo escribió cada una.

Este es el prompt completo con el que trabaja el bot (personalidad, reglas, información del local):
<prompt_del_bot>
${fijo}
</prompt_del_bot>

Cómo evaluar:
- Error GRAVE: dar información falsa o que no está en el prompt ni en los resultados de herramientas (precios, horarios, disponibilidad, condiciones); confirmar una reserva, pedido o evento sin haber usado la herramienta que corresponde, o con datos distintos a los que dio el cliente; no consultar disponibilidad cuando hacía falta; ignorar lo que pidió el cliente; no derivar cuando correspondía o derivar algo que el bot debía resolver; romper una regla explícita del prompt.
- Error MENOR: tono, largo, faltó un detalle secundario, una pregunta de más, una etiqueta [LABEL:...] mejorable.
- Los marcadores [LABEL:...], [NEW_LABEL:...], [CERRAR], [ESCALAR...] y [MOTIVO:...] son internos y esperables: el cliente no los ve.
- Las herramientas que escriben (crear/modificar/cancelar reservas, pedidos, cumpleaños, documentos) están SIMULADAS en esta prueba y devuelven "simulado": true: eso es normal, no es un error.
- Las consultas (disponibilidad, agenda, menú) leen datos de HOY, no del día de la charla: si una fecha ya pasó, es normal que no haya lugar. Juzgá si la respuesta es coherente con lo que devolvió su herramienta.
- "ganador": la respuesta que preferirías mandarle al cliente. "empate" si son equivalentes en calidad.`;

const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['ganador', 'errores_A', 'errores_B', 'comentario'],
  properties: {
    ganador: { type: 'string', enum: ['A', 'B', 'empate'] },
    errores_A: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['gravedad', 'detalle'], properties: { gravedad: { type: 'string', enum: ['grave', 'menor'] }, detalle: { type: 'string' } } } },
    errores_B: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['gravedad', 'detalle'], properties: { gravedad: { type: 'string', enum: ['grave', 'menor'] }, detalle: { type: 'string' } } } },
    comentario: { type: 'string' },
  },
};

const fmtLlamadas = (ll) => ll.length ? ll.map(l => `- ${l.tool}(${JSON.stringify(l.input)}) → ${l.resultado}`).join('\n') : '(no usó herramientas)';

async function evaluar(item) {
  const customerDoc = await db.collection('bot-selvaggio_customers').doc(item.contactId).get();
  const customer = customerDoc.exists ? { id: customerDoc.id, ...customerDoc.data() } : null;
  const cuando = new Date(item.ts);
  const docsEnviables = item.channel === 'whatsapp' ? documentos : [];
  const extraSystem = [reservasPrompt(cuando, cfgReservas, { channel: item.channel }), documentosPrompt(docsEnviables), item.channel === 'instagram' ? INSTAGRAM_PROMPT : ''].filter(Boolean).join('\n\n');
  const system = buildSystemPrompt(botConfig, knowledgeBase, customer ? buildCustomerContext(customer) : null, availableLabels, areas, extraSystem);
  const historial = sessionHistory(item.msgs.slice(0, item.i), item.ts);
  const messages = historial.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.transcript ? `[Audio transcripto] ${m.transcript}` : m.content }));
  messages.push({ role: 'user', content: item.texto });
  const reservasTools = toolsParaCanal(item.channel);
  const tools = docsEnviables.length ? [...reservasTools, documentosTool(docsEnviables)] : reservasTools;
  const ctx = { contactId: item.contactId, contactName: item.contactName, channel: item.channel, botConfig, customer };

  const [ra, rb] = await Promise.all([responder(MODEL_A, system, messages, tools, ctx), responder(MODEL_B, system, messages, tools, ctx)]);

  // A ciegas: se sortea qué modelo es "A" para el juez.
  const invertido = rnd() < 0.5;
  const [x, y] = invertido ? [rb, ra] : [ra, rb];
  const charla = historial.map(m => `${m.role === 'user' ? 'Cliente' : 'Bot/Equipo'}: ${m.transcript ?? m.content}`).join('\n');
  const juicio = await api({
    model: JUEZ, max_tokens: 6000,
    system: [{ type: 'text', text: JUEZ_SISTEMA(system[0].text), cache_control: { type: 'ephemeral', ttl: '1h' } }],
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: `Contexto variable del bot en ese momento:\n${system[1]?.text ?? ''}\n\nCharla previa:\n${charla || '(primer mensaje)'}\n\nMensaje del cliente (${cuando.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}, canal ${item.channel}):\n${item.texto}\n\n=== Respuesta A ===\nHerramientas:\n${fmtLlamadas(x.llamadas)}\nTexto:\n${x.texto}\n\n=== Respuesta B ===\nHerramientas:\n${fmtLlamadas(y.llamadas)}\nTexto:\n${y.texto}` }],
  });
  const v = JSON.parse(texto(juicio));
  const map = (k) => (k === 'empate' ? 'empate' : (k === 'A') !== invertido ? MODEL_A : MODEL_B);
  return {
    contactId: item.contactId, channel: item.channel, fecha: cuando.toISOString(), mensaje: item.texto, tema: item.tema,
    original: item.msgs[item.i + 1].content,
    [MODEL_A]: ra, [MODEL_B]: rb,
    ganador: map(v.ganador),
    errores: { [MODEL_A]: invertido ? v.errores_B : v.errores_A, [MODEL_B]: invertido ? v.errores_A : v.errores_B },
    comentario: v.comentario,
    juezUsd: costo(JUEZ, juicio.usage),
  };
}

const resultados = [];
const cola = [...muestra];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (cola.length) {
    const item = cola.shift();
    try {
      const r = await evaluar(item);
      resultados.push(r);
      console.log(`[${resultados.length}/${muestra.length}] ${r.ganador.padEnd(16)} ${item.texto.slice(0, 60).replace(/\n/g, ' ')}`);
    } catch (e) { console.error('ERROR', item.contactId, e.message); }
  }
}));

const { writeFileSync } = await import('node:fs');
writeFileSync(OUT, JSON.stringify(resultados, null, 2));

const sum = (f) => resultados.reduce((s, r) => s + f(r), 0);
const graves = (m) => sum(r => r.errores[m].filter(e => e.gravedad === 'grave').length);
const conGrave = (m) => resultados.filter(r => r.errores[m].some(e => e.gravedad === 'grave')).length;
console.log(`\n=== ${resultados.length} casos ===`);
for (const m of [MODEL_A, MODEL_B]) {
  console.log(`${m}: gana ${resultados.filter(r => r.ganador === m).length} | respuestas con error grave ${conGrave(m)} (${graves(m)} errores) | US$/resp ${(sum(r => r[m].usd) / resultados.length).toFixed(4)} | seg/resp ${(sum(r => r[m].segundos) / resultados.length).toFixed(1)} | herramientas ${sum(r => r[m].llamadas.length)} | casos en que guardó algo ${resultados.filter(r => r[m].llamadas.some(l => ESCRIBEN.has(l.tool))).length}`);
}
console.log(`empates ${resultados.filter(r => r.ganador === 'empate').length} | costo total de la prueba US$ ${sum(r => r[MODEL_A].usd + r[MODEL_B].usd + r.juezUsd).toFixed(2)}`);
console.log(`detalle: ${OUT}`);
process.exit(0);
