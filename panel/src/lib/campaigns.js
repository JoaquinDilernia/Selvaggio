// Helpers de la pantalla Difusiones (puros, para poder testearlos).

// Espejo (sólo para la UI) de server/src/services/templateVars.js — la
// resolución real por contacto la hace el backend al enviar.
export const TEMPLATE_VARS = [
  { key: 'nombre', label: 'Nombre completo', sample: 'Juan Pérez' },
  { key: 'primer_nombre', label: 'Primer nombre', sample: 'Juan' },
  { key: 'link', label: 'Link de la promo', sample: 'https://selvaggio.com.ar' },
];

const SAMPLES = Object.fromEntries(TEMPLATE_VARS.map(v => [v.key, v.sample]));

export function slugTemplateName(name, date = new Date()) {
  const base = (name ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'difusion';
  const mmdd = `${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  return `${base}_${mmdd}`;
}

export function renderPreview(text, contactName = null) {
  const full = contactName?.trim() || null;
  const values = { ...SAMPLES };
  if (full) {
    values.nombre = full;
    values.primer_nombre = full.split(/\s+/)[0];
  }
  return (text ?? '').replace(/\{\{\s*([^}]*?)\s*\}\}/g, (m, raw) => values[raw.toLowerCase()] ?? m);
}

// ─── Costo ──────────────────────────────────────────────────────────────────

// Meta cobra por plantilla entregada según categoría. Es una estimación:
// asume que se entregan todos los mensajes del segmento.
export function estimateCost({ count, category, pricing }) {
  const rate = category === 'UTILITY' ? pricing?.utility : pricing?.marketing;
  if (rate === null || rate === undefined || rate === '' || isNaN(Number(rate))) return { missingRate: true };
  const usd = Number(count ?? 0) * Number(rate);
  const arsRate = pricing?.arsRate;
  const ars = arsRate === null || arsRate === undefined || arsRate === '' || isNaN(Number(arsRate)) ? null : usd * Number(arsRate);
  return { rate: Number(rate), usd, ars };
}

export function formatUsd(n) {
  const digits = Math.abs(n) < 1 && n !== 0 ? 4 : 2;
  return `USD ${Number(n).toFixed(digits).replace('.', ',')}`;
}

export function formatArs(n) {
  return `$ ${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

// ─── Tandas ─────────────────────────────────────────────────────────────────

export const STATUS_LABEL = {
  pending_template: 'Esperando aprobación',
  template_rejected: 'Plantilla rechazada',
  draft: 'Borrador',
  sending: 'Enviando…',
  waiting_limit: 'Esperando cupo',
  paused_meta: 'Pausada por Meta',
  paused: 'Pausada',
  sent: 'Enviada',
};

export const IN_PROGRESS = new Set(['sending', 'waiting_limit', 'paused', 'paused_meta']);

function toDate(ts) {
  if (!ts) return null;
  if (ts._seconds !== undefined) return new Date(ts._seconds * 1000);
  if (ts.seconds !== undefined) return new Date(ts.seconds * 1000);
  const d = new Date(ts);
  return isNaN(d) ? null : d;
}

/** "a las 21:30" si es hoy, "mañana a las 21:30" o "el 18/12 a las 21:30". */
export function formatNextAt(ts, now = new Date()) {
  const d = toDate(ts);
  if (!d) return null;
  const hhmm = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
  const day = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  if (day(d) === day(now)) return `a las ${hhmm}`;
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  if (day(d) === day(tomorrow)) return `mañana a las ${hhmm}`;
  return `el ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} a las ${hhmm}`;
}

/** Enviados (procesados) y total. Las campañas viejas no tienen stats.queued. */
export function campaignProgress(campaign) {
  const total = campaign?.stats?.total ?? 0;
  const queued = Math.max(0, campaign?.stats?.queued ?? 0);
  return { total, done: Math.max(0, total - queued), queued };
}

/** "Enviados 200 de 935 — siguiente tanda a las 21:30" (o null si no corresponde). */
export function progressText(campaign, now = new Date()) {
  if (!campaign || !IN_PROGRESS.has(campaign.status)) return null;
  const { total, done } = campaignProgress(campaign);
  let text = `Enviados ${done} de ${total}`;
  if (campaign.status === 'waiting_limit') {
    const next = formatNextAt(campaign.resumeAt, now);
    text += next ? ` — siguiente tanda ${next}` : ' — esperando que se libere cupo';
  }
  if (campaign.status === 'sending') text += ' — mandando esta tanda…';
  if (campaign.status === 'paused_meta') text += ' — frenada por Meta';
  if (campaign.status === 'paused') text += ' — pausada';
  return text;
}

/** Aviso del formulario cuando el segmento no entra en un día. */
export function daysWarning(count, dailyLimit) {
  const limit = Number(dailyLimit) > 0 ? Number(dailyLimit) : 200;
  const n = Number(count) || 0;
  if (n <= limit) return null;
  const days = Math.ceil(n / limit);
  return `Se va a mandar en ${days} días (${limit} por día) para no pasar el límite de Meta.`;
}
