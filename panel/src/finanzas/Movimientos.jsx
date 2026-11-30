import { useState } from 'react';
import { filtrar, filtrosVacios } from './filtros';
import { evolucion, faltan, pendiente, nombreMes, fmt, fmt2, fmtK, pctTxt, dFmt, fechaLarga, sum, CC, FREE, PAGOS } from './calc';

const POR_PAGINA = 100;

export default function Movimientos({ ctx }) {
  const { gastos, idx, meses, filtros: F, setFiltros } = ctx;
  const [pagina, setPagina] = useState(1);
  const set = (k) => (e) => { setFiltros({ ...F, [k]: e.target.value }); setPagina(1); };
  const lista = filtrar(gastos, F, idx).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creadoEn || '').localeCompare(a.creadoEn || ''));
  const inc = gastos.filter((g) => faltan(g).length && ctx.puedeEditar(g)).length;
  const evoOn = !!(F.prov || F.tipo || F.rubro);
  const sinMes = evoOn ? filtrar(gastos, F, idx, { sinMes: true }) : [];
  const evo = evoOn ? evolucion(sinMes, meses) : [];
  const sinMonto = sinMes.filter((g) => !g.monto && g.pago !== FREE).length;
  const porOpts = [...new Set(gastos.map((g) => g.por).filter(Boolean))].sort();
  const provOpts = [...new Set([...idx.proveedores, ...gastos.map((g) => g.proveedor).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'es'));
  const hayFiltro = Object.values(F).some(Boolean);
  const visibles = lista.slice(0, pagina * POR_PAGINA);

  return (
    <div className="fz-stack">
      <section className="fz-card">
        <div className="fz-card-head">
          <div className="fz-row">
            <h2>Movimientos</h2>
            {inc > 0 && F.estado !== 'inc' && <button className="fz-chip is-malo fz-chip-btn-s" onClick={() => setFiltros({ ...filtrosVacios(), estado: 'inc' })}>{inc} incompletos · ver</button>}
          </div>
          <span className="fz-sub">{lista.length} registros · <strong>{fmt2(sum(lista))}</strong></span>
        </div>
        <div className="fz-filtros">
          <div className="fz-field"><label htmlFor="f-mes">Mes</label>
            <select id="f-mes" className="fz-input" value={F.mes} onChange={set('mes')}><option value="">Todos</option>{[...meses].reverse().map((m) => <option key={m} value={m}>{nombreMes(m, { anio: true })}</option>)}</select></div>
          <div className="fz-field"><label htmlFor="f-rubro">Rubro</label>
            <select id="f-rubro" className="fz-input" value={F.rubro} onChange={set('rubro')}><option value="">Todos</option>{idx.rubros.map((r) => <option key={r}>{r}</option>)}<option>Sin clasificar</option></select></div>
          <div className="fz-field"><label htmlFor="f-tipo">Tipo de gasto</label>
            <select id="f-tipo" className="fz-input" value={F.tipo} onChange={set('tipo')}><option value="">Todos</option>{idx.rubrosCompletos.map((r) => <optgroup key={r.nombre} label={r.nombre}>{r.tipos.map((t) => <option key={t}>{t}</option>)}</optgroup>)}</select></div>
          <div className="fz-field"><label htmlFor="f-prov">Proveedor</label>
            <select id="f-prov" className="fz-input" value={F.prov} onChange={set('prov')}><option value="">Todos</option>{provOpts.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div className="fz-field"><label htmlFor="f-pago">Forma de pago</label>
            <select id="f-pago" className="fz-input" value={F.pago} onChange={set('pago')}><option value="">Todas</option>{PAGOS.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div className="fz-field"><label htmlFor="f-estado">Estado</label>
            <select id="f-estado" className="fz-input" value={F.estado} onChange={set('estado')}><option value="">Todos</option><option value="inc">Incompletos</option><option value="pend">Pendientes de pago</option><option value="sincomp">Sin comprobante</option></select></div>
          <div className="fz-field"><label htmlFor="f-por">Cargado por</label>
            <select id="f-por" className="fz-input" value={F.por} onChange={set('por')}><option value="">Todos</option>{porOpts.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div className="fz-field"><label htmlFor="f-txt">Buscar</label>
            <input id="f-txt" className="fz-input" placeholder="Descripción o proveedor" value={F.txt} onChange={set('txt')} /></div>
        </div>
        {hayFiltro && <div className="fz-row fz-end"><button className="fz-btn" onClick={() => { setFiltros(filtrosVacios()); setPagina(1); }}>Limpiar filtros</button></div>}
      </section>

      {evoOn && (
        <section className="fz-card">
          <div className="fz-card-head">
            <h2>Evolución · {[F.prov, F.tipo, F.rubro].filter(Boolean).join(' · ')}</h2>
            <span className="fz-sub">total {fmt(sum(sinMes))} · tocá un mes para filtrarlo</span>
          </div>
          <div className="fz-evo">
            {evo.map((e) => (
              <button key={e.ym} className={`fz-evo-mes ${F.mes === e.ym ? 'is-on' : ''}`} onClick={() => setFiltros({ ...F, mes: F.mes === e.ym ? '' : e.ym })}>
                <span>{nombreMes(e.ym)}{e.ym === ctx.hoy.slice(0, 7) ? ` (al ${Number(ctx.hoy.slice(8, 10))})` : ''}</span>
                <strong>{fmt(e.v)}</strong>
                <small>{e.n} {e.n === 1 ? 'compra' : 'compras'}{e.ticket ? ` · ticket ${fmtK(e.ticket)}` : ''}</small>
                {e.vs === null ? <small className="fz-sub">{e.v ? 'primer mes' : 'sin compras'}</small>
                  : <span className={`fz-chip is-${e.vs > 15 ? 'malo' : e.vs < -5 ? 'bueno' : 'neutro'}`}>{pctTxt(e.vs)} vs. mes ant.</span>}
              </button>
            ))}
          </div>
          {sinMonto > 0 && <p className="fz-msg is-warn">⚠ {sinMonto} {sinMonto === 1 ? 'compra sin monto cargado' : 'compras sin monto cargado'}: no suman en los totales.</p>}
        </section>
      )}

      <section className="fz-card fz-sin-pad">
        <div className="fz-tabla-wrap">
          <table className="fz-tabla fz-movs">
            <thead>
              <tr><th>Fecha</th><th>Proveedor</th><th>Tipo de gasto</th><th className="num">Monto</th><th>Forma de pago</th><th>Descripción</th><th>Estado</th><th>Cargado por</th><th><span className="fz-sr">Acciones</span></th></tr>
            </thead>
            <tbody>
              {visibles.map((g) => {
                const falta = faltan(g);
                const vacio = (v) => (v ? '' : 'is-vacio');
                return (
                  <tr key={g.id} className={falta.length ? 'is-inc' : ''}>
                    <td className="fz-nowrap c-fecha">{fechaLarga(g.fecha)}</td>
                    <td className={`c-prov ${vacio(g.proveedor)}`}>{g.proveedor || 'Sin completar'}</td>
                    <td className={`c-tipo ${vacio(g.tipo)}`}>{g.tipo ? <span className="fz-chip is-neutro">{g.tipo}</span> : 'Sin completar'}</td>
                    <td className={`num fz-nowrap c-monto ${!g.monto && g.pago !== FREE ? 'is-vacio' : ''}`}>{g.monto ? <strong>{fmt2(g.monto)}</strong> : g.pago === FREE ? 'Sin cargo' : 'Sin completar'}</td>
                    <td className={`c-pago ${vacio(g.pago)}`}>{g.pago || 'Sin completar'}</td>
                    <td className="fz-desc c-desc">{g.desc || '—'}</td>
                    <td className="c-estado">
                      {falta.length > 0 && <span className="fz-chip is-malo fz-block-chip" title={`Falta: ${falta.join(', ')}`}>Incompleto</span>}
                      {pendiente(g) && (ctx.reportes
                        ? <button className="fz-chip is-ambar fz-chip-btn-s fz-block-chip" onClick={() => ctx.pagar([g.id])}>Pendiente{g.vence ? ` · vence ${dFmt(g.vence)}` : ''} · pagar</button>
                        : <span className="fz-chip is-ambar fz-block-chip">Pendiente{g.vence ? ` · vence ${dFmt(g.vence)}` : ''}</span>)}
                      {g.pago === CC && g.pagado && <small className="fz-sub fz-block">{g.fechaPago ? `Pagado ${dFmt(g.fechaPago)}${g.pagoForma ? ` · ${g.pagoForma}` : ''}` : 'Pagado (histórico)'}</small>}
                      {g.comprobante && <a className="fz-link fz-block" href={g.comprobante.url} target="_blank" rel="noreferrer">📎 Comprobante</a>}
                    </td>
                    <td className={`c-por ${g.importado ? 'fz-sub' : ''}`}>
                      {g.por || '—'}
                      {g.editPor && <small className="fz-sub fz-block">editó {g.editPor}</small>}
                      {g.pagoPor && <small className="fz-sub fz-block">pagó {g.pagoPor}</small>}
                    </td>
                    <td className="fz-nowrap c-acc">
                      {ctx.puedeEditar(g) && (
                        <div className="fz-acciones">
                          <button className={`fz-icono ${falta.length ? 'is-alerta' : ''}`} onClick={() => ctx.editar(g)} title={falta.length ? `Completar: ${falta.join(', ')}` : 'Editar'} aria-label="Editar movimiento">✎</button>
                          <button className="fz-icono" onClick={() => ctx.borrar(g)} title="Eliminar" aria-label="Eliminar movimiento">🗑</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!lista.length && <tr><td colSpan={9} className="fz-vacio">No hay movimientos con estos filtros.</td></tr>}
            </tbody>
          </table>
        </div>
        {lista.length > visibles.length && (
          <div className="fz-row fz-centro"><button className="fz-btn" onClick={() => setPagina(pagina + 1)}>Mostrar {Math.min(POR_PAGINA, lista.length - visibles.length)} más ({lista.length - visibles.length} restantes)</button></div>
        )}
      </section>
    </div>
  );
}
