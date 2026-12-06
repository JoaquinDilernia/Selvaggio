import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useContenido } from './contenido.js';

// Textos de la web editables desde el admin (Contenido web → Web nueva → Textos), tanda 3.
// t(clave, textoDelDiseño, plantilla?): lo cargado en el admin o, si no hay nada, lo del
// diseño. Las plantillas usan {precio} {sena} {min} {max} con la config real de La Cava
// (Gestión → Capacidad); mientras carga o si falla se ve el texto del diseño tal cual.
// Los extras de La Cava (DJ, cata) salen de la misma config: nombre, duración, precio y si se ofrecen.

let pedidoCfg = null;
function useConfigReservas() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let vivo = true;
    pedidoCfg = pedidoCfg || api.configReservas().catch(() => { pedidoCfg = null; return null; });
    pedidoCfg.then((d) => { if (vivo) setC(d); });
    return () => { vivo = false; };
  }, []);
  return c;
}

export const pesos = (n) => `$${Number(n).toLocaleString('es-AR')}`;

/** Completa {precio} {sena} {min} {max}; null si falta alguno (p. ej. La Cava sin máximo). */
export function completar(texto, cfg) {
  if (!texto.includes('{')) return texto;
  if (!cfg) return null;
  const v = {
    precio: cfg.cavaPrecioPersona ? pesos(cfg.cavaPrecioPersona) : null,
    sena: cfg.cavaSena ? pesos(cfg.cavaSena) : null,
    min: cfg.cavaMinimo ? String(cfg.cavaMinimo) : null,
    max: cfg.cavaMaximo ? String(cfg.cavaMaximo) : null,
  };
  let falta = false;
  const out = texto.replace(/\{(precio|sena|min|max)\}/g, (m, k) => v[k] ?? ((falta = true), m));
  return falta ? null : out;
}

export function useTextos() {
  const contenido = useContenido();
  const cfg = useConfigReservas();
  const textos = contenido?.textos || {};

  const t = (clave, delDiseno, plantilla) => {
    return completar(textos[clave] || plantilla || delDiseno, cfg) ?? delDiseno;
  };
  const extra = (id) => cfg?.extrasCava?.find((x) => x.id === id);
  const extraTxt = (id, campo, delDiseno) => {
    const x = extra(id);
    if (!x) return delDiseno;
    return campo === 'nombre' ? x.nombre : [x.detalle, pesos(x.precio)].filter(Boolean).join(' · ');
  };
  // Sin config todavía se muestran (como en el diseño); con config, solo los que se ofrecen.
  const extraOn = (id) => !cfg?.extrasCava || (id === 'algun' ? cfg.extrasCava.length > 0 : !!extra(id));
  return { t, extraTxt, extraOn };
}
