import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { armarPedido, alternativas, apto } from './armado.js';

const RUTA = process.env.CATALOGO;
const hay = RUTA && existsSync(RUTA);
const cat = hay ? JSON.parse(readFileSync(RUTA, 'utf8')) : null;
const desc = (ls) => ls.map((l) => `${l.cantidad}× ${l.picada ? l.picada.nombre : l.a.nombre}`);

const unidades = (ls, re) => ls.filter((l) => l.a && re.test(l.a.categoria)).reduce((n, l) => n + l.cantidad, 0);

test('picada armada: SOLO la picada, nada más (ni platitos ni vino aparte)', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '2', formato: 'picada', ocasion: 'cena', vino: 'Tinto', evitar: ['nada'] });
  console.log(desc(ls));
  assert.equal(ls.length, 1);
  assert.match(ls[0].picada.nombre, /Quesos para 2/);
});

test('picada armada para 7 o más: 2 picadas para 4 y nada más', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '7+', formato: 'picada', ocasion: 'festejo', vino: 'Burbujas', evitar: [] });
  console.log(desc(ls));
  assert.equal(ls.length, 1);
  assert.equal(ls[0].cantidad, 2);
});

test('sueltos: 3 por persona + vino; sin picada', { skip: !hay }, () => {
  for (const [rango, personas, botellas] of [['2', 2, 1], ['3-4', 4, 2], ['7+', 8, 4]]) {
    const ls = armarPedido(cat, { personas: rango, formato: 'sueltos', ocasion: 'juntada', vino: 'Blanco', evitar: [] });
    console.log(rango, desc(ls));
    assert.ok(!ls.some((l) => l.picada));
    assert.equal(unidades(ls, /^Platitos/), 3 * personas);
    assert.equal(unidades(ls, /^Vinos blancos/), botellas);
  }
});

test('sueltos: primero los que maridan con el vino elegido', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '2', formato: 'sueltos', ocasion: 'cena', vino: 'Tinto', evitar: [] });
  console.log(desc(ls));
  assert.match(ls[0].a.maridaje, /Pinot Noir|tinto/i);
});

test('sin formato elegido (respuestas viejas) = sueltos', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '2', ocasion: 'cena', vino: 'Tinto', evitar: [] });
  assert.ok(!ls.some((l) => l.picada));
});

test('5 a 6, vegetariano: nada de carne ni pescado (en los dos formatos)', { skip: !hay }, () => {
  for (const formato of ['sueltos', 'picada']) {
    const ls = armarPedido(cat, { personas: '5-6', formato, ocasion: 'juntada', vino: 'Blanco', evitar: ['vegetariano'] });
    console.log(formato, desc(ls));
    for (const l of ls) assert.ok(apto(l.picada || l.a, ['vegetariano']), (l.picada || l.a).nombre);
    assert.doesNotMatch(desc(ls).join(), /Jam[oó]n|Trucha|Boquer|Charcuterie|Completa/);
  }
});

test('sin lactosa filtra por alérgenos cargados', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '3-4', formato: 'sueltos', ocasion: 'previa', vino: 'Rosado', evitar: ['lactosa'] });
  console.log(desc(ls));
  for (const l of ls.filter((x) => x.a)) assert.doesNotMatch(l.a.alergenos || '', /L[aá]cteo/);
  assert.ok(ls.every((l) => l.cantidad <= 2 || /^Vinos/.test(l.a.categoria)), 'no repite más de 1 cada 2 personas');
});

test('cambiar: 2 o 3 alternativas de la misma categoría', { skip: !hay }, () => {
  const ls = armarPedido(cat, { personas: '2', formato: 'sueltos', ocasion: 'cena', vino: 'Tinto', evitar: [] });
  const alt = alternativas(cat, ls[0], { enPedido: ls.map((l) => l.a?.id) });
  assert.ok(alt.length >= 2 && alt.length <= 3);
  assert.ok(alt.every((a) => a.categoria === 'Platitos'));
  const lp = armarPedido(cat, { personas: '2', formato: 'picada', ocasion: 'cena', vino: 'Tinto', evitar: [] });
  const altP = alternativas(cat, lp[0]);
  assert.equal(altP.length, 2);
  assert.ok(altP.every((p) => /para 2/.test(p.nombre)));
});
