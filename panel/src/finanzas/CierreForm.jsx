import { useState } from 'react';
import Comprobante from './Comprobante';
import { finanzasApi } from './api';
import { MEDIOS, fmt2, fmtMonto, parseMonto, montoATexto, fechaLarga } from './calc';

const desdeCierre = (c) => ({
  ...Object.fromEntries(MEDIOS.map(([k]) => [k, montoATexto(c?.[k] || 0)])),
  cubiertos: c?.cubiertos ?? '',
  obs: c?.obs ?? '',
});

const cuando = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '');

/**
 * Cierre de caja del día: venta por medio de cobro, total calculado,
 * cubiertos y observaciones. Hay uno por fecha: si ya existe, se edita.
 */
export default function CierreForm({ ctx, fechaInicial, onSaved, enModal }) {
  const { cierres, hoy } = ctx;
  const [fecha, setFecha] = useState(fechaInicial || hoy);
  const existente = cierres.find((c) => c.fecha === fecha) ?? null;
  const [f, setF] = useState(() => desdeCierre(existente));
  const [archivo, setArchivo] = useState(null);
  const [quitar, setQuitar] = useState(false);
  const [estado, setEstado] = useState({ guardando: false, msg: '', err: false });
  const puede = !existente || ctx.reportes || existente.porId === ctx.agent?.id;
  const total = MEDIOS.reduce((a, [k]) => a + parseMonto(f[k]), 0);
  const p = enModal ? 'm-' : '';

  function cambiarFecha(v) {
    setFecha(v);
    setF(desdeCierre(cierres.find((c) => c.fecha === v)));
    setArchivo(null);
    setQuitar(false);
    setEstado({ guardando: false, msg: '', err: false });
  }

  async function guardar(e) {
    e.preventDefault();
    if (!fecha) return setEstado({ msg: 'Ingresá la fecha.', err: true });
    setEstado({ guardando: true, msg: '', err: false });
    try {
      const datos = { ...Object.fromEntries(MEDIOS.map(([k]) => [k, parseMonto(f[k])])), cubiertos: f.cubiertos, obs: f.obs };
      const r = await finanzasApi.guardarCierre(fecha, datos, archivo, quitar && !archivo);
      ctx.guardarCierreLocal(r.cierre);
      setArchivo(null);
      setQuitar(false);
      setEstado({ guardando: false, err: false, msg: r.editado ? `Cierre del ${fechaLarga(fecha)} actualizado.` : `Cierre del ${fechaLarga(fecha)} guardado.` });
      onSaved?.(r.cierre);
    } catch (err) {
      setEstado({ guardando: false, msg: err.message, err: true });
    }
  }

  return (
    <form className={enModal ? 'fz-stack' : 'fz-card fz-stack'} onSubmit={guardar} noValidate>
      {!enModal && (
        <div>
          <h2>Cierre del día</h2>
          <p className="fz-sub">Lo que se vendió, por medio de cobro · uno por día</p>
        </div>
      )}
      <div className="fz-field">
        <label htmlFor={`${p}fz-cfecha`}>Fecha *</label>
        <input id={`${p}fz-cfecha`} type="date" className="fz-input" max={hoy} value={fecha} onChange={(e) => cambiarFecha(e.target.value)} disabled={enModal} />
      </div>
      {existente && (
        <p className="fz-cierre-aviso">
          {puede ? 'Ya hay un cierre para este día: lo estás corrigiendo. ' : ''}
          Lo cargó {existente.por || '—'}{existente.creadoEn && !existente.importado ? ` el ${cuando(existente.creadoEn)}` : ''}
          {existente.editPor ? ` · editó ${existente.editPor} el ${cuando(existente.editEn)}` : ''}.
        </p>
      )}
      <fieldset className="fz-cierre-medios" disabled={!puede}>
        {MEDIOS.map(([k, label]) => (
          <div className="fz-field" key={k}>
            <label htmlFor={`${p}fz-c-${k}`}>{label}</label>
            <div className="fz-monto">
              <span aria-hidden="true">$</span>
              <input id={`${p}fz-c-${k}`} className="fz-input" inputMode="decimal" placeholder="0,00" value={f[k]}
                onChange={(e) => setF({ ...f, [k]: fmtMonto(e.target.value) })} />
            </div>
          </div>
        ))}
      </fieldset>
      <div className="fz-cierre-total" aria-live="polite"><span>Total del día</span><strong>{fmt2(total)}</strong></div>
      <fieldset className="fz-cierre-medios" disabled={!puede}>
        <div className="fz-field">
          <label htmlFor={`${p}fz-ccub`}>Cubiertos o tickets</label>
          <input id={`${p}fz-ccub`} className="fz-input" inputMode="numeric" placeholder="Opcional" value={f.cubiertos}
            onChange={(e) => setF({ ...f, cubiertos: e.target.value.replace(/\D/g, '').slice(0, 5) })} />
        </div>
        <div className="fz-field fz-rubro">
          <span>Ticket promedio</span>
          <strong>{Number(f.cubiertos) > 0 && total ? fmt2(total / Number(f.cubiertos)) : '—'}</strong>
        </div>
      </fieldset>
      <div className="fz-field">
        <label htmlFor={`${p}fz-cobs`}>Observaciones</label>
        <textarea id={`${p}fz-cobs`} className="fz-input" rows={2} placeholder="Ej: lluvia, evento en la Cava…" value={f.obs} disabled={!puede}
          onChange={(e) => setF({ ...f, obs: e.target.value })} />
      </div>
      {puede && (
        <Comprobante id={`${p}fz-ccomp`} label="Comprobante del cierre (opcional)" archivo={archivo} setArchivo={setArchivo}
          actual={quitar ? null : existente?.comprobante} onQuitarActual={() => setQuitar(true)} />
      )}
      {!puede && <p className="fz-msg is-warn">El cierre de este día ya lo cargó {existente.por}. Si hay que corregirlo, avisale a administración.</p>}
      {estado.msg && <p className={`fz-msg ${estado.err ? 'is-err' : 'is-ok'}`} role="status">{estado.msg}</p>}
      {puede && (
        <div className="fz-row fz-end">
          <button className="fz-btn is-primary" disabled={estado.guardando}>
            {estado.guardando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Guardar cierre'}
          </button>
        </div>
      )}
    </form>
  );
}
