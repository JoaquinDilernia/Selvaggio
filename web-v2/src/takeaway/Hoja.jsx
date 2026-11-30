import { useEffect, useRef } from 'react';

/** Bottom sheet accesible: Escape y click afuera cierran, bloquea el scroll de atrás y devuelve el foco. */
export default function Hoja({ etiqueta, onCerrar, children, ancho }) {
  const caja = useRef(null);
  useEffect(() => {
    const previo = document.activeElement;
    const esc = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    caja.current?.focus();
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = overflow;
      if (previo && typeof previo.focus === 'function') previo.focus();
    };
  }, [onCerrar]);

  return (
    <div className="ta-hoja" role="dialog" aria-modal="true" aria-label={etiqueta} onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className={`ta-hoja__in${ancho ? ' ta-hoja__in--ancha' : ''}`} ref={caja} tabIndex={-1}>
        <div className="ta-hoja__grab" aria-hidden="true" />
        <button type="button" className="ta-x" aria-label="Cerrar" onClick={onCerrar}>×</button>
        {children}
      </div>
    </div>
  );
}
