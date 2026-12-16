import { useEffect, useState } from 'react';

// Formato único para fotos del espacio y flyers de la agenda (pedido de Tomi 16/12):
// vertical 4:5, 1080 × 1350 px. La web las muestra enteras (sin recortar); acá se
// avisa si la imagen cargada no cumple el formato recomendado.
export const AYUDA_FORMATO = 'Subí la imagen en vertical 4:5 (1080 × 1350 px). Dejá el texto lejos de los bordes.';

export function FormatoAyuda() {
  return <p style={{ fontSize: 12, color: '#8a8279', margin: '4px 0 6px' }}>{AYUDA_FORMATO}</p>;
}

/** Vista previa entera (sin recortar) + aviso si no es 4:5 o es más chica que 1080 × 1350. */
export function VistaFormato({ src, children }) {
  const [medida, setMedida] = useState(null);
  useEffect(() => {
    setMedida(null);
    if (!src) return undefined;
    let vivo = true;
    const img = new Image();
    img.onload = () => { if (vivo) setMedida({ w: img.naturalWidth, h: img.naturalHeight }); };
    img.src = src;
    return () => { vivo = false; };
  }, [src]);
  if (!src) return null;
  const ratio = medida ? medida.w / medida.h : null;
  const noEs45 = ratio != null && Math.abs(ratio - 0.8) > 0.03;
  const chica = medida && (medida.w < 1080 || medida.h < 1350);
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ position: 'relative', display: 'inline-block' }}>
        <div style={{ width: 160, aspectRatio: '4 / 5', background: '#0B0909', borderRadius: 6, overflow: 'hidden' }}>
          <img src={src} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        {children}
      </div>
      {medida && (noEs45 || chica) && (
        <p style={{ fontSize: 12, color: '#9a3412', background: '#fff1e6', border: '1px solid #f5c9a8', padding: '6px 10px', borderRadius: 6, margin: '6px 0 0', maxWidth: 360 }}>
          ⚠ No es el formato recomendado ({medida.w} × {medida.h} px
          {noEs45 ? ', no es vertical 4:5' : ', más chica que 1080 × 1350'}). En la web se va a ver entera, con fondo oscuro alrededor.
        </p>
      )}
    </div>
  );
}
