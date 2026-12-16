import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeQuota, daysNeeded, normalizeDailyLimit, shouldAutoPause, isRetryableCode, isRateLimitCode,
  parseErrorCode, describeErrorCode, summarizeErrors, findBroadcastErrorCode, planRetry, isDue,
  isStaleSending, formatMetaErrors, DAY_MS, DEFAULT_DAILY_LIMIT,
} from './campaignQueue.js';

const now = Date.parse('2026-12-16T20:00:00Z');
const minsAgo = (m) => new Date(now - m * 60 * 1000);

test('computeQuota: sin envíos queda el límite entero', () => {
  assert.deepEqual(computeQuota({ sentTimes: [], limit: 200, now }), { used: 0, available: 200, nextFreeAt: null });
});

test('computeQuota: cuenta sólo las últimas 24 h', () => {
  const sentTimes = [minsAgo(10), minsAgo(60), new Date(now - DAY_MS - 1000), null];
  assert.deepEqual(computeQuota({ sentTimes, limit: 200, now }), { used: 2, available: 198, nextFreeAt: null });
});

test('computeQuota: sin cupo, avisa cuándo se libera el próximo lugar', () => {
  // 200 envíos: el más viejo hace 23 h → se libera en 1 h.
  const sentTimes = Array.from({ length: 200 }, (_, i) => minsAgo(23 * 60 - i));
  const q = computeQuota({ sentTimes, limit: 200, now });
  assert.equal(q.available, 0);
  assert.equal(q.nextFreeAt.getTime(), now + 60 * 60 * 1000);
});

test('computeQuota: si el límite bajó por debajo de lo usado, espera a que salgan los sobrantes', () => {
  const sentTimes = Array.from({ length: 250 }, (_, i) => minsAgo(600 - i)); // de hace 10 h a hace ~6 h
  const q = computeQuota({ sentTimes, limit: 200, now });
  assert.equal(q.used, 250);
  assert.equal(q.available, 0);
  // tiene que salir el envío nro 51 más viejo (índice 50) → 199 en ventana
  assert.equal(q.nextFreeAt.getTime(), minsAgo(600 - 50).getTime() + DAY_MS);
});

test('computeQuota: acepta Timestamps de Firestore', () => {
  const ts = { toMillis: () => now - 1000 };
  assert.equal(computeQuota({ sentTimes: [ts, { _seconds: (now - 5000) / 1000 }], limit: 3, now }).available, 1);
});

test('normalizeDailyLimit y daysNeeded', () => {
  assert.equal(normalizeDailyLimit(''), DEFAULT_DAILY_LIMIT);
  assert.equal(normalizeDailyLimit('-3'), DEFAULT_DAILY_LIMIT);
  assert.equal(normalizeDailyLimit('150'), 150);
  assert.equal(daysNeeded(935, 200), 5);
  assert.equal(daysNeeded(200, 200), 1);
  assert.equal(daysNeeded(0, 200), 0);
  assert.equal(daysNeeded(201, undefined), 2);
});

test('auto-pausa a partir de 5 errores de límite', () => {
  assert.equal(shouldAutoPause(4), false);
  assert.equal(shouldAutoPause(5), true);
  assert.equal(shouldAutoPause(undefined), false);
});

test('qué errores son reintentables', () => {
  for (const code of [131048, 131056, '131048', 130429]) assert.equal(isRetryableCode(code), true, String(code));
  for (const code of [131026, 131049, 130472, 130497, null, undefined, 'interrupted']) assert.equal(isRetryableCode(code), false, String(code));
  assert.equal(isRateLimitCode(131049), false);
});

test('parseErrorCode: webhook, API, msgError guardado y texto de la API', () => {
  assert.equal(parseErrorCode([{ code: 131048, title: 'Spam rate limit hit' }]), 131048);
  assert.equal(parseErrorCode({ code: 131026 }), 131026);
  assert.equal(parseErrorCode('131048 — Spam rate limit hit — Message failed to send'), 131048);
  assert.equal(parseErrorCode('(#131056) (Business Account, Consumer Account) pair rate limit hit'), 131056);
  assert.equal(parseErrorCode('Network error'), null);
  assert.equal(parseErrorCode(null), null);
  assert.equal(parseErrorCode([]), null);
});

test('formatMetaErrors: mismo formato que msgError del webhook', () => {
  assert.equal(formatMetaErrors([{ code: 131048, title: 'Spam rate limit hit', error_data: { details: 'x' } }]), '131048 — Spam rate limit hit — x');
  assert.equal(formatMetaErrors([]), null);
});

test('describeErrorCode: explicaciones en castellano', () => {
  assert.match(describeErrorCode(131048), /spam/i);
  assert.match(describeErrorCode('131049'), /No reintentar/);
  assert.match(describeErrorCode(131026), /sin WhatsApp/);
  assert.match(describeErrorCode(130472), /experimento/);
  assert.match(describeErrorCode(130497), /País restringido/);
  assert.match(describeErrorCode(null), /Sin código/);
  assert.equal(describeErrorCode(999999), 'Error de Meta.');
});

test('summarizeErrors: agrupa los fallidos por código', () => {
  const sends = [
    ...Array(3).fill({ status: 'error', errorCode: 131048 }),
    { status: 'error', errorCode: 131026 },
    { status: 'error' },
    { status: 'read' },
  ];
  const out = summarizeErrors(sends);
  assert.deepEqual(out.map(r => [r.code, r.count, r.retryable]), [[131048, 3, true], [131026, 1, false], [null, 1, false]]);
});

test('findBroadcastErrorCode: por waMsgId o por el último mensaje de la difusión', () => {
  const messages = [
    { content: '[Difusión: aniversario] Juan', msgError: '131026 — Message undeliverable' },
    { content: 'hola', role: 'user' },
    { content: '[Difusión: aniversario] Juan', msgError: '131048 — Spam rate limit hit', waMsgId: 'w2' },
    { content: '[Difusión: otra]', msgError: '130472 — experiment' },
  ];
  assert.equal(findBroadcastErrorCode(messages, { waMsgId: 'w2', templateName: 'aniversario' }), 131048);
  assert.equal(findBroadcastErrorCode(messages, { waMsgId: 'nope', templateName: 'aniversario' }), 131048);
  assert.equal(findBroadcastErrorCode(messages, { templateName: 'otra' }), 130472);
  assert.equal(findBroadcastErrorCode(messages, { templateName: 'ninguna' }), null);
  assert.equal(findBroadcastErrorCode(null, { templateName: 'x' }), null);
});

test('planRetry: sólo los de límite, y cuenta los que Meta había aceptado', () => {
  const sends = [
    { contactId: 'a', status: 'error', errorCode: 131048, waMsgId: 'w1' },
    { contactId: 'b', status: 'error', errorCode: 131056, waMsgId: null },
    { contactId: 'c', status: 'error', errorCode: 131049, waMsgId: 'w3' },
    { contactId: 'd', status: 'error', errorCode: 131026 },
    { contactId: 'e', status: 'delivered', errorCode: null },
    { contactId: 'f', status: 'error', errorCode: 'interrupted' },
  ];
  const { retry, acceptedBefore } = planRetry(sends);
  assert.deepEqual(retry.map(s => s.contactId), ['a', 'b']);
  assert.equal(acceptedBefore, 1);
});

test('isDue: sending siempre; waiting_limit cuando llegó resumeAt; pausadas/terminadas nunca', () => {
  assert.equal(isDue({ status: 'sending' }, now), true);
  assert.equal(isDue({ status: 'waiting_limit', resumeAt: minsAgo(1) }, now), true);
  assert.equal(isDue({ status: 'waiting_limit', resumeAt: new Date(now + 60000) }, now), false);
  assert.equal(isDue({ status: 'waiting_limit', resumeAt: null }, now), true);
  for (const status of ['paused_meta', 'paused', 'sent', 'draft']) assert.equal(isDue({ status }, now), false);
});

test('isStaleSending: un envío trabado en "sending" hace más de 10 min', () => {
  assert.equal(isStaleSending({ status: 'sending', claimedAt: minsAgo(11) }, now), true);
  assert.equal(isStaleSending({ status: 'sending', claimedAt: minsAgo(2) }, now), false);
  assert.equal(isStaleSending({ status: 'pending' }, now), false);
});
