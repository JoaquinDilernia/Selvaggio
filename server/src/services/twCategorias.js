// Categorías del take away (autoservicio), editables desde el admin (6/12).
// Viven en selvaggio_configuracion/tw_categorias: { lista: [{ nombre, visible, vista }] }.
// El orden de la lista es el orden de la web y del bot (las picadas van aparte, primero).
// Sin documento se usan las de siempre (orden pedido 2/12, cócteles ocultos).
//  - visible: false → los productos quedan cargados pero no se muestran ni se venden.
//  - vista: 'grilla' (tarjetas con foto) o 'lista' (bebidas, vinos).

export const DOC_CATEGORIAS = 'tw_categorias';

export const CATEGORIAS_DEFAULT = [
  { nombre: 'Platitos', visible: true, vista: 'grilla' },
  { nombre: 'Quesos', visible: true, vista: 'grilla' },
  { nombre: 'Charcutería', visible: true, vista: 'grilla' },
  { nombre: 'Conservas y acompañamientos', visible: true, vista: 'grilla' },
  { nombre: 'Vinos tintos', visible: true, vista: 'lista' },
  { nombre: 'Vinos blancos', visible: true, vista: 'lista' },
  { nombre: 'Vinos rosados', visible: true, vista: 'lista' },
  { nombre: 'Cervezas y gaseosas', visible: true, vista: 'lista' },
  { nombre: 'Postres', visible: true, vista: 'grilla' },
  { nombre: 'Cócteles', visible: false, vista: 'lista' },
  { nombre: 'Otros', visible: true, vista: 'grilla' },
];

// Nombres viejos que ya hay cargados en productos.
export const ALIAS_CATEGORIA = { Fiambres: 'Charcutería', Conservas: 'Conservas y acompañamientos' };

export const categoriaDe = (a) => ALIAS_CATEGORIA[a?.categoria] || a?.categoria || 'Otros';

/** Lista válida a partir del documento de config (o la de siempre). */
export function normalizarCategorias(data) {
  const lista = Array.isArray(data?.lista) ? data.lista : null;
  if (!lista || !lista.length) return CATEGORIAS_DEFAULT.map((c) => ({ ...c }));
  const vistos = new Set();
  const out = [];
  for (const c of lista) {
    const nombre = String(c?.nombre ?? '').trim().slice(0, 60);
    if (!nombre || vistos.has(nombre.toLowerCase())) continue;
    vistos.add(nombre.toLowerCase());
    out.push({ nombre, visible: c.visible !== false, vista: c.vista === 'lista' ? 'lista' : 'grilla' });
  }
  return out.length ? out : CATEGORIAS_DEFAULT.map((c) => ({ ...c }));
}

/** Herramientas para una lista de categorías: si se muestra, orden, vista. */
export function reglasCategorias(categorias = CATEGORIAS_DEFAULT) {
  const idx = new Map(categorias.map((c, i) => [c.nombre, i]));
  const ocultas = new Set(categorias.filter((c) => !c.visible).map((c) => c.nombre));
  const ordenCategoria = (cat) => idx.get(ALIAS_CATEGORIA[cat] || cat) ?? categorias.length;
  // Se muestra: activo, con precio y de una categoría visible. Sin stock se muestra pero no se vende.
  const seMuestra = (a) => !!a && a.activo !== false && Number(a.precio) > 0 && !ocultas.has(categoriaDe(a));
  const seVende = (a) => seMuestra(a) && a.disponible !== false;
  const ordenSueltos = (a, b) => (ordenCategoria(a.categoria) - ordenCategoria(b.categoria))
    || ((a.orden || 0) - (b.orden || 0)) || String(a.nombre).localeCompare(String(b.nombre));
  return { seMuestra, seVende, ordenSueltos, ordenCategoria };
}
