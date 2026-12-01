// Cálculos de Finanzas (puros, sin React). Portados del prototipo "Control de
// gastos" con fechas dinámicas: el mes en curso se compara "al día de hoy".

export const CC = 'Cuenta corriente';
export const FREE = 'Sin cargo (muestra)';
export const PAGOS = ['Efectivo', 'Transferencia', 'QR / Mercado Pago', 'Tarjeta', CC, FREE];
export const FORMAS_PAGO_CC = ['Transferencia', 'Efectivo', 'QR / Mercado Pago', 'Tarjeta'];
export const SC = 'Sin clasificar';
export const OTRO = 'Otro (sin proveedor fijo)';
export const FIJOS = ['Sueldos', 'Alquiler', 'Impuestos'];
export const RCOL = { 'Mercadería': '#a14482', 'Bebidas': '#c98a2e', 'Gastos fijos': '#5f7fa3', 'Operativos': '#7d8c4a', [SC]: '#8a8178' };
const PALETA_EXTRA = ['#b0605a', '#4f8f86', '#8a6bb0', '#a3874f'];

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/* ---------- Fechas ---------- */
export const pad = (n) => String(n).padStart(2, '0');
export function hoyAR(now = Date.now()) {
  return new Date(now - 3 * 3600000).toISOString().slice(0, 10);
}
export function sumarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function sumarMeses(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
export const diasDelMes = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
export const nombreMes = (ym, { anio = false, corto = false } = {}) => {
  const i = Number(ym.slice(5, 7)) - 1;
  const n = corto ? MESES_CORTO[i] : MESES[i][0].toUpperCase() + MESES[i].slice(1);
  return anio ? `${n} ${ym.slice(0, 4)}` : n;
};
export const dFmt = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const fechaLarga = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');

/** Meses con datos, del primero al actual (o al último con datos si es posterior). */
export function mesesDisponibles(gastos, hoy) {
  const actual = hoy.slice(0, 7);
  let min = actual, max = actual;
  for (const g of gastos) {
    const m = g.fecha?.slice(0, 7);
    if (!m) continue;
    if (m < min) min = m;
    if (m > max) max = m;
  }
  const out = [];
  for (let m = min; m <= max; m = sumarMeses(m, 1)) out.push(m);
  return out;
}

/** Último día que cuenta de un mes: hoy si es el mes en curso. */
export const ultimoDia = (ym, hoy) => (ym === hoy.slice(0, 7) ? Number(hoy.slice(8, 10)) : diasDelMes(ym));

/* ---------- Plata ---------- */
export const fmt = (n) => '$ ' + Math.round(n || 0).toLocaleString('es-AR');
export const fmt2 = (n) => '$ ' + (n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtK = (n) => (Math.abs(n) >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace('.', ',') + 'M' : '$' + Math.round(n / 1000) + 'k');
export const pctTxt = (v) => (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '%';
export const signo = (n) => (n >= 0 ? '+ ' : '− ') + fmt(Math.abs(n));

/** Formatea lo que se tipea en el campo monto: 1234567,5 → 1.234.567,5 */
export function fmtMonto(raw) {
  let r = String(raw ?? '').replace(/[$\s]/g, '');
  if (r.endsWith('.') && !r.includes(',')) r = r.slice(0, -1) + ',';
  r = r.replace(/[^\d,]/g, '');
  const k = r.indexOf(',');
  let ent = k < 0 ? r : r.slice(0, k);
  const dec = k < 0 ? null : r.slice(k + 1).replace(/,/g, '').slice(0, 2);
  ent = ent.replace(/^0+(?=\d)/, '');
  if (!ent && dec !== null) ent = '0';
  const entF = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec === null ? entF : entF + ',' + dec;
}
export const parseMonto = (t) => Number(String(t ?? '').replace(/\./g, '').replace(',', '.')) || 0;
export const montoATexto = (n) => (n ? fmtMonto(n.toLocaleString('es-AR', { maximumFractionDigits: 2 })) : '');

/* ---------- Búsqueda tolerante (wapi, wappi, quesera…) ---------- */
export const norm = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function score(item, q) {
  const n = norm(item), qq = norm(q);
  if (!qq) return 1;
  if (n.startsWith(qq)) return 5;
  const words = n.split(/[\s/().-]+/).filter(Boolean);
  if (words.some((w) => w.startsWith(qq))) return 4;
  if (n.includes(qq)) return 3;
  const tol = qq.length > 5 ? 2 : 1;
  if (qq.length >= 3 && (lev(qq, n.slice(0, qq.length)) <= tol || words.some((w) => lev(qq, w.slice(0, qq.length)) <= tol))) return 2;
  return 0;
}
export function buscar(list, q, max = 8) {
  return list.map((x, i) => ({ x, sc: score(x, q), i })).filter((r) => r.sc > 0)
    .sort((a, b) => b.sc - a.sc || a.i - b.i).slice(0, max).map((r) => r.x);
}

/* ---------- Catálogo ---------- */
export function indices(catalogo) {
  const rubroDe = {}, tipoDe = {};
  (catalogo?.rubros ?? []).forEach((r) => r.tipos.forEach((t) => { rubroDe[t] = r.nombre; }));
  (catalogo?.proveedores ?? []).forEach((p) => { tipoDe[p.nombre] = p.tipo; });
  const rubros = (catalogo?.rubros ?? []).map((r) => r.nombre);
  const color = (r) => RCOL[r] ?? PALETA_EXTRA[Math.max(0, rubros.indexOf(r)) % PALETA_EXTRA.length];
  return {
    rubros,
    rubrosCompletos: catalogo?.rubros ?? [],
    tipos: (catalogo?.rubros ?? []).flatMap((r) => r.tipos),
    proveedores: (catalogo?.proveedores ?? []).map((p) => p.nombre),
    rubroDe, tipoDe,
    rubroOf: (g) => rubroDe[g.tipo] || SC,
    color,
  };
}

/* ---------- Estado de un gasto ---------- */
export function faltan(g) {
  const o = [];
  if (!g.monto && g.pago !== FREE) o.push('monto');
  if (!g.proveedor) o.push('proveedor');
  if (!g.tipo) o.push('tipo de gasto');
  if (!g.pago) o.push('forma de pago');
  if (g.pago === CC && !g.pagado && !g.vence) o.push('vencimiento');
  return o;
}
export const pendiente = (g) => g.pago === CC && !g.pagado;

/* ---------- Agregados ---------- */
export const sum = (list) => list.reduce((a, x) => a + (x.monto || 0), 0);
export function sumBy(list, fn) {
  const acc = {};
  list.forEach((x) => { const k = fn(x); acc[k] = (acc[k] || 0) + (x.monto || 0); });
  return acc;
}
export const delMes = (list, ym) => list.filter((g) => g.fecha.slice(0, 7) === ym);
export const hastaDia = (list, d) => list.filter((g) => Number(g.fecha.slice(8, 10)) <= d);
const ordenar = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);

/**
 * Gastos con monto según la vista. GASTO: fecha de compra. CAJA: fecha en que
 * salió la plata (cuenta corriente cuando se pagó; las pendientes no cuentan).
 */
export function conMonto(gastos, vista = 'gasto') {
  const g = gastos.filter((x) => x.monto > 0);
  if (vista !== 'caja') return g;
  return g.map((x) => (x.pago === CC ? (x.pagado ? { ...x, fecha: x.fechaPago || x.fecha } : null) : x)).filter(Boolean);
}

/** Deuda en cuenta corriente. */
export function deuda(gastos, hoy) {
  const pend = gastos.filter(pendiente);
  const en7 = sumarDias(hoy, 7);
  const vencidas = pend.filter((g) => g.vence && g.vence < hoy);
  const semana = pend.filter((g) => g.vence && g.vence >= hoy && g.vence <= en7);
  return { pend, total: sum(pend), vencidas, semana, totalVencido: sum(vencidas), totalSemana: sum(semana) };
}

export function diasHasta(iso, hoy) {
  return Math.round((new Date(`${iso}T12:00:00Z`) - new Date(`${hoy}T12:00:00Z`)) / 864e5);
}

/** Resumen de un mes: totales, vs. mes anterior al mismo día, composición. */
export function resumenMes(gastos, { mes, hoy, vista, idx }) {
  const all = conMonto(gastos, vista);
  const actual = hoy.slice(0, 7);
  const enCurso = mes === actual;
  const dia = Number(hoy.slice(8, 10));
  const ant = sumarMeses(mes, -1);
  const lista = delMes(all, mes);
  const cortar = (l) => (enCurso ? hastaDia(l, dia) : l);
  const tMes = sum(lista);
  const tA = sum(cortar(lista)), tB = sum(cortar(delMes(all, ant)));
  const hayAnt = delMes(all, ant).length > 0;
  const porRubro = sumBy(lista, idx.rubroOf);
  const rubros = [...idx.rubros, ...(porRubro[SC] ? [SC] : [])]
    .map((r) => ({
      r, v: porRubro[r] || 0,
      cats: ordenar(sumBy(lista.filter((g) => idx.rubroOf(g) === r), (g) => g.tipo || 'Sin tipo')),
    }))
    .filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const pagos = ordenar(sumBy(lista, (g) => g.pago || 'Sin completar'));
  return {
    enCurso, dia, ant, total: tMes, alDia: tA, antAlDia: tB,
    vsAnt: hayAnt && tB ? ((tA - tB) / tB) * 100 : null,
    rubros, pagos,
    sinFijos: !(porRubro['Gastos fijos'] > 0),
    antConFijos: sumBy(delMes(all, ant), idx.rubroOf)['Gastos fijos'] > 0,
  };
}

/** Total por mes (barras del resumen). */
export function totalesPorMes(gastos, meses, vista) {
  const all = conMonto(gastos, vista);
  return meses.map((ym) => ({ ym, total: sum(delMes(all, ym)) }));
}

/** Alertas del mes elegido contra el promedio de los 3 meses anteriores (al mismo día). */
export function alertas(gastos, { mes, hoy, idx, cierres = [] }) {
  const out = [];
  const all = conMonto(gastos);
  const N = ultimoDia(mes, hoy);
  const prev = [1, 2, 3].map((k) => sumarMeses(mes, -k)).filter((ym) => delMes(all, ym).length);
  const actual = hastaDia(delMes(all, mes), N);
  if (prev.length) {
    const porCat = sumBy(actual, (g) => g.tipo);
    const prom = {};
    prev.forEach((ym) => Object.entries(sumBy(hastaDia(delMes(all, ym), N), (g) => g.tipo)).forEach(([c, v]) => { prom[c] = (prom[c] || 0) + v / prev.length; }));
    idx.tipos.map((c) => ({ c, n: porCat[c] || 0, avg: prom[c] || 0 }))
      .filter((x) => x.avg && x.n > 50000 && (x.n - x.avg) / x.avg > 0.25)
      .sort((a, b) => (b.n - b.avg) / b.avg - (a.n - a.avg) / a.avg).slice(0, 3)
      .forEach((x) => out.push({
        nivel: 'rojo', tag: 'Suba por categoría',
        titulo: `${x.c} subió ${pctTxt(((x.n - x.avg) / x.avg) * 100)} vs. su promedio`,
        detalle: `${fmt(x.n)} en ${nombreMes(mes).toLowerCase()} contra ${fmt(x.avg)} de promedio (1 al ${N}, últimos ${prev.length} ${prev.length === 1 ? 'mes' : 'meses'})`,
        filtro: { tipo: x.c, mes },
      }));
    // Compra fuera de lo normal: más del doble del ticket habitual del proveedor.
    const hist = prev.flatMap((ym) => delMes(all, ym));
    const tk = {};
    hist.forEach((g) => { if (!g.proveedor || g.proveedor === OTRO) return; const o = tk[g.proveedor] ??= { s: 0, n: 0 }; o.s += g.monto; o.n++; });
    const vistos = new Set();
    delMes(all, mes).filter((g) => tk[g.proveedor] && g.monto > 80000 && g.monto > (2 * tk[g.proveedor].s) / tk[g.proveedor].n)
      .sort((a, b) => b.monto - a.monto)
      .filter((g) => !vistos.has(g.proveedor) && vistos.add(g.proveedor)).slice(0, 2)
      .forEach((g) => {
        const avg = tk[g.proveedor].s / tk[g.proveedor].n;
        out.push({
          nivel: 'ambar', tag: 'Monto fuera de lo normal',
          titulo: `${g.proveedor}: ${fmt(g.monto)} el ${dFmt(g.fecha)}`,
          detalle: `Es ${(g.monto / avg).toFixed(1).replace('.', ',')} veces su compra habitual (${fmt(avg)}). Revisá si es un error de carga o un aumento.`,
          filtro: { prov: g.proveedor, mes },
        });
      });
  }
  const inc = gastos.filter((g) => faltan(g).length).length;
  if (inc) out.push({ nivel: 'ambar', tag: 'Datos incompletos', titulo: `${inc} ${inc === 1 ? 'gasto' : 'gastos'} con datos sin completar`, detalle: 'Completalos desde Movimientos para que los gráficos y comparativos sean exactos.', filtro: { estado: 'inc' } });
  const d = deuda(gastos, hoy);
  if (d.vencidas.length) out.push({ nivel: 'rojo', tag: 'Pagos vencidos', titulo: `${d.vencidas.length} ${d.vencidas.length === 1 ? 'compra a cuenta vencida' : 'compras a cuenta vencidas'}`, detalle: `Total ${fmt(d.totalVencido)} · ${[...new Set(d.vencidas.map((g) => g.proveedor))].join(', ')}`, filtro: { estado: 'pend' } });
  const sc = diasSinCierre(cierres, mes, hoy);
  if (sc === null && mes === hoy.slice(0, 7)) {
    out.push({ nivel: 'ambar', tag: 'Cierres de caja', titulo: 'Todavía no se cargó ningún cierre de caja', detalle: 'Cargá la venta del día en Carga → Cierre del día para ver resultado y costo de mercadería.', ir: 'carga' });
  } else if (sc?.length) {
    out.push({ nivel: 'ambar', tag: 'Días sin cierre', titulo: `${sc.length} ${sc.length === 1 ? 'día' : 'días'} sin cierre de caja`, detalle: sc.slice(-8).map(dFmt).join(', ') + (sc.length > 8 ? '…' : ''), ir: 'carga' });
  }
  return out;
}

/** Período A vs. período B (meses). */
export function comparar(gastos, { A, B, mismosDias, hoy, idx, meses }) {
  const all = conMonto(gastos);
  const N = mismosDias ? Math.min(ultimoDia(A, hoy), ultimoDia(B, hoy)) : 31;
  const LA = hastaDia(delMes(all, A), N), LB = hastaDia(delMes(all, B), N);
  const tA = sum(LA), tB = sum(LB);
  const rA = sumBy(LA, idx.rubroOf), rB = sumBy(LB, idx.rubroOf);
  const rubros = [...idx.rubros, ...((rA[SC] || rB[SC]) ? [SC] : [])].map((r) => ({ r, a: rA[r] || 0, b: rB[r] || 0 }));
  const cA = sumBy(LA, (g) => g.tipo || SC), cB = sumBy(LB, (g) => g.tipo || SC);
  const cats = [...idx.tipos, SC].map((c) => ({ c, rubro: idx.rubroDe[c] || '—', a: cA[c] || 0, b: cB[c] || 0 }))
    .filter((x) => x.a || x.b).map((x) => ({ ...x, d: x.a - x.b }))
    .sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  const pv = {};
  const addPv = (list, k) => list.forEach((g) => {
    if (!g.proveedor || g.proveedor === OTRO || FIJOS.includes(g.tipo)) return;
    const o = pv[g.proveedor] ??= { a: 0, b: 0, nA: 0, nB: 0 };
    o[k] += g.monto; o[k === 'a' ? 'nA' : 'nB']++;
  });
  addPv(LA, 'a'); addPv(LB, 'b');
  const provs = Object.entries(pv).map(([n, o]) => {
    const tkA = o.nA ? o.a / o.nA : 0, tkB = o.nB ? o.b / o.nB : 0;
    const tv = tkB ? ((tkA - tkB) / tkB) * 100 : 0;
    let lectura, tono;
    if (!o.nB) { lectura = 'Nuevo en A'; tono = 'neutro'; }
    else if (!o.nA) { lectura = 'Sin compras en A'; tono = 'neutro'; }
    else if (Math.abs(tv) >= 15 && Math.abs(o.nA - o.nB) <= 1) { lectura = tv > 0 ? `Ticket más alto (${pctTxt(tv)}) · ¿aumento?` : `Ticket más bajo (${pctTxt(tv)})`; tono = tv > 0 ? 'malo' : 'bueno'; }
    else if (o.nA > o.nB) { lectura = `Más compras (+${o.nA - o.nB})`; tono = 'ambar'; }
    else if (o.nA < o.nB) { lectura = `Menos compras (${o.nA - o.nB})`; tono = 'bueno'; }
    else { lectura = 'Similar'; tono = 'neutro'; }
    return { n, tipo: idx.tipoDe[n] || '', ...o, d: o.a - o.b, tkA, tkB, lectura, tono };
  }).sort((p, q) => Math.abs(q.d) - Math.abs(p.d));
  const acum = (ym) => {
    const byD = sumBy(delMes(all, ym), (g) => Number(g.fecha.slice(8, 10)));
    let c = 0; const out = [];
    for (let d = 1; d <= ultimoDia(ym, hoy); d++) { c += byD[d] || 0; out.push(c); }
    return out;
  };
  const mix = (meses ?? []).slice(-6).map((ym) => {
    const l = delMes(all, ym), t = sum(l) || 1, by = sumBy(l, idx.rubroOf);
    return { ym, segs: idx.rubros.map((r) => ({ r, pct: ((by[r] || 0) / t) * 100 })) };
  });
  const sinFijos = [...new Set([A, B])].filter((ym) => !(sumBy(delMes(all, ym), idx.rubroOf)['Gastos fijos'] > 0));
  return {
    N, tA, tB, dif: tA - tB, difPct: tB ? ((tA - tB) / tB) * 100 : 0,
    rubros, cats, subas: cats.filter((x) => x.d > 0).slice(0, 5).sort((p, q) => q.d - p.d),
    bajas: cats.filter((x) => x.d < 0).sort((p, q) => p.d - q.d).slice(0, 5),
    provs, acumA: acum(A), acumB: acum(B), mix, sinFijos,
  };
}

/** Ranking de proveedores de un mes ('' = todos), sin fijos ni "Otro". */
export function topProveedores(gastos, { mes, idx, limite = 10 }) {
  const l = conMonto(gastos).filter((g) => (!mes || g.fecha.startsWith(mes)) && !FIJOS.includes(g.tipo) && g.proveedor && g.proveedor !== OTRO);
  const n = {};
  l.forEach((g) => { n[g.proveedor] = (n[g.proveedor] || 0) + 1; });
  return ordenar(sumBy(l, (g) => g.proveedor)).slice(0, limite).map(([p, v]) => ({ p, v, n: n[p], tipo: idx.tipoDe[p] || '' }));
}

/** Proveedores de un tipo de gasto en el mes, con participación y ticket. */
export function proveedoresDeTipo(gastos, { tipo, mes }) {
  const l = conMonto(gastos).filter((g) => g.tipo === tipo && (!mes || g.fecha.startsWith(mes)));
  const t = sum(l) || 1, n = {};
  l.forEach((g) => { n[g.proveedor || 'Sin proveedor'] = (n[g.proveedor || 'Sin proveedor'] || 0) + 1; });
  return ordenar(sumBy(l, (g) => g.proveedor || 'Sin proveedor')).map(([p, v]) => ({ p, v, pct: (v / t) * 100, n: n[p], ticket: v / n[p] }));
}

/** Evolución mes a mes de un filtro (proveedor / tipo / rubro). */
export function evolucion(lista, meses) {
  let prev = null;
  return meses.map((ym) => {
    const l = delMes(lista, ym), con = l.filter((g) => g.monto > 0), v = sum(con);
    const vv = prev && v ? ((v - prev) / prev) * 100 : null;
    if (v) prev = v;
    return { ym, v, n: l.length, ticket: con.length ? v / con.length : 0, vs: vv };
  });
}

/* ---------- Exportar (CSV que Excel abre con acentos y columnas) ---------- */
export function aCsv(gastos, idx) {
  const cols = ['Fecha', 'Proveedor', 'Rubro', 'Tipo de gasto', 'Monto', 'Forma de pago', 'Estado de pago', 'Vence', 'Fecha de pago', 'Descripción', 'Cargado por', 'Comprobante'];
  const q = (v) => {
    const s = String(v ?? '');
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const filas = gastos.map((g) => [
    fechaLarga(g.fecha), g.proveedor, idx.rubroDe[g.tipo] || '', g.tipo, (g.monto || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }),
    g.pago, g.pago === CC ? (g.pagado ? 'Pagado' : 'Pendiente') : '', fechaLarga(g.vence), fechaLarga(g.fechaPago), g.desc, g.por, g.comprobante?.url || '',
  ]);
  return '﻿' + [cols, ...filas].map((f) => f.map(q).join(';')).join('\r\n');
}

/* ---------- Ingresos (cierres de caja diarios) ---------- */
export const MEDIOS = [['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['qr', 'QR / Mercado Pago'], ['transferencia', 'Transferencia']];
export const totalCierre = (c) => MEDIOS.reduce((a, [k]) => a + (Number(c?.[k]) || 0), 0);
export const ventas = (cierres) => cierres.reduce((a, c) => a + (c.total || 0), 0);
export const cierresDelMes = (cierres, ym) => cierres.filter((c) => c.fecha.slice(0, 7) === ym);

/** Días (hasta ayer) sin cierre cargado en el mes. Cuenta desde el primer cierre de la historia. */
export function diasSinCierre(cierres, ym, hoy) {
  if (!cierres.length) return null;
  const primero = cierres.reduce((m, c) => (c.fecha < m ? c.fecha : m), cierres[0].fecha);
  const ayer = sumarDias(hoy, -1);
  const fin = `${ym}-${pad(diasDelMes(ym))}` < ayer ? `${ym}-${pad(diasDelMes(ym))}` : ayer;
  const hay = new Set(cierres.map((c) => c.fecha));
  const out = [];
  for (let d = primero > `${ym}-01` ? primero : `${ym}-01`; d <= fin; d = sumarDias(d, 1)) if (!hay.has(d)) out.push(d);
  return out;
}

/** Ventas, resultado y costo de mercadería+bebidas del mes (si hay cierres). */
export function resultadoMes(gastos, cierres, { mes, hoy, idx }) {
  const cm = cierresDelMes(cierres, mes);
  if (!cm.length) return null;
  const v = ventas(cm);
  const lista = delMes(conMonto(gastos), mes);
  const g = sum(lista);
  const cmv = sum(lista.filter((x) => ['Mercadería', 'Bebidas'].includes(idx.rubroOf(x))));
  const ant = cierresDelMes(cierres, sumarMeses(mes, -1));
  const enCurso = mes === hoy.slice(0, 7);
  const dia = Number(hoy.slice(8, 10));
  const corte = (l) => (enCurso ? l.filter((c) => Number(c.fecha.slice(8, 10)) <= dia) : l);
  const vA = ventas(corte(cm)), vB = ventas(corte(ant));
  const cub = cm.reduce((a, c) => a + (c.cubiertos || 0), 0);
  return {
    ventas: v, gastos: g, resultado: v - g, cmv, cmvPct: v ? (cmv / v) * 100 : null,
    dias: cm.length, vsAnt: ant.length && vB ? ((vA - vB) / vB) * 100 : null,
    cubiertos: cub, ticket: cub ? v / cub : null,
  };
}

/** Ventas y gastos por mes (gráfico lado a lado). */
export function ventasYGastosPorMes(gastos, cierres, meses, vista) {
  const all = conMonto(gastos, vista);
  return meses.map((ym) => {
    const cm = cierresDelMes(cierres, ym);
    return { ym, gastos: sum(delMes(all, ym)), ventas: cm.length ? ventas(cm) : null };
  });
}

/** Ventas y resultado A vs. B, con el mismo corte de días que el comparativo de gastos. */
export function compararVentas(cierres, { A, B, N, tA, tB }) {
  const cut = (ym) => cierresDelMes(cierres, ym).filter((c) => Number(c.fecha.slice(8, 10)) <= N);
  const cA = cut(A), cB = cut(B);
  if (!cA.length && !cB.length) return null;
  const vA = ventas(cA), vB = ventas(cB);
  return { vA, vB, hayA: cA.length > 0, hayB: cB.length > 0, rA: vA - tA, rB: vB - tB, difPct: vB ? ((vA - vB) / vB) * 100 : null };
}
