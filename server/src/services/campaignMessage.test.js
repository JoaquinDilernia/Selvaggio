import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateComposer, buildRecipientMessage, assertSendable, isImageExpired, legacyInterpolate,
  parseTestPhones, mergeContactsByPhone, excludeRecentChats, pickRandom, addUtm, slugCampaign,
} from './campaignMessage.js';
import { toMetaBody, resolveVars, sanitizeParam } from './templateVars.js';

const base = { templateName: 'promo_1216', bodyText: 'Hola {{primer_nombre}}, mirá la promo.', linkMode: 'button', buttonText: 'Ver promo', targetUrl: 'https://selvaggio.com.ar/promo', publicBaseUrl: 'https://bot.com' };
const is400 = (re) => (e) => e.status === 400 && (!re || re.test(e.message));

test('validateComposer ok con botón', () => {
  assert.deepEqual(validateComposer(base), { body: 'Hola {{1}}, mirá la promo.', order: ['primer_nombre'] });
});

test('validateComposer: nombre técnico inválido', () => {
  assert.throws(() => validateComposer({ ...base, templateName: 'Promo Diciembre' }), is400(/nombre técnico/));
});

test('validateComposer: modo texto exige {{link}} y los otros no lo admiten', () => {
  assert.throws(() => validateComposer({ ...base, linkMode: 'text' }), is400(/\{\{link\}\}/));
  assert.deepEqual(validateComposer({ ...base, linkMode: 'text', bodyText: 'Hola {{nombre}}, entrá a {{link}} ya.' }).order, ['nombre', 'link']);
  assert.throws(() => validateComposer({ ...base, bodyText: 'Entrá a {{link}} ya.' }), is400(/link/));
});

test('validateComposer: botón necesita PUBLIC_BASE_URL y texto de 1 a 25', () => {
  assert.throws(() => validateComposer({ ...base, publicBaseUrl: null }), is400(/PUBLIC_BASE_URL/));
  assert.throws(() => validateComposer({ ...base, buttonText: 'x'.repeat(26) }), is400(/25/));
  assert.throws(() => validateComposer({ ...base, targetUrl: 'selvaggio' }), is400(/URL/));
});

test('toMetaBody: no puede empezar ni terminar con un dato; datos desconocidos (pedidos de TN) fallan', () => {
  assert.throws(() => toMetaBody('{{nombre}} hola'), is400(/empezar ni terminar/));
  assert.throws(() => toMetaBody('Hola {{pedidos}}.'), is400(/desconocido/));
  assert.deepEqual(toMetaBody('Hola {{nombre}}, {{nombre}} y {{link}}.'), { body: 'Hola {{1}}, {{1}} y {{2}}.', order: ['nombre', 'link'] });
});

test('resolveVars: fallbacks y limpieza para Meta', () => {
  assert.deepEqual(resolveVars(['primer_nombre', 'nombre', 'link'], { contactName: '  Ana   María ' }, null), ['Ana', 'Ana María', '-']);
  assert.deepEqual(resolveVars(['nombre'], {}, null), ['Cliente']);
  assert.equal(sanitizeParam('a\n\tb'), 'a b');
});

test('buildRecipientMessage: plantilla nueva (varOrder) vs parámetros a mano', () => {
  const nueva = buildRecipientMessage({
    campaign: { varOrder: ['primer_nombre'], linkMode: 'button', headerImage: { mediaId: 'm1' } },
    contact: { contactName: 'Juan Pérez' }, link: 'https://x/r/abc', shortCode: 'abc',
  });
  assert.deepEqual(nueva, { params: ['Juan'], urlButtonParam: 'abc', headerImageId: 'm1' });
  const vieja = buildRecipientMessage({
    campaign: { paramsTemplate: ['{{nombre}}', 'Entrá: {{link}}'] }, contact: { contactName: null }, link: 'L', shortCode: 'abc',
  });
  assert.deepEqual(vieja, { params: ['Cliente', 'Entrá: L'], urlButtonParam: null, headerImageId: null });
  assert.equal(legacyInterpolate('{{ nombre }}', { contactName: 'Sofi' }, null), 'Sofi');
});

test('assertSendable: imagen faltante/vencida y link sin URL', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  assert.throws(() => assertSendable({ templateHasImage: true }, { publicBaseUrl: 'x', now }), is400(/imagen/));
  assert.throws(() => assertSendable({ templateHasImage: true, headerImage: { mediaId: 'm', uploadedAt: new Date('2026-11-01T00:00:00Z') } }, { publicBaseUrl: 'x', now }), is400(/venció/));
  assert.doesNotThrow(() => assertSendable({ templateHasImage: true, headerImage: { mediaId: 'm', uploadedAt: new Date('2026-12-10T00:00:00Z') } }, { publicBaseUrl: 'x', now }));
  assert.throws(() => assertSendable({ linkMode: 'text', targetUrl: '' }, { publicBaseUrl: 'x', now }), is400(/URL/));
  assert.equal(isImageExpired(null), true);
});

test('parseTestPhones: canoniza, deduplica y limita a 10', () => {
  assert.deepEqual(parseTestPhones('11 5555-1234, +54 9 11 5555 1234;\n1144443333'), ['5491155551234', '5491144443333']);
  assert.throws(() => parseTestPhones(''), is400(/al menos/));
  assert.throws(() => parseTestPhones('abc'), is400(/inválido/));
  assert.throws(() => parseTestPhones(Array.from({ length: 11 }, (_, i) => `11555500${String(i).padStart(2, '0')}`)), is400(/Máximo 10/));
});

test('mergeContactsByPhone: une fichas con y sin el 9', () => {
  const merged = mergeContactsByPhone([
    { contactId: '541155551234', channel: 'whatsapp', contactName: null },
    { contactId: '5491155551234', channel: 'whatsapp', contactName: 'Ana' },
    { contactId: 'ig123', channel: 'instagram', contactName: 'Beto' },
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged.find(c => c.channel === 'whatsapp'), { contactId: '5491155551234', channel: 'whatsapp', contactName: 'Ana' });
});

test('excludeRecentChats: saca por teléfono canónico, IG sólo por id exacto', () => {
  const contacts = [
    { contactId: '5491155551234', channel: 'whatsapp' },
    { contactId: '5491144443333', channel: 'whatsapp' },
    { contactId: 'ig1', channel: 'instagram' },
  ];
  const out = excludeRecentChats(contacts, new Set(['541155551234', 'ig1']));
  assert.deepEqual(out.map(c => c.contactId), ['5491144443333']);
  assert.equal(excludeRecentChats(contacts, new Set()).length, 3);
});

test('pickRandom: n al azar sin repetir; sin n o n >= total devuelve todo', () => {
  const list = Array.from({ length: 100 }, (_, i) => ({ contactId: String(i) }));
  const picked = pickRandom(list, 30);
  assert.equal(picked.length, 30);
  assert.equal(new Set(picked.map(c => c.contactId)).size, 30);
  assert.equal(list.length, 100);
  assert.equal(pickRandom(list, '').length, 100);
  assert.equal(pickRandom(list, 500).length, 100);
  assert.equal(pickRandom(list, null).length, 100);
});

test('addUtm: agrega utm de WhatsApp/difusión y respeta los armados a mano', () => {
  assert.equal(
    addUtm('https://selvaggio.com.ar/eventos?x=1', { campaignSlug: slugCampaign('Aniversario Diciembre!') }),
    'https://selvaggio.com.ar/eventos?x=1&utm_source=whatsapp&utm_medium=difusion&utm_campaign=aniversario_diciembre',
  );
  assert.equal(addUtm('https://a.com/?utm_source=ig', { campaignSlug: 'x' }), 'https://a.com/?utm_source=ig');
  assert.equal(addUtm(null, { campaignSlug: 'x' }), null);
  assert.equal(slugCampaign('Cena de Año Nuevo'), 'cena_de_ano_nuevo');
  assert.equal(slugCampaign(''), 'difusion');
});
