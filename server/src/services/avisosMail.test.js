import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { avisarReserva, avisarPedidoTakeaway, mailReservaCliente, mailAvisoTakeaway, fechaLarga } from './avisosMail.js';
import { listaMails, sendMail } from './mail.service.js';

beforeEach(() => {
  process.env.RESEND_API_KEY = 're_test';
  process.env.MAIL_FROM = 'Selvaggio <reservas@techdi.com.ar>';
  process.env.MAIL_REPLY_TO = 'local@ejemplo.com';
  process.env.MAIL_AVISOS = 'local@ejemplo.com';
  process.env.MAIL_COPIA = 'copia@ejemplo.com';
});

const reserva = { nombre: 'Martina', apellido: 'Pérez', telefono: '1155554444', fecha: '2026-12-19', horario: '21:00', cantidadPersonas: 4, preferencia: 'Jardín', origen: 'web' };

test('reserva con email: confirmación al cliente con copia oculta a MAIL_COPIA', async () => {
  const enviados = [];
  const r = await avisarReserva('mesa', { ...reserva, email: 'cliente@ejemplo.com' }, { send: async (m) => enviados.push(m) });
  assert.equal(r, 'cliente');
  assert.deepEqual(enviados[0].to, 'cliente@ejemplo.com');
  assert.deepEqual(enviados[0].bcc, ['copia@ejemplo.com']);
  assert.equal(enviados[0].replyTo, 'local@ejemplo.com');
  assert.match(enviados[0].subject, /Confirmación de reserva para Martina Pérez/);
});

test('reserva sin email (bot): aviso interno solo a la copia', async () => {
  const enviados = [];
  const r = await avisarReserva('cava', { ...reserva, origen: 'bot', senaPendiente: true }, { send: async (m) => enviados.push(m) });
  assert.equal(r, 'aviso');
  assert.deepEqual(enviados[0].to, ['copia@ejemplo.com']);
  assert.match(enviados[0].subject, /Nueva reserva La Cava/);
  assert.match(enviados[0].text, /Tomada por: WhatsApp \(bot\)/);
  assert.match(enviados[0].text, /Teléfono: 1155554444/);
});

test('sin RESEND_API_KEY no manda nada', async () => {
  delete process.env.RESEND_API_KEY;
  let llamado = false;
  assert.equal(await avisarReserva('mesa', reserva, { send: async () => { llamado = true; } }), 'off');
  assert.equal(llamado, false);
});

test('un error de Resend no tira: devuelve failed', async () => {
  const r = await avisarPedidoTakeaway({ numeroPedido: 'TW-1', items: [] }, { send: async () => { throw new Error('caído'); } });
  assert.equal(r, 'failed');
});

test('take away: aviso al local con copia oculta a MAIL_COPIA y responder al cliente', async () => {
  const enviados = [];
  const p = {
    numeroPedido: 'TW-ABC123', nombre: 'Juan', email: 'juan@ejemplo.com', telefono: '11', metodoPago: 'efectivo', metodoEnvio: 'envio',
    localidadEnvio: 'San Isidro', direccionEnvio: 'Av. Siempre Viva 1', fechaRetiro: '2026-12-19', horaRetiro: '20:00', origen: 'web',
    items: [{ nombre: 'Picada para 2', cantidad: 1, subtotal: 75000, selecciones: { s: { nombre: 'Vino', items: [{ nombre: 'Malbec' }] } } }],
    subtotal: 75000, descuento: 7500, total: 67500,
  };
  assert.equal(await avisarPedidoTakeaway(p, { send: async (m) => enviados.push(m) }), 'sent');
  assert.deepEqual(enviados[0].to, ['local@ejemplo.com']);
  assert.deepEqual(enviados[0].bcc, ['copia@ejemplo.com']);
  assert.equal(enviados[0].replyTo, 'juan@ejemplo.com');
  assert.match(enviados[0].text, /1× Picada para 2 — \$75\.000/);
  assert.match(enviados[0].text, /Vino: Malbec/);
  assert.match(enviados[0].text, /Total: \$67\.500/);
});

test('el HTML escapa lo que escribe el cliente y no tiene caracteres fuera de ASCII', () => {
  const { html } = mailReservaCliente('mesa', { ...reserva, nombre: '<script>x</script>' });
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /[^\x00-\x7f]/);
  const t = mailAvisoTakeaway({ numeroPedido: 'TW-1', nombre: 'Ñandú', items: [], subtotal: 0, total: 0 });
  assert.doesNotMatch(t.html, /[^\x00-\x7f]/);
});

test('fechaLarga y listaMails', () => {
  assert.match(fechaLarga('2026-12-19'), /sábado.*19.*diciembre/);
  assert.deepEqual(listaMails('a@x.com, B@Y.com;nada'), ['a@x.com', 'b@y.com']);
});

test('sendMail no repite en bcc a quien ya está en to', async () => {
  let body;
  await sendMail({ to: ['a@x.com'], bcc: ['a@x.com', 'b@y.com'], subject: 's', html: 'h', text: 't' },
    async (_u, opts) => { body = JSON.parse(opts.body); return { ok: true, json: async () => ({ id: '1' }) }; });
  assert.deepEqual(body.bcc, ['b@y.com']);
  assert.equal(body.from, 'Selvaggio <reservas@techdi.com.ar>');
});
