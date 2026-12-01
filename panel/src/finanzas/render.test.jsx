import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { indices } from './calc.js';
import { filtrosVacios } from './filtros.js';
import Carga from './Carga.jsx';
import Resumen from './Resumen.jsx';
import Comparativos from './Comparativos.jsx';
import Proveedores from './Proveedores.jsx';
import Movimientos from './Movimientos.jsx';
import { EditarCierre, EditarGasto } from './Dialogos.jsx';

// Smoke test: cada solapa renderiza con gastos e ingresos sin romper.
const idx = indices({
  rubros: [
    { nombre: 'Mercadería', tipos: ['Quesos'] },
    { nombre: 'Bebidas', tipos: ['Vinos'] },
    { nombre: 'Gastos fijos', tipos: ['Sueldos'] },
  ],
  proveedores: [{ nombre: 'Wapi', tipo: 'Quesos' }, { nombre: 'Cabeza', tipo: 'Vinos' }],
});
const gastos = [
  { id: 'a', fecha: '2026-11-03', proveedor: 'Wapi', tipo: 'Quesos', monto: 150000.5, pago: 'Efectivo', desc: 'brie', por: 'Ana', porId: 'u1', creadoEn: '2026-11-03T15:00:00Z' },
  { id: 'b', fecha: '2026-10-03', proveedor: 'Cabeza', tipo: 'Vinos', monto: 90000, pago: 'Cuenta corriente', pagado: false, vence: '2026-10-18', por: 'Importado (base histórica)', importado: true, original: { proveedor: 'CABEZA', tipo: 'VINO', monto: 90000, pago: 'CC', hoja: 'OCTUBRE', fila: 4 } },
  { id: 'c', fecha: '2026-12-01', proveedor: '', tipo: '', monto: 0, pago: '', por: 'Ana', porId: 'u1' },
];
const cierres = [
  { id: '2026-11-03', fecha: '2026-11-03', efectivo: 300000, tarjeta: 500000, qr: 0, transferencia: 0, total: 800000, cubiertos: 20, obs: 'lluvia', por: 'Ana', porId: 'u1', creadoEn: '2026-11-04T01:00:00Z' },
  { id: '2026-10-03', fecha: '2026-10-03', efectivo: 100000, tarjeta: 0, qr: 0, transferencia: 0, total: 100000, cubiertos: null, obs: '', por: 'Ana', porId: 'u1' },
];
const noop = () => {};
const ctx = (extra = {}) => ({
  gastos, cierres, idx, hoy: '2026-12-01', meses: ['2026-10', '2026-11', '2026-12'], reportes: true, agent: { id: 'u1', name: 'Ana' },
  puedeEditar: () => true, agregar: noop, reemplazar: noop, setCatalogoProveedores: noop, editar: noop, borrar: noop, pagar: noop,
  verMovimientos: noop, filtros: filtrosVacios(), setFiltros: noop, recargar: noop,
  guardarCierreLocal: noop, quitarCierreLocal: noop, editarCierre: noop, irA: noop, ...extra,
});

describe('Finanzas renderiza', () => {
  it('Carga con el cierre del día', () => {
    const html = renderToString(<Carga ctx={ctx()} />);
    expect(html).toContain('Cierre del día');
    expect(html).toContain('Guardar gasto');
  });
  it('Resumen con ventas y resultado', () => {
    const html = renderToString(<Resumen ctx={ctx({ hoy: '2026-11-10' })} />).replace(/<!-- -->/g, '');
    expect(html).toContain('Ventas · Noviembre');
    expect(html).toContain('Mercadería + bebidas sobre la venta');
    expect(html).toContain('8 días sin cierre de caja');
  });
  it('Comparativos', () => {
    expect(renderToString(<Comparativos ctx={ctx()} />)).toContain('Período A');
  });
  it('Proveedores', () => {
    expect(renderToString(<Proveedores ctx={ctx()} />)).toBeTruthy();
  });
  it('Movimientos: gastos e ingresos', () => {
    expect(renderToString(<Movimientos ctx={ctx()} />)).toContain('Movimientos');
    const ing = renderToString(<Movimientos ctx={ctx({ filtros: { ...filtrosVacios(), ver: 'ingresos' } })} />);
    expect(ing).toContain('cierres de caja');
    expect(ing).toContain('lluvia');
  });
  it('diálogos de edición', () => {
    expect(renderToString(<EditarCierre cierre={cierres[0]} ctx={ctx()} onClose={noop} onSaved={noop} onDeleted={noop} />)).toContain('Guardar cambios');
    expect(renderToString(<EditarGasto gasto={gastos[1]} ctx={ctx()} onClose={noop} onSaved={noop} />)).toContain('Dato original');
  });
  it('empleado: no puede corregir el cierre que cargó otro', () => {
    const html = renderToString(<Carga ctx={ctx({ reportes: false, agent: { id: 'u2', name: 'Beto' }, hoy: '2026-11-03' })} />);
    expect(html.replace(/<!-- -->/g, '')).toContain('ya lo cargó Ana');
  });
});
