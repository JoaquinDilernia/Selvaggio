import { describe, it, expect } from 'vitest';
import { fechasSerie, avisoSerie } from './eventosFijos';

describe('eventos fijos', () => {
  it('pintura cargada hasta 30/11 ya no tiene fechas y avisa', () => {
    const s = { diaSemana: 5, desde: '2026-11-27', hasta: '2026-11-30' };
    expect(fechasSerie(s, '2026-11-30')).toEqual([]);
    expect(avisoSerie(s, '2026-11-30')).toMatch(/Terminó el 30\/11/);
  });
  it('cata de jueves en diciembre genera 5 fechas sin aviso', () => {
    const s = { diaSemana: 4, desde: '2026-12-03', hasta: '2026-12-31' };
    expect(fechasSerie(s, '2026-11-30')).toEqual(['2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31']);
    expect(avisoSerie(s, '2026-11-30')).toBeNull();
  });
  it('rango sin el día elegido avisa; pausada o sin fin no', () => {
    expect(avisoSerie({ diaSemana: 5, desde: '2026-12-01', hasta: '2026-12-03' }, '2026-11-30')).toMatch(/no cae ningún/);
    expect(avisoSerie({ diaSemana: 5, hasta: '2026-11-01', activo: false }, '2026-11-30')).toBeNull();
    expect(avisoSerie({ diaSemana: 5 }, '2026-11-30')).toBeNull();
  });
  it('respeta excluidas', () => {
    expect(fechasSerie({ diaSemana: 5, desde: '2026-12-04', hasta: '2026-12-11', excluidas: ['2026-12-04'] }, '2026-11-30')).toEqual(['2026-12-11']);
  });
});
