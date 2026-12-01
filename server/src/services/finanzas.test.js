import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarGasto, normalizarPago, normalizarProveedor, faltan, catalogoDefault, CC, FREE, sumarDias, normalizarCierre } from './finanzas.js';

const cat = catalogoDefault();

test('solo la fecha es obligatoria; lo demás queda incompleto', () => {
  assert.equal(normalizarGasto({}, cat).error, 'Ingresá la fecha del gasto.');
  const { gasto } = normalizarGasto({ fecha: '2026-11-30' }, cat);
  assert.deepEqual(faltan(gasto), ['monto', 'proveedor', 'tipo de gasto', 'forma de pago']);
});

test('valida proveedor, tipo y forma de pago contra el catálogo', () => {
  assert.match(normalizarGasto({ fecha: '2026-11-30', proveedor: 'Inventado' }, cat).error, /no está en la lista/);
  assert.match(normalizarGasto({ fecha: '2026-11-30', tipo: 'Cosas' }, cat).error, /no es un tipo/);
  assert.match(normalizarGasto({ fecha: '2026-11-30', pago: 'Bitcoin' }, cat).error, /desconocida/);
  const { gasto } = normalizarGasto({ fecha: '2026-11-30', proveedor: 'Wapi', tipo: 'Quesos', pago: 'Efectivo', monto: '410630.5' }, cat);
  assert.equal(gasto.monto, 410630.5);
  assert.deepEqual(faltan(gasto), []);
});

test('sin cargo fuerza monto 0 y no falta el monto; vence solo en cuenta corriente', () => {
  const { gasto } = normalizarGasto({ fecha: '2026-11-30', proveedor: 'Wapi', tipo: 'Quesos', pago: FREE, monto: 5000, vence: '2026-12-15' }, cat);
  assert.equal(gasto.monto, 0);
  assert.equal(gasto.vence, '');
  assert.deepEqual(faltan(gasto), []);
  const cc = normalizarGasto({ fecha: '2026-11-30', proveedor: 'Silos', tipo: 'Fiambres', pago: CC, monto: 1 }, cat).gasto;
  assert.deepEqual(faltan(cc), ['vencimiento']);
  assert.deepEqual(faltan({ ...cc, pagado: true }), []);
});

test('pago de cuenta corriente y alta de proveedor', () => {
  assert.equal(normalizarPago({ ids: [], fecha: '2026-11-30', forma: 'Efectivo' }).error, 'Elegí al menos una compra.');
  assert.deepEqual(normalizarPago({ ids: ['a', 'a', 'b'], fecha: '2026-11-30', forma: 'Efectivo' }).pago.ids, ['a', 'b']);
  assert.match(normalizarProveedor({ nombre: 'wápi', tipo: 'Quesos' }, cat).error, /Ya existe/);
  assert.deepEqual(normalizarProveedor({ nombre: '  La  Nueva ', tipo: 'Quesos' }, cat).proveedor, { nombre: 'La Nueva', tipo: 'Quesos' });
});

test('sumarDias cruza meses', () => {
  assert.equal(sumarDias('2026-11-20', 15), '2026-12-05');
});

test('cierre del día: suma los medios de cobro y respeta decimales', () => {
  assert.equal(normalizarCierre({}).error, 'Ingresá la fecha del cierre.');
  const { cierre } = normalizarCierre({ fecha: '2026-12-01', efectivo: '150000.5', tarjeta: 300000, qr: '', transferencia: -5, cubiertos: '42', obs: ' ok ' });
  assert.equal(cierre.total, 450000.5);
  assert.equal(cierre.qr, 0);
  assert.equal(cierre.transferencia, 0);
  assert.equal(cierre.cubiertos, 42);
  assert.equal(cierre.obs, 'ok');
  assert.equal(normalizarCierre({ fecha: '2026-12-01', cubiertos: '' }).cierre.cubiertos, null);
});
