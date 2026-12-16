// Lógica pura del envío de difusiones por tandas (sin Firestore ni Meta).
//
// Por qué existe: el número de Selvaggio está en el tier de Meta de 250
// conversaciones iniciadas por la empresa cada 24 h. El 15/12 la difusión
// "Aniversario" (935 contactos) se mandó de corrido: Meta aceptó todo pero
// desde el ~310 devolvió 131048 (spam rate limit) y ese bloqueo tumbó también
// las confirmaciones de reserva de la noche. Ahora la difusión se manda en
// tandas que no pasan de `campaignDailyLimit` por 24 h (dejando margen para
// las confirmaciones) y se frena sola si Meta empieza a rechazar por límite.

export const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_DAILY_LIMIT = 200;
export const AUTO_PAUSE_THRESHOLD = 5;

/** Errores de Meta por límite/spam: frenan la campaña y se pueden reintentar más tarde. */
export const RATE_LIMIT_CODES = new Set([
  131048, // Spam rate limit hit
  131056, // Pair rate limit (demasiados mensajes al mismo número)
  130429, // Rate limit hit (throughput)
  80007,  // Rate limit de la cuenta (WABA)
]);

const ERROR_LABELS = {
  131048: 'Meta frenó el envío por spam/límite de mensajes. Se puede reintentar más adelante.',
  131056: 'Demasiados mensajes seguidos al mismo número. Se puede reintentar más adelante.',
  130429: 'Se mandó demasiado rápido (límite de velocidad de Meta). Se puede reintentar.',
  80007: 'La cuenta llegó a su límite de envíos. Se puede reintentar más adelante.',
  131049: 'Meta no lo entregó para cuidar la experiencia del usuario (recibe muchas promos). No reintentar ya.',
  131026: 'Número sin WhatsApp o no se le puede entregar.',
  130472: 'Número en un experimento de Meta: no recibe marketing.',
  130497: 'País restringido para este tipo de mensajes.',
  131047: 'Pasaron más de 24 h desde el último mensaje del cliente.',
  131050: 'El cliente pidió no recibir más mensajes de marketing.',
  132000: 'La cantidad de datos no coincide con la plantilla.',
  132001: 'La plantilla no existe o no está aprobada en ese idioma.',
  132015: 'La plantilla está pausada por baja calidad.',
  132016: 'La plantilla está desactivada por baja calidad.',
  interrupted: 'Se cortó el servidor justo al mandar: no se sabe si salió, no se reintenta para no duplicar.',
};

export function isRateLimitCode(code) {
  return RATE_LIMIT_CODES.has(Number(code));
}

/** Sólo los errores de límite se vuelven a la cola; los demás (número
    inválido, 131049, experimento, país) fallarían igual o molestarían. */
export function isRetryableCode(code) {
  return isRateLimitCode(code);
}

export function describeErrorCode(code) {
  if (code === null || code === undefined || code === '') return 'Sin código de error guardado.';
  return ERROR_LABELS[code] ?? ERROR_LABELS[Number(code)] ?? 'Error de Meta.';
}

/** Código numérico de un error de Meta. Acepta el array `errors` del webhook,
    el objeto `error` de la API, o el texto guardado en msgError
    ("131048 — Spam rate limit hit — ...") / el de la API ("(#131048) ..."). */
export function parseErrorCode(input) {
  if (input === null || input === undefined) return null;
  if (Array.isArray(input)) return parseErrorCode(input[0]);
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  if (typeof input === 'object') return parseErrorCode(input.code ?? null);
  const m = /^\s*(\d{1,7})\b/.exec(String(input)) ?? /\(#(\d{1,7})\)/.exec(String(input));
  return m ? Number(m[1]) : null;
}

/** Texto legible de los errors del webhook (mismo formato que msgError). */
export function formatMetaErrors(errors) {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  return errors.map(e => [e.code, e.title, e.error_data?.details].filter(Boolean).join(' — ')).join(' | ');
}

function toMs(v) {
  if (!v) return null;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v._seconds !== undefined) return v._seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Normaliza el límite diario de la config (vacío/inválido → 200). */
export function normalizeDailyLimit(value) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_DAILY_LIMIT;
}

/**
 * Cupo de difusiones disponible ahora, con ventana móvil de 24 h.
 * @param {object} p
 * @param {Array}  p.sentTimes  sentAt de los envíos de difusión (cualquier campaña)
 * @param {number} p.limit      campaignDailyLimit
 * @param {Date|number} [p.now]
 * @returns {{ used, available, nextFreeAt }} nextFreeAt: cuándo se libera el
 *          próximo lugar si hoy no queda cupo (si no, null).
 */
export function computeQuota({ sentTimes = [], limit, now = Date.now() }) {
  const nowMs = toMs(now);
  const cutoff = nowMs - DAY_MS;
  const inWindow = sentTimes.map(toMs).filter(t => t !== null && t > cutoff && t <= nowMs).sort((a, b) => a - b);
  const max = normalizeDailyLimit(limit);
  const used = inWindow.length;
  const available = Math.max(0, max - used);
  let nextFreeAt = null;
  if (available === 0 && used > 0) {
    // Para que se libere 1 lugar tiene que salir de la ventana el envío número (used - max + 1) más viejo.
    nextFreeAt = new Date(inWindow[used - max] + DAY_MS);
  }
  return { used, available, nextFreeAt };
}

/** En cuántos días sale una difusión de `count` contactos con este límite. */
export function daysNeeded(count, limit) {
  const n = Number(count) || 0;
  if (n <= 0) return 0;
  return Math.ceil(n / normalizeDailyLimit(limit));
}

/** ¿Hay que frenar la campaña? (errores de límite acumulados desde la última reanudación) */
export function shouldAutoPause(rateErrors, threshold = AUTO_PAUSE_THRESHOLD) {
  return Number(rateErrors) >= threshold;
}

/** Estados en los que el worker sigue mandando. */
export const ACTIVE_STATUSES = ['sending', 'waiting_limit'];

/** ¿Le toca al worker procesar esta campaña ahora? */
export function isDue(campaign, now = Date.now()) {
  if (campaign?.status === 'sending') return true;
  if (campaign?.status !== 'waiting_limit') return false;
  const at = toMs(campaign.resumeAt);
  return !at || at <= toMs(now);
}

/** Un envío quedó marcado 'sending' pero el proceso murió antes de anotar el
    resultado: no se reintenta (puede que Meta lo haya mandado). */
export const STALE_SENDING_MS = 10 * 60 * 1000;
export function isStaleSending(send, now = Date.now()) {
  if (send?.status !== 'sending') return false;
  const at = toMs(send.claimedAt ?? send.sentAt);
  return !at || toMs(now) - at > STALE_SENDING_MS;
}

/** Desglose de fallidos por código, de más a menos. */
export function summarizeErrors(sends) {
  const byCode = new Map();
  for (const s of sends ?? []) {
    if (s.status !== 'error') continue;
    const code = s.errorCode ?? null;
    const key = code === null ? 'none' : String(code);
    const row = byCode.get(key) ?? { code, count: 0, label: describeErrorCode(code), retryable: isRetryableCode(code) };
    row.count += 1;
    byCode.set(key, row);
  }
  return [...byCode.values()].sort((a, b) => b.count - a.count);
}

/**
 * Para los envíos viejos (antes de guardar errorCode): busca en la
 * conversación del contacto el mensaje de la difusión y saca el código del
 * msgError que guardó el webhook ("131048 — ..."). Primero por waMsgId; si
 * no, el último "[Difusión: <plantilla>]" con error.
 */
export function findBroadcastErrorCode(messages, { waMsgId = null, templateName }) {
  const list = Array.isArray(messages) ? messages : [];
  if (waMsgId) {
    const byId = list.find(m => m.waMsgId === waMsgId && m.msgError);
    if (byId) return parseErrorCode(byId.msgError);
  }
  const prefix = `[Difusión: ${templateName}]`;
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (typeof m.content === 'string' && m.content.startsWith(prefix) && m.msgError) return parseErrorCode(m.msgError);
  }
  return null;
}

/**
 * Qué envíos con error vuelven a la cola con "Reintentar fallidos por límite".
 * Devuelve también cuántos de ellos Meta había aceptado (tenían waMsgId) para
 * descontarlos de stats.sent: al reintentar se vuelven a contar.
 */
export function planRetry(sends) {
  const retry = (sends ?? []).filter(s => s.status === 'error' && isRetryableCode(s.errorCode));
  return {
    retry,
    acceptedBefore: retry.filter(s => s.waMsgId).length,
  };
}
