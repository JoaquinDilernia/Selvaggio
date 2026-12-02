import { Router } from 'express';
import admin from 'firebase-admin';
import { getDb } from '../services/firebase.service.js';
import { getEscalatedDocs } from '../services/conversation.service.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { aggregateConversations, hadActivityInRange, arMidnight, fromArWallClock, toDate, isoDate, previousRange } from '../services/statsAggregate.js';
import { atencionPorAgente, esperandoPorCola, aCargoPorAsignado } from '../services/statsAtencion.js';
import { waitingSummary } from '../services/waiting.js';
import { resumirReservasBot } from '../services/botReservasStats.js';
import { resumirCavaMensual, detalleCavaMes, conChatDelBot } from '../services/cavaMensual.js';
import { toWaContactId } from '../services/phone.js';

const router = Router();
router.use(requireAuth);

const MAX_CUSTOM_DAYS = 92; // ~3 meses, evita tablas/queries desmedidas

function getPeriodRange(period, fromStr, toStr) {
  const now = new Date();

  if (period === 'custom' && fromStr && toStr) {
    // fromStr/toStr son "YYYY-MM-DD" elegidos por el usuario como días
    // calendario en Argentina — se interpretan directamente como tales.
    const start = fromArWallClock(new Date(`${fromStr}T00:00:00Z`));
    let end = fromArWallClock(new Date(`${toStr}T23:59:59.999Z`));
    if (end > now) end = now;
    if (start > end) return { start: end, end };

    const spanDays = Math.floor((end - start) / 86400000) + 1;
    if (spanDays > MAX_CUSTOM_DAYS) {
      const cappedStart = arMidnight(new Date(end.getTime() - (MAX_CUSTOM_DAYS - 1) * 86400000));
      return { start: cappedStart, end };
    }
    return { start, end };
  }

  if (period === 'day') {
    return { start: arMidnight(now), end: now };
  }
  if (period === 'week') {
    return { start: arMidnight(new Date(now.getTime() - 6 * 86400000)), end: now };
  }
  // month (default)
  return { start: arMidnight(new Date(now.getTime() - 29 * 86400000)), end: now };
}

router.get('/', async (req, res) => {
  try {
    const period = req.query.period ?? 'week';
    const db = getDb();
    const { start, end } = getPeriodRange(period, req.query.from, req.query.to);
    const startMs = start.getTime();
    const endMs = end.getTime();

    // Período anterior: el mismo tramo corrido N días enteros (alineado a medianoche).
    const { prevStartMs, prevEndMs } = previousRange(startMs, endMs);

    // Una sola lectura desde el inicio del período anterior: lo que se movió
    // después igual se trae, y cada período se queda con lo que pasó en él.
    const convsSince = (fromMs) => db.collection('bot-selvaggio_conversations')
      .where('updatedAt', '>=', admin.firestore.Timestamp.fromMillis(fromMs))
      .get();

    const [snap, agentsSnap, areasSnap, urgentSnap, awaitingSnap, configDoc] = await Promise.all([
      convsSince(prevStartMs),
      db.collection('bot-selvaggio_agents').get(),
      db.collection('bot-selvaggio_areas').get(),
      db.collection('bot-selvaggio_conversations').where('urgent', '==', true).get(),
      getEscalatedDocs().then(docs => ({ docs })), // en memoria, ver conversation.service
      db.collection('bot-selvaggio_config').doc('bot_config').get().catch(() => ({ exists: false, data: () => ({}) })),
    ]);

    const allConversations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const conversations = allConversations.filter(c => hadActivityInRange(c, startMs, endMs));
    const prevConversations = allConversations;
    const agents = agentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const areas = areasSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const botConfig = configDoc.exists ? configDoc.data() : {};

    // Urgentes: siempre "ahora mismo", sin acotar por período (igual criterio
    // que la tarjeta "Pendientes" y el filtro "Urgentes" de Conversaciones).
    const urgentCount = urgentSnap.docs
      .map(d => d.data())
      .filter(c => c.status !== 'resolved' && c.status !== 'bot_archived')
      .length;

    // Esperando agente: AHORA MISMO, sin acotar por período — una conversación
    // derivada hace días y sin responder sigue contando como backlog. Misma
    // regla que la cola de Inicio y la píldora de Conversaciones (waiting.js).
    const { count: awaitingAgent, oldestMin: oldestAwaitingMin } =
      waitingSummary(awaitingSnap.docs.map(d => d.data()), agents);

    const current = aggregateConversations(conversations, { startMs, endMs, agents, areas, botConfig });
    const prev = aggregateConversations(prevConversations, { startMs: prevStartMs, endMs: prevEndMs, agents, areas, botConfig });

    // Atención del equipo: mensajes que le entran a cada agente y cuánto tarda.
    const atencion = {
      agentes: atencionPorAgente(conversations, { startMs, endMs, agents, botConfig }),
      agentesPrev: atencionPorAgente(prevConversations, { startMs: prevStartMs, endMs: prevEndMs, agents, botConfig })
        .map(a => ({ id: a.id, recibidos: a.recibidos, medianaMin: a.medianaMin })),
      esperando: esperandoPorCola(awaitingSnap.docs.map(d => d.data()), { agents, areas }),
      aCargo: aCargoPorAsignado(conversations, { startMs, endMs, agents, areas }),
      equipo: agents.filter(a => a.role === 'atencion_cliente').map(a => ({ id: a.id, email: a.email, name: (a.name || '').trim(), areaIds: a.areaIds || [] })),
    };

    const pending = conversations.filter(c => {
      const s = c.status ?? 'bot';
      return s !== 'resolved' && s !== 'bot_archived';
    }).length;

    res.json({
      period,
      from: isoDate(start),
      to: isoDate(end),
      total: current.total,
      conversationsStarted: current.conversationsStarted,
      resolved: current.resolved,
      resolvedByBot: current.resolvedByBot,
      resolvedByAgent: current.resolvedByAgent,
      botResolutionRate: current.botResolutionRate,
      pending,
      urgentCount,
      awaitingAgent,
      oldestAwaitingMin,
      escalatedCount: current.escalatedCount,
      escalationRate: current.escalationRate,
      avgFirstResponseMin: current.avgFirstResponseMin,
      avgResolutionMin: current.avgResolutionMin,
      byStatus: current.byStatus,
      byChannel: current.byChannel,
      byAgent: current.byAgent,
      byArea: current.byArea,
      labelCounts: current.labelCounts,
      dailyTrend: current.dailyTrend,
      byBusinessHours: current.byBusinessHours,
      byReason: current.byReason,
      atencion,
      previous: {
        total: prev.total,
        conversationsStarted: prev.conversationsStarted,
        resolvedByBot: prev.resolvedByBot,
        resolvedByAgent: prev.resolvedByAgent,
        botResolutionRate: prev.botResolutionRate,
        escalatedCount: prev.escalatedCount,
        escalationRate: prev.escalationRate,
        avgFirstResponseMin: prev.avgFirstResponseMin,
        avgResolutionMin: prev.avgResolutionMin,
      },
    });
  } catch (err) {
    console.error('[stats]', err);
    res.status(500).json({ error: err.message });
  }
});

// Contador liviano de "esperando" (badge del menú, Inicio). Se monta aparte en
// app.js con solo requireAuth: los operadores también lo ven.
export const waitingRouter = Router();
waitingRouter.get('/', async (req, res) => {
  try {
    const db = getDb();
    const [escalatedSnap, agentsSnap] = await Promise.all([
      getEscalatedDocs().then(docs => ({ docs })), // en memoria, ver conversation.service
      db.collection('bot-selvaggio_agents').get(),
    ]);
    const agents = agentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json(waitingSummary(escalatedSnap.docs.map(d => d.data()), agents));
  } catch (err) {
    console.error('[stats/waiting]', err);
    res.status(500).json({ error: err.message });
  }
});

// Conversaciones de una etiqueta en el período — mismo criterio que labelCounts
// (actividad, updatedAt, dentro del rango), así la lista coincide con el número.
router.get('/labels/conversations', async (req, res) => {
  try {
    const label = req.query.label;
    if (!label) return res.status(400).json({ error: 'Falta la etiqueta' });
    const { start, end } = getPeriodRange(req.query.period ?? 'week', req.query.from, req.query.to);
    const snap = await getDb().collection('bot-selvaggio_conversations')
      .where('updatedAt', '>=', admin.firestore.Timestamp.fromDate(start))
      .get();
    const conversations = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(c => (c.labels ?? []).includes(label) && hadActivityInRange(c, start.getTime(), end.getTime()))
      .map(c => ({
        id: c.id,
        contactName: c.contactName ?? null,
        channel: c.channel ?? 'whatsapp',
        status: c.status === 'urgent' ? 'bot' : (c.status ?? 'bot'),
        lastActivityAt: toDate(c.updatedAt)?.toISOString() ?? null,
      }))
      .sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''));
    res.json({ label, conversations });
  } catch (err) {
    console.error('[stats/labels]', err);
    res.status(500).json({ error: err.message });
  }
});

// Reservas de mesa / eventos y pedidos de take away que tomó el bot en el
// período, contra lo que entró por la web. createdAt: ISO string en mesas
// (web y bot) y Timestamp en take away.
router.get('/reservas', async (req, res) => {
  try {
    const { start, end } = getPeriodRange(req.query.period ?? 'week', req.query.from, req.query.to);
    const db = getDb();
    const [mesasSnap, twSnap] = await Promise.all([
      db.collection('selvaggio_reservas_mesas').where('createdAt', '>=', start.toISOString()).get(),
      db.collection('selvaggio_takeaway_pedidos').where('createdAt', '>=', admin.firestore.Timestamp.fromDate(start)).get(),
    ]);
    const docs = (snap) => snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json(resumirReservasBot(docs(mesasSnap), docs(twSnap), { startMs: start.getTime(), endMs: end.getTime() }));
  } catch (err) {
    console.error('[stats/reservas]', err);
    res.status(500).json({ error: err.message });
  }
});

// La Cava mes a mes (realizadas vs. reservadas), independiente del período
// elegido: siempre los últimos 12 meses + los 3 próximos.
router.get('/cava-mensual', async (req, res) => {
  try {
    const snap = await getDb().collection('selvaggio_reservas_cava').get();
    const hoy = isoDate(new Date());
    res.json(resumirCavaMensual(snap.docs.map(d => d.data()), { hoy }));
  } catch (err) {
    console.error('[stats/cava-mensual]', err);
    res.status(500).json({ error: err.message });
  }
});

// Detalle de un mes de La Cava: quién, cuántos, por dónde vino y su chat con
// el bot (si el teléfono de la reserva habló alguna vez por WhatsApp).
router.get('/cava-mensual/:mes', async (req, res) => {
  try {
    const { mes } = req.params;
    const tipo = ['realizadas', 'agendadas', 'reservadas'].includes(req.query.tipo) ? req.query.tipo : 'realizadas';
    if (!/^\d{4}-\d{2}$/.test(mes)) return res.status(400).json({ error: 'Mes inválido (YYYY-MM)' });
    const db = getDb();
    const snap = await db.collection('selvaggio_reservas_cava').get();
    const lista = detalleCavaMes(snap.docs.map(d => ({ id: d.id, ...d.data() })), mes, tipo, isoDate(new Date()));
    res.json({ mes, tipo, reservas: await conChatDelBot(db, lista, toWaContactId) });
  } catch (err) {
    console.error('[stats/cava-mensual/:mes]', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
