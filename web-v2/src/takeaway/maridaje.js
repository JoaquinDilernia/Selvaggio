import { MARIDAJES } from '../data/maridajes.js';
import { cepasPara } from './vino.js';

// "Va con [cepa]" se deriva acá, en el cliente, con lo que ya trae el
// catálogo (maridaje de la casa, descripción, ingredientes) + el juego de
// maridajes del diseño. El catálogo no tiene un campo "cepa sugerida".

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Cepas que se reconocen en textos y nombres de vinos (orden: las más
// específicas primero, así "Cabernet Franc" no cae en "Cabernet").
const CEPAS = [
  { n: 'Pinot Noir', k: ['pinot noir', 'pinot'] },
  { n: 'Cabernet Franc', k: ['cabernet franc'] },
  { n: 'Cabernet Sauvignon', k: ['cabernet sauvignon'] },
  { n: 'Malbec', k: ['malbec'] },
  { n: 'Syrah', k: ['syrah'] },
  { n: 'Merlot', k: ['merlot'] },
  { n: 'Tannat', k: ['tannat'] },
  { n: 'Bonarda', k: ['bonarda'] },
  { n: 'Tempranillo', k: ['tempranillo'] },
  { n: 'Petit Verdot', k: ['petit verdot'] },
  { n: 'Criolla', k: ['criolla'] },
  { n: 'Chardonnay', k: ['chardonnay'] },
  { n: 'Sauvignon Blanc', k: ['sauvignon blanc'] },
  { n: 'Torrontés', k: ['torrontes'] },
  { n: 'Naranjo', k: ['naranjo'] },
  { n: 'Espumante', k: ['espumante', 'extra brut', 'brut nature', 'champagne'] },
  { n: 'Rosé', k: ['rose', 'rosado'] },
];

const COLOR = Object.fromEntries(MARIDAJES.map((m) => [m.n, m.c]));
const COLORES_EXTRA = {
  'Cabernet Sauvignon': '#4A1030', Syrah: '#3E0C22', Merlot: '#6B1A35', Tannat: '#350A1D', Bonarda: '#5C1430',
  Tempranillo: '#6A1834', 'Petit Verdot': '#3A0B20', Chardonnay: '#E8D79A', 'Sauvignon Blanc': '#E6DFA8',
  Naranjo: '#D9934A', Espumante: '#EFE3B8', Blend: '#5A1A2E', Tinto: '#5A0F2E', Blanco: '#E6DFA8',
};
export const colorCepa = (c) => COLOR[c] || COLORES_EXTRA[c] || '#6B5A60';

const BEBIDAS = /vino|c[oó]ctel|cerveza|gaseosa|bebida/i;
export const esBebida = (cat) => BEBIDAS.test(cat || '');
export const esVino = (cat) => /^vinos?\b/i.test(cat || '');

/** Tipo de un vino suelto según su categoría del catálogo. */
export function tipoVino(cat) {
  const c = norm(cat);
  if (c.includes('blanc')) return 'Blancos';
  if (c.includes('rosad')) return 'Rosados';
  return 'Tintos';
}

/** Cepa de un vino del catálogo, sacada del nombre ("Occidente Malbec" → Malbec). */
export function cepaDeVino(v) {
  // La cepa cargada en el admin manda; si no hay, se deduce del nombre.
  if (v.cepa && String(v.cepa).trim()) {
    const c = norm(v.cepa);
    if (/blend|corte/.test(c)) return 'Blend';
    return CEPAS.find((x) => x.k.some((k) => c.includes(k)))?.n ?? String(v.cepa).trim();
  }
  if (tipoVino(v.categoria) === 'Rosados') return 'Rosé';
  const t = norm(v.nombre);
  if (/\bblend\b|cortes? de|tintas\b/.test(t)) return 'Blend';
  const hit = CEPAS.find((c) => c.n !== 'Rosé' && c.k.some((k) => t.includes(k)));
  return hit?.n ?? null;
}

// Cócteles de la carta que aparecen en los maridajes: no son una cepa.
const COCTELES = /rose cooler|tinto de verano|sangria|mojito blanc/g;
const GENERICOS = [{ n: 'Blanco', k: ['vino blanco'] }, { n: 'Tinto', k: ['vino tinto'] }];

// La cepa (o "vino blanco/tinto") que aparece primero en un texto ("Pinot Noir o sidra seca" → Pinot Noir).
function primeraCepa(texto) {
  const t = norm(texto).replace(COCTELES, ' ');
  let mejor = null;
  for (const c of [...CEPAS, ...GENERICOS]) {
    for (const k of c.k) {
      const i = t.search(new RegExp(`\\b${k}\\b`));
      if (i >= 0 && (!mejor || i < mejor.i)) mejor = { i, n: c.n };
    }
  }
  return mejor?.n ?? null;
}

/**
 * Con qué vino va un producto (null si no se puede decir sin inventar).
 * 1) si la casa cargó un maridaje: la primera cepa (o "vino blanco/tinto")
 *    que nombra; si no nombra un vino (licor, café, cerveza…) no se inventa;
 * 2) si no hay maridaje: el juego de maridajes del diseño sobre nombre +
 *    descripción + ingredientes.
 */
export function vaCon(p) {
  if (!p || esBebida(p.categoria)) return null;
  if (p.maridaje && p.maridaje.trim()) return primeraCepa(p.maridaje);
  return cepasPara([p.nombre, p.descripcion, p.ingredientes].filter(Boolean).join(' '))[0]?.n ?? null;
}

/** Cómo se lee la cepa en pantalla ("Va con vino blanco"). */
export const etiquetaCepa = (c) => (c === 'Blanco' || c === 'Tinto' ? `vino ${c.toLowerCase()}` : c);

/** Vinos reales del catálogo que sirven para una cepa (o tipo genérico). */
export function vinosPara(cepa, vinos) {
  if (!cepa) return [];
  if (cepa === 'Blanco') return vinos.filter((v) => tipoVino(v.categoria) === 'Blancos');
  if (cepa === 'Tinto') return vinos.filter((v) => tipoVino(v.categoria) === 'Tintos');
  return vinos.filter((v) => cepaDeVino(v) === cepa);
}

/** Tipo de una opción de la sección "Vino" de una picada ("Chardonnay / Domaine Bousquet"). */
export function tipoOpcionVino(nombre) {
  const t = norm(nombre);
  if (/espumante|brut|champ/.test(t)) return 'Burbujas';
  if (/\bros[e]\b|rosado/.test(t)) return 'Rosado';
  if (/blanc|chardonnay|sauvignon blanc|torrontes|naranjo/.test(t)) return 'Blanco';
  return 'Tinto';
}
