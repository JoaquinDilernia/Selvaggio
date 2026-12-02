import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { armarPedido, alternativas, apto } from './armado.js';

const RUTA = process.env.CATALOGO;
const hay = RUTA && existsSync(RUTA);
const cat = hay ? JSON.parse(readFileSync(RUTA, 'utf8')) : null;
const desc = (ls) => ls.map((l) => `${l.cantidad}× ${l.picada ? l.picada.nombre : l.a.nombre}`);

test('2 personas, cena, tinto: picada para 2 de quesos, 2 platitos, sin vino aparte', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '2', ocasion: 'cena', vino: 'Tinto', evitar: ['nada'] });
  console.log(desc(ls));
  assert.match(ls[0].picada.nombre, /Quesos para 2/);
  assert.equal(ls.filter((l) => l.tipo === 'adicional' && l.a.categoria === 'Platitos').length, 2);
  assert.ok(!ls.some((l) => l.a && /^Vinos/.test(l.a.categoria)));
});

test('7 o más, festejo, espumante: 2 picadas para 4, 4 platitos, vino incluido alcanza', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '7+', ocasion: 'festejo', vino: 'Burbujas', evitar: [] });
  console.log(desc(ls));
  assert.equal(ls[0].cantidad, 2);
  assert.equal(ls.filter((l) => l.a?.categoria === 'Platitos').length, 4);
});

test('5 a 6, vegetariano: nada de carne ni pescado', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '5-6', ocasion: 'juntada', vino: 'Blanco', evitar: ['vegetariano'] });
  console.log(desc(ls));
  for (const l of ls) assert.ok(apto(l.picada || l.a, ['vegetariano']), (l.picada || l.a).nombre);
  assert.doesNotMatch(desc(ls).join(), /Jam[oó]n|Trucha|Boquer|Charcuterie|Completa/);
});

test('sin lactosa filtra por alérgenos cargados', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '3-4', ocasion: 'previa', vino: 'Rosado', evitar: ['lactosa'] });
  console.log(desc(ls));
  for (const l of ls.filter((x) => x.a)) assert.doesNotMatch(l.a.alergenos || '', /L[aá]cteo/);
});

test('cambiar: 2 o 3 alternativas de la misma categoría', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '2', ocasion: 'cena', vino: 'Tinto', evitar: [] });
  const alt = alternativas(cat, ls[1], { enPedido: ls.map((l) => l.a?.id) });
  assert.ok(alt.length >= 2 && alt.length <= 3);
  assert.ok(alt.every((a) => a.categoria === 'Platitos'));
  const altP = alternativas(cat, ls[0]);
  assert.equal(altP.length, 2);
  assert.ok(altP.every((p) => /para 2/.test(p.nombre)));
});
