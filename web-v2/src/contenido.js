import { useEffect, useState } from 'react';
import { api } from './api.js';

// Contenido editable desde el admin (platos, maridaje, contacto). Se pide una
// sola vez por visita; si falla, las secciones muestran lo del diseño.
let pedido = null;
export function useContenido() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let vivo = true;
    pedido = pedido || api.contenido().catch(() => { pedido = null; return null; });
    pedido.then((d) => { if (vivo) setC(d); });
    return () => { vivo = false; };
  }, []);
  return c;
}
