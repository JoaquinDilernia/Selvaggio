// La Cava mes a mes: cuántas se HICIERON (fecha del evento en el mes y ya
// pasada), cuántas quedan agendadas, y cuántas se RESERVARON en el mes (fecha
// de carga). Pedido del cliente: "más allá de cuántas se reservaron, cuántas
// se hicieron en el mes".
//
// selvaggio_reservas_cava: `fecha` 'YYYY-MM-DD' (día del evento), `createdAt`
// ISO string, `cantidadPersonas`, `total`/`precioPersona` (solo las nuevas).
// Las canceladas se borran de la colección, así que todo lo que está cuenta.

const mesDe = (s) => (typeof s === 'string' && /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : null);

// 'YYYY-MM' de la fecha de carga, en hora Argentina (UTC-3 fijo).
function mesCargaAR(createdAt) {
  const d = createdAt?.toDate ? createdAt.toDate() : createdAt ? new Date(createdAt) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 7);
}

function sumarMeses(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

function importe(r) {
  if (Number(r.total) > 0) return Number(r.total);
  if (Number(r.precioPersona) > 0 && Number(r.cantidadPersonas) > 0) return Number(r.precioPersona) * Number(r.cantidadPersonas);
  return null;
}

/**
 * @param reservas docs de selvaggio_reservas_cava
 * @param hoy 'YYYY-MM-DD' en Argentina (lo de hoy todavía no cuenta como hecho)
 * @param atras meses hacia atrás desde el actual (incluido)
 * @param adelante meses futuros a mostrar
 */
export function resumirCavaMensual(reservas, { hoy, atras = 12, adelante = 3 } = {}) {
  const mesActual = hoy.slice(0, 7);
  const meses = [];
  for (let i = -(atras - 1); i <= adelante; i++) meses.push(sumarMeses(mesActual, i));
  const filas = new Map(meses.map(m => [m, {
    mes: m, realizadas: 0, agendadas: 0, reservadas: 0, personas: 0,
    importe: 0, conImporte: 0, actual: m === mesActual, futuro: m > mesActual,
  }]));

  for (const r of reservas) {
    const mEvento = mesDe(r.fecha);
    const fila = mEvento && filas.get(mEvento);
    if (fila) {
      if (r.fecha < hoy) {
        fila.realizadas++;
        fila.personas += Number(r.cantidadPersonas) || 0;
        const $ = importe(r);
        if ($ != null) { fila.importe += $; fila.conImporte++; }
      } else {
        fila.agendadas++;
      }
    }
    const filaCarga = filas.get(mesCargaAR(r.createdAt));
    if (filaCarga) filaCarga.reservadas++;
  }

  const lista = [...filas.values()];
  const pasados = lista.filter(f => !f.futuro);
  return {
    hoy,
    meses: lista,
    totales: {
      realizadas: pasados.reduce((s, f) => s + f.realizadas, 0),
      reservadas: pasados.reduce((s, f) => s + f.reservadas, 0),
      personas: pasados.reduce((s, f) => s + f.personas, 0),
    },
  };
}

/**
 * Detalle de un mes: las cavas que se hicieron ese mes ('realizadas', por
 * fecha del evento ya pasada), las que faltan ('agendadas') o las que se
 * cargaron ese mes ('reservadas', por fecha de carga).
 * Origen: las reservas de la web no guardan `origen`; las que cargó el bot sí.
 */
export function detalleCavaMes(reservas, mes, tipo, hoy) {
  const [y, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return detalleCavaRango(reservas, { desde: `${mes}-01`, hasta: ultimo }, tipo, hoy);
}

// Día 'YYYY-MM-DD' de la fecha de carga, en hora Argentina.
function diaCargaAR(createdAt) {
  const d = createdAt?.toDate ? createdAt.toDate() : createdAt ? new Date(createdAt) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10);
}

/** Igual que detalleCavaMes pero para un rango de días (Gestión → Analytics). */
export function detalleCavaRango(reservas, { desde, hasta }, tipo, hoy) {
  const dentro = (f) => !!f && f >= desde && f <= hasta;
  const enMes = reservas.filter(r => {
    if (tipo === 'reservadas') return dentro(diaCargaAR(r.createdAt));
    if (!dentro(typeof r.fecha === 'string' ? r.fecha.slice(0, 10) : null)) return false;
    return tipo === 'agendadas' ? r.fecha >= hoy : r.fecha < hoy;
  });
  return enMes
    .map(r => ({
      id: r.id ?? null,
      nombre: r.nombre ?? '',
      fecha: r.fecha ?? null,
      horario: r.horario ?? null,
      personas: Number(r.cantidadPersonas) || 0,
      importe: importe(r),
      origen: r.origen === 'bot' ? 'bot' : 'web',
      telefono: r.telefono ?? null,
      comprobanteUrl: r.comprobanteUrl ?? null,
      cargada: (() => { const d = r.createdAt?.toDate ? r.createdAt.toDate() : r.createdAt ? new Date(r.createdAt) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null; })(),
      contactId: r.contactId ?? null,
      comentarios: r.comentarios ?? '',
    }))
    .sort((a, b) => (tipo === 'reservadas' ? String(a.cargada).localeCompare(String(b.cargada)) : String(a.fecha).localeCompare(String(b.fecha))));
}

/**
 * Le agrega a cada reserva `chatId` si ese teléfono tiene conversación con el
 * bot, y saca el teléfono de la respuesta.
 */
export async function conChatDelBot(db, lista, toWaContactId) {
  const ids = lista.map(r => r.contactId || toWaContactId(r.telefono));
  const refs = [...new Set(ids.filter(Boolean))].map(id => db.collection('bot-selvaggio_conversations').doc(id));
  const existen = new Set(refs.length ? (await db.getAll(...refs)).filter(d => d.exists).map(d => d.id) : []);
  return lista.map((r, i) => ({ ...r, telefono: undefined, chatId: existen.has(ids[i]) ? ids[i] : null }));
}
