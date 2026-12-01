import { useEffect, useRef, useState } from 'react';
import GastoForm, { aGasto, faltanForm } from './GastoForm';
import CierreForm from './CierreForm';
import { finanzasApi } from './api';
import { CC, FORMAS_PAGO_CC, fmt2, montoATexto, sum, sumarDias, dFmt } from './calc';

const cuando = (iso) => new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });

function Modal({ titulo, onClose, children, ancho }) {
  const ref = useRef(null);
  const cerrar = useRef(onClose);
  cerrar.current = onClose;
  // Solo al abrir: si dependiera de onClose (función nueva en cada render)
  // volvería a enfocar el primer campo con cada tecla.
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') cerrar.current(); };
    document.addEventListener('keydown', esc);
    ref.current?.querySelector('input, select, textarea, button')?.focus();
    return () => document.removeEventListener('keydown', esc);
  }, []);
  return (
    <div className="fz-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fz-modal-box" role="dialog" aria-modal="true" aria-label={titulo} style={ancho ? { maxWidth: ancho } : undefined} ref={ref}>
        <div className="fz-modal-head">
          <h2>{titulo}</h2>
          <button className="fz-x" onClick={onClose} aria-label="Cerrar">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EditarGasto({ gasto, ctx, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    fecha: gasto.fecha, monto: montoATexto(gasto.monto), proveedor: gasto.proveedor, tipo: gasto.tipo,
    pago: gasto.pago, desc: gasto.desc, vence: gasto.vence || (gasto.pago === CC ? sumarDias(gasto.fecha, 15) : ''),
  }));
  const [archivo, setArchivo] = useState(null);
  const [quitar, setQuitar] = useState(false);
  const [estado, setEstado] = useState({ guardando: false, error: '' });
  const falta = faltanForm(f, gasto.pagado);

  async function guardar(e) {
    e.preventDefault();
    setEstado({ guardando: true, error: '' });
    try {
      const r = await finanzasApi.editar(gasto.id, aGasto(f), archivo, quitar && !archivo);
      onSaved(r.gasto);
    } catch (err) {
      setEstado({ guardando: false, error: err.message });
    }
  }

  return (
    <Modal titulo="Editar gasto" onClose={onClose} ancho={720}>
      <form onSubmit={guardar}>
        {falta.length > 0 && <p className="fz-msg is-warn">Falta: {falta.join(', ')}</p>}
        <GastoForm f={f} set={setF} idx={ctx.idx} onCatalogo={ctx.setCatalogoProveedores} compacto
          archivo={archivo} setArchivo={setArchivo}
          comprobanteActual={quitar ? null : gasto.comprobante} onQuitarComprobante={() => setQuitar(true)} />
        <p className="fz-meta">
          Cargó {gasto.por || '—'}{gasto.creadoEn && !gasto.importado ? ` el ${cuando(gasto.creadoEn)}` : ''}
          {gasto.editPor ? ` · última edición: ${gasto.editPor}${gasto.editEn ? ` el ${cuando(gasto.editEn)}` : ''}` : ''}
          {gasto.pagado && gasto.fechaPago ? ` · pagado el ${dFmt(gasto.fechaPago)} (${gasto.pagoForma})${gasto.pagoPor ? ` por ${gasto.pagoPor}` : ''}` : ''}
        </p>
        {gasto.original && (
          <p className="fz-meta">
            Dato original ({gasto.original.hoja} fila {gasto.original.fila}): {[gasto.original.proveedor || 'sin proveedor', gasto.original.tipo || 'sin tipo', gasto.original.monto != null && gasto.original.monto !== '' ? fmt2(Number(gasto.original.monto) || 0) : 'sin monto', gasto.original.pago || 'sin forma de pago'].join(' · ')}
          </p>
        )}
        {estado.error && <p className="fz-msg is-err">{estado.error}</p>}
        <div className="fz-row fz-end">
          <button type="button" className="fz-btn" onClick={onClose}>Cancelar</button>
          <button className="fz-btn is-primary" disabled={estado.guardando}>{estado.guardando ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function PagarDialog({ ids, ctx, onClose, onPaid }) {
  const lista = ctx.gastos.filter((g) => ids.includes(g.id));
  const [fecha, setFecha] = useState(ctx.hoy);
  const [forma, setForma] = useState('Transferencia');
  const [estado, setEstado] = useState({ guardando: false, error: '' });
  const provs = [...new Set(lista.map((g) => g.proveedor || 'Sin proveedor'))].join(', ');

  async function pagar(e) {
    e.preventDefault();
    setEstado({ guardando: true, error: '' });
    try {
      const r = await finanzasApi.pagar(ids, fecha, forma);
      onPaid(r.gastos);
    } catch (err) {
      setEstado({ guardando: false, error: err.message });
    }
  }

  return (
    <Modal titulo={lista.length === 1 ? 'Registrar pago' : `Pagar ${lista.length} compras`} onClose={onClose} ancho={460}>
      <form onSubmit={pagar} className="fz-stack">
        <p className="fz-sub">{lista.length} {lista.length === 1 ? 'compra' : 'compras'} · {provs} · total <strong>{fmt2(sum(lista))}</strong></p>
        <div className="fz-grid2">
          <div className="fz-field">
            <label htmlFor="fz-pfecha">Fecha de pago</label>
            <input id="fz-pfecha" type="date" className="fz-input" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="fz-field">
            <label htmlFor="fz-pforma">Cómo se pagó</label>
            <select id="fz-pforma" className="fz-input" value={forma} onChange={(e) => setForma(e.target.value)}>
              {FORMAS_PAGO_CC.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
        </div>
        {estado.error && <p className="fz-msg is-err">{estado.error}</p>}
        <div className="fz-row fz-end">
          <button type="button" className="fz-btn" onClick={onClose}>Cancelar</button>
          <button className="fz-btn is-primary" disabled={estado.guardando}>{estado.guardando ? 'Registrando…' : 'Confirmar pago'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmarBorrado({ gasto, onClose, onDeleted }) {
  const [estado, setEstado] = useState({ guardando: false, error: '' });
  async function borrar() {
    setEstado({ guardando: true, error: '' });
    try {
      await finanzasApi.borrar(gasto.id);
      onDeleted(gasto.id);
    } catch (err) {
      setEstado({ guardando: false, error: err.message });
    }
  }
  return (
    <Modal titulo="¿Eliminar este gasto?" onClose={onClose} ancho={440}>
      <div className="fz-stack">
        <p><strong>{gasto.proveedor || 'Sin proveedor'}</strong> · {dFmt(gasto.fecha)} · {gasto.monto ? fmt2(gasto.monto) : 'sin monto'}</p>
        <p className="fz-sub">Deja de contar en todos los reportes. Queda registrado quién lo borró.</p>
        {estado.error && <p className="fz-msg is-err">{estado.error}</p>}
        <div className="fz-row fz-end">
          <button className="fz-btn" onClick={onClose}>Cancelar</button>
          <button className="fz-btn is-danger" onClick={borrar} disabled={estado.guardando}>{estado.guardando ? 'Eliminando…' : 'Eliminar'}</button>
        </div>
      </div>
    </Modal>
  );
}

export function EditarCierre({ cierre, ctx, onClose, onSaved, onDeleted }) {
  const [borrar, setBorrar] = useState({ confirmando: false, guardando: false, error: '' });
  async function eliminar() {
    setBorrar({ confirmando: true, guardando: true, error: '' });
    try {
      await finanzasApi.borrarCierre(cierre.fecha);
      onDeleted(cierre.fecha);
    } catch (err) {
      setBorrar({ confirmando: true, guardando: false, error: err.message });
    }
  }
  return (
    <Modal titulo={`Cierre del ${dFmt(cierre.fecha)}/${cierre.fecha.slice(0, 4)}`} onClose={onClose} ancho={560}>
      <CierreForm ctx={ctx} fechaInicial={cierre.fecha} onSaved={onSaved} enModal />
      {ctx.reportes && (
        <div className="fz-row fz-between fz-borde-top">
          {borrar.confirmando ? (
            <>
              <span className="fz-sub">¿Eliminar el cierre de este día? Queda registrado quién lo borró.</span>
              <div className="fz-row">
                <button className="fz-btn" onClick={() => setBorrar({ confirmando: false, guardando: false, error: '' })}>No</button>
                <button className="fz-btn is-danger" onClick={eliminar} disabled={borrar.guardando}>{borrar.guardando ? 'Eliminando…' : 'Sí, eliminar'}</button>
              </div>
            </>
          ) : <button className="fz-link" onClick={() => setBorrar({ confirmando: true, guardando: false, error: '' })}>Eliminar este cierre</button>}
        </div>
      )}
      {borrar.error && <p className="fz-msg is-err">{borrar.error}</p>}
    </Modal>
  );
}
