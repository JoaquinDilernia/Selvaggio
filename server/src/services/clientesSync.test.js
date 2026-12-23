import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copiarFichas } from './clientesSync.service.js';

function fakeDb(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  const lecturas = { completas: 0, porId: 0 };
  const snap = (id) => ({ id, exists: datos.has(id), data: () => datos.get(id) });
  let falla = false;
  return {
    datos, lecturas, fallar: (v) => { falla = v; },
    collection: () => ({
      doc: (id) => ({ id }),
      get: async () => { lecturas.completas++; return { docs: [...datos.keys()].map(snap) }; },
    }),
    getAll: async (...refs) => { lecturas.porId += refs.length; return refs.map(r => snap(r.id)); },
    batch: () => {
      const ops = [];
      return {
        set: (ref, d) => ops.push([ref.id, d]),
        commit: async () => {
          if (falla) throw new Error('sin red');
          ops.forEach(([id, d]) => datos.set(id, { ...datos.get(id), ...d }));
        },
      };
    },
  };
}
const cliente = (extra = {}) => ({ id: 'a@a.com', nombre: 'Ana', email: 'a@a.com', totalReservas: 1, ...extra });

test('sin cambios en la web no lee ningún contacto', async () => {
  const db = fakeDb(); const vistos = new Map(); const web = new Map([['549111', cliente()]]);
  assert.deepEqual(await copiarFichas({ db, web, vistos, completa: true }), { creados: 1, actualizados: 0 });
  assert.deepEqual(await copiarFichas({ db, web, vistos, completa: false }), { creados: 0, actualizados: 0 });
  assert.deepEqual(db.lecturas, { completas: 1, porId: 0 });
});

test('lee y actualiza solo el contacto cuya ficha cambió, sin pisar lo del equipo', async () => {
  const db = fakeDb({ 549111: { contactName: 'Anita', tags: ['VIP'] }, 549222: { contactName: 'Beto' } });
  const vistos = new Map();
  const web = new Map([['549111', cliente()], ['549222', cliente({ nombre: 'Beto' })]]);
  await copiarFichas({ db, web, vistos, completa: true });
  web.set('549111', cliente({ totalReservas: 2 }));
  assert.deepEqual(await copiarFichas({ db, web, vistos, completa: false }), { creados: 0, actualizados: 1 });
  assert.equal(db.lecturas.porId, 1);
  const ana = db.datos.get('549111');
  assert.equal(ana.web.totalReservas, 2);
  assert.equal(ana.contactName, 'Anita');
  assert.deepEqual(ana.tags, ['VIP', 'Cliente web']);
});

test('un cliente web nuevo se crea; si falla la escritura se reintenta', async () => {
  const db = fakeDb(); const vistos = new Map(); const web = new Map([['549333', cliente()]]);
  db.fallar(true);
  await assert.rejects(copiarFichas({ db, web, vistos, completa: false }));
  db.fallar(false);
  assert.deepEqual(await copiarFichas({ db, web, vistos, completa: false }), { creados: 1, actualizados: 0 });
});
