import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumirCavaMensual } from './cavaMensual.js';

const hoy = '2026-11-30';

test('realizadas por fecha del evento ya pasada; lo de hoy y futuro queda agendado', () => {
  const r = resumirCavaMensual([
    { fecha: '2026-11-05', createdAt: '2026-10-20T15:00:00.000Z', cantidadPersonas: 12 },
    { fecha: '2026-11-29', createdAt: '2026-11-01T15:00:00.000Z', cantidadPersonas: 10, total: 650000 },
    { fecha: '2026-11-30', createdAt: '2026-11-10T15:00:00.000Z', cantidadPersonas: 20 },
    { fecha: '2026-12-12', createdAt: '2026-11-25T15:00:00.000Z', cantidadPersonas: 15 },
  ], { hoy });
  const nov = r.meses.find(m => m.mes === '2026-11');
  assert.equal(nov.realizadas, 2);
  assert.equal(nov.agendadas, 1);
  assert.equal(nov.personas, 22);
  assert.equal(nov.importe, 650000);
  assert.equal(nov.conImporte, 1);
  assert.equal(nov.reservadas, 3); // cargadas en noviembre (incluye la de diciembre)
  assert.equal(r.meses.find(m => m.mes === '2026-10').reservadas, 1);
  assert.equal(r.meses.find(m => m.mes === '2026-12').agendadas, 1);
});

test('mes de carga en hora Argentina (00:30 UTC del 1/12 = 30/11 AR)', () => {
  const r = resumirCavaMensual([{ fecha: '2027-01-10', createdAt: '2026-12-01T00:30:00.000Z' }], { hoy });
  assert.equal(r.meses.find(m => m.mes === '2026-11').reservadas, 1);
});

test('rango: 12 meses hacia atrás + 3 adelante, totales solo de meses pasados/actual', () => {
  const r = resumirCavaMensual([{ fecha: '2027-02-01', createdAt: '2026-11-02T12:00:00Z' }], { hoy });
  assert.equal(r.meses.length, 15);
  assert.equal(r.meses[0].mes, '2025-12');
  assert.equal(r.meses.at(-1).mes, '2027-02');
  assert.equal(r.totales.reservadas, 1);
  assert.equal(r.totales.realizadas, 0);
});

test('importe con precioPersona cuando no hay total', () => {
  const r = resumirCavaMensual([{ fecha: '2026-11-03', createdAt: '2026-11-01T12:00:00Z', cantidadPersonas: 10, precioPersona: 65000 }], { hoy });
  assert.equal(r.meses.find(m => m.mes === '2026-11').importe, 650000);
});
