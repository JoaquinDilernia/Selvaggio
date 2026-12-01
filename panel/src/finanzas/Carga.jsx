import { useState } from 'react';
import GastoForm, { formVacio, aGasto, faltanForm } from './GastoForm';
import CierreForm from './CierreForm';
import { finanzasApi } from './api';
import { CC, FREE, fmt2, dFmt, faltan, hoyAR } from './calc';

export default function Carga({ ctx }) {
  const { idx, hoy, gastos, agent } = ctx;
  const [f, setF] = useState(() => formVacio(hoy));
  const [archivo, setArchivo] = useState(null);
  const [estado, setEstado] = useState({ guardando: false, msg: '', err: false });
  const falta = faltanForm(f);
  const empezado = !!(f.monto || f.proveedor || f.tipo || f.desc || archivo);

  async function guardar(e) {
    e.preventDefault();
    if (!f.fecha) return setEstado({ msg: 'Ingresá la fecha del gasto.', err: true });
    setEstado({ guardando: true, msg: '', err: false });
    try {
      const { gasto } = await finanzasApi.crear(aGasto(f), archivo);
      ctx.agregar(gasto);
      const fl = faltan(gasto);
      setEstado({
        guardando: false, err: false,
        msg: fl.length ? `Guardado como INCOMPLETO · falta ${fl.join(', ')}. Completalo después en Movimientos.`
          : gasto.pago === CC ? 'Gasto guardado · queda pendiente en cuenta corriente.' : 'Gasto guardado.',
        inc: fl.length > 0,
      });
      setF(formVacio(f.fecha)); // la fecha queda: suelen cargarse varios del mismo día
      setArchivo(null);
    } catch (err) {
      setEstado({ guardando: false, msg: err.message, err: true });
    }
  }

  // Lo último cargado desde el panel (el histórico importado va al final).
  const ultimos = [...gastos]
    .sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || '') || b.fecha.localeCompare(a.fecha))
    .slice(0, 8);
  const hoyCargados = gastos.filter((g) => !g.importado && g.creadoEn && hoyAR(Date.parse(g.creadoEn)) === hoy && (ctx.reportes || g.porId === agent?.id));

  return (
    <div className="fz-carga">
      <form className="fz-card" onSubmit={guardar} noValidate>
        <div className="fz-card-head">
          <div>
            <h2>Cargar gasto</h2>
            <p className="fz-sub">Escribí y elegí de la lista · el tipo se completa solo según el proveedor</p>
          </div>
        </div>
        <p className="fz-hint">* Solo la fecha es obligatoria. Si falta algún dato, el gasto se guarda como INCOMPLETO y se completa después en Movimientos.</p>
        <GastoForm f={f} set={(n) => { setF(n); if (estado.msg) setEstado({ ...estado, msg: '' }); }} idx={idx}
          onCatalogo={ctx.setCatalogoProveedores} archivo={archivo} setArchivo={setArchivo} />
        {estado.msg && <p className={`fz-msg ${estado.err ? 'is-err' : estado.inc ? 'is-warn' : 'is-ok'}`} role="status">{estado.msg}</p>}
        <div className="fz-row fz-between">
          <span className="fz-sub">{falta.length && empezado ? `Se guardará incompleto: falta ${falta.join(', ')}` : f.monto && f.pago !== FREE ? `Total: $ ${f.monto}` : ''}</span>
          <button className="fz-btn is-primary is-big" disabled={estado.guardando}>{estado.guardando ? 'Guardando…' : 'Guardar gasto'}</button>
        </div>
      </form>

      <div className="fz-carga-der">
      <CierreForm ctx={ctx} />
      <aside className="fz-card">
        <div className="fz-card-head">
          <h2>Últimos cargados</h2>
          <span className="fz-sub">Hoy: {hoyCargados.length} {hoyCargados.length === 1 ? 'gasto' : 'gastos'}</span>
        </div>
        <ul className="fz-ultimos">
          {ultimos.map((g) => {
            const inc = faltan(g).length > 0;
            return (
              <li key={g.id}>
                <span className="fz-fecha">{dFmt(g.fecha)}</span>
                <div className="fz-ult-main">
                  <strong>{g.proveedor || 'Proveedor sin completar'}</strong>
                  <small>{g.tipo || '—'} · {g.pago || '—'}{g.por && !g.importado ? ` · ${g.por}` : ''}</small>
                  {inc && <span className="fz-chip is-err">Incompleto</span>}
                </div>
                <div className="fz-ult-der">
                  <strong>{g.monto ? fmt2(g.monto) : g.pago === FREE ? 'Sin cargo' : 'Sin monto'}</strong>
                  <div className="fz-acciones">
                    {g.comprobante && <a className="fz-icono" href={g.comprobante.url} target="_blank" rel="noreferrer" title="Ver comprobante" aria-label="Ver comprobante">📎</a>}
                    {ctx.puedeEditar(g) && <button className="fz-icono" onClick={() => ctx.editar(g)} title="Editar" aria-label="Editar">✎</button>}
                    {ctx.puedeEditar(g) && <button className="fz-icono" onClick={() => ctx.borrar(g)} title="Eliminar" aria-label="Eliminar">🗑</button>}
                  </div>
                </div>
              </li>
            );
          })}
          {!ultimos.length && <li className="fz-sub">Todavía no hay gastos cargados.</li>}
        </ul>
      </aside>
      </div>
    </div>
  );
}
