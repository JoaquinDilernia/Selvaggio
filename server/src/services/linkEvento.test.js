import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seReservaAca, esLinkReservaPropia } from './reservas.service.js';

test('link a nuestra página de reservas: el evento se reserva acá (web y bot)', () => {
  for (const u of [
    'https://selvaggio.com.ar/#/reserva-mesas', // el del Aniversario 18/12
    'https://www.selvaggio.com.ar/reserva-mesas',
    'selvaggio.com.ar',
    'https://v2.selvaggio.com.ar/eventos',
    'https://wa.me/5491166864692',
  ]) assert.equal(seReservaAca(u), true, u);
});

test('La Cava y links de afuera siguen siendo link externo', () => {
  for (const u of [
    'https://selvaggio.com.ar/reserva-cava',
    'https://selvaggio.com.ar/#/reserva-cava',
    'https://www.passline.com/eventos/selvaggio',
    'https://selvaggio.com.ar.evil.com/x',
  ]) assert.equal(seReservaAca(u), false, u);
  assert.equal(esLinkReservaPropia(''), false);
});
