import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverContenido, DEFAULTS } from './contenidoWeb.js';

test('sin nada cargado: lo de siempre, sin carta', () => {
  const c = resolverContenido(null, null);
  assert.equal(c.platos.length, 8);
  assert.equal(c.maridajes.length, 8);
  assert.equal(c.contacto.whatsapp, '5491166864692');
  assert.equal(c.carta, null);
});

test('lo cargado pisa lo de siempre y se limpia', () => {
  const c = resolverContenido({
    platos: [{ nombre: ' Tortilla ', vaCon: 'Malbec', imagen: 'https://x/y.jpg' }, { nombre: 'Sin foto', imagen: 'javascript:alert(1)' }],
    maridajes: [{ nombre: 'Syrah', color: 'rojo', tipo: 'Tinto', productos: ['a', 'b', 'c', 'd'] }],
    contacto: { horarios: 'Jueves a domingo', whatsapp: '+54 9 11 1234-5678', instagram: 'http://inseguro' },
  }, { url: 'https://firebasestorage.googleapis.com/carta.pdf', nombre: 'Carta.pdf' });
  assert.deepEqual(c.platos, [{ nombre: 'Tortilla', vaCon: 'Malbec', imagen: 'https://x/y.jpg', alt: '' }]);
  assert.equal(c.maridajes[0].color, '#5A0F2E');
  assert.deepEqual(c.maridajes[0].productos, ['a', 'b', 'c']);
  assert.equal(c.contacto.horarios, 'Jueves a domingo');
  assert.equal(c.contacto.whatsapp, '5491112345678');
  assert.equal(c.contacto.instagram, DEFAULTS.contacto.instagram);
  assert.equal(c.carta.nombre, 'Carta.pdf');
});

test('carta oculta o eliminada no se muestra', () => {
  assert.equal(resolverContenido({ cartaVisible: false }, { url: 'https://a/b.pdf' }).carta, null);
  assert.equal(resolverContenido(null, { url: 'https://a/b.pdf', eliminada: true }).carta, null);
  assert.deepEqual(resolverContenido({ platos: [] }, null).platos, DEFAULTS.platos);
});

test('textos: solo claves conocidas, sin vacíos ni iguales al diseño', () => {
  const r = resolverContenido({ textos: { 'inicio.boton1': ' Reservá ya ', 'inventada': 'x', 'cava.titulo1': 'La Cava', 'como.titulo': '' } }, null);
  assert.deepEqual(r.textos, { 'inicio.boton1': 'Reservá ya' });
  assert.deepEqual(resolverContenido(null, null).textos, {});
});
