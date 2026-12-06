import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarCategorias, reglasCategorias, CATEGORIAS_DEFAULT } from './twCategorias.js';

test('sin config usa las de siempre (cócteles ocultos)', () => {
  const c = normalizarCategorias(null);
  assert.deepEqual(c.map(x => x.nombre), CATEGORIAS_DEFAULT.map(x => x.nombre));
  const r = reglasCategorias(c);
  assert.equal(r.seMuestra({ precio: 10, categoria: 'Cócteles' }), false);
  assert.equal(r.seMuestra({ precio: 10, categoria: 'Fiambres' }), true);
});

test('lista del admin: orden, ocultas, nuevas y duplicadas', () => {
  const c = normalizarCategorias({ lista: [
    { nombre: 'Postres', vista: 'grilla' }, { nombre: ' Panes ', vista: 'lista' }, { nombre: 'postres' },
    { nombre: 'Platitos', visible: false }, { nombre: '' },
  ] });
  assert.deepEqual(c, [
    { nombre: 'Postres', visible: true, vista: 'grilla' },
    { nombre: 'Panes', visible: true, vista: 'lista' },
    { nombre: 'Platitos', visible: false, vista: 'grilla' },
  ]);
  const r = reglasCategorias(c);
  assert.equal(r.seMuestra({ precio: 10, categoria: 'Platitos' }), false);
  assert.equal(r.seVende({ precio: 10, categoria: 'Panes', disponible: false }), false);
  const orden = [{ nombre: 'b', categoria: 'Desconocida' }, { nombre: 'a', categoria: 'Panes' }, { nombre: 'c', categoria: 'Postres', orden: 2 }, { nombre: 'd', categoria: 'Postres', orden: 1 }]
    .sort(r.ordenSueltos).map(x => x.nombre);
  assert.deepEqual(orden, ['d', 'c', 'a', 'b']);
});
