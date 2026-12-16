import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTemplateObject, buildTemplateCreatePayload } from './meta.service.js';

test('buildTemplateObject: header de imagen + body + botón URL (difusiones)', () => {
  const t = buildTemplateObject('promo', 'es_AR', ['Juan'], { urlButtonParam: 'abc123', headerImageId: 'm1' });
  assert.deepEqual(t.components, [
    { type: 'header', parameters: [{ type: 'image', image: { id: 'm1' } }] },
    { type: 'body', parameters: [{ type: 'text', text: 'Juan' }] },
    { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: 'abc123' }] },
  ]);
});

test('buildTemplateObject: sigue andando con los botones de respuesta rápida (confirmaciones)', () => {
  const t = buildTemplateObject('confirmacion', 'es_AR', ['a'], { botones: ['si:1', 'no:1'] });
  assert.equal(t.components.length, 3);
  assert.deepEqual(t.components[2], { type: 'button', sub_type: 'quick_reply', index: '1', parameters: [{ type: 'payload', payload: 'no:1' }] });
  assert.equal(buildTemplateObject('x', 'es_AR').components, undefined);
});

test('buildTemplateCreatePayload: header IMAGE con handle y botón a /r/{{1}}', () => {
  const p = buildTemplateCreatePayload({
    name: 'promo', language: 'es_AR', category: 'MARKETING', bodyText: 'Hola {{1}}.',
    bodyExamples: ['Juan'], header: { format: 'IMAGE', handle: 'h1' }, button: { text: 'Ver', urlBase: 'https://bot.com' },
  });
  assert.deepEqual(p.components[0], { type: 'HEADER', format: 'IMAGE', example: { header_handle: ['h1'] } });
  assert.deepEqual(p.components[1], { type: 'BODY', text: 'Hola {{1}}.', example: { body_text: [['Juan']] } });
  assert.equal(p.components[2].buttons[0].url, 'https://bot.com/r/{{1}}');
});
