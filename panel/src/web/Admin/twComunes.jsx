import { useState, useEffect, useRef } from 'react';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { METADATA_CACHE } from '../utils/subirArchivos';
import RecorteFoto from './RecorteFoto.jsx';
import { storage } from '../firebase/config';

// Piezas compartidas por las pantallas de Take Away del admin.
export const DESC_MAX = 140;
export const CEPAS_VA_CON = ['Malbec', 'Cabernet Sauvignon', 'Cabernet Franc', 'Pinot Noir', 'Syrah', 'Merlot', 'Bonarda', 'Tannat', 'Chardonnay', 'Sauvignon Blanc', 'Torrontés', 'Rosé', 'Espumante', 'Vino blanco', 'Vino tinto'];

export function Toast({ message, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`atw__toast atw__toast--${type}`} onClick={onClose}>
      <span>{type === 'success' ? '✓' : '✕'}</span><span>{message}</span>
    </div>
  );
}

/** Sube una foto ya recortada a Storage. */
export function subirFotoTW(file, onProgreso, carpeta = 'tw_picadas') {
  return new Promise((ok, mal) => {
    const storageRef = ref(storage, `selvaggio/${carpeta}/${Date.now()}_${file.name}`);
    const task = uploadBytesResumable(storageRef, file, METADATA_CACHE);
    task.on('state_changed',
      snap => onProgreso(Math.round(snap.bytesTransferred / snap.totalBytes * 100)),
      mal,
      async () => ok(await getDownloadURL(task.snapshot.ref)));
  });
}

/** Campo de foto: elegir → recortar 4:5 → subir. */
export function CampoFoto({ imagen, onImagen, onSubiendo, onError, carpeta }) {
  const [recortar, setRecortar] = useState(null);
  const [progreso, setProgreso] = useState(null);
  const input = useRef(null);
  async function listo(file) {
    setRecortar(null);
    setProgreso(0); onSubiendo(true);
    try { onImagen(await subirFotoTW(file, setProgreso, carpeta)); }
    catch { onError('Error al subir la foto'); }
    finally { setProgreso(null); onSubiendo(false); }
  }
  return (
    <div className="atw__foto">
      <div className="atw__foto-prev">
        {imagen ? <img src={imagen} alt="" /> : <span className="atw__foto-sin">Sin foto: se muestra fondo oscuro con el nombre</span>}
      </div>
      <div className="atw__foto-acc">
        <p className="atw__foto-hint">Vertical 4:5 · mínimo 1080 × 1350 px. Al elegirla, la recortás y se comprime sola.</p>
        {progreso !== null ? (
          <div className="atw__upload-bar">
            <div className="atw__upload-bar__fill" style={{ width: `${progreso}%` }} />
            <span className="atw__upload-bar__label">{progreso}%</span>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="atw__img-pick" onClick={() => input.current?.click()}>{imagen ? '↻ Cambiar foto' : '↑ Subir foto'}</button>
            {imagen && <button type="button" className="atw__ing-del" onClick={() => onImagen('')}>Quitar foto</button>}
          </div>
        )}
        <input ref={input} type="file" accept="image/*" style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setRecortar(f); }} />
      </div>
      {recortar && <RecorteFoto file={recortar} onListo={listo} onCancelar={() => setRecortar(null)} />}
    </div>
  );
}

/** Descripción corta (1-2 líneas) con contador. */
export function CampoDescripcion({ value, onChange }) {
  return (
    <div className="atw__form-group" style={{ gridColumn: '1/-1' }}>
      <label>Descripción corta <span className="atw__cont">{value.length}/{DESC_MAX}</span></label>
      <textarea rows={2} maxLength={DESC_MAX} value={value} onChange={e => onChange(e.target.value)} placeholder="1 o 2 líneas: lo que ve el cliente en la tarjeta" />
    </div>
  );
}

/** Aclaraciones: presentación/peso, alérgenos y con qué vino va. */
export function CamposAclaraciones({ form, set }) {
  return (
    <>
      <p className="atw__sub">Aclaraciones</p>
      <div className="atw__form-row atw__form-row--3">
        <div className="atw__form-group">
          <label>Presentación / peso</label>
          <input type="text" value={form.presentacion} onChange={set('presentacion')} placeholder="Ej: 200 g · frasco 250 ml" />
        </div>
        <div className="atw__form-group">
          <label>Alérgenos</label>
          <input type="text" value={form.alergenos} onChange={set('alergenos')} placeholder="Ej: Lácteos, Gluten (o Ninguno conocido)" />
        </div>
        <div className="atw__form-group">
          <label>Va con (cepa)</label>
          <input type="text" list="atw-cepas" value={form.maridaje} onChange={set('maridaje')} placeholder="Ej: Malbec" />
          <datalist id="atw-cepas">{CEPAS_VA_CON.map(c => <option key={c} value={c} />)}</datalist>
        </div>
      </div>
    </>
  );
}


export const ETIQUETAS_SUGERIDAS = ['La más pedida', 'Nuevo', 'Recomendado', 'Edición limitada', 'De temporada'];

/** Etiqueta destacada que se ve en la web sobre la tarjeta ("La más pedida"). */
export function CampoEtiqueta({ value, onChange }) {
  return (
    <div className="atw__form-row">
      <div className="atw__form-group" style={{ gridColumn: '1/-1' }}>
        <label>Etiqueta destacada <small style={{ fontWeight: 400, color: '#8a7e76' }}>(opcional, se ve en la web sobre el producto)</small></label>
        <input type="text" list="atw-etiquetas" maxLength={28} value={value} onChange={onChange} placeholder="Ej: La más pedida" />
        <datalist id="atw-etiquetas">{ETIQUETAS_SUGERIDAS.map(e => <option key={e} value={e} />)}</datalist>
      </div>
    </div>
  );
}
