import { useState } from 'react';
import Combo from './Combo';
import { CC, FREE, PAGOS, fmtMonto, sumarDias, faltan, parseMonto } from './calc';
import { finanzasApi } from './api';

export const formVacio = (fecha) => ({ fecha, monto: '', proveedor: '', tipo: '', pago: 'Efectivo', desc: '', vence: sumarDias(fecha, 15) });

// Form → lo que va al server (monto como número).
export const aGasto = (f) => ({ ...f, monto: f.pago === FREE ? 0 : parseMonto(f.monto), vence: f.pago === CC ? f.vence : '' });
export const faltanForm = (f, pagado = false) => faltan({ ...aGasto(f), pagado });

/**
 * Campos de un gasto, compartidos por Carga y Editar. Elegir proveedor
 * completa el tipo; "Sin cargo" pone monto 0; cuenta corriente pide vencimiento
 * (15 días por defecto). Un proveedor que no existe se da de alta acá mismo.
 */
export default function GastoForm({ f, set, idx, onCatalogo, archivo, setArchivo, comprobanteActual, onQuitarComprobante, compacto }) {
  const [nuevo, setNuevo] = useState(null); // { nombre, tipo, error, guardando }

  const cambiar = (k, v) => {
    const n = { ...f, [k]: k === 'monto' ? fmtMonto(v) : v };
    if (k === 'pago' && v === FREE) n.monto = '0';
    if (k === 'pago' && v === CC && !n.vence) n.vence = sumarDias(n.fecha, 15);
    if (k === 'fecha' && v) n.vence = sumarDias(v, 15);
    if (k === 'proveedor' && idx.tipoDe[v]) n.tipo = idx.tipoDe[v];
    set(n);
  };

  async function crearProveedor() {

    setNuevo((x) => ({ ...x, guardando: true, error: '' }));
    try {
      const r = await finanzasApi.nuevoProveedor(nuevo.nombre, nuevo.tipo);
      onCatalogo(r.proveedores);
      set({ ...f, proveedor: r.proveedor.nombre, tipo: r.proveedor.tipo });
      setNuevo(null);
    } catch (err) {
      setNuevo((x) => ({ ...x, guardando: false, error: err.message }));
    }
  }

  return (
    <div className={`fz-form ${compacto ? 'is-compacto' : ''}`}>
      <div className="fz-field">
        <label htmlFor="fz-fecha">Fecha *</label>
        <input id="fz-fecha" type="date" className="fz-input" required value={f.fecha} onChange={(e) => cambiar('fecha', e.target.value)} />
      </div>
      <div className="fz-field">
        <label htmlFor="fz-monto">Monto (ARS)</label>
        <div className="fz-monto">
          <span aria-hidden="true">$</span>
          <input id="fz-monto" className="fz-input" inputMode="decimal" placeholder="0,00" value={f.monto}
            disabled={f.pago === FREE} onChange={(e) => cambiar('monto', e.target.value)} />
        </div>
      </div>

      <Combo label="Proveedor" value={f.proveedor} opciones={idx.proveedores} placeholder="Escribí para buscar… ej: wapi"
        pista={(p) => idx.tipoDe[p]} onChange={(v) => cambiar('proveedor', v)}
        onNuevo={(nombre) => setNuevo({ nombre, tipo: f.tipo || '', error: '' })}
        nuevoTxt={(n) => `+ Agregar «${n}» como proveedor nuevo`} />
      <Combo label="Tipo de gasto" value={f.tipo} opciones={idx.tipos} placeholder="Se completa con el proveedor"
        pista={(t) => idx.rubroDe[t]} onChange={(v) => cambiar('tipo', v)} />

      {nuevo && (
        <div className="fz-nuevo" role="group" aria-label="Proveedor nuevo">
          <strong>Proveedor nuevo: {nuevo.nombre}</strong>
          <label htmlFor="fz-nuevo-tipo">¿Qué le comprás?</label>
          <select id="fz-nuevo-tipo" className="fz-input" required value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value })}>
            <option value="">Elegí el tipo de gasto</option>
            {idx.rubrosCompletos.map((r) => (
              <optgroup key={r.nombre} label={r.nombre}>{r.tipos.map((t) => <option key={t}>{t}</option>)}</optgroup>
            ))}
          </select>
          {nuevo.error && <p className="fz-msg is-err">{nuevo.error}</p>}
          <div className="fz-row">
            <button type="button" className="fz-btn" onClick={() => setNuevo(null)}>Cancelar</button>
            <button type="button" className="fz-btn is-primary" onClick={crearProveedor} disabled={!nuevo.tipo || nuevo.guardando}>{nuevo.guardando ? 'Agregando…' : 'Agregar proveedor'}</button>
          </div>
        </div>
      )}

      <div className="fz-field">
        <label htmlFor="fz-pago">Forma de pago</label>
        <select id="fz-pago" className="fz-input" value={f.pago} onChange={(e) => cambiar('pago', e.target.value)}>
          {!f.pago && <option value="">Sin completar</option>}
          {PAGOS.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      {f.pago === CC ? (
        <div className="fz-field">
          <label htmlFor="fz-vence">Vence el pago</label>
          <input id="fz-vence" type="date" className="fz-input" value={f.vence} onChange={(e) => cambiar('vence', e.target.value)} />
        </div>
      ) : <div className="fz-field fz-rubro"><span>Rubro</span><strong>{idx.rubroDe[f.tipo] || '—'}</strong></div>}

      <div className="fz-field fz-span">
        <label htmlFor="fz-desc">Descripción</label>
        <textarea id="fz-desc" className="fz-input" rows={2} placeholder="Ej: burratinas x45 / brie x2" value={f.desc} onChange={(e) => cambiar('desc', e.target.value)} />
      </div>

      <div className="fz-field fz-span">
        <span className="fz-label">Comprobante · foto o PDF</span>
        {archivo ? (
          <div className="fz-file">
            <span>📎 {archivo.name}</span>
            <button type="button" className="fz-link" onClick={() => setArchivo(null)}>Quitar</button>
          </div>
        ) : comprobanteActual ? (
          <div className="fz-file">
            <a href={comprobanteActual.url} target="_blank" rel="noreferrer">📎 {comprobanteActual.nombre || 'Ver comprobante'}</a>
            <button type="button" className="fz-link" onClick={onQuitarComprobante}>Quitar</button>
          </div>
        ) : (
          <label className="fz-upload">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
            Sacar foto o adjuntar archivo
          </label>
        )}
      </div>
    </div>
  );
}
