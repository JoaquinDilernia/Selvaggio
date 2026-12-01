import { useState } from 'react';
import { filtrar, filtrosVacios, filtrarCierres } from './filtros';
import { evolucion, faltan, pendiente, nombreMes, fmt, fmt2, fmtK, pctTxt, dFmt, fechaLarga, sum, ventas, CC, FREE, PAGOS, MEDIOS } from './calc';

const cuando = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '');

function SelectorVista({ F, setFiltros }) {
  const ver = (v) => setFiltros({ ...filtrosVacios(), mes: F.mes, ver: v });
  return (
    <div className="fz-seg fz-seg-mov" role="group" aria-label="Ver">
      <button className={!F.ver ? 'is-on' : ''} onClick={() => ver('')}>Gastos</button>
      <button className={F.ver === 'ingresos' ? 'is-on' : ''} onClick={() => ver('ingresos')}>Ingresos</button>
    </div>
  );
}

function Ingresos({ ctx }) {
  const { cierres, meses, filtros: F, setFiltros } = ctx;
  const set = (k) => (e) => setFiltros({ ...F, [k]: e.target.value });
  const lista = filtrarCierres(cierres, F).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const porOpts = [...new Set(cierres.map((c) => c.por).filter(Boolean))].sort();
  const tot = (k) => lista.reduce((a, c) => a + (c[k] || 0), 0);
  const cub = tot('cubiertos');
  return (
    <div className="fz-stack">
      <section className="fz-card">
        <SelectorVista F={F} setFiltros={setFiltros} />
        <div className="fz-card-head">
          <h2>Ingresos · cierres de caja</h2>
          <span className="fz-sub">{lista.length} {lista.length === 1 ? 'día' : 'días'} · <strong>{fmt2(ventas(lista))}</strong>{cub ? ` · ticket prom. ${fmt(ventas(lista) / cub)}` : ''}</span>
        </div>
        <div className="fz-filtros">
          <div className="fz-field"><label htmlFor="fi-mes">Mes</label>
            <select id="fi-mes" className="fz-input" value={F.mes} onChange={set('mes')}><option value="">Todos</option>{[...meses].reverse().map((m) => <option key={m} value={m}>{nombreMes(m, { anio: true })}</option>)}</select></div>
          <div className="fz-field"><label htmlFor="fi-por">Cargado por</label>
            <select id="fi-por" className="fz-input" value={F.por} onChange={set('por')}><option value="">Todos</option>{porOpts.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div className="fz-field"><label htmlFor="fi-txt">Buscar</label>
            <input id="fi-txt" className="fz-input" placeholder="Observaciones" value={F.txt} onChange={set('txt')} /></div>
        </div>
      </section>
      <section className="fz-card fz-sin-pad">
        <div className="fz-tabla-wrap">
          <table className="fz-tabla">
            <thead><tr><th>Fecha</th>{MEDIOS.map(([k, l]) => <th key={k} className="num">{l}</th>)}<th className="num">Total</th><th className="num">Cubiertos</th><th>Observaciones</th><th>Cargado por</th><th><span className="fz-sr">Acciones</span></th></tr></thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.fecha}>
                  <td className="fz-nowrap">{fechaLarga(c.fecha)}</td>
                  {MEDIOS.map(([k]) => <td key={k} className="num fz-nowrap">{c[k] ? fmt2(c[k]) : '—'}</td>)}
                  <td className="num fz-nowrap"><strong>{fmt2(c.total)}</strong></td>
                  <td className="num">{c.cubiertos ?? '—'}</td>
                  <td className="fz-desc">{c.obs || '—'}{c.comprobante && <a className="fz-link fz-block" href={c.comprobante.url} target="_blank" rel="noreferrer">📎 Comprobante</a>}</td>
                  <td>
                    {c.por || '—'}<small className="fz-sub fz-block">{cuando(c.creadoEn)}</small>
                    {c.editPor && <small className="fz-sub fz-block">editó {c.editPor} · {cuando(c.editEn)}</small>}
                  </td>
                  <td className="fz-nowrap">
                    <button className="fz-icono" onClick={() => ctx.editarCierre(c)} title={ctx.reportes || c.porId === ctx.agent?.id ? 'Editar' : 'Ver'} aria-label="Abrir cierre">✎</button>
                  </td>
                </tr>
              ))}
              {!lista.length && <tr><td colSpan={10} className="fz-vacio">{cierres.length ? 'No hay cierres con estos filtros.' : 'Todavía no se cargó ningún cierre. Se cargan en Carga → Cierre del día.'}</td></tr>}
            </tbody>
            {lista.length > 1 && (
              <tfoot><tr><th>Total</th>{MEDIOS.map(([k]) => <th key={k} className="num fz-nowrap">{fmt2(tot(k))}</th>)}<th className="num fz-nowrap">{fmt2(ventas(lista))}</th><th className="num">{cub || '—'}</th><th colSpan={3} /></tr></tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}

const POR_PAGINA = 100;

export default function Movimientos({ ctx }) {
  if (ctx.filtros.ver === 'ingresos') return <Ingresos ctx={ctx} />;
  return <Gastos ctx={ctx} />;
}

function Gastos({ ctx }) {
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
  const hayFiltro = Object.entries(F).some(([k, v]) => k !== 'ver' && v);
  const visibles = lista.slice(0, pagina * POR_PAGINA);

  return (
    <div className="fz-stack">
      <section className="fz-card">
        <SelectorVista F={F} setFiltros={setFiltros} />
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
                      {!g.importado && g.creadoEn && <small className="fz-sub fz-block">{cuando(g.creadoEn)}</small>}
                      {g.editPor && <small className="fz-sub fz-block">editó {g.editPor}{g.editEn ? ` · ${cuando(g.editEn)}` : ''}</small>}
                      {g.pagoPor && <small className="fz-sub fz-block" title={cuando(g.pagoEn)}>pagó {g.pagoPor}</small>}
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
