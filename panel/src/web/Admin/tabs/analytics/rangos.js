export const RANGOS = [
  { id: 'hoy', label: 'Hoy', dias: 1 },
  { id: '7d', label: 'Últimos 7 días', dias: 7 },
  { id: '30d', label: 'Últimos 30 días', dias: 30 },
];

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Últimos 13 meses (el actual primero) como { id: 'YYYY-MM', label, desde, hasta }. */
export function mesesElegibles(hoy) {
  const [y, m] = hoy.split('-').map(Number);
  const lista = [];
  for (let i = 0; i < 13; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const yy = d.getUTCFullYear();
    const mm = d.getUTCMonth() + 1;
    const id = `${yy}-${String(mm).padStart(2, '0')}`;
    const ultimo = new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
    lista.push({ id, label: `${MESES[mm - 1]} ${yy}`, desde: `${id}-01`, hasta: ultimo > hoy ? hoy : ultimo });
  }
  return lista;
}

/** Fecha completa y razonable (el input date manda años a medio tipear: 0002, 0020…). */
export const fechaValida = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && v >= '2020-01-01';
