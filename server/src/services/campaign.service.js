import crypto from 'crypto';
import admin from 'firebase-admin';
import { getDb } from './firebase.service.js';
import { listCustomers } from './customer.service.js';
import {
  getOrCreateConversation, appendMessage, updateMessageStatus, getRecentClientContactIds, getConversationHistory,
} from './conversation.service.js';
import { sendWhatsAppTemplate, uploadMetaMedia, uploadTemplateSampleImage } from './meta.service.js';
import { createTemplate, syncTemplateStatus } from './template.service.js';
import { TEMPLATE_VARS, sampleValues } from './templateVars.js';
import {
  validateComposer, buildRecipientMessage, assertSendable, parseTestPhones, mergeContactsByPhone,
  excludeRecentChats, pickRandom, addUtm, slugCampaign,
} from './campaignMessage.js';
import {
  ACTIVE_STATUSES, DAY_MS, computeQuota, daysNeeded, normalizeDailyLimit, isRateLimitCode, shouldAutoPause,
  parseErrorCode, formatMetaErrors, summarizeErrors, findBroadcastErrorCode, planRetry, isDue, isStaleSending,
  describeErrorCode,
} from './campaignQueue.js';
import { toWaContactId } from './phone.js';
import { isLive } from './reservas.service.js';

const CAMPAIGNS = 'bot-selvaggio_campaigns';
const SENDS = 'bot-selvaggio_campaign_sends';
const LINKS = 'bot-selvaggio_short_links';
const CONFIG = 'bot-selvaggio_config';
const CONFIG_DOC = 'bot_config';

const SEND_THROTTLE_MS = 250; // ritmo prudente entre envíos (además del cupo diario)
const WORKER_EVERY_MS = 5 * 60 * 1000;
const FREEZE_STALE_MS = 15 * 60 * 1000;

function inc(n) { return admin.firestore.FieldValue.increment(n); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function httpError(status, message) { return Object.assign(new Error(message), { status }); }

// ─────────────────────────── Links cortos (clicks) ─────────────────────────

function makeShortCode() {
  return crypto.randomBytes(4).toString('hex'); // 8 chars, suficiente para el volumen de una difusión
}

async function createShortLink({ targetUrl, campaignId, contactId }) {
  const db = getDb();
  const code = makeShortCode();
  await db.collection(LINKS).doc(code).set({
    code, targetUrl, campaignId, contactId, createdAt: new Date(), clickCount: 0, firstClickedAt: null,
  });
  return code;
}

export async function resolveShortLink(code) {
  const db = getDb();
  const doc = await db.collection(LINKS).doc(code).get();
  return doc.exists ? doc.data() : null;
}

export async function registerClick(code) {
  const db = getDb();
  const linkRef = db.collection(LINKS).doc(code);
  const link = await linkRef.get();
  if (!link.exists) return null;
  const data = link.data();
  const isFirst = !data.firstClickedAt;
  await linkRef.update({
    clickCount: (data.clickCount ?? 0) + 1,
    ...(isFirst && { firstClickedAt: new Date() }),
  });
  // Sólo el primer click de cada destinatario cuenta para la estadística de
  // la campaña (evita que alguien reabriendo el link infle "clickeados").
  if (isFirst && data.campaignId && data.contactId) {
    await markSendClicked(data.campaignId, data.contactId);
  }
  return data;
}

// ─────────────────────────── Envíos (una fila por destinatario) ───────────

function sendDocId(campaignId, contactId) {
  return `${campaignId}__${contactId}`;
}

async function markSendClicked(campaignId, contactId) {
  const db = getDb();
  const ref = db.collection(SENDS).doc(sendDocId(campaignId, contactId));
  const doc = await ref.get();
  if (!doc.exists || doc.data().clickedAt) return;
  await ref.update({ clickedAt: new Date() });
  await db.collection(CAMPAIGNS).doc(campaignId).update({ 'stats.clicked': inc(1) });
}

/**
 * Cuenta un error de límite/spam de Meta en la campaña y, si ya van
 * AUTO_PAUSE_THRESHOLD desde la última reanudación, la frena ('paused_meta').
 * El contador es un increment atómico (llegan muchos webhooks juntos); la
 * transición de estado va en transacción para no pisar otro cambio.
 */
async function registerRateLimitError(campaignId, code) {
  if (!campaignId || !isRateLimitCode(code)) return;
  const db = getDb();
  const ref = db.collection(CAMPAIGNS).doc(campaignId);
  await ref.update({ 'stats.metaRateErrors': inc(1) });
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const c = snap.data();
    if (!ACTIVE_STATUSES.includes(c.status)) return;
    const n = c.stats?.metaRateErrors ?? 0;
    if (!shouldAutoPause(n)) return;
    tx.update(ref, {
      status: 'paused_meta',
      pausedAt: new Date(),
      resumeAt: null,
      pauseReason: `Meta rechazó ${n} envíos por límite/spam (último código ${code}: ${describeErrorCode(code)}). `
        + 'Se frenó sola para no quemar el número. Esperá unas horas antes de reanudar.',
    });
    console.warn(`[campaign] ${campaignId} pausada por Meta (${n} errores de límite, último ${code})`);
  });
}

/** Llamado desde el webhook de status de Meta (delivered/read/error), además
    de la actualización normal de la conversación — un waMsgId de campaña no
    está en ninguna conversación en particular indexable por contactId como
    las respuestas 1 a 1, así que acá sí hace falta una query por campo.
    `errors`: el array de errores que manda Meta con el status 'failed'. */
export async function updateCampaignSendStatusByWaMsgId(waMsgId, status, errors = [], { retryIfMissing = true } = {}) {
  if (!waMsgId) return;
  const db = getDb();
  let snap = await db.collection(SENDS).where('waMsgId', '==', waMsgId).limit(1).get();
  if (snap.empty && retryIfMissing && status === 'error') {
    // El webhook puede ganarle por milisegundos a la escritura del waMsgId en
    // el envío (el worker lo anota apenas Meta responde): un reintento alcanza.
    // Sólo para errores (son los que disparan la auto-pausa): con cada
    // delivered/read de un chat normal sería una query de más por nada.
    await sleep(3000);
    snap = await db.collection(SENDS).where('waMsgId', '==', waMsgId).limit(1).get();
  }
  if (snap.empty) return;
  const ref = snap.docs[0].ref;
  const current = snap.docs[0].data();
  const RANK = { pending: 0, sending: 0, sent: 1, delivered: 2, read: 3 };
  if (status !== 'error' && (RANK[status] ?? 0) < (RANK[current.status] ?? 0)) return;
  const update = { status };
  if (status === 'delivered' && !current.deliveredAt) update.deliveredAt = new Date();
  if (status === 'read' && !current.readAt) update.readAt = new Date();
  let errorCode = null;
  if (status === 'error') {
    errorCode = parseErrorCode(errors);
    update.errorCode = errorCode;
    update.error = formatMetaErrors(errors) ?? current.error ?? null;
    update.errorBackfilled = true;
  }
  await ref.update(update);
  if (['delivered', 'read', 'error'].includes(status) && current.status !== status) {
    const statKey = status === 'error' ? 'failed' : status;
    await db.collection(CAMPAIGNS).doc(current.campaignId).update({ [`stats.${statKey}`]: inc(1) });
    if (status === 'error') await registerRateLimitError(current.campaignId, errorCode);
  }
}

// ─────────────────────────── Config + cupo diario ─────────────────────────

async function getConfig() {
  const doc = await getDb().collection(CONFIG).doc(CONFIG_DOC).get();
  return doc.exists ? doc.data() : {};
}

export async function getDailyLimit() {
  return normalizeDailyLimit((await getConfig()).campaignDailyLimit);
}

/** Cupo de difusión de las últimas 24 h, sumando TODAS las campañas. */
export async function getBroadcastQuota(limit, now = new Date()) {
  const cutoff = new Date(now.getTime() - DAY_MS);
  const snap = await getDb().collection(SENDS).where('sentAt', '>=', cutoff).select('sentAt', 'status', 'errorCode').get();
  // Los que fallaron no abrieron conversación (no gastan el límite de Meta);
  // los 'interrupted' sí se cuentan: no se sabe si salieron.
  const counted = snap.docs.map(d => d.data()).filter(s => s.status !== 'error' || s.errorCode === 'interrupted');
  const quota = computeQuota({ sentTimes: counted.map(s => s.sentAt), limit, now });
  return { limit: normalizeDailyLimit(limit), ...quota };
}

// ─────────────────────────── Campañas ──────────────────────────────────────

function mapCampaignDoc(doc) {
  return { id: doc.id, ...doc.data() };
}

export async function listCampaigns() {
  const db = getDb();
  const snap = await db.collection(CAMPAIGNS).orderBy('createdAt', 'desc').limit(100).get();
  return snap.docs.map(mapCampaignDoc);
}

export async function getCampaign(id) {
  const db = getDb();
  const doc = await db.collection(CAMPAIGNS).doc(id).get();
  return doc.exists ? mapCampaignDoc(doc) : null;
}

export async function getCampaignSends(campaignId) {
  const db = getDb();
  const snap = await db.collection(SENDS).where('campaignId', '==', campaignId).get();
  return snap.docs.map(d => d.data());
}

/** Destinatarios de difusiones (reales, no pruebas) de los últimos `days`
    días, más los que están en cola de otra difusión. */
async function getRecentBroadcastContactIds(days) {
  const db = getDb();
  const cutoff = new Date(Date.now() - days * DAY_MS);
  const [sent, queued] = await Promise.all([
    db.collection(SENDS).where('sentAt', '>=', cutoff).select('contactId', 'status').get(),
    db.collection(SENDS).where('status', '==', 'pending').select('contactId').get(),
  ]);
  return new Set([
    ...sent.docs.filter(d => d.data().status !== 'error').map(d => d.data().contactId),
    ...queued.docs.map(d => d.data().contactId),
  ]);
}

/** Resuelve cuántos/quiénes matchean un segmento — usado tanto para la
    previsualización como para el envío real, así el conteo que ve el agente
    antes de mandar es exactamente la lista que va a recibir el mensaje. */
export async function resolveSegment(segment = {}) {
  // Unido por teléfono canónico: si no, una persona con dos fichas recibe la difusión dos veces.
  let result = mergeContactsByPhone(await listCustomers({ q: segment.q, channel: segment.channel, tags: segment.tags }));
  // "No molestar a quien está hablando": saca a quienes escribieron hace poco
  // (puede que estén en medio de una consulta con el bot o un agente).
  const hours = Number(segment.excludeRecentChatHours);
  if (hours > 0) result = excludeRecentChats(result, await getRecentClientContactIds(hours));
  // "No saturar": saca a quienes ya recibieron una difusión hace poco (sirve
  // para mandar de a tandas al azar sin repetirle a la misma gente).
  const days = Number(segment.excludeBroadcastDays);
  if (days > 0) result = excludeRecentChats(result, await getRecentBroadcastContactIds(days));
  return result;
}

/** Los de WhatsApp del segmento y, si se pidió, una muestra al azar de ellos. */
export async function resolveSegmentRecipients(segment = {}) {
  const all = (await resolveSegment(segment)).filter(c => c.channel === 'whatsapp');
  return { available: all.length, recipients: pickRandom(all, segment.randomLimit) };
}

const num = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

function buildCampaignDoc({ name, templateName, language, category, paramsTemplate, targetUrl, segment, createdBy,
  varOrder = null, linkMode = null, templateHasImage = false, headerImage = null, status = 'draft', templateStatus = 'APPROVED' }) {
  return {
    name: name.trim(),
    templateName: templateName.trim(),
    language: language || 'es_AR',
    category: category ?? null,
    paramsTemplate: Array.isArray(paramsTemplate) ? paramsTemplate : [],
    varOrder: Array.isArray(varOrder) ? varOrder : null,
    linkMode: linkMode ?? null,
    templateHasImage: !!templateHasImage,
    headerImage,
    templateStatus,
    templateRejectedReason: null,
    targetUrl: targetUrl?.trim() || null,
    segment: {
      q: segment?.q ?? null,
      channel: segment?.channel ?? null,
      tags: Array.isArray(segment?.tags) ? segment.tags : [],
      excludeRecentChatHours: num(segment?.excludeRecentChatHours),
      excludeBroadcastDays: num(segment?.excludeBroadcastDays),
      randomLimit: num(segment?.randomLimit),
    },
    status,
    createdBy: createdBy ?? null,
    createdAt: new Date(),
    sentAt: null,
    resumeAt: null,
    pauseReason: null,
    stats: { total: 0, queued: 0, sent: 0, failed: 0, delivered: 0, read: 0, clicked: 0, metaRateErrors: 0 },
  };
}

export async function createCampaign(input) {
  if (!input.name?.trim() || !input.templateName?.trim()) throw httpError(400, 'name y templateName son requeridos');
  // Plantilla con botón/link en texto pero sin URL destino: manda "-" o un
  // botón sin parámetro a todos los destinatarios — Meta rechaza el envío.
  if ((input.linkMode === 'button' || input.linkMode === 'text') && !input.targetUrl?.trim()) {
    throw httpError(400, 'Esta plantilla lleva link: cargá la URL destino');
  }
  const doc = buildCampaignDoc(input);
  const ref = await getDb().collection(CAMPAIGNS).add(doc);
  return { id: ref.id, ...doc };
}

// Meta sólo acepta JPEG/PNG de hasta 5 MB en el header. El panel ya achica y
// convierte la foto antes de subirla (Selvaggio no tiene sharp en el server).
const HEADER_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
const HEADER_MAX_BYTES = 5 * 1024 * 1024;

function prepareImage(file) {
  if (!file) return null;
  if (!HEADER_MIME_TYPES.has(file.mimetype)) throw httpError(400, 'La imagen tiene que ser JPG o PNG');
  if (file.size > HEADER_MAX_BYTES || file.buffer?.length > HEADER_MAX_BYTES) throw httpError(400, 'La imagen supera los 5 MB que acepta WhatsApp');
  return { buffer: file.buffer, mimeType: file.mimetype };
}

/** Si Meta rechaza la imagen, el error de axios no le sirve de nada al
    agente — acá se convierte en un 502 con el motivo que dio Meta. */
async function uploadImageToMeta(uploadFn) {
  try {
    const result = await uploadFn();
    if (!result) throw new Error('Faltan las credenciales de Meta en el servidor');
    return result;
  } catch (err) {
    const detail = err.response?.data?.error?.error_user_msg ?? err.response?.data?.error?.message ?? err.message;
    throw httpError(502, `No se pudo subir la imagen a Meta: ${detail}`);
  }
}

/** Difusión + plantilla nueva en un solo paso. Si Meta rechaza la plantilla
    no se crea nada (createTemplate strict) y el error vuelve al formulario. */
export async function createCampaignWithTemplate({ data, imageFile, publicBaseUrl, createdBy }) {
  const { name, templateName, category, bodyText, linkMode, buttonText, targetUrl, segment } = data ?? {};
  if (!name?.trim()) throw httpError(400, 'El nombre de la difusión es obligatorio');
  const { body, order } = validateComposer({ templateName, bodyText, linkMode, buttonText, targetUrl, publicBaseUrl });

  const image = prepareImage(imageFile);
  let handle = null;
  let mediaId = null;
  if (image) {
    handle = await uploadImageToMeta(() => uploadTemplateSampleImage(image.buffer, image.mimeType));
    mediaId = await uploadImageToMeta(() => uploadMetaMedia(image.buffer, image.mimeType, 'header.jpg'));
  }

  const labels = Object.fromEntries(TEMPLATE_VARS.map(v => [v.key, v.label]));
  const tpl = await createTemplate({
    name: templateName,
    displayName: name,
    bodyText: body,
    language: 'es_AR',
    category: category === 'UTILITY' ? 'UTILITY' : 'MARKETING',
    params: order.map(k => labels[k]),
    bodyExamples: sampleValues(order),
    header: handle ? { format: 'IMAGE', handle } : null,
    button: linkMode === 'button' ? { text: buttonText.trim(), urlBase: publicBaseUrl } : null,
    varOrder: order,
    linkMode,
    strict: true,
  });

  const approved = tpl.metaStatus === 'APPROVED';
  return createCampaign({
    name, templateName, language: 'es_AR', category: tpl.category,
    paramsTemplate: [], varOrder: order, linkMode,
    targetUrl: linkMode === 'none' ? null : targetUrl,
    segment, createdBy,
    templateHasImage: !!handle,
    headerImage: mediaId ? { mediaId, uploadedAt: new Date() } : null,
    status: approved ? 'draft' : 'pending_template',
    templateStatus: tpl.metaStatus,
  });
}

export async function setCampaignImage(campaignId, imageFile) {
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw httpError(404, 'Campaña no encontrada');
  if (!['draft', 'pending_template'].includes(campaign.status)) throw httpError(409, 'Sólo se puede cambiar la imagen antes de enviar');
  if (!imageFile) throw httpError(400, 'No se recibió la imagen');
  const image = prepareImage(imageFile);
  const mediaId = await uploadImageToMeta(() => uploadMetaMedia(image.buffer, image.mimeType, 'header.jpg'));
  const headerImage = { mediaId, uploadedAt: new Date() };
  await getDb().collection(CAMPAIGNS).doc(campaignId).update({ headerImage });
  return { ...campaign, headerImage };
}

export async function refreshTemplateStatus(campaignId) {
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw httpError(404, 'Campaña no encontrada');
  if (campaign.status !== 'pending_template') return campaign;
  const { status, rejectedReason } = await syncTemplateStatus(campaign.templateName, campaign.language);
  const update = {};
  if (status === 'APPROVED') Object.assign(update, { status: 'draft', templateStatus: status });
  else if (status === 'REJECTED') Object.assign(update, { status: 'template_rejected', templateStatus: status, templateRejectedReason: rejectedReason ?? null });
  if (Object.keys(update).length === 0) return campaign;
  await getDb().collection(CAMPAIGNS).doc(campaignId).update(update);
  return { ...campaign, ...update };
}

export async function deleteCampaign(id) {
  const db = getDb();
  const campaign = await getCampaign(id);
  if (campaign && [...ACTIVE_STATUSES, 'paused', 'paused_meta'].includes(campaign.status)) {
    throw httpError(409, 'La difusión se está mandando: no se puede borrar');
  }
  await db.collection(CAMPAIGNS).doc(id).delete();
  const snap = await db.collection(SENDS).where('campaignId', '==', id).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
    await batch.commit();
  }
}

// ─────────────────────────── Envío por tandas ──────────────────────────────

/**
 * "Enviar": congela la lista de destinatarios como envíos 'pending' y deja la
 * campaña en 'sending'. No manda nada acá: lo hace el worker por tandas, sin
 * pasarse del cupo diario (ver campaignQueue.js). Como la cola vive en
 * Firestore, un reinicio de Railway no la corta: el worker la retoma al
 * arrancar. El id del envío es campaña__contacto, así que nadie queda dos
 * veces en la misma difusión.
 */
export async function sendCampaign(campaignId, publicBaseUrl) {
  const db = getDb();
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw httpError(404, 'Campaña no encontrada');
  if (campaign.status !== 'draft') {
    const STATUS_MESSAGES = {
      pending_template: 'La plantilla todavía no fue aprobada por Meta',
      template_rejected: 'Meta rechazó la plantilla de esta difusión',
    };
    throw httpError(409, STATUS_MESSAGES[campaign.status] ?? 'Esta campaña ya se envió');
  }
  assertSendable(campaign, { publicBaseUrl });

  const { recipients } = await resolveSegmentRecipients(campaign.segment);
  if (recipients.length === 0) throw httpError(400, 'El segmento no tiene contactos de WhatsApp');

  // Toma la campaña en transacción: dos clicks en "Enviar" no congelan dos listas.
  const ref = db.collection(CAMPAIGNS).doc(campaignId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.data()?.status !== 'draft') throw httpError(409, 'Esta campaña ya se envió');
    tx.update(ref, {
      status: 'sending',
      sentAt: new Date(),
      queueVersion: 2,
      queueReady: false, // el worker no arranca hasta que esté toda la lista escrita
      resumeAt: null,
      pauseReason: null,
      'stats.total': recipients.length,
      'stats.queued': recipients.length,
      'stats.metaRateErrors': 0,
    });
  });

  const now = new Date();
  const seen = new Set();
  const rows = [];
  for (const c of recipients) {
    // El id del cliente ya debería estar canónico, pero lo forzamos igual:
    // si la difusión crea la conversación con un formato distinto al que
    // usa el webhook entrante, la respuesta del cliente cae en otro chat.
    const contactId = toWaContactId(c.contactId) ?? c.contactId;
    if (seen.has(contactId)) continue;
    seen.add(contactId);
    rows.push({ contactId, contactName: c.contactName ?? null });
  }
  try {
    for (let i = 0; i < rows.length; i += 400) {
      const batch = db.batch();
      for (const r of rows.slice(i, i + 400)) {
        batch.set(db.collection(SENDS).doc(sendDocId(campaignId, r.contactId)), {
          campaignId, contactId: r.contactId, contactName: r.contactName,
          status: 'pending', queuedAt: now,
          waMsgId: null, shortCode: null, error: null, errorCode: null,
          sentAt: null, claimedAt: null, deliveredAt: null, readAt: null, clickedAt: null,
        });
      }
      await batch.commit();
    }
    await ref.update({ queueReady: true, 'stats.total': rows.length, 'stats.queued': rows.length });
  } catch (err) {
    // No quedó toda la lista: se vuelve a borrador (nada salió todavía, el
    // worker espera queueReady) para no mandar una lista a medias.
    console.error(`[campaign] No se pudo congelar la lista de ${campaignId}:`, err.message);
    const written = await db.collection(SENDS).where('campaignId', '==', campaignId).get().catch(() => null);
    for (const d of written?.docs ?? []) await d.ref.delete().catch(() => {});
    await ref.update({ status: 'draft', sentAt: null, queueReady: false, 'stats.total': 0, 'stats.queued': 0 }).catch(() => {});
    throw httpError(500, `No se pudo preparar el envío: ${err.message}`);
  }

  kickCampaign(campaignId);
  const limit = await getDailyLimit();
  return { ok: true, total: rows.length, dailyLimit: limit, days: daysNeeded(rows.length, limit) };
}

/** Pasa el envío de 'pending' a 'sending' en transacción: si otro proceso ya
    lo tomó, devuelve null y no se manda (nunca dos veces al mismo contacto). */
async function claimSend(ref) {
  return getDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data().status !== 'pending') return null;
    const now = new Date();
    tx.update(ref, { status: 'sending', claimedAt: now, sentAt: now });
    return snap.data();
  });
}

/** Manda la plantilla a un destinatario ya reclamado y anota el resultado. */
async function deliverSend(campaign, send, ref, { publicBaseUrl, trackedUrl }) {
  const db = getDb();
  const campaignRef = db.collection(CAMPAIGNS).doc(campaign.id);
  const contact = { contactId: send.contactId, contactName: send.contactName };
  let calledMeta = false;
  try {
    let shortCode = null;
    let link = trackedUrl;
    // linkMode null = campaña con plantilla existente: link si hay targetUrl
    if (campaign.targetUrl && publicBaseUrl && campaign.linkMode !== 'none') {
      shortCode = await createShortLink({ targetUrl: trackedUrl, campaignId: campaign.id, contactId: contact.contactId });
      link = `${publicBaseUrl}/r/${shortCode}`;
    }
    const { params, urlButtonParam, headerImageId } = buildRecipientMessage({ campaign, contact, link, shortCode });

    await getOrCreateConversation(contact.contactId, 'whatsapp', contact.contactName);
    const msgId = crypto.randomUUID();
    const prefix = `[Difusión: ${campaign.templateName}]${headerImageId ? ' [Imagen]' : ''}`;
    const templateText = params.filter(Boolean).length > 0 ? `${prefix} ${params.join(' | ')}` : prefix;
    await appendMessage(contact.contactId, { role: 'admin', content: templateText, msgId, msgStatus: 'sending', sentBy: campaign.createdBy });

    let sendError = null;
    let errorCode = null;
    let waMsgId = null;
    calledMeta = true;
    try {
      waMsgId = await sendWhatsAppTemplate(contact.contactId, campaign.templateName, campaign.language, params, { urlButtonParam, headerImageId });
    } catch (err) {
      const metaErr = err.response?.data?.error;
      sendError = metaErr?.error_user_msg ?? metaErr?.message ?? err.message;
      errorCode = parseErrorCode(metaErr ?? sendError);
    }
    await updateMessageStatus(contact.contactId, msgId, sendError ? 'error' : 'sent', waMsgId).catch(() => {});
    await ref.update({
      waMsgId: waMsgId ?? null, shortCode,
      status: sendError ? 'error' : 'sent',
      error: sendError ?? null, errorCode, errorBackfilled: true,
    });
    await campaignRef.update({ [sendError ? 'stats.failed' : 'stats.sent']: inc(1) });
    if (sendError) await registerRateLimitError(campaign.id, errorCode);
  } catch (err) {
    console.error(`[campaign] Error mandándole a ${contact.contactId}:`, err.message);
    await ref.update({
      status: 'error',
      error: calledMeta ? `Falló después de llamar a Meta: ${err.message}` : err.message,
      errorCode: null, errorBackfilled: true,
    }).catch(() => {});
    await campaignRef.update({ 'stats.failed': inc(1) }).catch(() => {});
  }
}

/** Actualiza la campaña sólo si sigue activa (no pisa una pausa que llegó por webhook). */
async function updateIfActive(campaignId, patch) {
  const db = getDb();
  const ref = db.collection(CAMPAIGNS).doc(campaignId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ACTIVE_STATUSES.includes(snap.data().status)) return false;
    tx.update(ref, patch);
    return true;
  });
}

/** Envíos que quedaron en 'sending' porque el proceso murió en el medio: no
    se sabe si Meta los mandó, así que se dan por fallidos (no se reintentan). */
async function recoverStaleSends(campaignId) {
  const db = getDb();
  const snap = await db.collection(SENDS).where('campaignId', '==', campaignId).where('status', '==', 'sending').get();
  const stale = snap.docs.filter(d => isStaleSending(d.data()));
  for (const d of stale) {
    await d.ref.update({ status: 'error', errorCode: 'interrupted', error: describeErrorCode('interrupted'), errorBackfilled: true });
    await db.collection(CAMPAIGNS).doc(campaignId).update({ 'stats.failed': inc(1) });
  }
  return { stuck: snap.size - stale.length };
}

async function processCampaign(campaign, { publicBaseUrl }) {
  const db = getDb();
  if (!isDue(campaign)) return;
  const sentAtMs = campaign.sentAt?.toMillis?.() ?? 0;
  if (campaign.queueVersion === 2 && !campaign.queueReady) {
    // Se está congelando la lista (o se cortó en el medio): esperar, salvo que sea viejo.
    if (Date.now() - sentAtMs < FREEZE_STALE_MS) return;
    console.warn(`[campaign] ${campaign.id}: la lista quedó a medio congelar; se manda lo que hay`);
    await db.collection(CAMPAIGNS).doc(campaign.id).update({ queueReady: true });
  }

  const { stuck } = await recoverStaleSends(campaign.id);
  const limit = await getDailyLimit();
  const trackedUrl = addUtm(campaign.targetUrl, { campaignSlug: slugCampaign(campaign.name) });
  const sendsCol = db.collection(SENDS);
  const campaignRef = db.collection(CAMPAIGNS).doc(campaign.id);

  let quota;
  while (true) {
    // El cupo se recalcula en cada tanda chica (no una vez por vuelta): los
    // envíos ya reclamados cuentan (sentAt se pone al reclamar), así que si
    // en un deploy quedan dos procesos mandando a la vez, el exceso queda
    // acotado a una tanda chica y no al cupo entero.
    quota = await getBroadcastQuota(limit);
    const room = quota.available;
    if (room <= 0) break;
    const batch = await sendsCol.where('campaignId', '==', campaign.id).where('status', '==', 'pending').limit(Math.min(room, 20)).get();
    if (batch.empty) break;
    if (campaign.status === 'waiting_limit') {
      if (!(await updateIfActive(campaign.id, { status: 'sending', resumeAt: null }))) return;
      campaign.status = 'sending';
    }
    for (const doc of batch.docs) {
      // Se relee la campaña antes de cada envío: si llegó una pausa (de Meta
      // por webhook, o a mano) se corta en el acto.
      const fresh = await campaignRef.get();
      if (!fresh.exists || !ACTIVE_STATUSES.includes(fresh.data().status)) return;
      const send = await claimSend(doc.ref);
      if (!send) continue;
      await campaignRef.update({ 'stats.queued': inc(-1) });
      await deliverSend({ ...campaign, ...fresh.data(), id: campaign.id }, send, doc.ref, { publicBaseUrl, trackedUrl });
      await sleep(SEND_THROTTLE_MS);
    }
  }

  const left = await sendsCol.where('campaignId', '==', campaign.id).where('status', '==', 'pending').limit(1).get();
  if (left.empty) {
    if (stuck === 0) await updateIfActive(campaign.id, { status: 'sent', resumeAt: null, finishedAt: new Date() });
    return;
  }
  // Quedan pendientes y no hay más cupo: a esperar que se libere.
  quota = await getBroadcastQuota(limit);
  if (quota.available > 0) return; // se liberó lugar mientras tanto: sigue en la próxima vuelta
  const resumeAt = quota.nextFreeAt ?? new Date(Date.now() + 60 * 60 * 1000);
  await updateIfActive(campaign.id, { status: 'waiting_limit', resumeAt });
  console.log(`[campaign] ${campaign.id}: cupo diario agotado (${quota.used}/${limit}); sigue a las ${resumeAt.toISOString()}`);
}

let workerRunning = false;
const rerunIds = new Set();
let rerunAll = false;

const publicBaseUrlFromEnv = () => process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || null;

/** Una vuelta del worker: procesa las campañas activas a las que les toca.
    `onlyId`: sólo esa (al apretar Enviar/Reanudar/Reintentar). */
export async function runCampaignWorker({ onlyId = null } = {}) {
  if (workerRunning) {
    if (onlyId) rerunIds.add(onlyId); else rerunAll = true;
    return;
  }
  workerRunning = true;
  try {
    const snap = await getDb().collection(CAMPAIGNS).where('status', 'in', ACTIVE_STATUSES).get();
    const list = snap.docs.map(mapCampaignDoc)
      .filter(c => !onlyId || c.id === onlyId)
      .sort((a, b) => (a.sentAt?.toMillis?.() ?? 0) - (b.sentAt?.toMillis?.() ?? 0));
    for (const c of list) {
      await processCampaign(c, { publicBaseUrl: publicBaseUrlFromEnv() })
        .catch(err => console.error(`[campaign] Error procesando ${c.id}:`, err.message));
    }
  } finally {
    workerRunning = false;
    if (rerunAll) {
      rerunAll = false;
      rerunIds.clear();
      setTimeout(() => runCampaignWorker().catch(e => console.error('[campaign] worker:', e.message)), 1000);
    } else if (rerunIds.size) {
      const ids = [...rerunIds];
      rerunIds.clear();
      setTimeout(async () => {
        for (const id of ids) await runCampaignWorker({ onlyId: id }).catch(e => console.error('[campaign] worker:', e.message));
      }, 1000);
    }
  }
}

export function kickCampaign(campaignId) {
  setImmediate(() => runCampaignWorker({ onlyId: campaignId }).catch(e => console.error('[campaign] worker:', e.message)));
}

/** Al arrancar el server y cada 5 min. Sólo con el bot en vivo (mismo
    criterio que las confirmaciones de reserva): en pruebas locales no se le
    escribe a clientes reales. CAMPAIGN_WORKER=off lo apaga. */
export function iniciarWorkerDifusiones() {
  if (process.env.SELVAGGIO_TEST_WRITES === '1' || process.env.CAMPAIGN_WORKER === 'off' || !isLive()) {
    console.log('[campaign] Worker de difusiones apagado (no es el bot en vivo)');
    return;
  }
  const correr = () => runCampaignWorker().catch(e => console.error('[campaign] worker:', e.message));
  setTimeout(correr, 20_000);
  setInterval(correr, WORKER_EVERY_MS).unref?.();
}

// ─────────────────────────── Pausa / reanudar / reintentar ─────────────────

export async function pauseCampaign(campaignId, by = null) {
  const ok = await updateIfActive(campaignId, {
    status: 'paused', pausedAt: new Date(), resumeAt: null,
    pauseReason: `Pausada a mano${by ? ` por ${by}` : ''}.`,
  });
  if (!ok) throw httpError(409, 'La difusión no se está mandando');
  return getCampaign(campaignId);
}

export async function resumeCampaign(campaignId) {
  const db = getDb();
  const ref = db.collection(CAMPAIGNS).doc(campaignId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw httpError(404, 'Campaña no encontrada');
    if (!['paused', 'paused_meta'].includes(snap.data().status)) throw httpError(409, 'La difusión no está pausada');
    tx.update(ref, { status: 'sending', resumeAt: null, pauseReason: null, resumedAt: new Date(), 'stats.metaRateErrors': 0 });
  });
  kickCampaign(campaignId);
  return getCampaign(campaignId);
}

/** "Terminar acá": no manda lo que falta. Los pendientes quedan 'cancelled'. */
export async function cancelRemaining(campaignId) {
  const db = getDb();
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw httpError(404, 'Campaña no encontrada');
  if (![...ACTIVE_STATUSES, 'paused', 'paused_meta'].includes(campaign.status)) throw httpError(409, 'La difusión no se está mandando');
  // Primero se frena (el worker relee el estado antes de cada envío).
  await db.collection(CAMPAIGNS).doc(campaignId).update({ status: 'paused', pauseReason: 'Terminando…', resumeAt: null });
  const snap = await db.collection(SENDS).where('campaignId', '==', campaignId).where('status', '==', 'pending').get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach(d => batch.update(d.ref, { status: 'cancelled' }));
    await batch.commit();
  }
  await db.collection(CAMPAIGNS).doc(campaignId).update({
    status: 'sent', finishedAt: new Date(), pauseReason: null,
    'stats.queued': inc(-snap.size), 'stats.cancelled': inc(snap.size),
  });
  return { cancelled: snap.size, campaign: await getCampaign(campaignId) };
}

/**
 * Envíos viejos (antes de guardar errorCode): saca el código del msgError del
 * mensaje de la difusión en la conversación del contacto. Sólo escribe el
 * código en el envío (no cambia su estado).
 */
async function backfillErrorCodes(campaign, docs) {
  const missing = docs.filter(d => {
    const s = d.data();
    return s.status === 'error' && (s.errorCode === null || s.errorCode === undefined) && !s.errorBackfilled;
  });
  for (let i = 0; i < missing.length; i += 20) {
    await Promise.all(missing.slice(i, i + 20).map(async (d) => {
      const s = d.data();
      const messages = await getConversationHistory(s.contactId).catch(() => []);
      const code = findBroadcastErrorCode(messages, { waMsgId: s.waMsgId, templateName: campaign.templateName })
        ?? parseErrorCode(s.error);
      await d.ref.update({ errorCode: code, errorBackfilled: true });
    }));
  }
  return missing.length;
}

async function getSendDocs(campaignId) {
  return (await getDb().collection(SENDS).where('campaignId', '==', campaignId).get()).docs;
}

/** "Reintentar fallidos por límite": vuelve a la cola sólo los 131048/131056
    (y demás de límite). Los números inválidos, 131049, experimento o país
    restringido no se tocan. */
export async function retryRateLimited(campaignId) {
  const db = getDb();
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw httpError(404, 'Campaña no encontrada');
  if (['draft', 'pending_template', 'template_rejected'].includes(campaign.status)) {
    throw httpError(409, 'Esta difusión todavía no se mandó');
  }
  let docs = await getSendDocs(campaignId);
  if (await backfillErrorCodes(campaign, docs)) docs = await getSendDocs(campaignId);

  const byId = new Map(docs.map(d => [d.id, d]));
  const { retry, acceptedBefore } = planRetry(docs.map(d => ({ ...d.data(), _id: d.id })));
  if (retry.length === 0) return { retried: 0, campaign };

  const now = new Date();
  for (let i = 0; i < retry.length; i += 400) {
    const batch = db.batch();
    for (const s of retry.slice(i, i + 400)) {
      batch.update(byId.get(s._id).ref, {
        status: 'pending', queuedAt: now, lastErrorCode: s.errorCode, lastError: s.error ?? null,
        error: null, errorCode: null, waMsgId: null, shortCode: null,
        sentAt: null, claimedAt: null, deliveredAt: null, readAt: null,
        retries: inc(1),
      });
    }
    await batch.commit();
  }
  await db.collection(CAMPAIGNS).doc(campaignId).update({
    status: 'sending', resumeAt: null, pauseReason: null, finishedAt: null,
    queueVersion: 2, queueReady: true,
    'stats.queued': inc(retry.length),
    'stats.failed': inc(-retry.length),
    'stats.sent': inc(-acceptedBefore),
    'stats.metaRateErrors': 0,
  });
  kickCampaign(campaignId);
  return { retried: retry.length, campaign: await getCampaign(campaignId) };
}

/** Detalle para el panel: campaña, envíos, desglose de errores, progreso y cupo. */
export async function getCampaignDetail(campaignId) {
  const db = getDb();
  let campaign = await getCampaign(campaignId);
  if (!campaign) return null;
  let docs = await getSendDocs(campaignId);
  // Una sola vez por campaña: completa el código de error de los envíos viejos.
  if (!campaign.errorsBackfilledAt && ['sent', 'paused', 'paused_meta', ...ACTIVE_STATUSES].includes(campaign.status)) {
    if (await backfillErrorCodes(campaign, docs)) docs = await getSendDocs(campaignId);
    await db.collection(CAMPAIGNS).doc(campaignId).update({ errorsBackfilledAt: new Date() });
  }
  const sends = docs.map(d => d.data());
  const queued = sends.filter(s => s.status === 'pending').length;
  const limit = await getDailyLimit();
  const quota = await getBroadcastQuota(limit);
  return {
    campaign,
    sends,
    errorBreakdown: summarizeErrors(sends),
    progress: { total: sends.length, done: sends.length - queued, queued, days: daysNeeded(queued, limit) },
    quota,
  };
}

/**
 * "Enviar prueba": manda el mismo mensaje de la difusión a unos pocos números
 * antes del envío real. No toca stats, SENDS ni el estado de la campaña, y el
 * link corto se crea sin campaignId para que sus clicks no cuenten. Si el
 * número ya es contacto, sale con sus datos reales; si no, con los fallbacks.
 * Los números quedan guardados en la config para la próxima prueba.
 */
export async function sendCampaignTest(campaignId, phonesInput, { publicBaseUrl, sentBy }) {
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw httpError(404, 'Campaña no encontrada');
  if (campaign.status !== 'draft') {
    throw httpError(409, 'La prueba se puede mandar cuando la plantilla ya está aprobada y antes del envío real');
  }
  assertSendable(campaign, { publicBaseUrl });
  const phones = parseTestPhones(phonesInput);

  const db = getDb();
  await db.collection(CONFIG).doc(CONFIG_DOC).set({ campaignTestPhones: phones }, { merge: true });

  const trackedUrl = addUtm(campaign.targetUrl, { campaignSlug: slugCampaign(campaign.name), content: 'prueba' });
  const customers = mergeContactsByPhone(await listCustomers({}));
  const results = [];
  for (const phone of phones) {
    const contact = customers.find(c => toWaContactId(c.contactId) === phone) ?? { contactId: phone, contactName: null };
    let shortCode = null;
    let link = trackedUrl;
    if (campaign.targetUrl && publicBaseUrl && campaign.linkMode !== 'none') {
      shortCode = await createShortLink({ targetUrl: trackedUrl, campaignId: null, contactId: phone });
      link = `${publicBaseUrl}/r/${shortCode}`;
    }
    const { params, urlButtonParam, headerImageId } = buildRecipientMessage({ campaign, contact, link, shortCode });

    await getOrCreateConversation(phone, 'whatsapp', contact.contactName);
    const msgId = crypto.randomUUID();
    const prefix = `[Prueba difusión: ${campaign.templateName}]${headerImageId ? ' [Imagen]' : ''}`;
    const text = params.filter(Boolean).length > 0 ? `${prefix} ${params.join(' | ')}` : prefix;
    await appendMessage(phone, { role: 'admin', content: text, msgId, msgStatus: 'sending', sentBy });

    let error = null;
    let waMsgId = null;
    try {
      waMsgId = await sendWhatsAppTemplate(phone, campaign.templateName, campaign.language, params, { urlButtonParam, headerImageId });
    } catch (err) {
      error = err.response?.data?.error?.error_user_msg ?? err.response?.data?.error?.message ?? err.message;
    }
    await updateMessageStatus(phone, msgId, error ? 'error' : 'sent', waMsgId).catch(() => {});
    results.push({ phone, ok: !error, error });
    await sleep(SEND_THROTTLE_MS);
  }
  return { results };
}
