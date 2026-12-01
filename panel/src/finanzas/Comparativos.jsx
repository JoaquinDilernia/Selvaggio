import { useState } from 'react';
import { comparar, compararVentas, nombreMes, sumarMeses, fmt, fmtK, pctTxt, signo } from './calc';
import { Kpi } from './Resumen';

const COL_A = '#a14482', COL_B = '#7d8c4a';
const tonoVar = (v) => (v > 15 ? 'malo' : v < -5 ? 'bueno' : 'neutro');

function Acumulado({ a, b, labA, labB }) {
  const W = 600, H = 220, max = Math.max(1, a.at(-1) ?? 0, b.at(-1) ?? 0) * 1.05;
  const dias = Math.max(a.length, b.length, 2);
  const X = (i) => 36 + (i / (dias - 1)) * (W - 44);
  const pts = (arr) => arr.map((v, i) => `${X(i).toFixed(1)},${(H - (v / max) * (H - 8)).toFixed(1)}`).join(' ');
  const dC = Math.min(a.length, b.length);
  const dif = (a[dC - 1] ?? 0) - (b[dC - 1] ?? 0);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="fz-svg" role="img" aria-label={`Gasto acumulado ${labA} contra ${labB}`}>
        {[0.5, 1].map((k) => (
          <g key={k}>
            <line x1="0" x2={W} y1={H - (H - 8) * k / 1.05} y2={H - (H - 8) * k / 1.05} stroke="var(--color-border)" strokeDasharray="3 4" />
            <text x="2" y={H - (H - 8) * k / 1.05 - 4} fontSize="11" fill="var(--color-text-faint)">{fmtK(max / 1.05 * k)}</text>
          </g>
        ))}
        <polyline points={pts(b)} fill="none" stroke={COL_B} strokeWidth="2.5" strokeLinejoin="round" />
        <polyline points={pts(a)} fill="none" stroke={COL_A} strokeWidth="2.5" strokeLinejoin="round" />
        {[1, 10, 20, dias].filter((d, k, arr) => d <= dias && arr.indexOf(d) === k).map((d) => <text key={d} x={X(d - 1)} y={H + 14} fontSize="11" textAnchor={d === dias ? 'end' : d === 1 ? 'start' : 'middle'} fill="var(--color-text-faint)">día {d}</text>)}
      </svg>
      <div className="fz-leyenda">
        <span><i style={{ background: COL_A }} />{labA}</span>
        <span><i style={{ background: COL_B }} />{labB}</span>
      </div>
      {dC > 0 && <p className="fz-sub">Al día {dC}: {labA} lleva {fmt(a[dC - 1])}, <strong>{fmt(Math.abs(dif))} {dif >= 0 ? 'más' : 'menos'}</strong> que {labB} a la misma fecha.</p>}
    </>
  );
}

function Mov({ x, col }) {
  return (
    <li className="fz-mov">
      <div className="fz-lb-top">
        <span>{x.c} <small>· {x.rubro}</small></span>
        <span><strong>{x.d >= 0 ? '+' : '−'}{fmt(Math.abs(x.d))}</strong> <span className={`fz-chip is-${x.b ? tonoVar((x.d / x.b) * 100) : 'neutro'}`}>{x.b ? pctTxt((x.d / x.b) * 100) : 'nuevo'}</span></span>
      </div>
      <div className="fz-lb-bar"><span style={{ width: `${Math.max(2, Math.min(100, (Math.abs(x.d) / Math.max(x.a, x.b, 1)) * 100))}%`, background: col }} /></div>
      <small className="fz-sub">A {fmt(x.a)} · B {fmt(x.b)}</small>
    </li>
  );
}

export default function Comparativos({ ctx }) {
  const { gastos, cierres, idx, hoy, meses } = ctx;
  const actual = hoy.slice(0, 7);
  const [A, setA] = useState(actual);
  const [B, setB] = useState(sumarMeses(actual, -1));
  const [mismos, setMismos] = useState(true);
  const [todas, setTodas] = useState(false);
  const c = comparar(gastos, { A, B, mismosDias: mismos, hoy, idx, meses });
  const v = compararVentas(cierres, { A, B, N: c.N, tA: c.tA, tB: c.tB });
  const res = (n) => (n < 0 ? '− ' : '') + fmt(Math.abs(n));
  const labA = nombreMes(A, { anio: true }), labB = nombreMes(B, { anio: true });
  const rango = mismos ? `Del 1 al ${c.N} de cada mes` : `Mes completo${A === actual || B === actual ? ` · ${nombreMes(actual).toLowerCase()} en curso (al ${Number(hoy.slice(8, 10))})` : ''}`;
  const opciones = [...meses].reverse();

  return (
    <div className="fz-stack">
      <div className="fz-card fz-toolbar">
        <div className="fz-field">
          <label htmlFor="fz-a">Período A</label>
          <select id="fz-a" className="fz-input" value={A} onChange={(e) => setA(e.target.value)}>{opciones.map((m) => <option key={m} value={m}>{nombreMes(m, { anio: true })}</option>)}</select>
        </div>
        <button className="fz-btn fz-swap" onClick={() => { setA(B); setB(A); }} aria-label="Invertir períodos" title="Invertir períodos">⇄</button>
        <div className="fz-field">
          <label htmlFor="fz-b">Período B</label>
          <select id="fz-b" className="fz-input" value={B} onChange={(e) => setB(e.target.value)}>{opciones.map((m) => <option key={m} value={m}>{nombreMes(m, { anio: true })}</option>)}</select>
        </div>
        <div className="fz-field">
          <span className="fz-label">Rango</span>
          <div className="fz-seg">
            <button className={mismos ? 'is-on' : ''} onClick={() => setMismos(true)}>Mismos días</button>
            <button className={!mismos ? 'is-on' : ''} onClick={() => setMismos(false)}>Mes completo</button>
          </div>
        </div>
        <p className="fz-hint fz-span">{rango} · "Mismos días" compara parejo cuando uno de los meses está en curso.</p>
      </div>

      {c.sinFijos.length > 0 && (
        <p className="fz-msg is-warn">⚠ {c.sinFijos.map((m) => nombreMes(m, { anio: true })).join(' y ')} {c.sinFijos.length > 1 ? 'no tienen' : 'no tiene'} gastos fijos cargados (sueldos, alquiler, servicios, impuestos). El total no es comparable: mirá las subas y bajas por categoría.</p>
      )}

      <div className="fz-kpis">
        <Kpi label={`Período A · ${labA}`} value={fmt(c.tA)} sub={rango} tono="a" />
        <Kpi label={`Período B · ${labB}`} value={fmt(c.tB)} sub={rango} />
        <Kpi label="Diferencia A vs. B" value={signo(c.dif)} tono={c.dif > 0 ? 'malo' : 'bueno'} sub={`${pctTxt(c.difPct)}${c.dif > 0 ? ' (A gastó más)' : c.dif < 0 ? ' (A gastó menos)' : ''}`} />
      </div>

      {v && (
        <div className="fz-kpis is-ventas">
          <Kpi label="Ventas A vs. B" value={`${fmt(v.vA)} / ${fmt(v.vB)}`}
            sub={v.difPct === null ? (!v.hayA ? `${labA} sin cierres cargados` : `${labB} sin cierres cargados`) : `${pctTxt(v.difPct)} · ${rango}`}
            tono={v.difPct === null ? '' : v.difPct >= 0 ? 'bueno' : 'malo'} />
          <Kpi label={`Resultado · ${labA}`} value={v.hayA ? res(v.rA) : '—'} tono={v.hayA ? (v.rA >= 0 ? 'bueno' : 'malo') : ''} sub="Ventas − gastos" />
          <Kpi label={`Resultado · ${labB}`} value={v.hayB ? res(v.rB) : '—'} tono={v.hayB ? (v.rB >= 0 ? 'bueno' : 'malo') : ''}
            sub={v.hayA && v.hayB ? `Diferencia ${signo(v.rA - v.rB)}` : 'Ventas − gastos'} />
        </div>
      )}

      <div className="fz-grid2">
        <section className="fz-card">
          <h2>Por rubro</h2>
          <div className="fz-rub-cmp">
            {c.rubros.map((x) => {
              const mx = Math.max(1, x.a, x.b), v = x.b ? ((x.a - x.b) / x.b) * 100 : x.a ? 100 : 0;
              return (
                <div key={x.r} className="fz-rub-col">
                  <div className="fz-rub-bars">
                    <span style={{ height: `${Math.max(2, (x.a / mx) * 100)}%`, background: COL_A }} title={`A ${fmt(x.a)}`}><em>{fmtK(x.a)}</em></span>
                    <span style={{ height: `${Math.max(2, (x.b / mx) * 100)}%`, background: COL_B }} title={`B ${fmt(x.b)}`}><em>{fmtK(x.b)}</em></span>
                  </div>
                  <strong>{x.r}</strong>
                  <span className={`fz-chip is-${tonoVar(v)}`}>{x.a || x.b ? pctTxt(v) : 'sin datos'}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="fz-card">
          <h2>Gasto acumulado día a día</h2>
          <Acumulado a={c.acumA} b={c.acumB} labA={labA} labB={labB} />
        </section>
      </div>

      <div className="fz-grid2">
        <section className="fz-card">
          <h2>Top 5 subas por categoría</h2>
          <ul className="fz-lista-barras">{c.subas.map((x) => <Mov key={x.c} x={x} col={COL_A} />)}</ul>
          {!c.subas.length && <p className="fz-sub">Ninguna categoría subió.</p>}
        </section>
        <section className="fz-card">
          <h2>Top 5 bajas por categoría</h2>
          <ul className="fz-lista-barras">{c.bajas.map((x) => <Mov key={x.c} x={x} col="#3d9e6a" />)}</ul>
          {!c.bajas.length && <p className="fz-sub">Ninguna categoría bajó.</p>}
        </section>
      </div>

      <section className="fz-card">
        <h2>Mezcla del gasto por mes</h2>
        <p className="fz-sub">Qué parte de cada mes se fue en cada rubro</p>
        <div className="fz-mix">
          {c.mix.map((m) => (
            <div key={m.ym} className="fz-mix-col">
              <div className="fz-mix-bar">
                {m.segs.map((s) => <span key={s.r} style={{ height: `${s.pct}%`, background: idx.color(s.r) }} title={`${s.r}: ${Math.round(s.pct)}%`}>{s.pct >= 9 ? `${Math.round(s.pct)}%` : ''}</span>)}
              </div>
              <span>{nombreMes(m.ym, { corto: true })}</span>
            </div>
          ))}
        </div>
        <div className="fz-leyenda">{idx.rubros.map((r) => <span key={r}><i style={{ background: idx.color(r) }} />{r}</span>)}</div>
      </section>

      <section className="fz-card">
        <h2>Proveedores con mayor variación · {labA} vs. {labB}</h2>
        <p className="fz-sub">¿Compré más veces o me cobraron más caro? · más compras = consumo · ticket más alto = posible aumento de precio</p>
        <div className="fz-tabla-wrap">
          <table className="fz-tabla">
            <thead><tr><th>Proveedor</th><th className="num">A · total</th><th className="num">B · total</th><th className="num">Diferencia</th><th className="num">Compras A / B</th><th className="num">Ticket prom. A / B</th><th>Lectura</th></tr></thead>
            <tbody>
              {c.provs.slice(0, 10).map((p) => (
                <tr key={p.n}>
                  <td><button className="fz-link" onClick={() => ctx.verMovimientos({ prov: p.n })}>{p.n}</button><small className="fz-block">{p.tipo}</small></td>
                  <td className="num">{fmt(p.a)}</td><td className="num">{fmt(p.b)}</td>
                  <td className="num"><span className={`fz-chip is-${tonoVar(p.b ? (p.d / p.b) * 100 : 100)}`}>{p.d >= 0 ? '+' : '−'}{fmt(Math.abs(p.d))}</span></td>
                  <td className="num">{p.nA} / {p.nB}</td>
                  <td className="num">{p.nA ? fmtK(p.tkA) : '—'} / {p.nB ? fmtK(p.tkB) : '—'}</td>
                  <td><span className={`fz-chip is-${p.tono}`}>{p.lectura}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!c.provs.length && <p className="fz-sub">Sin compras a proveedores en estos meses.</p>}
      </section>

      <section className="fz-card">
        <div className="fz-card-head">
          <h2>Todas las categorías</h2>
          <button className="fz-btn" onClick={() => setTodas(!todas)}>{todas ? 'Ocultar tabla' : 'Ver todas las categorías'}</button>
        </div>
        {todas && (
          <div className="fz-tabla-wrap">
            <table className="fz-tabla">
              <thead><tr><th>Categoría</th><th>Rubro</th><th className="num">A</th><th className="num">B</th><th className="num">Diferencia</th><th className="num">Var.</th></tr></thead>
              <tbody>
                {c.cats.map((x) => (
                  <tr key={x.c}>
                    <td>{x.c}</td><td>{x.rubro}</td><td className="num">{fmt(x.a)}</td><td className="num">{fmt(x.b)}</td>
                    <td className="num">{x.d >= 0 ? '+' : '−'}{fmt(Math.abs(x.d))}</td>
                    <td className="num"><span className={`fz-chip is-${x.b ? tonoVar((x.d / x.b) * 100) : 'malo'}`}>{x.b ? pctTxt((x.d / x.b) * 100) : 'nuevo'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
