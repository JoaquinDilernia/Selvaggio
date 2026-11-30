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
