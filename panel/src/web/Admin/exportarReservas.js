// Descarga a Excel (.xlsx) lo que se ve en Reservas: mesas, Cava o invitaciones.
// SheetJS se carga solo al exportar (mismo paquete que Finanzas).

const dia = (s) => (s ? new Date(`${String(s).slice(0, 10)}T12:00:00`) : null);
const momento = (v) => {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate(); // Timestamp de Firestore
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? '' : Number(v));
const siNo = (b) => (b ? 'Sí' : 'No');

// Orden cronológico por el día de la reserva (las viejas primero).
const porFecha = (arr, campo) => [...arr].sort((a, b) => String(a[campo] || '').localeCompare(String(b[campo] || '')));

export function filasInvitaciones(lista) {
  return porFecha(lista, 'dia').map((i) => ({
    Día: dia(i.dia),
    Horario: i.horario || '',
    Nombre: i.nombreCompleto || '',
    Tipo: i.tipo || '',
    Categoría: i.categoria || '',
    Redes: i.redesSociales || '',
    Personas: num(i.cantidadPersonas),
    'Invitado por': i.invitadoPor || '',
    Plan: i.planCanje || '',
    'Contenido acordado': i.contenidoAcordado || '',
    Archivada: siNo(i.archivada),
    Creada: momento(i.createdAt),
  }));
}

export function filasCava(lista) {
  return porFecha(lista, 'fecha').map((r) => ({
    Fecha: dia(r.fecha),
    Horario: r.horario || '',
    Nombre: r.nombre || '',
    Teléfono: r.telefono || '',
    Email: r.email || '',
    Personas: num(r.cantidadPersonas),
    Seña: num(r.seña ?? r.sena),
    'Seña pendiente': siNo(r.senaPendiente),
    'Trae torta': siNo(r.traeTorta),
    Comprobante: r.comprobanteUrl || '',
    Origen: r.origen === 'bot' ? 'WhatsApp (bot)' : 'Web',
    Archivada: siNo(r.archivada),
    Creada: momento(r.createdAt),
  }));
}

export function filasMesas(lista, esDelBot) {
  return porFecha(lista, 'fecha').map((r) => ({
    Fecha: dia(r.fecha),
    Horario: r.horario || '',
    Nombre: [r.nombre, r.apellido].filter(Boolean).join(' '),
    Teléfono: r.telefono || '',
    Email: r.email || '',
    Personas: num(r.cantidadPersonas),
    Ubicación: r.preferencia || '',
    Restricciones: r.restricciones || '',
    Comentarios: r.comentarios || '',
    Origen: esDelBot(r) ? 'WhatsApp (bot)' : 'Web',
    Archivada: siNo(r.archivada),
    Creada: momento(r.createdAt),
  }));
}

const FECHAS = new Set(['Día', 'Fecha']);

export async function descargarExcel(filas, hoja, nombreArchivo) {
  const XLSX = await import('xlsx');
  const cols = filas.length ? Object.keys(filas[0]) : ['Sin datos'];
  const ws = XLSX.utils.json_to_sheet(filas.length ? filas : [{ 'Sin datos': '' }], { cellDates: true, dateNF: 'dd/mm/yyyy' });
  // "Creada" con hora; el resto de fechas solo día.
  const range = XLSX.utils.decode_range(ws['!ref']);
  cols.forEach((c, ci) => {
    if (!FECHAS.has(c) && c !== 'Creada') return;
    for (let r = 1; r <= range.e.r; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: ci })];
      if (cell && cell.t === 'd') cell.z = c === 'Creada' ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy';
    }
  });
  ws['!cols'] = cols.map((c) => ({ wch: Math.min(40, Math.max(12, c.length + 2, ...filas.map((f) => String(f[c] ?? '').length > 60 ? 40 : String(f[c] ?? '').length + 2))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, hoja);
  XLSX.writeFile(wb, nombreArchivo, { compression: true });
}
