import { useEffect, useState } from 'react';

/**
 * Comprobante (foto o PDF) con vista previa. En el celular, "accept" con
 * image/* deja elegir entre cámara y galería.
 */
export default function Comprobante({ id, archivo, setArchivo, actual, onQuitarActual, label = 'Comprobante · foto o PDF' }) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!archivo || !archivo.type.startsWith('image/')) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(archivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const thumb = archivo ? preview : actual?.tipo === 'img' ? actual.url : '';

  return (
    <div className="fz-field fz-span">
      <span className="fz-label">{label}</span>
      {archivo || actual ? (
        <div className="fz-file">
          {thumb ? <img className="fz-thumb" src={thumb} alt="" /> : <span className="fz-thumb is-pdf" aria-hidden="true">PDF</span>}
          {archivo
            ? <span className="fz-file-name">{archivo.name}</span>
            : <a className="fz-file-name" href={actual.url} target="_blank" rel="noreferrer">{actual.nombre || 'Ver comprobante'}</a>}
          <button type="button" className="fz-link" onClick={() => (archivo ? setArchivo(null) : onQuitarActual?.())}>Quitar</button>
        </div>
      ) : (
        <label className="fz-upload" htmlFor={id}>
          <input id={id} type="file" accept="image/*,application/pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
          Sacar foto o adjuntar archivo
        </label>
      )}
    </div>
  );
}
