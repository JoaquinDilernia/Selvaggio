import { useState } from 'react';
import { resumenMes, ventasYGastosPorMes, resultadoMes, alertas, deuda, nombreMes, fmt, fmtK, pctTxt } from './calc';

export function Kpi({ label, value, sub, tono }) {
  return (
    <div className="fz-kpi">
      <span className="fz-kpi-label">{label}</span>
      <strong className={`fz-kpi-val ${tono ? `is-${tono}` : ''}`}>{value}</strong>
      {sub && <span className="fz-kpi-sub">{sub}</span>}
    </div>
  );
}

export default function Resumen({ ctx }) {
  const { gastos, cierres, idx, hoy, meses } = ctx;
  const actual = hoy.slice(0, 7);
  const [mes, setMes] = useState(actual);
  const [vista, setVista] = useState('gasto');
  const [abierto, setAbierto] = useState(null);
  const r = resumenMes(gastos, { mes, hoy, vista, idx });
  const d = deuda(gastos, hoy);
  const al = alertas(gastos, { mes, hoy, idx, cierres });
  const res = resultadoMes(gastos, cierres, { mes, hoy, idx });
  const barras = ventasYGastosPorMes(gastos, cierres, meses.slice(-6), vista);
  const conVentas = barras.some((b) => b.ventas !== null);
  const maxB = Math.max(1, ...barras.map((b) => Math.max(b.gastos, b.ventas || 0)));
  const caja = vista === 'caja';
  const nMes = nombreMes(mes);

  return (
    <div className="fz-stack">
      <div className="fz-card fz-toolbar">
        <div className="fz-chips" role="group" aria-label="Mes">
          {meses.slice(-6).map((ym) => (
            <button key={ym} className={`fz-chip-btn ${mes === ym ? 'is-on' : ''}`} onClick={() => setMes(ym)}>
              {nombreMes(ym)}{ym === actual ? ' (en curso)' : ''}
            </button>
          ))}
        </div>
        <div className="fz-seg" role="group" aria-label="Ver por">
          <button className={!caja ? 'is-on' : ''} onClick={() => setVista('gasto')}>Gasto</button>
          <button className={caja ? 'is-on' : ''} onClick={() => setVista('caja')}>Caja</button>
        </div>
        <p className="fz-hint fz-span">
          {caja
            ? 'CAJA: cada gasto cuenta el día que salió la plata. Las compras a cuenta suman cuando se pagan (las del histórico, en su fecha de compra).'
            : 'GASTO: cada compra cuenta el día que se hizo, aunque se pague después (cuenta corriente).'}
        </p>
      </div>

      <div className="fz-kpis">
        <Kpi label={`${caja ? 'Salida de caja' : 'Gasto'} · ${nMes}`} value={fmt(r.total)} sub={r.enCurso ? `En curso, al ${r.dia}/${mes.slice(5, 7)}` : 'Mes completo'} />
        <Kpi label={`Vs. ${nombreMes(r.ant)}`} value={r.vsAnt === null ? '—' : pctTxt(r.vsAnt)}
          tono={r.vsAnt === null ? '' : r.vsAnt > 0 ? 'malo' : 'bueno'}
          sub={r.vsAnt === null ? 'Sin datos del mes anterior' : <>{`${r.enCurso ? `Del 1 al ${r.dia}: ` : ''}${fmt(r.alDia)} contra ${fmt(r.antAlDia)}`}{r.sinFijos && r.antConFijos && <span className="fz-kpi-warn">⚠ {nMes} todavía no tiene gastos fijos (sueldos, alquiler…): compará por categoría.</span>}</>} />
        <Kpi label="Deuda a pagar (cuenta corriente)" value={fmt(d.total)} tono={d.total ? 'ambar' : ''}
          sub={<button className="fz-link" onClick={() => ctx.verMovimientos({ estado: 'pend' })}>{d.vencidas.length} vencidas · {d.semana.length} vencen esta semana</button>} />
      </div>

      {res && (
        <div className="fz-kpis is-ventas">
          <Kpi label={`Ventas · ${nMes}`} value={fmt(res.ventas)}
            sub={`${res.dias} ${res.dias === 1 ? 'día' : 'días'} con cierre${res.vsAnt !== null ? ` · ${pctTxt(res.vsAnt)} vs. ${nombreMes(r.ant).toLowerCase()}` : ''}${res.ticket ? ` · ticket ${fmt(res.ticket)}` : ''}`} />
          <Kpi label="Resultado (ventas − gastos)" value={(res.resultado < 0 ? '− ' : '') + fmt(Math.abs(res.resultado))} tono={res.resultado >= 0 ? 'bueno' : 'malo'}
            sub={`Gastos por fecha de compra: ${fmt(res.gastos)}${r.sinFijos ? ' · ⚠ sin gastos fijos cargados' : ''}`} />
          <Kpi label="Mercadería + bebidas sobre la venta" value={res.cmvPct === null ? '—' : `${res.cmvPct.toFixed(1).replace('.', ',')}%`}
            tono={res.cmvPct > 40 ? 'malo' : ''} sub={`${fmt(res.cmv)} en compras de mercadería y bebidas`} />
        </div>
      )}

      <section className="fz-card">
        <h2>Alertas de {nMes.toLowerCase()}</h2>
        {al.length ? (
          <div className="fz-alertas">
            {al.map((a) => (
              <button key={a.titulo} className={`fz-alerta is-${a.nivel}`} onClick={() => (a.ir ? ctx.irA(a.ir) : ctx.verMovimientos(a.filtro))}>
                <span className="fz-alerta-tag">{a.tag}</span>
                <strong>{a.titulo}</strong>
                <span>{a.detalle}</span>
                <span className="fz-alerta-go">{a.ir ? 'Ir a cargar →' : 'Ver movimientos →'}</span>
              </button>
            ))}
          </div>
        ) : <p className="fz-sub">Nada fuera de lo normal este mes.</p>}
      </section>

      <div className="fz-grid2">
        <section className="fz-card">
          <h2>{conVentas ? 'Ventas y gastos' : caja ? 'Salida de caja' : 'Gasto'} por mes</h2>
          <p className="fz-sub">Tocá una barra para ver ese mes{r.sinFijos ? ` · ${nMes} todavía no tiene gastos fijos cargados` : ''}</p>
          <div className={`fz-barras ${conVentas ? 'is-doble' : ''}`}>
            {barras.map((b) => (
              <button key={b.ym} className={`fz-barra ${b.ym === mes ? 'is-on' : ''}`} onClick={() => setMes(b.ym)}
                aria-label={`${nombreMes(b.ym)}: gastos ${fmt(b.gastos)}${b.ventas !== null ? `, ventas ${fmt(b.ventas)}` : ''}`}>
                <span className="fz-barra-val">{conVentas && b.ventas !== null ? `${fmtK(b.ventas)} / ${fmtK(b.gastos)}` : fmtK(b.gastos)}</span>
                <span className="fz-barra-col">
                  {conVentas && <span className="is-ventas" style={{ height: `${Math.max(b.ventas ? 2 : 0, ((b.ventas || 0) / maxB) * 100)}%` }} />}
                  <span style={{ height: `${Math.max(2, (b.gastos / maxB) * 100)}%` }} />
                </span>
                <span className="fz-barra-lbl">{nombreMes(b.ym, { corto: true })}{b.ym === actual ? ` (al ${r.dia})` : ''}</span>
              </button>
            ))}
          </div>
          {conVentas && <div className="fz-leyenda"><span><i style={{ background: '#3d9e6a' }} />Ventas</span><span><i style={{ background: 'var(--brand)' }} />Gastos</span></div>}
        </section>

        <section className="fz-card">
          <h2>Por forma de pago</h2>
          <ul className="fz-lista-barras">
            {r.pagos.map(([n, v]) => (
              <li key={n}>
                <div className="fz-lb-top"><span>{n}</span><strong>{fmt(v)} <small>{r.total ? Math.round((v / r.total) * 100) : 0}%</small></strong></div>
                <div className="fz-lb-bar"><span style={{ width: `${(v / (r.pagos[0]?.[1] || 1)) * 100}%`, background: '#c98a2e' }} /></div>
              </li>
            ))}
            {!r.pagos.length && <li className="fz-sub">Sin gastos este mes.</li>}
          </ul>
        </section>
      </div>

      <section className="fz-card">
        <div className="fz-card-head">
          <div>
            <h2>En qué se fue la plata · {nombreMes(mes, { anio: true })}{r.enCurso ? ` (al ${r.dia})` : ''}</h2>
            <p className="fz-sub">Total del mes → rubro → categoría · tocá un rubro para ver el detalle</p>
          </div>
          <strong className="fz-total">{fmt(r.total)}</strong>
        </div>
        <div className="fz-compo-bar" aria-hidden="true">
          {r.rubros.map((x) => <span key={x.r} style={{ width: `${(x.v / (r.total || 1)) * 100}%`, background: idx.color(x.r) }} />)}
        </div>
        <ul className="fz-compo">
          {r.rubros.map((x) => {
            const open = abierto === x.r || (abierto === null && x === r.rubros[0]);
            return (
              <li key={x.r}>
                <button className="fz-compo-rubro" aria-expanded={open} onClick={() => setAbierto(open ? '' : x.r)}>
                  <span className="fz-dot" style={{ background: idx.color(x.r) }} />
                  <span>{x.r}</span>
                  <strong>{fmt(x.v)}</strong>
                  <span className="fz-pct" style={{ color: idx.color(x.r) }}>{Math.round((x.v / (r.total || 1)) * 100)}%</span>
                </button>
                {open && (
                  <ul className="fz-compo-cats">
                    {x.cats.map(([c, v]) => (
                      <li key={c}>
                        <button className="fz-link-row" onClick={() => ctx.verMovimientos({ tipo: c === 'Sin tipo' ? '' : c, rubro: c === 'Sin tipo' ? x.r : '', mes })}>
                          <span>{c}</span>
                          <span className="fz-lb-bar"><span style={{ width: `${(v / (x.cats[0][1] || 1)) * 100}%`, background: idx.color(x.r) }} /></span>
                          <strong>{fmt(v)}</strong>
                          <small>{((v / (r.total || 1)) * 100).toFixed(1).replace('.', ',')}%</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          {!r.rubros.length && <li className="fz-sub">Sin gastos este mes.</li>}
        </ul>
      </section>
    </div>
  );
}
