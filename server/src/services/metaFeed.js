// Feed del catálogo de Meta (take away), en CSV. Pauta lo carga como fuente de
// datos programada en el catálogo que ya existe ("Selvaggio - Catalogo - 19/06/2026"):
// los id son los mismos que mandan los eventos del píxel (content_ids), así que
// los productos que ya están en el catálogo se actualizan en vez de duplicarse.
import { catalogoPublico } from './takeaway.service.js';

const WEB = 'https://selvaggio.com.ar';
const LINK = `${WEB}/take-away`;
// Meta exige imagen: los productos sin foto llevan la del sitio y custom_label_1 = sin_foto
// (para poder sacarlos de los anuncios con un filtro del conjunto de productos).
const IMAGEN_GENERICA = `${WEB}/Hero.jpeg`;

const COLUMNAS = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand', 'product_type', 'custom_label_0', 'custom_label_1'];

const limpiar = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const celda = (v) => { const s = limpiar(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** Filas del feed a partir del catálogo público (función pura, testeable). */
export function filasFeed(cat) {
  const activo = cat.activo !== false;
  const fila = (p, tipo, categoria) => {
    const titulo = limpiar(p.nombre).slice(0, 150);
    return {
      id: p.id,
      title: titulo,
      description: (limpiar(p.descripcion) || [titulo, limpiar(p.presentacion)].filter(Boolean).join(' · ')).slice(0, 5000),
      availability: activo && !p.sinStock ? 'in stock' : 'out of stock',
      condition: 'new',
      price: `${Number(p.precio).toFixed(2)} ARS`,
      link: LINK,
      image_link: p.imagen || IMAGEN_GENERICA,
      brand: 'Selvaggio',
      product_type: `Take away > ${categoria}`,
      custom_label_0: tipo,
      custom_label_1: p.imagen ? 'con_foto' : 'sin_foto',
    };
  };
  return [
    ...(cat.picadas || []).filter(p => Number(p.precio) > 0).map(p => fila(p, 'picada', 'Picadas')),
    ...(cat.adicionales || []).filter(a => Number(a.precio) > 0).map(a => fila(a, 'suelto', a.categoria || 'Otros')),
  ];
}

export function feedCsv(filas) {
  return [COLUMNAS.join(','), ...filas.map(f => COLUMNAS.map(c => celda(f[c])).join(','))].join('\n') + '\n';
}

export async function feedMeta() {
  return feedCsv(filasFeed(await catalogoPublico()));
}
