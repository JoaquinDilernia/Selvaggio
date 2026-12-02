import { useEffect, useRef, useState } from 'react';

// Fotos del take away: siempre verticales 4:5, mínimo 1080 × 1350 (pedido 2/12).
// El admin elige el recuadro (arrastrar + zoom) y la foto sale recortada y comprimida.
export const FOTO_W = 1080;
export const FOTO_H = 1350;
const MAX_KB = 450;

const cargarImagen = (src) => new Promise((ok, mal) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => mal(new Error('No se pudo abrir la foto. Probá con JPG o PNG.'));
  img.src = src;
});

const aBlob = (canvas, q) => new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', q));

/** Modal de recorte. onListo(File 1080×1350 jpg) · onCancelar(). */
export default function RecorteFoto({ file, onListo, onCancelar }) {
  const [img, setImg] = useState(null);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [guardando, setGuardando] = useState(false);
  const arrastre = useRef(null);

  // Tamaño del recuadro en pantalla.
  const W = Math.min(320, (typeof window !== 'undefined' ? window.innerWidth : 400) - 64);
  const H = Math.round(W * FOTO_H / FOTO_W);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    cargarImagen(url).then((i) => {
      const base = Math.max(W / i.naturalWidth, H / i.naturalHeight);
      if (W / base < FOTO_W - 1 || H / base < FOTO_H - 1) {
        setError(`La foto es chica (${i.naturalWidth} × ${i.naturalHeight} px). Tiene que tener al menos ${FOTO_W} × ${FOTO_H} px en vertical.`);
      }
      setImg(i);
      setPos({ x: (W - i.naturalWidth * base) / 2, y: (H - i.naturalHeight * base) / 2 });
    }).catch((e) => setError(e.message));
    return () => URL.revokeObjectURL(url);
  }, [file, W, H]);

  const base = img ? Math.max(W / img.naturalWidth, H / img.naturalHeight) : 1;
  // Zoom máximo: que el recorte siga teniendo al menos 1080 px de ancho reales.
  const maxZoom = img ? Math.max(1, Math.min(4, W / (FOTO_W * base))) : 1;
  const escala = base * zoom;
  const ancho = img ? img.naturalWidth * escala : 0;
  const alto = img ? img.naturalHeight * escala : 0;
  const limitar = (p, a = ancho, h = alto) => ({ x: Math.min(0, Math.max(W - a, p.x)), y: Math.min(0, Math.max(H - h, p.y)) });

  function cambiarZoom(z) {
    if (!img) return;
    // Zoom centrado en el medio del recuadro.
    const e2 = base * z;
    const cx = (W / 2 - pos.x) / escala, cy = (H / 2 - pos.y) / escala;
    setZoom(z);
    setPos(limitar({ x: W / 2 - cx * e2, y: H / 2 - cy * e2 }, img.naturalWidth * e2, img.naturalHeight * e2));
  }

  const abajo = (e) => { arrastre.current = { x: e.clientX, y: e.clientY, p: pos }; e.currentTarget.setPointerCapture(e.pointerId); };
  const mover = (e) => {
    const a = arrastre.current;
    if (!a) return;
    setPos(limitar({ x: a.p.x + e.clientX - a.x, y: a.p.y + e.clientY - a.y }));
  };
  const arriba = () => { arrastre.current = null; };

  async function usar() {
    setGuardando(true);
    try {
      const c = document.createElement('canvas');
      c.width = FOTO_W; c.height = FOTO_H;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -pos.x / escala, -pos.y / escala, W / escala, H / escala, 0, 0, FOTO_W, FOTO_H);
      let blob = null;
      for (const q of [0.86, 0.8, 0.72, 0.64]) {
        blob = await aBlob(c, q);
        if (blob && blob.size <= MAX_KB * 1024) break;
      }
      if (!blob) throw new Error('No se pudo comprimir la foto');
      const nombre = (file.name || 'foto').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_').slice(0, 40);
      onListo(new File([blob], `${nombre}_4x5.jpg`, { type: 'image/jpeg' }));
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  }

  return (
    <div className="atw__modal-overlay" onClick={onCancelar}>
      <div className="atw__modal atw__recorte" onClick={(e) => e.stopPropagation()}>
        <div className="atw__modal-head">
          <span className="atw__modal-title">Recortar foto (vertical 4:5)</span>
          <button type="button" className="atw__modal-close" onClick={onCancelar}>✕</button>
        </div>
        <div className="atw__modal-body">
          {error && <p className="atw__recorte-error">{error}</p>}
          {img && !error && (
            <>
              <p className="atw__recorte-hint">Arrastrá la foto para elegir qué se ve. Queda en {FOTO_W} × {FOTO_H} px.</p>
              <div
                className="atw__recorte-marco"
                style={{ width: W, height: H }}
                onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba}
              >
                <img src={img.src} alt="" draggable={false} style={{ width: ancho, height: alto, transform: `translate(${pos.x}px, ${pos.y}px)` }} />
              </div>
              {maxZoom > 1.01 && (
                <label className="atw__recorte-zoom">
                  Zoom
                  <input type="range" min={1} max={maxZoom} step={0.01} value={zoom} onChange={(e) => cambiarZoom(Number(e.target.value))} />
                </label>
              )}
            </>
          )}
          <div className="atw__form-actions" style={{ marginTop: 14 }}>
            {!error && <button type="button" className="atw__form-submit" disabled={!img || guardando} onClick={usar}>{guardando ? 'Preparando…' : 'Usar esta foto'}</button>}
            <button type="button" className="atw__form-cancel" onClick={onCancelar}>{error ? 'Elegir otra' : 'Cancelar'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
