import { Router } from 'express';
import {
  resumen, reservas, pedidosTakeaway, comandas, mensajes, coleccion,
} from '../services/gestion.service.js';
import { analyticsPeriodo } from '../services/webAnalytics.service.js';
import { getDb } from '../services/firebase.service.js';
import { detalleCavaRango, conChatDelBot } from '../services/cavaMensual.js';
import { toWaContactId } from '../services/phone.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const hoyAR = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

// Gestión (solo lectura) de los datos de la landing dentro del panel.
const router = Router();

function handle(fn) {
  return async (req, res) => {
    try { res.json(await fn(req)); }
    catch (err) {
      if (!err.status) console.error('[gestion]', err);
      res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Error interno' });
    }
  };
}

router.get('/resumen', handle(() => resumen()));
router.get('/reservas', handle(req => reservas({ desde: req.query.desde, hasta: req.query.hasta })));
router.get('/takeaway', handle(() => pedidosTakeaway()));
router.get('/comandas', handle(() => comandas()));
router.get('/mensajes', handle(() => mensajes()));
router.get('/analytics', handle(req => analyticsPeriodo({ desde: req.query.desde, hasta: req.query.hasta })));
// La Cava en un rango: las que se hicieron (fecha del evento), las agendadas
// o las reservas nuevas (fecha de carga), con por dónde reservaron y su chat.
router.get('/cava/detalle', handle(async (req) => {
  const { desde, hasta } = req.query;
  if (!FECHA.test(desde ?? '') || !FECHA.test(hasta ?? '')) throw Object.assign(new Error('Rango inválido'), { status: 400 });
  const tipo = ['realizadas', 'agendadas', 'reservadas'].includes(req.query.tipo) ? req.query.tipo : 'realizadas';
  const db = getDb();
  const snap = await db.collection('selvaggio_reservas_cava').get();
  const lista = detalleCavaRango(snap.docs.map(d => ({ id: d.id, ...d.data() })), { desde, hasta }, tipo, hoyAR());
  return { desde, hasta, tipo, reservas: await conChatDelBot(db, lista, toWaContactId) };
}));
router.get('/coleccion/:nombre', handle(req => coleccion(req.params.nombre)));

export default router;
