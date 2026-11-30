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

test('detalle del mes: realizadas por fecha del evento, reservadas por fecha de carga, origen web/bot', async () => {
  const { detalleCavaMes } = await import('./cavaMensual.js');
  const rs = [
    { id: 'a', nombre: 'Ana', fecha: '2026-11-06', createdAt: '2026-10-20T15:00:00.000Z', cantidadPersonas: 12 },
    { id: 'b', nombre: 'Beto', fecha: '2026-11-21', createdAt: '2026-11-02T15:00:00.000Z', cantidadPersonas: 11, origen: 'bot', contactId: '5491100000000' },
    { id: 'c', nombre: 'Caro', fecha: '2026-12-12', createdAt: '2026-11-25T15:00:00.000Z', cantidadPersonas: 15, total: 975000 },
    { id: 'd', nombre: 'Dani', fecha: '2026-11-30', createdAt: '2026-11-10T15:00:00.000Z', cantidadPersonas: 20 },
  ];
  const hechas = detalleCavaMes(rs, '2026-11', 'realizadas', hoy);
  assert.deepEqual(hechas.map(r => r.nombre), ['Ana', 'Beto']);
  assert.deepEqual(hechas.map(r => r.origen), ['web', 'bot']);
  assert.equal(hechas[1].contactId, '5491100000000');
  assert.deepEqual(detalleCavaMes(rs, '2026-11', 'agendadas', hoy).map(r => r.nombre), ['Dani']);
  const cargadas = detalleCavaMes(rs, '2026-11', 'reservadas', hoy);
  assert.deepEqual(cargadas.map(r => r.nombre), ['Beto', 'Dani', 'Caro']);
  assert.equal(cargadas[2].importe, 975000);
});

test('detalle por rango de días (Analytics): realizadas dentro del rango y ya pasadas', async () => {
  const { detalleCavaRango } = await import('./cavaMensual.js');
  const rs = [
    { id: 'a', fecha: '2026-11-06', createdAt: '2026-10-20T15:00:00.000Z' },
    { id: 'b', fecha: '2026-11-27', createdAt: '2026-11-24T02:00:00.000Z' }, // 23/11 23 h en AR
    { id: 'c', fecha: '2026-11-30', createdAt: '2026-11-25T15:00:00.000Z' },
  ];
  const rango = { desde: '2026-11-24', hasta: '2026-11-30' };
  assert.deepEqual(detalleCavaRango(rs, rango, 'realizadas', hoy).map(r => r.id), ['b']);
  assert.deepEqual(detalleCavaRango(rs, rango, 'agendadas', hoy).map(r => r.id), ['c']);
  assert.deepEqual(detalleCavaRango(rs, rango, 'reservadas', hoy).map(r => r.id), ['c']); // b se cargó el 23 en AR
});
