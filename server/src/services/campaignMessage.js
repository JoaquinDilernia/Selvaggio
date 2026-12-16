import { toMetaBody, resolveVars } from './templateVars.js';
import { toWaContactId } from './phone.js';

// Lógica pura de difusiones (validación del composer, armado del mensaje por
// destinatario y filtros del segmento) separada de campaign.service.js para
// poder testearla sin Firestore ni Meta. Portado de BOT-ALTORANCHO/BOT-ENTRENO
// sin la parte de Tienda Nube.

const LINK_MODES = new Set(['button', 'text', 'none']);
const IMAGE_MAX_AGE_DAYS = 29; // el media id de Meta vence a los 30 días

function badRequest(message) {
  const e = new Error(message);
  e.status = 400;
  return e;
}

export function validateComposer({ templateName, bodyText, linkMode, buttonText, targetUrl, publicBaseUrl }) {
  if (!/^[a-z0-9_]{1,512}$/.test(templateName ?? '')) {
    throw badRequest('El nombre técnico de la plantilla sólo puede tener minúsculas, números y _');
  }
  if (!LINK_MODES.has(linkMode)) throw badRequest('Modo de link inválido');
  const { body, order } = toMetaBody(bodyText);
  const usesLink = order.includes('link');
  if (linkMode === 'text' && !usesLink) {
    throw badRequest('Con el link "En el texto" tenés que insertar {{link}} en el mensaje');
  }
  if (linkMode !== 'text' && usesLink) {
    throw badRequest('Sacá {{link}} del texto, o elegí mostrar el link "En el texto"');
  }
  if (linkMode !== 'none' && !/^https?:\/\/\S+$/i.test(targetUrl?.trim() ?? '')) {
    throw badRequest('Cargá la URL destino del link (https://…)');
  }
  if (linkMode === 'button') {
    if (!publicBaseUrl) throw badRequest('El botón necesita PUBLIC_BASE_URL configurada en el servidor');
    const len = buttonText?.trim().length ?? 0;
    if (len < 1 || len > 25) throw badRequest('El texto del botón tiene que tener entre 1 y 25 caracteres');
  }
  return { body, order };
}

/** Comportamiento original de campaign.service.js para las campañas creadas
    con una plantilla existente y parámetros escritos a mano. */
export function legacyInterpolate(template, contact, link) {
  return (template ?? '')
    .replace(/\{\{\s*nombre\s*\}\}/gi, contact.contactName || 'Cliente')
    .replace(/\{\{\s*link\s*\}\}/gi, link ?? '');
}

export function buildRecipientMessage({ campaign, contact, link, shortCode }) {
  const params = Array.isArray(campaign.varOrder)
    ? resolveVars(campaign.varOrder, contact, link)
    : (campaign.paramsTemplate ?? []).map(tpl => legacyInterpolate(tpl, contact, link));
  return {
    params,
    urlButtonParam: campaign.linkMode === 'button' ? shortCode : null,
    headerImageId: campaign.headerImage?.mediaId ?? null,
  };
}

export function isImageExpired(uploadedAt, now = new Date()) {
  if (!uploadedAt) return true;
  const d = typeof uploadedAt.toDate === 'function' ? uploadedAt.toDate()
    : uploadedAt._seconds ? new Date(uploadedAt._seconds * 1000) : new Date(uploadedAt);
  return now.getTime() - d.getTime() > IMAGE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

export function assertSendable(campaign, { publicBaseUrl, now = new Date() }) {
  if (campaign.templateHasImage) {
    if (!campaign.headerImage?.mediaId) throw badRequest('Esta plantilla lleva imagen: subila antes de enviar');
    if (isImageExpired(campaign.headerImage.uploadedAt, now)) {
      throw badRequest('La imagen venció en Meta (más de 29 días). Volvé a subir la imagen.');
    }
  }
  if (campaign.linkMode === 'button' && !publicBaseUrl) {
    throw badRequest('El botón necesita PUBLIC_BASE_URL configurada en el servidor');
  }
  if ((campaign.linkMode === 'button' || campaign.linkMode === 'text') && !campaign.targetUrl?.trim()) {
    throw badRequest('Esta plantilla lleva link: cargá la URL destino');
  }
}

const MAX_TEST_PHONES = 10;

/** Números para "Enviar prueba": texto libre (coma, punto y coma o uno por
    línea) o array. Se canonicalizan igual que el resto del sistema para que
    la prueba caiga en el mismo chat que usa el webhook. */
export function parseTestPhones(input) {
  const raw = Array.isArray(input) ? input : String(input ?? '').split(/[,;\n]+/);
  const phones = [];
  for (const item of raw) {
    const text = String(item).trim();
    if (!text) continue;
    const id = toWaContactId(text);
    if (!id || !/^\d{10,15}$/.test(id)) throw badRequest(`Número inválido: ${text}`);
    if (!phones.includes(id)) phones.push(id);
  }
  if (phones.length === 0) throw badRequest('Cargá al menos un número de prueba');
  if (phones.length > MAX_TEST_PHONES) throw badRequest(`Máximo ${MAX_TEST_PHONES} números por prueba`);
  return phones;
}

/** La misma persona puede tener dos fichas con el teléfono escrito distinto
    (con y sin el 9): sin unirlas, la difusión le llega dos veces. Se queda la
    ficha canónica (la del chat) o la primera, con el id canónico. */
export function mergeContactsByPhone(contacts) {
  const groups = new Map();
  for (const c of contacts ?? []) {
    const key = c.channel === 'instagram' ? `ig:${c.contactId}` : (toWaContactId(c.contactId) ?? c.contactId);
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const merged = [];
  for (const [key, list] of groups) {
    const canonical = list.find(c => c.contactId === key) ?? list[0];
    merged.push({
      ...canonical,
      contactId: key.startsWith('ig:') ? canonical.contactId : key,
      contactName: canonical.contactName ?? list.find(c => c.contactName)?.contactName ?? null,
    });
  }
  return merged;
}

/** Saca del segmento a los ids de `excludeIds` (quienes escribieron hace
    poco, o ya recibieron una difusión). Se compara por teléfono canónico: la
    ficha y el chat pueden tener el número escrito distinto. */
export function excludeRecentChats(contacts, excludeIds) {
  if (!excludeIds || excludeIds.size === 0) return contacts;
  const canon = new Set([...excludeIds].map(id => toWaContactId(id) ?? id));
  return contacts.filter(c => {
    if (excludeIds.has(c.contactId)) return false;
    if (c.channel === 'instagram') return true;
    return !canon.has(toWaContactId(c.contactId) ?? c.contactId);
  });
}

/** Elige `n` contactos al azar (Fisher-Yates sobre una copia). Sin `n` o con
    n >= total devuelve la lista entera. `random` es inyectable para tests. */
export function pickRandom(contacts, n, random = Math.random) {
  const limit = Math.floor(Number(n));
  if (!limit || limit <= 0 || limit >= contacts.length) return contacts;
  const copy = [...contacts];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, limit);
}

// ─── UTM ───────────────────────────────────────────────────────────────────

export function slugCampaign(name) {
  return (name ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'difusion';
}

/** Marca el link para que Analytics muestre lo que entró por la difusión.
    Si la URL ya trae algún utm_* se respeta tal cual (armados a mano). */
export function addUtm(url, { campaignSlug, content = null }) {
  if (!url) return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  if ([...u.searchParams.keys()].some(k => k.toLowerCase().startsWith('utm_'))) return url;
  u.searchParams.set('utm_source', 'whatsapp');
  u.searchParams.set('utm_medium', 'difusion');
  u.searchParams.set('utm_campaign', campaignSlug);
  if (content) u.searchParams.set('utm_content', content);
  return u.toString();
}
