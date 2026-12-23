import { getDb } from './firebase.service.js';
import { clientesWebPorTelefono } from './landingClients.service.js';
import { invalidateCustomersCache } from './customer.service.js';

// Lista ÚNICA de clientes: los clientes que carga la web (selvaggio_clientes,
// por email) se copian a los contactos del bot (bot-selvaggio_customers, por
// teléfono). Así Contactos/Clientes, difusiones y la promo de cumpleaños usan
// una sola lista, y quien reservó por la web y escribió por WhatsApp es UNA
// ficha. Solo LEE la colección de la web; escribe en la del bot.
//
// Reglas del merge (nunca pisa lo que cargó el equipo o el bot):
//  - nombre/email: solo si el contacto no tiene
//  - `web`: snapshot de la ficha web (reservas, pedidos, fechas, emails)
//  - cumpleaños: solo si el contacto no tiene uno y la fecha web es creíble
//  - etiqueta 'Cliente web' se agrega una vez

const CUSTOMERS = 'bot-selvaggio_customers';
const TAG_WEB = 'Cliente web';
const INTERVALO_MS = 15 * 60 * 1000;
// La pasada completa relee todos los contactos (miles de lecturas): al
// arrancar, una vez por día y con el botón del panel. Las de cada 15 min leen
// solo los contactos cuya ficha web cambió desde la pasada anterior.
const COMPLETA_MS = 24 * 60 * 60 * 1000;

let ultima = { at: 0, resultado: null };
let enCurso = null;
let ultimaCompleta = 0;
const vistos = new Map(); // teléfono → ficha web ya copiada (serializada)

const fechaCreible = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '')
  && +f.slice(0, 4) >= 1920 && +f.slice(0, 4) <= new Date().getFullYear() - 10;

// Firestore no conserva el orden de las claves de un map: comparar ordenado.
const estable = (o) => JSON.stringify(o, Object.keys(o ?? {}).sort());

function snapshotWeb(c) {
  return {
    ids: c.emails ?? [c.id],
    nombre: c.nombre || null,
    totalReservas: c.totalReservas || 0,
    totalPedidos: c.totalPedidos || 0,
    ultimaReserva: c.ultimaReserva || null,
    ultimoPedido: c.ultimoPedido || null,
    creado: c.creado || null,
    fechaNacimiento: c.fechaNacimiento || null,
  };
}

/** Copia las fichas web a los contactos. `vistos` recuerda lo ya copiado. */
export async function copiarFichas({ db, web, vistos, completa }) {
  const huellas = new Map([...web].map(([tel, c]) => [tel, estable(snapshotWeb(c))]));
  const cambiados = completa ? [...web] : [...web].filter(([tel]) => vistos.get(tel) !== huellas.get(tel));
  if (!cambiados.length) return { creados: 0, actualizados: 0 };

  const col = db.collection(CUSTOMERS);
  const botDocs = completa
    ? (await col.get()).docs
    : (await db.getAll(...cambiados.map(([tel]) => col.doc(tel)))).filter(d => d.exists);
  const bot = new Map(botDocs.map(d => [d.id, d.data()]));

  let creados = 0; let actualizados = 0;
  let batch = db.batch(); let ops = 0;
  const flush = async () => { if (ops) { await batch.commit(); batch = db.batch(); ops = 0; } };

  for (const [tel, c] of cambiados) {
    const actual = bot.get(tel);
    const snap = snapshotWeb(c);
    if (actual?.web && estable(actual.web) === estable(snap)) continue; // sin cambios

    const update = { web: snap, updatedAt: new Date() };
    if (!actual?.contactName && c.nombre) update.contactName = c.nombre;
    if (!actual?.email && c.email) update.email = c.email;
    if (!actual?.cumpleanos && fechaCreible(c.fechaNacimiento)) {
      update.cumpleanos = c.fechaNacimiento.slice(5);
      update.fechaNacimiento = c.fechaNacimiento;
      update.cumpleanosFuente = 'web';
    }
    const tags = actual?.tags ?? [];
    if (!tags.includes(TAG_WEB)) update.tags = [...tags, TAG_WEB];

    if (!actual) {
      Object.assign(update, {
        contactId: tel, channel: 'whatsapp', source: 'web', agentNotes: '',
        firstContactAt: null, lastContactAt: null, createdAt: new Date(),
      });
      creados++;
    } else actualizados++;

    batch.set(db.collection(CUSTOMERS).doc(tel), update, { merge: true });
    if (++ops >= 400) await flush();
  }
  await flush();
  // Recién acá: si algo falló, la próxima pasada lo vuelve a intentar.
  for (const [tel] of cambiados) vistos.set(tel, huellas.get(tel));
  return { creados, actualizados };
}

async function sincronizar({ completa }) {
  completa ||= Date.now() - ultimaCompleta >= COMPLETA_MS;
  const web = await clientesWebPorTelefono();
  const { creados, actualizados } = await copiarFichas({ db: getDb(), web, vistos, completa });
  if (completa) ultimaCompleta = Date.now();
  if (creados || actualizados) invalidateCustomersCache();
  return { clientesWeb: web.size, creados, actualizados, at: new Date().toISOString() };
}

/** Corre la sincronización (una a la vez). `forzar` ignora el intervalo; `completa` relee todos los contactos. */
export async function sincronizarClientesWeb({ forzar = false, completa = false } = {}) {
  if (!forzar && ultima.resultado && Date.now() - ultima.at < INTERVALO_MS) return ultima.resultado;
  if (!enCurso) {
    enCurso = sincronizar({ completa })
      .then(r => { ultima = { at: Date.now(), resultado: r }; console.log('[clientes-sync]', JSON.stringify(r)); return r; })
      .finally(() => { enCurso = null; });
  }
  return enCurso;
}

/** Arranque + cada 15 minutos. */
export function iniciarSyncClientes() {
  setTimeout(() => sincronizarClientesWeb({ forzar: true }).catch(e => console.error('[clientes-sync]', e.message)), 15_000);
  setInterval(() => sincronizarClientesWeb({ forzar: true }).catch(e => console.error('[clientes-sync]', e.message)), INTERVALO_MS).unref();
}
