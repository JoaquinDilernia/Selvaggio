import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filasFeed, feedCsv } from './metaFeed.js';

const cat = {
  activo: true,
  picadas: [{ id: 'P2', nombre: 'Picada para 2', precio: 75000, descripcion: 'Quesos, "fiambres", y más', imagen: 'https://x/p.jpg', sinStock: false }],
  adicionales: [
    { id: 'A1', nombre: 'Jamón y Melón', precio: 20000, categoria: 'Platitos', descripcion: '', presentacion: 'Porción', imagen: null, sinStock: false },
    { id: 'A2', nombre: 'Sin precio', precio: 0, categoria: 'Postres' },
    { id: 'A3', nombre: 'Agotado', precio: 5000, categoria: 'Postres', imagen: 'https://x/a.jpg', sinStock: true },
  ],
};

test('filasFeed: mismos id que el píxel, precio en ARS y disponibilidad', () => {
  const f = filasFeed(cat);
  assert.deepEqual(f.map(x => x.id), ['P2', 'A1', 'A3']); // sin precio no va
  assert.equal(f[0].price, '75000.00 ARS');
  assert.equal(f[0].availability, 'in stock');
  assert.equal(f[2].availability, 'out of stock');
  assert.equal(f[0].product_type, 'Take away > Picadas');
});

test('filasFeed: sin foto → imagen genérica y etiqueta sin_foto; descripción de respaldo', () => {
  const a1 = filasFeed(cat)[1];
  assert.equal(a1.custom_label_1, 'sin_foto');
  assert.match(a1.image_link, /Hero\.jpeg$/);
  assert.equal(a1.description, 'Jamón y Melón · Porción');
});

test('filasFeed: con el take away apagado, todo sin stock', () => {
  assert.ok(filasFeed({ ...cat, activo: false }).every(x => x.availability === 'out of stock'));
});

test('feedCsv: escapa comillas y comas', () => {
  const csv = feedCsv(filasFeed(cat));
  assert.ok(csv.startsWith('id,title,description,availability'));
  assert.ok(csv.includes('"Quesos, ""fiambres"", y más"'));
});
