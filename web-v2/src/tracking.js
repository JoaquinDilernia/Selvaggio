// Medición de la web.
//  - Píxel de Meta (1305201848395692, se inicia en index.html): eventos según el
//    pedido de pauta (Mora, 21/12/2026). Las ventas/reservas salen SOLO cuando el
//    servidor confirma, con eventID fijo para que la API de Conversiones deduplique.
//  - Analítica propia (selvaggio_analytics_eventos → Analytics/Stats del panel):
//    los mismos eventos que tenía la web vieja.
// Nada de esto puede romper la web: todo es "disparar y olvidar".
import { API_URL } from './api.js';

const PIXEL_ID = '1305201848395692';

const fbq = (...args) => {
  try { if (typeof window !== 'undefined' && window.fbq) window.fbq(...args); } catch { /* sin píxel */ }
};
const nuevoId = () => `${Date.now()}_${Math.random().toString(36).slice(2)}`;
const meta = (ev, params, eventID) => fbq('track', ev, params, { eventID: eventID || nuevoId() });
const metaCustom = (ev, params, eventID) => fbq('trackCustom', ev, params, { eventID: eventID || nuevoId() });
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

// Advanced Matching manual: los datos del cliente van en un nuevo fbq('init')
// antes del evento de conversión (el píxel los normaliza y hashea).
function telefonoE164(tel) {
  let t = String(tel || '').replace(/\D/g, '');
  if (!t) return '';
  if (t.startsWith('54')) return t;
  if (t.startsWith('0')) t = t.slice(1);
  return '54' + t;
}
function identificar(d = {}) {
  fbq('init', PIXEL_ID, {
    ...(d.email && { em: String(d.email).toLowerCase().trim() }),
    ...(d.telefono && { ph: telefonoE164(d.telefono) }),
    ...(d.nombre && { fn: String(d.nombre).toLowerCase().trim() }),
    ...(d.apellido && { ln: String(d.apellido).toLowerCase().trim() }),
    country: 'ar',
  });
}

// ── Analítica propia (panel) ─────────────────────────────────────────────

const SESION = 'selvaggio_session_id'; // misma clave que la web vieja
function sesionId() {
  try {
    let id = localStorage.getItem(SESION);
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(SESION, id);
    }
    return id;
  } catch { return null; }
}

export function evento(tipo, categoria, valor = null) {
  try {
    const body = JSON.stringify({ tipo, categoria, valor, sessionId: sesionId(), pagina: window.location.pathname });
    const url = `${API_URL}/api/public/analytics`;
    // sendBeacon sobrevive a que el visitante se vaya de la página.
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return;
    fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(() => {});
  } catch { /* nunca interrumpe */ }
}

// Sesión de navegación (se borra al cerrar la pestaña): para los eventos "una vez por sesión".
function sesionPestana() {
  try {
    let id = sessionStorage.getItem('selvaggio_sesion');
    if (!id) { id = nuevoId(); sessionStorage.setItem('selvaggio_sesion', id); }
    return id;
  } catch { return null; }
}
function unaVezPorSesion(clave) {
  try {
    if (sessionStorage.getItem('mp_' + clave)) return false;
    sessionStorage.setItem('mp_' + clave, '1');
    return true;
  } catch { return true; }
}

/** Nombre, apellido, email y WhatsApp completos (para Lead / InteresEvento). */
export function datosCompletos(d = {}) {
  return !!(String(d.nombre || '').trim() && String(d.apellido || '').trim()
    && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())
    && String(d.telefono || '').replace(/\D/g, '').length >= 8);
}

// ── Páginas ──────────────────────────────────────────────────────────────

// /reserva-cava y /reserva-mesas abren el formulario: su page_view lo cuenta verReserva().
const CATEGORIA_RUTA = { '/': 'home', '/take-away': 'takeaway' };

/** En cada cambio de ruta (SPA). El primer PageView lo manda index.html. */
export function pagina(pathname, primera) {
  const cat = CATEGORIA_RUTA[pathname];
  if (cat) evento('page_view', cat);
  if (!primera) fbq('track', 'PageView');
}

// ── Reservas: mesa / evento de la agenda (autoservicio) / La Cava ─────────

/** Toque en "Reservar mesa" / "Reservar La Cava" de la home (solo panel). */
export function clickReservar(tipo) {
  if (tipo === 'mesa') evento('click_reservar_mesa', 'mesa');
  else if (tipo === 'cava') evento('click_reservar_cava', 'cava');
}

/** Se ve el formulario de mesa o de La Cava (solo panel: antes eran páginas). */
export function verReserva(tipo) {
  if (tipo !== 'mesa' && tipo !== 'cava') return;
  evento('page_view', tipo);
  evento('view_content', tipo);
}

/** Primer campo del formulario (solo panel). */
export function inicioReserva(tipo) {
  if (tipo === 'mesa' || tipo === 'cava') evento('checkout_iniciado', tipo);
}

/** Se abre "Ver evento y reservar" de un evento de la agenda. */
export function verEvento(nombreEvento) {
  meta('ViewContent', { content_name: nombreEvento, content_category: 'autoservicio' });
}

/** Precio por persona de un evento de la agenda (0 si es entrada libre o no tiene). */
export function precioEvento(e) {
  if (!e || e.esPago !== true || /%/.test(String(e.precio ?? ''))) return 0;
  return num(String(e.precio ?? '').replace(/\D/g, ''));
}

/**
 * Reserva confirmada por el servidor.
 * @param {'mesa'|'cava'|'evento'} tipo
 * @param {{ id, personas, fecha, datos, evento?, sena? }} r
 */
/**
 * La Cava: completó nombre, apellido, email, WhatsApp, personas y eligió fecha.
 * No espera al envío. Una vez por sesión.
 */
export function leadCava({ personas, fecha, datos }) {
  if (!unaVezPorSesion('cava_lead')) return;
  identificar(datos);
  meta('Lead', { content_category: 'cava', personas, fecha }, `cava_lead_${sesionPestana()}`);
}

/** Evento con seña: completó los datos, personas y eligió el evento. Una vez por sesión. */
export function interesEvento({ evento: ev, personas, datos }) {
  if (!unaVezPorSesion('evento_interes')) return;
  identificar(datos);
  metaCustom('InteresEvento', {
    content_name: ev?.titulo || '', personas,
    value: precioEvento(ev) * personas, currency: 'ARS', content_category: 'autoservicio',
  }, `evento_interes_${sesionPestana()}`);
}

export function reservaHecha(tipo, { id, personas, fecha, datos, evento: ev, sena }) {
  identificar(datos);
  if (tipo === 'mesa') {
    evento('conversion', 'mesa');
    metaCustom('ReservaMesa', { personas, fecha, content_category: 'autoservicio' }, `mesa_${id}`);
  } else if (tipo === 'evento') {
    metaCustom('ReservaEvento', {
      content_name: ev?.titulo || '', personas,
      value: precioEvento(ev) * personas, currency: 'ARS', content_category: 'autoservicio',
    }, `evento_${id}`);
  } else if (tipo === 'cava') {
    evento('conversion', 'cava');
    // El Lead sale al completar los datos (leadCava). Si confirmó antes de que saliera, sale ahora (una vez por sesión).
    leadCava({ personas, fecha, datos });
    meta('Schedule', { content_category: 'cava', personas, fecha, value: num(sena), currency: 'ARS' }, `cava_reserva_${id}`);
  }
}

// ── Take away ────────────────────────────────────────────────────────────

/** Entrada a la página de take away (solo panel). */
export function verTakeAway() {
  evento('view_content', 'takeaway');
}

/** Elige "Para 2" / "Para 4" de una picada. */
export function verPicada({ id, nombre, precio }) {
  meta('ViewContent', {
    content_ids: [String(id)], content_type: 'product', content_name: nombre,
    value: num(precio), currency: 'ARS', content_category: 'takeaway',
  });
}

/** Un producto entra al carrito (+, picada armada, o cada producto de "Te la armamos"). */
export function agregarAlCarrito({ id, nombre, precio }) {
  evento('add_to_cart', 'takeaway', precio ?? null);
  meta('AddToCart', {
    content_ids: [String(id)], content_type: 'product', content_name: nombre,
    value: num(precio), currency: 'ARS', content_category: 'takeaway',
  });
}

/** Toca "Confirmar pedido" en el carrito. lineas: [{ id, cantidad }]. */
export function confirmarCarrito(lineas, totalCarrito) {
  evento('checkout_iniciado', 'takeaway');
  meta('InitiateCheckout', {
    content_ids: lineas.map((l) => String(l.id)),
    num_items: lineas.reduce((s, l) => s + (l.cantidad || 1), 0),
    value: num(totalCarrito), currency: 'ARS', content_category: 'takeaway',
  });
}

/** El servidor confirmó el pedido y devolvió el número. */
export function pedidoHecho({ numeroPedido, total, lineas }, datos) {
  evento('conversion', 'takeaway', total ?? null);
  identificar(datos);
  meta('Purchase', {
    content_ids: lineas.map((l) => String(l.id)),
    contents: lineas.map((l) => ({ id: String(l.id), quantity: l.cantidad || 1 })),
    content_type: 'product',
    num_items: lineas.reduce((s, l) => s + (l.cantidad || 1), 0),
    value: num(total), currency: 'ARS', content_category: 'takeaway',
  }, `pedido_${numeroPedido}`);
}

// ── WhatsApp ─────────────────────────────────────────────────────────────

const ES_WHATSAPP = /^https?:\/\/(wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)\//i;

// Sección del botón: take away, La Cava, "Tu evento a medida" o autoservicio (el resto).
function seccionDe(el) {
  const marcada = el.closest('[data-medir]');
  if (marcada) return marcada.getAttribute('data-medir');
  if (window.location.pathname.startsWith('/take-away')) return 'takeaway';
  if (el.closest('#takeaway, #tk-modal')) return 'takeaway';
  if (el.closest('#presu-modal')) return 'evento_medida';
  if (el.closest('#cava')) return 'cava';
  return 'autoservicio';
}

/** Escucha todos los links a WhatsApp de la web (también los del diseño generado). */
export function escucharWhatsApp() {
  const alClick = (e) => {
    const a = e.target?.closest?.('a[href]');
    if (!a || !ES_WHATSAPP.test(a.href)) return;
    // Texto principal del botón (algunos tienen título + bajada + flecha en spans).
    const texto = a.getAttribute('aria-label') || a.querySelector('.t')?.textContent || (a.innerText || a.textContent || '').split('\n')[0];
    const boton = texto.replace(/[→↗]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    metaCustom('WhatsAppClick', { content_category: seccionDe(a), boton });
  };
  document.addEventListener('click', alClick, true);
  return () => document.removeEventListener('click', alClick, true);
}
