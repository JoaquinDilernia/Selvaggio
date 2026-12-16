import { useEffect, useState } from 'react';

// Formato único para fotos del espacio y flyers de la agenda (pedido de Tomi 16/12):
// vertical 4:5, 1080 × 1350 px. La web las muestra enteras (sin recortar); acá se
// avisa si la imagen cargada no cumple el formato recomendado.
export const AYUDA_FORMATO = 'Subí la imagen en vertical 4:5 (1080 × 1350 px). Dejá el texto lejos de los bordes.';

// Medidas de cada imagen de la web (las muestra la pestaña "Imágenes y tamaños" del admin).
export const FORMATOS = {
  flyer: { ratio: 4 / 5, w: 1080, h: 1350, nombre: 'vertical 4:5', ayuda: AYUDA_FORMATO },
  galeria: { ratio: 4 / 3, w: 1600, h: 1200, nombre: 'horizontal 4:3', ayuda: 'Subí la foto en horizontal 4:3 (1600 × 1200 px). En la grilla se ve recortada a 4:3; al tocarla se ve entera.' },
  prensa: { ratio: 16 / 9, w: 1600, h: 900, nombre: 'horizontal 16:9', ayuda: 'Subí la imagen en horizontal 16:9 (1600 × 900 px), con lo importante en el centro.' },
};

export function FormatoAyuda({ tipo = 'flyer' }) {
  return <p style={{ fontSize: 12, color: '#8a8279', margin: '4px 0 6px' }}>📐 {FORMATOS[tipo].ayuda}</p>;
}

/** Vista previa entera (sin recortar) + aviso si no es 4:5 o es más chica que 1080 × 1350. */
export function VistaFormato({ src, children, tipo = 'flyer' }) {
  const f = FORMATOS[tipo];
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
  const noEs45 = ratio != null && Math.abs(ratio - f.ratio) > 0.03;
  const chica = medida && (medida.w < f.w || medida.h < f.h);
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ position: 'relative', display: 'inline-block' }}>
        <div style={{ width: f.ratio < 1 ? 160 : 240, aspectRatio: String(f.ratio), background: '#0B0909', borderRadius: 6, overflow: 'hidden' }}>
          <img src={src} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        {children}
      </div>
      {medida && (noEs45 || chica) && (
        <p style={{ fontSize: 12, color: '#9a3412', background: '#fff1e6', border: '1px solid #f5c9a8', padding: '6px 10px', borderRadius: 6, margin: '6px 0 0', maxWidth: 360 }}>
          ⚠ No es el formato recomendado ({medida.w} × {medida.h} px
          {noEs45 ? `, no es ${f.nombre}` : `, más chica que ${f.w} × ${f.h}`}).
          {tipo === 'flyer' ? ' En la web se va a ver entera, con fondo oscuro alrededor.' : ' En la web se va a recortar para llenar el recuadro.'}
        </p>
      )}
    </div>
  );
}

/** Guía de tamaños para la pestaña "Imágenes y tamaños" de Edición web. */
export function GuiaImagenes() {
  const filas = [
    ['Flyers de la agenda (Gestión → Eventos)', 'Vertical 4:5', '1080 × 1350 px', 'Mismo formato que Instagram. Dejá 60 px de margen sin texto en los bordes. Se ve entero, nunca se corta.'],
    ['Imagen del popup de un evento', 'Vertical 4:5', '1080 × 1350 px', 'Si no subís una, usa el flyer del evento.'],
    ['Fotos de platos (Edición web → Platos)', 'Vertical 4:5', '1080 × 1350 px', 'Al subirla elegís el recorte y se comprime sola.'],
    ['Productos del Take away', 'Vertical 4:5', '1080 × 1350 px', 'Al subirla elegís el recorte. Sin foto se ve fondo oscuro con el nombre.'],
    ['Galería (Contenido → Galería)', 'Horizontal 4:3', '1600 × 1200 px', 'En la grilla se ve recortada a 4:3; al tocarla se abre entera.'],
    ['Prensa (Contenido → Prensa)', 'Horizontal 16:9', '1600 × 900 px', 'Lo importante en el centro: los bordes pueden recortarse.'],
    ['Fotos del espacio en "¿Qué querés reservar?"', 'Vertical 4:5', '1080 × 1350 px', 'Hoy son fijas: pasáselas a Joaco con lo importante en el centro.'],
  ];
  const td = { padding: '10px 12px', borderTop: '1px solid #eee', verticalAlign: 'top', fontSize: 14 };
  return (
    <div>
      <p className="atw__auto-ayuda">Medidas para que ninguna imagen se corte ni desordene la web. Si subís otra medida igual se ve, pero el admin te avisa.</p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', maxWidth: 900, borderCollapse: 'collapse', background: '#fff', borderRadius: 8 }}>
          <thead><tr>{['Dónde', 'Formato', 'Medida', 'Tené en cuenta'].map((h) => <th key={h} style={{ ...td, borderTop: 0, textAlign: 'left', fontSize: 12, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a8279' }}>{h}</th>)}</tr></thead>
          <tbody>{filas.map((f) => <tr key={f[0]}>{f.map((c, i) => <td key={i} style={{ ...td, fontWeight: i === 2 ? 600 : 400, whiteSpace: i === 2 ? 'nowrap' : 'normal' }}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
