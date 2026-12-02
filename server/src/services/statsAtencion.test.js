import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atencionPorAgente, esperandoPorCola, aCargoPorAsignado } from './statsAtencion.js';

const agents = [{ id: 'b', name: 'Brisa', email: 'brisa@x' }, { id: 'c', name: 'Cielo', email: 'cielo@x' }];
const areas = [{ id: 'marketing', name: 'Marketing y eventos' }];
const startMs = Date.parse('2026-12-01T03:00:00Z'), endMs = startMs + 86400000 - 1;
// Horario 9 a 23 todos los días (hora Argentina)
const dia = { active: true, open: '09:00', close: '23:00' };
const botConfig = { businessHours: { schedule: Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((d) => [d, dia])) } };
const opts = { startMs, endMs, agents, botConfig };
const t = (hhmm) => new Date(`2026-12-01T${hhmm}:00-03:00`);
const u = (hhmm) => ({ role: 'user', content: 'hola', timestamp: t(hhmm) });
const bot = (hhmm) => ({ role: 'assistant', content: 'ok', timestamp: t(hhmm) });
const ag = (hhmm, sentBy, content = 'respuesta') => ({ role: 'admin', content, sentBy, timestamp: t(hhmm) });

test('los mensajes sin contestar le entran al agente que responde; tiempo desde el primero', () => {
  const convs = [{ id: '1', escalatedAt: t('10:01'), messages: [u('10:00'), bot('10:01'), u('10:05'), u('10:06'), ag('10:20', 'brisa@x'), ag('10:21', 'brisa@x')] }];
  const [b] = atencionPorAgente(convs, opts);
  assert.equal(b.name, 'Brisa');
  assert.equal(b.recibidos, 3); // el mensaje del bot es el aviso de derivación: no cuenta
  assert.equal(b.enviados, 2);
  assert.equal(b.respuestas, 1);
  assert.equal(b.medianaMin, 20);
  assert.equal(b.en30, 100);
  assert.equal(b.en5, 0);
});

test('el aviso del bot al derivar no corta la espera', () => {
  const convs = [{ id: '1', escalatedAt: t('10:01'), messages: [u('10:00'), bot('10:01'), ag('10:10', 'cielo@x')] }];
  const [c] = atencionPorAgente(convs, opts);
  assert.equal(c.recibidos, 1);
  assert.equal(c.medianaMin, 10);
});

test('separa horario y fuera de horario según cuándo escribió el cliente', () => {
  const convs = [{ id: '1', escalatedAt: t('00:00'), messages: [u('02:00'), ag('09:30', 'brisa@x'), u('12:00'), ag('12:04', 'brisa@x')] }];
  const [b] = atencionPorAgente(convs, opts);
  assert.equal(b.medianaFueraMin, 450);
  assert.equal(b.medianaHorarioMin, 4);
  assert.equal(b.medianaMin, 227);
});

test('no cuenta difusiones, envíos automáticos ni respuestas fuera del período', () => {
  const convs = [{ id: '1', escalatedAt: t('09:00'), messages: [
    { role: 'user', content: 'x', timestamp: new Date('2026-11-30T15:00:00-03:00') },
    { role: 'admin', content: 'y', sentBy: 'brisa@x', timestamp: new Date('2026-11-30T15:05:00-03:00') },
    ag('10:00', 'brisa@x', '[Difusión] promo'), u('11:00'), ag('11:02', 'Confirmación automática'),
  ] }];
  assert.deepEqual(atencionPorAgente(convs, opts), []);
});

test('esperando: mensajes del cliente al final de chats derivados, por cola', () => {
  const now = t('12:00');
  const convs = [
    { status: 'escalated', assignedTo: 'marketing', messages: [ag('10:00', 'brisa@x'), u('11:00'), u('11:30')] },
    { status: 'escalated', assignedTo: 'brisa@x', messages: [u('11:50')] },
    { status: 'escalated', assignedTo: 'brisa@x', messages: [u('11:00'), ag('11:10', 'brisa@x')] },
    { status: 'resolved', assignedTo: 'brisa@x', messages: [u('11:00')] },
    { status: 'escalated', assignedTo: 'brisa@x', messages: [{ role: 'user', content: 'x', timestamp: new Date('2026-11-01T10:00:00-03:00') }] },
  ];
  assert.deepEqual(esperandoPorCola(convs, { agents, areas, now }), [
    { id: 'marketing', name: 'Marketing y eventos', esArea: true, mensajes: 2, chats: 1, masViejaMin: 60, viejos: 0 },
    { id: 'brisa@x', name: 'Brisa', esArea: false, mensajes: 1, chats: 1, masViejaMin: 10, viejos: 1 },
  ]);
});

test('a cargo: chats que le tocaron, contestados y sin respuesta (por asignación actual)', () => {
  const now = t('20:00');
  const convs = [
    // Cielo: uno contestado, uno sin respuesta (el bot no cuenta), uno cerrado sin contestar
    { id: '1', status: 'escalated', assignedTo: 'cielo@x', escalatedAt: t('10:00'), messages: [u('10:00'), ag('10:30', 'cielo@x')] },
    { id: '2', status: 'escalated', assignedTo: 'cielo@x', escalatedAt: t('11:00'), messages: [u('11:00'), bot('11:01'), u('12:00')] },
    { id: '3', status: 'resolved', assignedTo: 'cielo@x', escalatedAt: t('13:00'), messages: [u('13:00')] },
    // Área: lo contesta otra persona igual cuenta como contestado
    { id: '4', status: 'escalated', assignedTo: 'marketing', escalatedAt: t('14:00'), messages: [u('14:00'), ag('14:05', 'brisa@x')] },
    // Termina en "gracias": no pide respuesta
    { id: '6', status: 'escalated', assignedTo: 'marketing', escalatedAt: t('16:00'), messages: [u('16:00'), ag('16:05', 'brisa@x'), { role: 'user', content: 'Muchas gracias!', timestamp: t('16:06') }] },
    // Sin derivar: no cuenta
    { id: '5', status: 'bot', messages: [u('15:00')] },
  ];
  const r = aCargoPorAsignado(convs, { startMs, endMs, agents, areas, now });
  assert.deepEqual(r, [
    { id: 'cielo@x', name: 'Cielo', esArea: false, chats: 3, contestados: 1, sinRespuesta: 1, cerradosSinResp: 1, mensajesSinResp: 2, masViejaMin: 540 },
    { id: 'marketing', name: 'Marketing y eventos', esArea: true, chats: 2, contestados: 2, sinRespuesta: 0, cerradosSinResp: 0, mensajesSinResp: 0, masViejaMin: 0 },
  ]);
});

test('el equipo de atención aparece aunque no haya respondido nada', () => {
  const ag2 = [...agents.map((a) => ({ ...a, role: 'atencion_cliente' })), { id: 't', name: 'Tomás', email: 'tomas@x', role: 'admin' }];
  const r = atencionPorAgente([], { ...opts, agents: ag2 });
  assert.deepEqual(r.map((a) => [a.name, a.enviados]), [['Brisa', 0], ['Cielo', 0]]);
});
