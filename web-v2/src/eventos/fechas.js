// Fechas de la agenda ("2026-12-10", "21:00") en el formato de la web, sin pasar
// por zonas horarias (Date local con año/mes/día).
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const deIso = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoyIso = () => iso(new Date());

/** { dia: 'jue', num: 10, mes: 'dic' } para la ficha de fecha. */
export function partesFecha(s) {
  const d = deIso(s);
  return { dia: DIAS[d.getDay()].slice(0, 3), num: d.getDate(), mes: MESES[d.getMonth()].slice(0, 3) };
}

/** "Jueves 10 de diciembre" */
export function fechaLarga(s) {
  const d = deIso(s);
  const t = `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "21:00" → "21", "00:00" → "00", "20:30" → "20:30"
const hs = (h) => (/^\d{1,2}:00$/.test(h) ? h.split(':')[0].padStart(2, '0') : h);

/** "21 a 00 hs", "20:30 hs" o "" */
export function rangoHora(ini, fin) {
  if (!ini) return '';
  return fin ? `${hs(ini)} a ${hs(fin)} hs` : `${hs(ini)} hs`;
}

/**
 * Agrupa la agenda por evento: los fijos (todos los jueves, etc.) salen una
 * sola vez con todas sus fechas. Solo fechas de hoy en adelante, ordenado por
 * la próxima fecha.
 */
export function agruparEventos(eventos, hoy = hoyIso()) {
  const grupos = new Map();
  for (const e of eventos ?? []) {
    if (!e?.fecha || e.fecha < hoy) continue;
    const clave = String(e.titulo ?? '').trim().toLowerCase() || e.id;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(e);
  }
  return [...grupos.values()]
    .map((fechas) => {
      fechas.sort((a, b) => (a.fecha + (a.horaInicio ?? '')).localeCompare(b.fecha + (b.horaInicio ?? '')));
      return { ...fechas[0], fechas };
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}
