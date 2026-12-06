import { test } from 'node:test';
import assert from 'node:assert/strict';
import { horariosDelDia, ahoraAR, reservaDelMismoContacto } from './reservas.service.js';

// Octubre 2026: 5 = lunes, 6 = martes, 9 = viernes, 10 = sábado, 11 = domingo

test('lunes cerrado por defecto', () => {
  assert.deepEqual(horariosDelDia('2026-10-05'), []);
});

test('martes a jueves y domingo: 18:00 a 22:00', () => {
  for (const f of ['2026-10-06', '2026-10-11']) {
    const hs = horariosDelDia(f);
    assert.equal(hs[0], '18:00');
    assert.equal(hs.at(-1), '22:00');
  }
});

test('viernes y sábado hasta las 02:00, con lo de después de medianoche al final', () => {
  for (const f of ['2026-10-09', '2026-10-10']) {
    const hs = horariosDelDia(f);
    assert.equal(hs.at(-1), '02:00');
    assert.ok(hs.indexOf('00:00') > hs.indexOf('23:30'));
  }
});

test('excepción del calendario: cerrar y abrir con horarios propios', () => {
  assert.deepEqual(horariosDelDia('2026-10-10', { tipo: 'cerrar' }), []);
  assert.deepEqual(
    horariosDelDia('2026-10-05', { tipo: 'abrir', horarios: ['00:30', '20:00', '19:00'] }),
    ['19:00', '20:00', '00:30'],
  );
});

test('ahoraAR usa hora de Buenos Aires, no UTC', () => {
  // 02:30 UTC del sábado = 23:30 del viernes en Argentina (UTC-3)
  assert.deepEqual(ahoraAR(new Date('2026-10-10T02:30:00Z')), { fecha: '2026-10-09', hora: '23:30' });
});

test('evento para el bot: incluye la info interna y la descripción pública', async () => {
  const { eventoParaBot } = await import('./reservas.service.js');
  const ev = eventoParaBot({
    id: 'abc', titulo: 'Cata', fecha: '2026-10-09', horaInicio: '20:00', horaFin: '23:00',
    descripcion: 'Noche de vinos', infoBot: 'Precio $30.000, incluye 4 copas. Hay opción vegetariana.',
  });
  assert.equal(ev.descripcion, 'Noche de vinos');
  assert.equal(ev.infoInterna, 'Precio $30.000, incluye 4 copas. Hay opción vegetariana.');
  assert.equal(ev.horario, '20:00 a 23:00');
});

test('evento para el bot: sin info interna no agrega el campo', async () => {
  const { eventoParaBot } = await import('./reservas.service.js');
  const ev = eventoParaBot({ id: 'x', titulo: 'Cata', fecha: '2026-10-09', infoBot: '   ' });
  assert.equal('infoInterna' in ev, false);
});

// ── Capacidad configurable ───────────────────────────────────────────────

test('config de reservas: sin doc usa los valores por defecto', async () => {
  const { normalizarConfigReservas, EXTRAS_CAVA } = await import('./reservas.service.js');
  assert.deepEqual(normalizarConfigReservas(null), {
    personasPorHorario: 16, mesaMaximo: 9, cavaMinimo: 10, cavaMaximo: null, cavaPrecioPersona: 60000, cavaSena: 100000,
    extrasCava: EXTRAS_CAVA.map(x => ({ ...x, activo: true })),
  });
});

test('config de reservas: respeta lo cargado y descarta valores inválidos', async () => {
  const { normalizarConfigReservas } = await import('./reservas.service.js');
  const c = normalizarConfigReservas({ personasPorHorario: '30', mesaMaximo: '6', cavaMinimo: 12, cavaMaximo: 40, cavaPrecioPersona: -5, cavaSena: 'abc' });
  assert.equal(c.personasPorHorario, 30);
  assert.equal(c.mesaMaximo, 6);
  assert.equal(c.cavaMinimo, 12);
  assert.equal(c.cavaMaximo, 40);
  assert.equal(c.cavaPrecioPersona, 60000);
  assert.equal(c.cavaSena, 100000);
});

test('config de reservas: un máximo de La Cava menor al mínimo se ignora', async () => {
  const { normalizarConfigReservas } = await import('./reservas.service.js');
  assert.equal(normalizarConfigReservas({ cavaMinimo: 12, cavaMaximo: 8 }).cavaMaximo, null);
});

test('cupo por personas: un horario está disponible solo si entran las personas pedidas', async () => {
  const { calcularHorarios } = await import('./reservas.service.js');
  const hs = calcularHorarios({
    horas: ['20:00', '20:30', '21:00'],
    personasPorHorario: { '20:00': 13, '20:30': 16 },
    cupo: 16, personas: 4, yaPaso: () => false,
  });
  assert.deepEqual(hs, [
    { hora: '20:00', disponible: false, lugares: 3 },
    { hora: '20:30', disponible: false, lugares: 0 },
    { hora: '21:00', disponible: true, lugares: 16 },
  ]);
});

test('cupo por personas: horario que ya pasó queda sin lugares', async () => {
  const { calcularHorarios } = await import('./reservas.service.js');
  const [h] = calcularHorarios({ horas: ['18:00'], personasPorHorario: {}, cupo: 16, personas: 1, yaPaso: () => true });
  assert.deepEqual(h, { hora: '18:00', disponible: false, lugares: 0 });
});

test('prompt del bot: usa la capacidad, el mínimo/máximo y los precios configurados', async () => {
  const { reservasPrompt } = await import('./reservas.tools.js');
  const { normalizarConfigReservas } = await import('./reservas.service.js');
  const txt = reservasPrompt(new Date('2026-10-13T15:00:00Z'), normalizarConfigReservas({
    personasPorHorario: 30, mesaMaximo: 8, cavaMinimo: 12, cavaMaximo: 40, cavaPrecioPersona: 75000, cavaSena: 150000,
  }));
  assert.match(txt, /MESAS \(hasta 8 personas por mesa\)/);
  assert.match(txt, /entre 9 y 11 derivá al equipo/);
  assert.match(txt, /lugar para 30 personas/);
  assert.match(txt, /desde 12 hasta 40 personas/);
  assert.match(txt, /\$75\.000 por persona/);
  assert.match(txt, /Seña de \$150\.000/);
});

test('reserva repetida del mismo contacto: devuelve la que ya tenía', () => {
  const reservas = [
    { id: 'a', contactId: '5491100000001', estado: 'confirmada' },
    { id: 'b', contactId: '5491100000002', estado: 'cancelada' },
    { id: 'c', telefono: '5491100000003', estado: 'confirmada' },
  ];
  assert.equal(reservaDelMismoContacto(reservas, { contactId: '5491100000001' })?.id, 'a');
  assert.equal(reservaDelMismoContacto(reservas, { contactId: 'x', telefono: '5491100000003' })?.id, 'c');
  // La cancelada no cuenta: puede volver a reservar ese horario
  assert.equal(reservaDelMismoContacto(reservas, { contactId: '5491100000002' }), null);
  assert.equal(reservaDelMismoContacto(reservas, { contactId: '5491100000009' }), null);
  assert.equal(reservaDelMismoContacto(reservas, {}), null);
});

test('eventoParaBot: evento pago con seña trae precio, seña y alias', async () => {
  const { eventoParaBot } = await import('./reservas.service.js');
  const ev = eventoParaBot({ id: 'e1', titulo: 'Tarot y vino', fecha: '2026-11-14', esPago: true, precio: '$30.000 por persona', sena: '$10.000', alias: 'selvaggio.vinos' });
  assert.deepEqual(ev.pago, { precio: '$30.000 por persona', sena: '$10.000', alias: 'selvaggio.vinos' });
  assert.equal(ev.gratis, undefined);
});

test('eventoParaBot: evento marcado gratis lo dice; sin dato no inventa', async () => {
  const { eventoParaBot } = await import('./reservas.service.js');
  assert.equal(eventoParaBot({ id: 'e2', titulo: 'Vino y vinilos', fecha: '2026-11-21', esPago: false }).gratis, true);
  const sinDato = eventoParaBot({ id: 'e3', titulo: 'X', fecha: '2026-11-21' });
  assert.equal(sinDato.gratis, undefined);
  assert.equal(sinDato.pago, undefined);
});

test('eventoParaBot: pago sin seña no manda sena ni alias vacíos', async () => {
  const { eventoParaBot } = await import('./reservas.service.js');
  assert.deepEqual(eventoParaBot({ id: 'e4', titulo: 'X', fecha: '2026-11-21', esPago: true, precio: '$15.000', sena: '', alias: '' }).pago, { precio: '$15.000' });
});

test('review#4: evento pago sin precio no le manda "pago" vacío al bot', async () => {
  const { eventoParaBot } = await import('./reservas.service.js');
  const ev = eventoParaBot({ id: 'e5', titulo: 'X', fecha: '2026-11-21', esPago: true, precio: '' });
  assert.equal(ev.pago, undefined);
  assert.equal(ev.gratis, undefined);
});

test('review#5: el prompt no dice CONFIRMADA sin excepción para la seña pendiente', async () => {
  const { reservasPrompt } = await import('./reservas.tools.js');
  const p = reservasPrompt(new Date('2026-11-13T15:00:00Z'), (await import('./reservas.service.js')).normalizarConfigReservas(null));
  const linea = p.split('\n').find(l => l.includes('reservar_evento') && l.includes('CONFIRMADA'));
  assert.match(linea, /senaPendiente/);
});

test('sectores de mesa: Pérgola o Jardín (La Cava se reserva aparte)', async () => {
  const { PREFERENCIAS } = await import('./reservas.service.js');
  assert.deepEqual(PREFERENCIAS, ['Pérgola', 'Jardín']);
});

// ── La Cava por el bot ──────────────────────────────────────────────────

test('validarReservaCava: mismas reglas que la web (mínimo, máximo, horario, fecha)', async () => {
  const { validarReservaCava, normalizarConfigReservas } = await import('./reservas.service.js');
  const cfg = normalizarConfigReservas({ cavaMinimo: 10, cavaMaximo: 60 });
  const now = new Date('2026-11-13T15:00:00-03:00');
  const ok = { nombre: 'Ana', telefono: '5491100000000', cantidadPersonas: 15, fecha: '2026-11-20', horario: '20:00' };
  assert.equal(validarReservaCava(ok, cfg, now).cantidadPersonas, 15);
  assert.throws(() => validarReservaCava({ ...ok, cantidadPersonas: 8 }, cfg, now), /mínimo 10/);
  assert.throws(() => validarReservaCava({ ...ok, cantidadPersonas: 61 }, cfg, now), /máximo 60/);
  assert.throws(() => validarReservaCava({ ...ok, horario: '18:00' }, cfg, now), /horario/);
  assert.throws(() => validarReservaCava({ ...ok, fecha: '2026-11-12' }, cfg, now), /ya pasó/);
});

test('validarReservaCava: extras de la web v2 solo de la lista (también como JSON en multipart)', async () => {
  const { validarReservaCava, normalizarConfigReservas } = await import('./reservas.service.js');
  const cfg = normalizarConfigReservas({});
  const now = new Date('2026-11-13T15:00:00-03:00');
  const ok = { nombre: 'Ana', telefono: '5491100000000', cantidadPersonas: 15, fecha: '2026-11-20', horario: '20:00' };
  assert.equal(validarReservaCava(ok, cfg, now).extras, undefined);
  const r = validarReservaCava({ ...ok, extras: '["dj","inventado"]', apellido: ' Paz ', comentarios: 'cumple 40' }, cfg, now);
  assert.deepEqual(r.extras.map(x => x.id), ['dj']);
  assert.equal(r.extras[0].precio, 350000);
  assert.equal(r.apellido, 'Paz');
  assert.equal(r.comentarios, 'cumple 40');
  assert.deepEqual(validarReservaCava({ ...ok, extras: ['cata', 'dj'] }, cfg, now).extras.map(x => x.id), ['dj', 'cata']);
});

test('prompt: La Cava se reserva por el chat con reservar_cava y queda con seña pendiente', async () => {
  const { reservasPrompt } = await import('./reservas.tools.js');
  const { RESERVAS_TOOLS } = await import('./reservas.tools.js');
  const p = reservasPrompt(new Date('2026-11-13T15:00:00-03:00'));
  assert.doesNotMatch(p, /NO se reserva La Cava/);
  assert.match(p, /reservar_cava/);
  assert.ok(RESERVAS_TOOLS.some(t => t.name === 'reservar_cava'));
});

test('extras de La Cava editables (Gestión → Capacidad): precio/nombre nuevos y los apagados no se aceptan', async () => {
  const { validarReservaCava, normalizarConfigReservas } = await import('./reservas.service.js');
  const cfg = normalizarConfigReservas({ extrasCava: [{ id: 'dj', precio: 400000, nombre: 'DJ en vinilo' }, { id: 'cata', activo: false }, { id: 'otro', precio: 1 }] });
  assert.deepEqual(cfg.extrasCava.map(x => [x.id, x.precio, x.activo]), [['dj', 400000, true], ['cata', 250000, false]]);
  const now = new Date('2026-11-13T15:00:00-03:00');
  const ok = { nombre: 'Ana', telefono: '5491100000000', cantidadPersonas: 15, fecha: '2026-11-20', horario: '20:00' };
  assert.deepEqual(validarReservaCava({ ...ok, extras: ['dj', 'cata'] }, cfg, now).extras, [{ id: 'dj', nombre: 'DJ en vinilo', precio: 400000 }]);
});
