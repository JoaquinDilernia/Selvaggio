import { CC, MEDIOS, faltan } from './calc';

// Exporta a un .xlsx de verdad (montos como números, fechas como fechas).
// SheetJS se carga solo al exportar para no engordar el panel.

const fecha = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`) : null);
const fechaHora = (iso) => (iso ? new Date(iso) : null);

export function filasGastos(gastos, idx) {
  return gastos.map((g) => {
    const falta = faltan(g);
    return {
      Fecha: fecha(g.fecha),
      Proveedor: g.proveedor,
      Rubro: idx.rubroDe[g.tipo] || '',
      'Tipo de gasto': g.tipo,
      Monto: g.monto || 0,
      'Forma de pago': g.pago,
      'Estado de pago': g.pago === CC ? (g.pagado ? (g.fechaPago ? 'Pagado' : 'Pagado (histórico)') : 'Pendiente') : '',
      Vence: fecha(g.vence),
      'Fecha de pago': fecha(g.fechaPago),
      'Se pagó con': g.pagoForma || '',
      Descripción: g.desc,
      'Estado de carga': falta.length ? 'INCOMPLETO' : 'Completo',
      Falta: falta.join(', '),
      'Cargado por': g.por,
      'Cargado el': g.importado ? null : fechaHora(g.creadoEn),
      'Editado por': g.editPor || '',
      'Editado el': fechaHora(g.editEn),
      'Pagado por': g.pagoPor || '',
      Comprobante: g.comprobante?.url || '',
      'Proveedor (original)': g.original?.proveedor ?? '',
      'Tipo de gasto (original)': g.original?.tipo ?? '',
      'Monto (original)': g.original?.monto ?? '',
      'Forma de pago (original)': g.original?.pago ?? '',
      'Hoja origen': g.original?.hoja ?? '',
      'Fila origen': g.original?.fila ?? '',
    };
  });
}

export function filasIngresos(cierres) {
  return cierres.map((c) => ({
    Fecha: fecha(c.fecha),
    ...Object.fromEntries(MEDIOS.map(([k, label]) => [label, c[k] || 0])),
    Total: c.total || 0,
    'Cubiertos / tickets': c.cubiertos ?? '',
    'Ticket promedio': c.cubiertos ? Math.round((c.total / c.cubiertos) * 100) / 100 : '',
    Observaciones: c.obs,
    'Cargado por': c.por,
    'Cargado el': c.importado ? null : fechaHora(c.creadoEn),
    'Editado por': c.editPor || '',
    'Editado el': fechaHora(c.editEn),
    Comprobante: c.comprobante?.url || '',
  }));
}

function hoja(XLSX, filas, anchos) {
  const ws = XLSX.utils.json_to_sheet(filas, { cellDates: true, dateNF: 'dd/mm/yyyy' });
  const cols = Object.keys(filas[0] ?? {});
  ws['!cols'] = cols.map((c) => ({ wch: anchos[c] ?? Math.max(12, c.length + 2) }));
  // Formato de celdas: plata con 2 decimales, fechas dd/mm/aaaa.
  const rango = XLSX.utils.decode_range(ws['!ref'] ?? 'A1');
  for (let C = rango.s.c; C <= rango.e.c; C++) {
    const titulo = cols[C];
    const esPlata = /Monto|Total|Efectivo|Tarjeta|QR|Transferencia|Ticket promedio/.test(titulo) && titulo !== 'Monto (original)';
    const esFechaHora = / el$/.test(titulo);
    for (let R = 1; R <= rango.e.r; R++) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (!cell) continue;
      if (cell.t === 'n' && esPlata) cell.z = '#,##0.00';
      if (cell.t === 'd') cell.z = esFechaHora ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy';
    }
  }
  return ws;
}

export async function exportarExcel({ gastos, cierres, idx, nombre }) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const fg = filasGastos(gastos, idx);
  XLSX.utils.book_append_sheet(wb, hoja(XLSX, fg.length ? fg : [{ Fecha: null }], { Descripción: 50, Proveedor: 24, Comprobante: 30 }), 'Gastos');
  if (cierres) {
    const fi = filasIngresos(cierres);
    XLSX.utils.book_append_sheet(wb, hoja(XLSX, fi.length ? fi : [{ Fecha: null }], { Observaciones: 40, Comprobante: 30 }), 'Ingresos');
  }
  XLSX.writeFile(wb, nombre, { compression: true });
}
