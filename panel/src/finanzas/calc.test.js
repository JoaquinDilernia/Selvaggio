import { describe, it, expect } from 'vitest';
import {
  indices, resumenMes, comparar, deuda, conMonto, mesesDisponibles, alertas, fmtMonto, parseMonto, buscar,
  topProveedores, aCsv, ultimoDia, CC,
  diasSinCierre, resultadoMes, compararVentas, totalCierre,
} from './calc.js';

const idx = indices({
  rubros: [
    { nombre: 'Mercadería', tipos: ['Quesos', 'Fiambres'] },
    { nombre: 'Gastos fijos', tipos: ['Sueldos', 'Alquiler'] },
  ],
  proveedores: [{ nombre: 'Wapi', tipo: 'Quesos' }, { nombre: 'Silos', tipo: 'Fiambres' }, { nombre: 'Personal', tipo: 'Sueldos' }],
});
const g = (fecha, proveedor, tipo, monto, extra = {}) => ({ id: fecha + proveedor + monto, fecha, proveedor, tipo, monto, pago: 'Efectivo', ...extra });

describe('fechas y meses', () => {
  it('el mes en curso corta en el día de hoy', () => {
    expect(ultimoDia('2026-11', '2026-11-30')).toBe(30);
    expect(ultimoDia('2026-11', '2026-11-10')).toBe(10);
    expect(ultimoDia('2026-02', '2026-11-10')).toBe(28);
  });
  it('meses disponibles desde el primer dato hasta hoy', () => {
    expect(mesesDisponibles([g('2026-09-03', 'Wapi', 'Quesos', 1)], '2026-11-30')).toEqual(['2026-09', '2026-10', '2026-11']);
  });
});

describe('resumen', () => {
  const gastos = [
    g('2026-10-05', 'Wapi', 'Quesos', 100), g('2026-10-25', 'Wapi', 'Quesos', 900),
    g('2026-11-04', 'Wapi', 'Quesos', 150), g('2026-11-06', 'Personal', 'Sueldos', 50),
  ];
  it('compara contra el mes anterior al mismo día', () => {
    const r = resumenMes(gastos, { mes: '2026-11', hoy: '2026-11-10', vista: 'gasto', idx });
    expect(r.total).toBe(200);
    expect(r.antAlDia).toBe(100);
    expect(r.vsAnt).toBe(100);
    expect(r.rubros.map((x) => x.r)).toEqual(['Mercadería', 'Gastos fijos']);
    expect(r.sinFijos).toBe(false);
  });
  it('vista caja: cuenta corriente suma cuando se paga, pendiente no suma', () => {
    const cc = [
      g('2026-10-28', 'Silos', 'Fiambres', 500, { pago: CC, pagado: true, fechaPago: '2026-11-02' }),
      g('2026-11-01', 'Silos', 'Fiambres', 300, { pago: CC, pagado: false }),
    ];
    expect(conMonto(cc, 'caja').map((x) => x.fecha)).toEqual(['2026-11-02']);
    expect(conMonto(cc, 'gasto')).toHaveLength(2);
  });
});

describe('deuda y alertas', () => {
  it('separa vencidas y las que vencen en 7 días', () => {
    const d = deuda([
      g('2026-11-01', 'Silos', 'Fiambres', 100, { pago: CC, vence: '2026-11-20' }),
      g('2026-11-01', 'Silos', 'Fiambres', 200, { pago: CC, vence: '2026-12-03' }),
      g('2026-11-01', 'Silos', 'Fiambres', 400, { pago: CC, vence: '2026-12-30' }),
      g('2026-11-01', 'Silos', 'Fiambres', 800, { pago: CC, pagado: true }),
    ], '2026-11-30');
    expect([d.total, d.totalVencido, d.totalSemana]).toEqual([700, 100, 200]);
  });
  it('avisa suba por categoría e incompletos', () => {
    const gastos = [
      g('2026-10-03', 'Wapi', 'Quesos', 60000), g('2026-11-03', 'Wapi', 'Quesos', 100000),
      { id: 'x', fecha: '2026-11-04', monto: 0, proveedor: '', tipo: '', pago: '' },
    ];
    const a = alertas(gastos, { mes: '2026-11', hoy: '2026-11-30', idx });
    expect(a.map((x) => x.tag)).toEqual(['Suba por categoría', 'Datos incompletos', 'Cierres de caja']);
    const conCierre = alertas(gastos, { mes: '2026-11', hoy: '2026-11-30', idx, cierres: [{ fecha: '2026-11-27', total: 1 }] });
    expect(conCierre.at(-1)).toMatchObject({ tag: 'Días sin cierre', titulo: '2 días sin cierre de caja' });
  });
});

describe('comparativos y proveedores', () => {
  it('A vs B con mismos días y lectura de ticket', () => {
    const gastos = [
      g('2026-10-02', 'Wapi', 'Quesos', 100), g('2026-10-30', 'Wapi', 'Quesos', 999),
      g('2026-11-02', 'Wapi', 'Quesos', 150),
    ];
    const c = comparar(gastos, { A: '2026-11', B: '2026-10', mismosDias: true, hoy: '2026-11-10', idx, meses: ['2026-10', '2026-11'] });
    expect([c.N, c.tA, c.tB]).toEqual([10, 150, 100]);
    expect(c.provs[0].lectura).toMatch(/Ticket más alto/);
    expect(c.acumA).toHaveLength(10);
  });
  it('top proveedores excluye fijos', () => {
    const t = topProveedores([g('2026-11-02', 'Wapi', 'Quesos', 10), g('2026-11-02', 'Personal', 'Sueldos', 99)], { mes: '2026-11', idx });
    expect(t.map((x) => x.p)).toEqual(['Wapi']);
  });
});

describe('carga', () => {
  it('formatea y lee montos en formato argentino', () => {
    expect(fmtMonto('1234567,5')).toBe('1.234.567,5');
    expect(parseMonto('1.234.567,5')).toBe(1234567.5);
  });
  it('encuentra proveedores con errores de tipeo', () => {
    expect(buscar(['Wapi', 'Piedras Blancas', 'La Quesera'], 'quesra')).toContain('La Quesera');
    expect(buscar(['Wapi', 'Piedras Blancas'], 'blan')[0]).toBe('Piedras Blancas');
  });
  it('exporta CSV con ; y BOM para Excel', () => {
    const csv = aCsv([g('2026-11-02', 'Wapi', 'Quesos', 1500.5, { desc: 'brie; camembert' })], idx);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('02/11/2026;Wapi;Mercadería;Quesos;1500,50;Efectivo');
    expect(csv).toContain('"brie; camembert"');
  });
});

describe('ingresos (cierres de caja)', () => {
  const c = (fecha, efectivo, tarjeta = 0, extra = {}) => ({ fecha, efectivo, tarjeta, qr: 0, transferencia: 0, total: efectivo + tarjeta, ...extra });
  it('total del cierre suma los medios', () => {
    expect(totalCierre({ efectivo: 100.5, tarjeta: 200, qr: '', transferencia: 1 })).toBe(301.5);
  });
  it('días sin cierre: desde el primer cierre hasta ayer', () => {
    const cierres = [c('2026-11-27', 10), c('2026-11-29', 10)];
    expect(diasSinCierre(cierres, '2026-11', '2026-12-01')).toEqual(['2026-11-28', '2026-11-30']);
    expect(diasSinCierre(cierres, '2026-12', '2026-12-01')).toEqual([]);
    expect(diasSinCierre([], '2026-12', '2026-12-01')).toBe(null);
  });
  it('resultado y costo de mercadería + bebidas sobre la venta', () => {
    const gastos = [g('2026-11-04', 'Wapi', 'Quesos', 300), g('2026-11-06', 'Personal', 'Sueldos', 200)];
    const r = resultadoMes(gastos, [c('2026-11-04', 600, 400, { cubiertos: 10 })], { mes: '2026-11', hoy: '2026-11-30', idx });
    expect(r.ventas).toBe(1000);
    expect(r.resultado).toBe(500);
    expect(r.cmvPct).toBe(30);
    expect(r.ticket).toBe(100);
    expect(resultadoMes(gastos, [], { mes: '2026-11', hoy: '2026-11-30', idx })).toBe(null);
  });
  it('ventas A vs. B con el mismo corte de días', () => {
    const v = compararVentas([c('2026-11-05', 100), c('2026-11-20', 100), c('2026-10-05', 50)], { A: '2026-11', B: '2026-10', N: 10, tA: 30, tB: 20 });
    expect(v).toMatchObject({ vA: 100, vB: 50, rA: 70, rB: 30, difPct: 100 });
  });
});
