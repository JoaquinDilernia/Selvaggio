import { esSeccionVino, cepasPara, opcionDeCepa } from './vino.js';
import { tipoOpcionVino } from './maridaje.js';

const RE_PERSONAS = /\s*para\s+(\d+)\s+personas?/i;

/** Lo que se puede leer del nombre y las secciones de una picada del catálogo. */
export function infoPicada(p) {
  const m = p.nombre.match(RE_PERSONAS);
  const secVino = p.secciones.find(esSeccionVino) ?? null;
  return {
    corto: m ? p.nombre.replace(RE_PERSONAS, '').trim() : p.nombre,
    personas: m ? Number(m[1]) : null,
    vinos: secVino ? (secVino.limite || 1) : 0,
    secVino,
  };
}

/** "Para 2 · con 1 vino" (solo lo que se sabe). */
export function subtituloPicada(p) {
  const i = infoPicada(p);
  return [i.personas && `Para ${i.personas}`, i.vinos && `con ${i.vinos} ${i.vinos === 1 ? 'vino' : 'vinos'}`].filter(Boolean).join(' · ');
}

/** Picadas agrupadas por familia (mismo nombre, distinto tamaño), en el orden del catálogo. */
export function familias(picadas) {
  const map = new Map();
  for (const p of picadas) {
    const { corto, personas } = infoPicada(p);
    if (!map.has(corto)) map.set(corto, { nombre: corto, variantes: [] });
    map.get(corto).variantes.push({ p, personas });
  }
  return [...map.values()];
}

/**
 * Selecciones para una picada armada por el concierge: el/los vino/s según la
 * preferencia (y el maridaje de lo que lleva) y el resto de las secciones
 * completas hasta su límite.
 */
export function seleccionesSugeridas(p, preferencia) {
  const sel = {};
  for (const s of p.secciones) {
    if (esSeccionVino(s)) {
      const limite = s.limite || 1;
      const candidatas = preferencia && preferencia !== 'Sorprendeme'
        ? s.opciones.filter((o) => tipoOpcionVino(o.nombre) === preferencia)
        : s.opciones;
      const pool = candidatas.length ? candidatas : s.opciones;
      const ranking = cepasPara(`${p.nombre} ${p.descripcion || ''}`);
      const orden = [];
      for (const c of ranking) {
        const o = opcionDeCepa({ opciones: pool }, c);
        if (o && !orden.includes(o)) orden.push(o);
      }
      for (const o of pool) if (!orden.includes(o)) orden.push(o);
      sel[s.id] = orden.slice(0, limite).map((o) => o.id);
    } else {
      sel[s.id] = s.opciones.slice(0, s.limite || s.opciones.length).map((o) => o.id);
    }
  }
  return sel;
}

/** Nombres de las opciones elegidas en la sección de vino ("Malbec / Avatar"). */
export function vinosElegidos(p, selecciones) {
  const sec = p.secciones.find(esSeccionVino);
  if (!sec) return [];
  return sec.opciones.filter((o) => (selecciones?.[sec.id] || []).includes(o.id)).map((o) => o.nombre.replace(/\s+/g, ' ').trim());
}

/** Cómo se lee una picada en el carrito: "Picada Signature Charcuterie · Para 4". */
export function nombrePicada(p) {
  const { corto, personas } = infoPicada(p);
  return personas ? `${corto} · Para ${personas}` : corto;
}
