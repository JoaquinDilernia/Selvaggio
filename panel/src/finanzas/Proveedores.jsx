import { useState } from 'react';
import { deuda, topProveedores, proveedoresDeTipo, nombreMes, fmt, fmt2, dFmt, diasHasta, sum, norm, buscar } from './calc';
import { finanzasApi } from './api';
import { Kpi } from './Resumen';

function CuentaCorriente({ ctx }) {
  const d = deuda(ctx.gastos, ctx.hoy);
  const [sel, setSel] = useState({});
  const lista = [...d.pend].sort((a, b) => (a.vence || '9').localeCompare(b.vence || '9'));
  const ids = Object.keys(sel).filter((k) => sel[k] && lista.some((g) => g.id === k));
  const porProv = Object.entries(d.pend.reduce((o, g) => ({ ...o, [g.proveedor || 'Sin proveedor']: (o[g.proveedor || 'Sin proveedor'] || 0) + g.monto }), {})).sort((a, b) => b[1] - a[1]);
  const todos = lista.length > 0 && ids.length === lista.length;

  return (
    <section className="fz-card">
      <div className="fz-card-head">
        <div>
          <h2>Cuenta corriente</h2>
          <p className="fz-sub">Compras a cuenta pendientes de pago, ordenadas por vencimiento</p>
        </div>
        {ids.length > 0 && (
          <button className="fz-btn is-primary" onClick={() => { ctx.pagar(ids); setSel({}); }}>
            Pagar seleccionadas ({ids.length} · {fmt(sum(lista.filter((g) => ids.includes(g.id))))})
          </button>
        )}
      </div>
      <div className="fz-kpis">
        <Kpi label="Deuda total" value={fmt(d.total)} sub={`${d.pend.length} compras pendientes`} tono={d.total ? 'ambar' : ''} />
        <Kpi label="Vencido" value={fmt(d.totalVencido)} sub={`${d.vencidas.length} compras`} tono={d.vencidas.length ? 'malo' : 'bueno'} />
        <Kpi label="Vence en los próximos 7 días" value={fmt(d.totalSemana)} sub={`${d.semana.length} compras`} />
      </div>
      {lista.length ? (
        <div className="fz-grid2 fz-cc">
          <div className="fz-tabla-wrap">
            <table className="fz-tabla">
              <thead>
                <tr>
                  <th><input type="checkbox" aria-label="Seleccionar todas" checked={todos} onChange={() => setSel(todos ? {} : Object.fromEntries(lista.map((g) => [g.id, true])))} /></th>
                  <th>Proveedor</th><th>Compra</th><th>Vence</th><th className="num">Monto</th><th />
                </tr>
              </thead>
              <tbody>
                {lista.map((g) => {
                  const dias = g.vence ? diasHasta(g.vence, ctx.hoy) : null;
                  const tono = dias === null ? 'neutro' : dias < 0 ? 'malo' : dias <= 7 ? 'ambar' : 'neutro';
                  return (
                    <tr key={g.id}>
                      <td><input type="checkbox" aria-label={`Seleccionar ${g.proveedor}`} checked={!!sel[g.id]} onChange={() => setSel({ ...sel, [g.id]: !sel[g.id] })} /></td>
                      <td>{g.proveedor || 'Sin proveedor'}<small className="fz-block">{g.desc}</small></td>
                      <td>{dFmt(g.fecha)}</td>
                      <td>
                        {g.vence ? dFmt(g.vence) : '—'}
                        <span className={`fz-chip is-${tono} fz-block-chip`}>{dias === null ? 'Sin vencimiento' : dias < 0 ? `Vencida hace ${-dias} d` : dias === 0 ? 'Vence hoy' : `Vence en ${dias} d`}</span>
                      </td>
                      <td className="num">{g.monto ? fmt2(g.monto) : <span className="fz-chip is-malo">Sin monto</span>}</td>
                      <td><button className="fz-btn is-small" onClick={() => ctx.pagar([g.id])}>Pagar</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div>
            <h3>Deuda por proveedor</h3>
            <ul className="fz-lista-barras">
              {porProv.map(([p, v]) => (
                <li key={p}>
                  <div className="fz-lb-top"><span>{p}</span><strong>{fmt(v)}</strong></div>
                  <div className="fz-lb-bar"><span style={{ width: `${(v / (porProv[0][1] || 1)) * 100}%`, background: '#c98a2e' }} /></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : <p className="fz-msg is-ok">Sin compras a cuenta pendientes. 🎉</p>}
    </section>
  );
}

function ListaProveedores({ ctx }) {
  const { idx } = ctx;
  const [q, setQ] = useState('');
  const [editando, setEditando] = useState(null); // { nombre, nuevoNombre, tipo, error, guardando }
  const conteo = ctx.gastos.reduce((o, g) => ({ ...o, [g.proveedor]: (o[g.proveedor] || 0) + 1 }), {});
  const nombres = q ? buscar(idx.proveedores, q, 50) : idx.proveedores;

  async function guardar(e) {
    e.preventDefault();
    setEditando({ ...editando, guardando: true, error: '' });
    try {
      const r = await finanzasApi.editarProveedor(editando.nombre, { nuevoNombre: editando.nuevoNombre, tipo: editando.tipo });
      ctx.setCatalogoProveedores(r.proveedores);
      if (r.renombrados) await ctx.recargar();
      setEditando(null);
    } catch (err) {
      setEditando((x) => ({ ...x, guardando: false, error: err.message }));
    }
  }

  return (
    <section className="fz-card">
      <div className="fz-card-head">
        <div>
          <h2>Lista de proveedores</h2>
          <p className="fz-sub">{idx.proveedores.length} proveedores · los nuevos se agregan desde Carga escribiendo el nombre</p>
        </div>
        <input className="fz-input fz-buscar" placeholder="Buscar proveedor…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar proveedor" />
      </div>
      <div className="fz-tabla-wrap fz-tabla-alta">
        <table className="fz-tabla">
          <thead><tr><th>Proveedor</th><th>Tipo de gasto</th><th>Rubro</th><th className="num">Gastos</th><th /></tr></thead>
          <tbody>
            {nombres.map((n) => editando?.nombre === n ? (
              <tr key={n} className="is-editando">
                <td colSpan={5}>
                  <form className="fz-row fz-wrap-row" onSubmit={guardar}>
                    <input className="fz-input" aria-label="Nombre" value={editando.nuevoNombre} onChange={(e) => setEditando({ ...editando, nuevoNombre: e.target.value })} />
                    <select className="fz-input" aria-label="Tipo de gasto" value={editando.tipo} onChange={(e) => setEditando({ ...editando, tipo: e.target.value })}>
                      {idx.rubrosCompletos.map((r) => <optgroup key={r.nombre} label={r.nombre}>{r.tipos.map((t) => <option key={t}>{t}</option>)}</optgroup>)}
                    </select>
                    <button type="button" className="fz-btn" onClick={() => setEditando(null)}>Cancelar</button>
                    <button className="fz-btn is-primary" disabled={editando.guardando}>{editando.guardando ? 'Guardando…' : 'Guardar'}</button>
                    {editando.nuevoNombre.trim() !== n && conteo[n] > 0 && <small className="fz-sub">Se renombran también sus {conteo[n]} gastos.</small>}
                    {editando.error && <span className="fz-msg is-err">{editando.error}</span>}
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={n}>
                <td><button className="fz-link" onClick={() => ctx.verMovimientos({ prov: n })}>{n}</button></td>
                <td>{idx.tipoDe[n]}</td>
                <td>{idx.rubroDe[idx.tipoDe[n]]}</td>
                <td className="num">{conteo[n] || 0}</td>
                <td><button className="fz-btn is-small" onClick={() => setEditando({ nombre: n, nuevoNombre: n, tipo: idx.tipoDe[n], error: '' })}>Editar</button></td>
              </tr>
            ))}
            {!nombres.length && <tr><td colSpan={5} className="fz-sub">Ningún proveedor coincide con «{q}».</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Proveedores({ ctx }) {
  const { gastos, idx, hoy, meses } = ctx;
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [tipo, setTipo] = useState('Quesos');
  const top = topProveedores(gastos, { mes, idx });
  const deTipo = proveedoresDeTipo(gastos, { tipo, mes });
  const i = meses.indexOf(mes);
  const lab = mes ? nombreMes(mes, { anio: true }) : `Todos los meses`;

  return (
    <div className="fz-stack">
      <CuentaCorriente ctx={ctx} />

      <div className="fz-card fz-toolbar">
        <div className="fz-field">
          <label htmlFor="fz-pmes">Ver proveedores de</label>
          <select id="fz-pmes" className="fz-input" value={mes} onChange={(e) => setMes(e.target.value)}>
            <option value="">Todos los meses</option>
            {[...meses].reverse().map((m) => <option key={m} value={m}>{nombreMes(m, { anio: true })}</option>)}
          </select>
        </div>
        <div className="fz-seg">
          <button aria-label="Mes anterior" disabled={i <= 0} onClick={() => setMes(meses[Math.max(0, i - 1)])}>‹</button>
          <button aria-label="Mes siguiente" disabled={i < 0 || i >= meses.length - 1} onClick={() => setMes(meses[i + 1])}>›</button>
        </div>
      </div>

      <div className="fz-grid2">
        <section className="fz-card">
          <h2>Top 10 proveedores · {lab}</h2>
          <p className="fz-sub">Sin sueldos, alquiler, impuestos ni gastos sin proveedor fijo · tocá uno para ver sus movimientos</p>
          <ol className="fz-top">
            {top.map((t, k) => (
              <li key={t.p}>
                <button className="fz-link-row" onClick={() => ctx.verMovimientos({ prov: t.p })}>
                  <span className="fz-pos">{k + 1}</span>
                  <span className="fz-top-name">{t.p}<small>{t.tipo} · {t.n} {t.n === 1 ? 'compra' : 'compras'}</small></span>
                  <span className="fz-lb-bar"><span style={{ width: `${(t.v / (top[0].v || 1)) * 100}%`, background: '#a14482' }} /></span>
                  <strong>{fmt(t.v)}</strong>
                </button>
              </li>
            ))}
            {!top.length && <li className="fz-sub">Sin compras en este período.</li>}
          </ol>
        </section>

        <section className="fz-card">
          <div className="fz-card-head">
            <h2>Comparar proveedores de</h2>
            <select className="fz-input fz-auto" aria-label="Tipo de gasto" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {idx.rubrosCompletos.map((r) => <optgroup key={r.nombre} label={r.nombre}>{r.tipos.map((t) => <option key={t}>{t}</option>)}</optgroup>)}
            </select>
          </div>
          <p className="fz-sub">{lab} · participación y ticket promedio de cada uno</p>
          <ul className="fz-lista-barras">
            {deTipo.map((x) => (
              <li key={x.p}>
                <div className="fz-lb-top"><span>{x.p} <small>· {x.n} {x.n === 1 ? 'compra' : 'compras'} · ticket {fmt(x.ticket)}</small></span><strong>{fmt(x.v)} <small>{Math.round(x.pct)}%</small></strong></div>
                <div className="fz-lb-bar"><span style={{ width: `${(x.v / (deTipo[0].v || 1)) * 100}%`, background: '#c98a2e' }} /></div>
              </li>
            ))}
            {!deTipo.length && <li className="fz-sub">Sin compras de {norm(tipo) ? tipo.toLowerCase() : 'este tipo'} en el período.</li>}
          </ul>
        </section>
      </div>

      <ListaProveedores ctx={ctx} />
    </div>
  );
}
