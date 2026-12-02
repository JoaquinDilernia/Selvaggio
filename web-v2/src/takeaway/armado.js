// "Experiencia a medida": arma el pedido con 4 respuestas (pedido de Sofi, 2/12).
//  - Picada según la cantidad de personas (Para 2 / Para 4) y la ocasión.
//  - 2 platitos según la ocasión, +1 cada 4 personas.
//  - Vino de la cepa elegida, 1 botella cada 2 o 3 personas. Las picadas ya traen
//    vino (1 la "Para 2", 2 la "Para 4"): ese vino se elige de la cepa preferida y
//    solo se suman botellas aparte si no alcanza.
//  - Se filtra por lo que hay que evitar (alérgenos cargados + lo que es carne/pescado).
import { familias, seleccionesSugeridas, infoPicada } from './picadas.js';
import { esVino, tipoVino } from './maridaje.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const PREGUNTAS = [
  { k: 'personas', t: '¿Para cuántas personas?', o: [['2', '2'], ['3-4', '3 a 4'], ['5-6', '5 a 6'], ['7+', '7 o más']] },
  { k: 'ocasion', t: '¿Qué ocasión?', o: [['cena', 'Cena tranqui'], ['juntada', 'Juntada con amigos'], ['festejo', 'Festejo'], ['previa', 'Previa']] },
  { k: 'vino', t: '¿Qué vino prefieren?', o: [['Tinto', 'Tinto'], ['Blanco', 'Blanco'], ['Rosado', 'Rosado'], ['Burbujas', 'Espumante'], ['Sorprendeme', 'Que elija Selvaggio']] },
  { k: 'evitar', t: '¿Hay algo que evitar?', varias: true, o: [['nada', 'Nada'], ['tacc', 'Sin TACC'], ['vegetariano', 'Vegetariano'], ['lactosa', 'Sin lactosa'], ['frutos', 'Sin frutos secos']] },
];

// Personas que se toman para calcular cada rango.
const PERSONAS = { '2': 2, '3-4': 4, '5-6': 6, '7+': 8 };
// Tamaños de picada por rango: [personas de la variante, cantidad].
const PICADAS_POR = { '2': [[2, 1]], '3-4': [[4, 1]], '5-6': [[4, 1], [2, 1]], '7+': [[4, 2]] };

// Qué picada y qué platitos van mejor con cada ocasión (palabras del nombre).
const PICADA_OCASION = { cena: /quesos/, juntada: /charcuterie/, festejo: /degustacion|completa/, previa: /charcuterie/ };
const PLATITOS_OCASION = {
  cena: ['brie', 'camembert', 'honey', 'burratina'],
  juntada: ['burratina', 'jamon y melon', 'boquerones', 'honey'],
  festejo: ['trucha', 'burratina', 'camembert', 'jamon y melon'],
  previa: ['boquerones', 'jamon y melon', 'flore', 'trucha'],
};

// Restricciones: qué alérgeno cargado las descarta.
const ALERGENO = { tacc: /gluten|tacc|trigo/, lactosa: /lacte|lactosa|leche/, frutos: /frutos secos|nuez|nueces|almendra|avellana|mani|pistacho/ };
// Vegetariano: carne o pescado en nombre, ingredientes o alérgenos.
const CARNE = /jamon|crudo|serrano|salame|salami|bondiola|panceta|prosciutto|charcut|fiambre|lomo|mortadela|chorizo|pollo|carne|trucha|salmon|boqueron|anchoa|atun|pescado|langostino|mariscos?\b|degustacion selvaggio completa/;

/** ¿El producto (adicional o picada) se puede ofrecer con estas restricciones? */
export function apto(prod, evitar = []) {
  const al = norm(prod.alergenos);
  const texto = norm([prod.nombre, prod.ingredientes, prod.descripcion, prod.categoria, prod.alergenos].filter(Boolean).join(' '));
  for (const r of evitar) {
    if (r === 'vegetariano') { if (CARNE.test(texto) || /pescado/.test(al)) return false; }
    else if (ALERGENO[r] && ALERGENO[r].test(al)) return false;
  }
  return true;
}

/** Restricciones que no se pueden asegurar en un producto (no tiene alérgenos cargados). */
export const sinDatos = (prod, evitar = []) => evitar.some((r) => r !== 'vegetariano' && r !== 'nada') && !String(prod.alergenos || '').trim();

const vinoDe = (preferencia) => (v) => {
  if (!preferencia || preferencia === 'Sorprendeme') return true;
  const t = tipoVino(v.categoria), n = norm(v.nombre);
  if (preferencia === 'Burbujas') return /espumante|brut|champ|sparkling/.test(n);
  if (preferencia === 'Rosado') return t === 'Rosados';
  if (preferencia === 'Blanco') return t === 'Blancos' && !/espumante|brut|champ/.test(n);
  return t === 'Tintos' && !/espumante|brut|champ/.test(n);
};

/**
 * Arma el pedido. Devuelve líneas { tipo: 'picada'|'adicional', ... , cantidad }.
 * Picadas: { picada, selecciones }; adicionales: { a }.
 */
export function armarPedido(catalogo, r) {
  const evitar = (r.evitar || []).filter((x) => x !== 'nada');
  const personas = PERSONAS[r.personas] ?? 2;
  const lineas = [];

  // 1) Picada(s)
  const fams = familias(catalogo.picadas).filter((f) => f.variantes.some((v) => apto(v.p, evitar)));
  const pref = PICADA_OCASION[r.ocasion];
  const fam = fams.find((f) => pref?.test(norm(f.nombre))) ?? fams[0] ?? null;
  let botellasIncluidas = 0;
  if (fam) {
    const variante = (n) => fam.variantes.find((v) => v.personas === n)?.p ?? fam.variantes[0].p;
    for (const [n, cantidad] of PICADAS_POR[r.personas] ?? [[2, 1]]) {
      const p = variante(n);
      const ya = lineas.find((l) => l.picada?.id === p.id);
      if (ya) { ya.cantidad += cantidad; } else lineas.push({ tipo: 'picada', picada: p, selecciones: seleccionesSugeridas(p, r.vino), cantidad });
      botellasIncluidas += (infoPicada(p).vinos || 0) * cantidad;
    }
  }

  // 2) Platitos: 2 según la ocasión, +1 cada 4 personas.
  const cuantos = 2 + Math.floor(personas / 4);
  const claves = PLATITOS_OCASION[r.ocasion] ?? [];
  const rank = (a) => { const i = claves.findIndex((k) => norm(a.nombre).includes(k)); return i < 0 ? 99 : i; };
  catalogo.adicionales
    .filter((a) => a.categoria === 'Platitos' && apto(a, evitar) && !a.sinStock)
    .map((a, i) => ({ a, i }))
    .sort((x, y) => rank(x.a) - rank(y.a) || (y.a.imagen ? 1 : 0) - (x.a.imagen ? 1 : 0) || x.i - y.i)
    .slice(0, cuantos)
    .forEach(({ a }) => lineas.push({ tipo: 'adicional', a, cantidad: 1 }));

  // 3) Vino: 1 botella cada 2 o 3 personas; primero cuenta el que trae la picada.
  const botellas = Math.ceil(personas / 2.5);
  const faltan = botellas - botellasIncluidas;
  if (faltan > 0) {
    const vinos = catalogo.adicionales.filter((a) => esVino(a.categoria) && !a.sinStock);
    const v = vinos.find(vinoDe(r.vino)) ?? vinos[0];
    if (v) lineas.push({ tipo: 'adicional', a: v, cantidad: faltan });
  }
  return lineas;
}

/** 2 o 3 alternativas de la misma categoría para "Cambiar" una línea. */
export function alternativas(catalogo, linea, { evitar = [], enPedido = [] } = {}) {
  const ev = evitar.filter((x) => x !== 'nada');
  if (linea.tipo === 'picada') {
    const { personas } = infoPicada(linea.picada);
    return familias(catalogo.picadas)
      .map((f) => f.variantes.find((v) => v.personas === personas)?.p)
      .filter((p) => p && p.id !== linea.picada.id && apto(p, ev))
      .slice(0, 3);
  }
  const a = linea.a;
  const misma = (x) => (esVino(a.categoria) ? esVino(x.categoria) && tipoVino(x.categoria) === tipoVino(a.categoria) : x.categoria === a.categoria);
  return catalogo.adicionales
    .filter((x) => x.id !== a.id && misma(x) && apto(x, ev) && !x.sinStock && !enPedido.includes(x.id))
    .slice(0, 3);
}
