// Paridad con el prototipo de Agus: con los mismos 459 gastos y el mismo "hoy"
// (27/11/2026), nuestro tablero tiene que mostrar los mismos números que su
// lógica original (fixture prototipo-logica.js.txt, copiada del HTML).
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { Logica } from './logica.js';
import ProtoView from './ProtoView.jsx';

vi.mock('./logo-selvaggio.png', () => ({ default: 'logo.png' }));

const dir = new URL('./__fixtures__/', import.meta.url);
// Los datos reales quedan solo en la compu (no se suben a git): sin ellos el test se saltea.
const hay = existsSync(new URL('gastos-prototipo.json', dir));
const gastos = hay ? JSON.parse(readFileSync(new URL('gastos-prototipo.json', dir), 'utf8')) : [];
const codigo = hay ? readFileSync(new URL('prototipo-logica.js.txt', dir), 'utf8') : '';

function prototipo() {
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; };
  const Component = new Function('DCLogic', codigo + '\nreturn Component;')(DCLogic);
  return new Component({});
}

const RUBROS = [
  { nombre: 'Mercadería', tipos: ['Quesos', 'Fiambres', 'Verdulería', 'Pescados y mariscos', 'Panificados', 'Conservas / Disecados', 'Helados y café', 'Supermercado'] },
  { nombre: 'Bebidas', tipos: ['Vinos', 'Cervezas y gaseosas'] },
  { nombre: 'Gastos fijos', tipos: ['Sueldos', 'Alquiler', 'Servicios', 'Impuestos'] },
  { nombre: 'Operativos', tipos: ['Limpieza y descartables', 'Insumos operativos', 'Mantenimiento y equipamiento', 'Marketing y publicidad', 'Gastos varios'] },
];

function nuestra(cierres = []) {
  const p = prototipo();
  // Mismos proveedores que el prototipo (nombre → tipo).
  const proveedores = Object.entries(p.renderVals().provGroups.reduce((o, g) => { g.items.forEach((n) => { o[n] = g.label; }); return o; }, {})).map(([nombre, tipo]) => ({ nombre, tipo }));
  return new Logica({
    gastos, cierres, catalogo: { rubros: RUBROS, proveedores, reportes: true }, agent: { id: 'a1', name: 'Agus' },
    api: {}, navigate: () => {}, exportar: async () => {}, onChange: () => {},
  });
}

const pick = (list, keys) => list.map((x) => Object.fromEntries(keys.map((k) => [k, x[k]])));

describe.skipIf(!hay)('Finanzas = prototipo', () => {
  beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T18:00:00Z'));
    globalThis.localStorage = { getItem: () => null, setItem: () => {} };
    globalThis.window = globalThis.window || { scrollTo: () => {} };
  });
  afterAll(() => vi.useRealTimers());

  it('Resumen: indicadores, alertas, barras y composición', () => {
    const P = prototipo().renderVals(), N = nuestra().renderVals();
    expect(pick(N.kpis, ['label', 'value', 'sub'])).toEqual(pick(P.kpis, ['label', 'value', 'sub']));
    expect(pick(N.alertas, ['tag', 'title', 'detail'])).toEqual(pick(P.alertas, ['tag', 'title', 'detail']));
    expect(pick(N.bars, ['label', 'val'])).toEqual(pick(P.bars, ['label', 'val']));
    expect(N.compo.map((g) => [g.name, g.val, g.pct, g.cats])).toEqual(P.compo.map((g) => [g.name, g.val, g.pct, g.cats]));
    expect(N.resLbl).toBe(P.resLbl);
    expect(N.resTotF).toBe(P.resTotF);
    expect(N.monthChips.map((c) => c.label)).toEqual(P.monthChips.map((c) => c.label));
  });

  it('Resumen en vista Caja', () => {
    const p = prototipo(); p.state.vista = 'caja';
    const n = nuestra(); n.state.vista = 'caja';
    expect(pick(n.renderVals().kpis, ['label', 'value'])).toEqual(pick(p.renderVals().kpis, ['label', 'value']));
  });

  it('Comparativos: A vs B, subas, bajas y proveedores', () => {
    for (const range of ['same', 'full']) {
      const p = prototipo(); p.state.cmpRange = range;
      const n = nuestra(); n.state.cmpRange = range;
      const P = p.renderVals(), N = n.renderVals();
      expect(pick(N.cmpKpis, ['label', 'value', 'sub'])).toEqual(pick(P.cmpKpis, ['label', 'value', 'sub']));
      expect(pick(N.subas, ['name', 'dif', 'v', 'ab'])).toEqual(pick(P.subas, ['name', 'dif', 'v', 'ab']));
      expect(pick(N.bajas, ['name', 'dif', 'v', 'ab'])).toEqual(pick(P.bajas, ['name', 'dif', 'v', 'ab']));
      expect(pick(N.provVar, ['name', 'a', 'b', 'dif', 'n', 'tk', 'lec'])).toEqual(pick(P.provVar, ['name', 'a', 'b', 'dif', 'n', 'tk', 'lec']));
      expect(N.rangoTxt).toBe(P.rangoTxt);
      expect(N.hayAviso2).toBe(P.hayAviso);
      expect(N.avisoTxt).toBe(P.avisoTxt);
    }
  });

  it('Proveedores: deuda, top 10 por mes', () => {
    for (const mes of ['2026-11', '2026-10', '']) {
      const p = prototipo(); p.state.provMes = mes;
      const n = nuestra(); n.state.provMes = mes;
      const P = p.renderVals(), N = n.renderVals();
      expect([N.ccDeuda, N.ccVencido, N.ccSemana]).toEqual([P.ccDeuda, P.ccVencido, P.ccSemana]);
      expect(pick(N.top10, ['pos', 'name', 'cat', 'val'])).toEqual(pick(P.top10, ['pos', 'name', 'cat', 'val']));
    }
  });

  it('Movimientos: filtros, totales y evolución', () => {
    const filtros = [{}, { mes: '2026-10' }, { prov: 'Wapi' }, { tipo: 'Vinos', mes: '2026-11' }, { rubro: 'Bebidas' }, { estado: 'inc' }, { txt: 'queso' }, { pago: 'Cuenta corriente' }];
    for (const f of filtros) {
      const p = prototipo(); p.state.f = { ...p.state.f, ...f };
      const n = nuestra(); n.state.f = { ...n.state.f, ...f };
      const P = p.renderVals(), N = n.renderVals();
      expect([N.fCount, N.fTotal, N.incTxt]).toEqual([P.fCount, P.fTotal, P.incTxt]);
      expect(N.evoOpen).toBe(P.evoOpen);
      if (P.evoOpen) expect(pick(N.evo, ['mes', 'val', 'n', 'v'])).toEqual(pick(P.evo, ['mes', 'val', 'n', 'v']));
      expect(N.rows.map((r) => r.id)).toEqual(P.rows.map((r) => `hist-${String(r.id).padStart(4, '0')}`));
    }
  });

  it('dibuja todas las solapas sin romper (con cierres)', () => {
    const cierres = [{ id: '2026-11-20', fecha: '2026-11-20', efectivo: 100000, tarjeta: 250000, qr: 0, transferencia: 50000, total: 400000, cubiertos: 40, obs: '', comprobante: null, por: 'Agus', porId: 'a1', creadoEn: '2026-11-21T02:00:00Z', editPor: '', editEn: null }];
    const n = nuestra(cierres);
    for (const tab of ['carga', 'resumen', 'comp', 'prov', 'mov', 'cfg']) {
      n.state.tab = tab;
      const html = renderToString(<ProtoView v={n.renderVals()} />);
      expect(html.length).toBeGreaterThan(1000);
    }
    n.state.tab = 'mov'; n.state.movVista = 'ingresos';
    expect(renderToString(<ProtoView v={n.renderVals()} />)).toContain('$ 400.000,00');
    n.state.tab = 'resumen';
    const v = n.renderVals();
    expect(v.ventasKpis[0].value).toBe('$ 400.000');
    expect(v.alertas.some((a) => a.tag === 'Cierres de caja')).toBe(true);
  });

  it('Configuración: listas, usos y pestañas iguales', () => {
    const P = prototipo().renderVals(), N = nuestra().renderVals();
    expect(N.tabs.map((t) => t.label)).toEqual(P.tabs.map((t) => t.label));
    expect([N.cfProvCount, N.cfCatCount]).toEqual([P.cfProvCount, P.cfCatCount]);
    expect(N.cfPagos.map((p) => [p.name, p.uso, p.fija])).toEqual(P.cfPagos.map((p) => [p.name, p.uso, p.fija]));
    expect(N.cfRubros.map((r) => [r.name, r.dot, r.cats.map((c) => [c.name, c.uso])])).toEqual(P.cfRubros.map((r) => [r.name, r.dot, r.cats.map((c) => [c.name, c.uso])]));
    expect(N.cfProvGroups.map((g) => [g.label, g.rubro, g.dot, g.items.map((p) => [p.name, p.uso])])).toEqual(P.cfProvGroups.map((g) => [g.label, g.rubro, g.dot, g.items.map((p) => [p.name, p.uso])]));
    expect(N.pdFormas).toEqual(P.pdFormas);
  });

  it('Configuración: mismos mensajes al agregar, avisar parecido y unificar', async () => {
    const p = prototipo(), n = nuestra();
    // servidor simulado: devuelve el catálogo como lo haría la API
    const cat = () => n.state.catalogo;
    n.api = {
      nuevoProveedor: async (nombre, tipo) => ({ proveedores: [...cat().proveedores, { nombre, tipo }] }),
      editarProveedor: async (nombre, c) => ({ proveedores: cat().proveedores.filter((x) => !(x.nombre === nombre && cat().proveedores.some((y) => y.nombre === c.nuevoNombre))).map((x) => (x.nombre === nombre ? { nombre: c.nuevoNombre, tipo: c.tipo } : x)) }),
      nuevoPago: async (nombre) => ({ pagos: [...n.listas().PAGOS, nombre] }),
    };
    const paso = async (fn) => { fn(p); await fn(n); return [p.state.cf.msg, p.state.cf.err]; };
    const msg = () => [n.state.cf.msg, n.state.cf.err];
    expect(await paso((x) => { x.state.cf = { ...x.state.cf, provN: 'Wapy', provT: 'Quesos' }; return x.addProv(); })).toEqual(msg());
    expect(msg()[0]).toMatch(/Se parece a «Wapi»/);
    expect(await paso((x) => x.addProv())).toEqual(msg());
    expect(msg()[0]).toMatch(/agregado en Quesos/);
    expect(await paso((x) => { x.state.cf = { ...x.state.cf, edit: 'prov:Wapy', edVal: 'wapi', edT: 'Quesos' }; return x.saveProv('Wapy'); })).toEqual(msg());
    expect(msg()[0]).toMatch(/se unificó con «Wapi»/);
    expect(await paso((x) => x.delProv('Wapi'))).toEqual(msg());
    expect(await paso((x) => { x.state.cf = { ...x.state.cf, pagoN: 'Cheque' }; return x.addPago(); })).toEqual(msg());
    expect(n.renderVals().cfPagos.map((q) => q.name)).toEqual(p.renderVals().cfPagos.map((q) => q.name));
  });

  it('un empleado ve solo Carga y Movimientos', () => {
    const p = prototipo();
    const proveedores = [];
    const n = new Logica({ gastos, cierres: [], catalogo: { rubros: RUBROS, proveedores, reportes: false }, agent: { id: 'e1', name: 'Empleado' }, api: {}, navigate: () => {}, exportar: async () => {}, onChange: () => {} });
    expect(n.renderVals().tabs.map((t) => t.label)).toEqual(['Carga', 'Movimientos']);
    p.state.user = 'Empleados';
    expect(p.renderVals().tabs.map((t) => t.label)).toEqual(['Carga', 'Movimientos']);
  });
});
