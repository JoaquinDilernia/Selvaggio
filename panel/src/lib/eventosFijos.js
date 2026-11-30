// Cálculo de fechas de un evento fijo en el panel (mismo criterio que el server:
// server/src/services/eventosFijos.js), para avisar si no le quedan fechas.

const diaDe = (f) => new Date(`${f}T12:00:00Z`).getUTCDay();
const sumar = (f, n) => {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Hoy en Argentina (YYYY-MM-DD). */
export const hoyAR = (ahora = Date.now()) => new Date(ahora - 3 * 3600e3).toISOString().slice(0, 10);

/** Fechas que generaría la serie desde hoy hasta "hasta" (tope `max`). */
export function fechasSerie({ diaSemana, desde, hasta, excluidas = [] }, hoy, max = 60) {
  const dia = Number(diaSemana);
  if (!Number.isInteger(dia) || dia < 0 || dia > 6) return [];
  const inicio = desde && desde > hoy ? desde : hoy;
  const fuera = new Set(excluidas);
  const out = [];
  for (let f = sumar(inicio, (dia - diaDe(inicio) + 7) % 7); (!hasta || f <= hasta) && out.length < max; f = sumar(f, 7)) {
    if (!fuera.has(f)) out.push(f);
  }
  return out;
}

/** Aviso para mostrar si la serie (activa) ya no genera fechas, o null. */
export function avisoSerie(serie, hoy) {
  if (serie.activo === false || serie.diaSemana === '' || serie.diaSemana == null) return null;
  if (fechasSerie(serie, hoy, 1).length) return null;
  if (serie.hasta && serie.hasta <= hoy) return `Terminó el ${fmt(serie.hasta)}: no aparece en Próximos ni el bot lo ofrece. Cambiá o borrá "Hasta" para que vuelva.`;
  return 'Entre "desde" y "hasta" no cae ningún día de la semana elegido: no va a aparecer en Próximos ni el bot lo va a ofrecer.';
}

const fmt = (f) => `${Number(f.slice(8, 10))}/${Number(f.slice(5, 7))}`;
