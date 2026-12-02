// Atención del equipo (pedido 2/12): cuántos mensajes le entran a cada agente,
// cuánto tarda en responder y cuántos quedan esperando.
//
// Reglas:
//  - Un mensaje del cliente "le entra" al agente que lo contesta: los mensajes
//    del cliente sin respuesta se acumulan y el primer mensaje de un agente los
//    contesta a todos. Tiempo de respuesta = desde el PRIMERO de esos mensajes.
//  - Si el bot contesta antes (chat todavía con el bot), esos mensajes son del bot.
//    El aviso del bot al derivar ("te paso con…") no cuenta como respuesta.
//  - Solo personas: envíos con sentBy que no es un agente (p.ej. "Confirmación
//    automática") y las difusiones no cuentan.
//  - Mediana y % en ≤5 / ≤30 min en vez de promedio: lo que entra de noche y se
//    contesta a la mañana infla el promedio. Se separa "local abierto / cerrado"
//    según cuándo escribió el cliente (horario del local cargado en Config).
//  - Esperando: solo lo de los últimos 7 días; lo más viejo son derivaciones que
//    nadie cerró y se cuenta aparte (viejos).
import { isWithinConfiguredHoursAt } from './businessHours.js';
import { toDate } from './statsAggregate.js';

const DERIVA_TOL_MS = 2 * 60 * 1000;
const VIEJO_MIN = 7 * 24 * 60;

const mediana = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};
const pctHasta = (arr, min) => (arr.length ? Math.round((arr.filter((x) => x <= min).length / arr.length) * 100) : null);

function mensajesOrdenados(conv) {
  return (conv.messages ?? [])
    .map((m) => ({ ...m, _t: toDate(m.timestamp) }))
    .filter((m) => m._t)
    .sort((a, b) => a._t - b._t);
}

const esDifusion = (m) => String(m.content ?? '').startsWith('[Difusión');

/** Métricas por agente en [startMs, endMs] (por la hora de la respuesta). */
export function atencionPorAgente(conversations, { startMs, endMs, agents = [], botConfig = {} }) {
  const porEmail = new Map(agents.map((a) => [a.email, a]));
  const b = {};
  for (const a of agents) b[a.email] = { recibidos: 0, enviados: 0, chats: new Set(), resp: [], respIn: [], respOut: [] };

  for (const conv of conversations) {
    const escaladoMs = toDate(conv.escalatedAt)?.getTime() ?? null;
    let pendDesde = null, pendN = 0;
    for (const m of mensajesOrdenados(conv)) {
      const t = m._t.getTime();
      if (m.role === 'user') {
        if (pendDesde == null) pendDesde = m._t;
        pendN++;
        continue;
      }
      if (m.role === 'assistant') {
        // Con el chat ya en manos humanas, lo del bot no es una respuesta.
        if (escaladoMs == null || t < escaladoMs - DERIVA_TOL_MS) { pendDesde = null; pendN = 0; }
        continue;
      }
      if (m.role !== 'admin' || esDifusion(m)) continue;
      const agente = porEmail.get(m.sentBy);
      if (!agente) continue; // automático (confirmaciones) u otro emisor
      const enRango = t >= startMs && t <= endMs;
      if (enRango) {
        const x = b[agente.email];
        x.enviados++;
        x.chats.add(conv.id ?? conv.contactId ?? x.chats.size);
        if (pendN) {
          x.recibidos += pendN;
          const min = (t - pendDesde.getTime()) / 60000;
          x.resp.push(min);
          (isWithinConfiguredHoursAt(pendDesde, botConfig) ? x.respIn : x.respOut).push(min);
        }
      }
      pendDesde = null; pendN = 0;
    }
  }

  return agents
    .map((a) => {
      const x = b[a.email];
      return {
        id: a.id,
        name: a.name ?? a.email,
        email: a.email,
        chats: x.chats.size,
        recibidos: x.recibidos,
        enviados: x.enviados,
        respuestas: x.resp.length,
        medianaMin: mediana(x.resp),
        en5: pctHasta(x.resp, 5),
        en30: pctHasta(x.resp, 30),
        medianaHorarioMin: mediana(x.respIn),
        respuestasHorario: x.respIn.length,
        medianaFueraMin: mediana(x.respOut),
        respuestasFuera: x.respOut.length,
      };
    })
    .filter((a) => a.enviados > 0 || agents.find((x) => x.id === a.id)?.role === 'atencion_cliente')
    .sort((x, y) => y.recibidos - x.recibidos || y.enviados - x.enviados);
}

/**
 * Ahora mismo: mensajes del cliente sin contestar en chats derivados, por a
 * quién están asignados (agente o área).
 */
export function esperandoPorCola(escalated, { agents = [], areas = [], now = new Date() } = {}) {
  const nombre = (k) => agents.find((a) => a.email === k)?.name ?? areas.find((a) => a.id === k)?.name ?? null;
  const colas = {};
  for (const conv of escalated) {
    const st = conv.status ?? 'bot';
    if (st === 'resolved' || st === 'bot_archived') continue;
    const msgs = mensajesOrdenados(conv);
    let n = 0, desde = null;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role !== 'user') break;
      n++; desde = msgs[i]._t;
    }
    if (!n) continue;
    const k = conv.assignedTo ?? 'sin_asignar';
    const c = (colas[k] ??= { id: k, name: nombre(k) ?? (k === 'sin_asignar' ? 'Sin asignar' : k), esArea: areas.some((a) => a.id === k), mensajes: 0, chats: 0, masViejaMin: 0, viejos: 0 });
    const espera = Math.floor((now.getTime() - desde.getTime()) / 60000);
    if (espera > VIEJO_MIN) { c.viejos++; continue; }
    c.mensajes += n;
    c.chats++;
    c.masViejaMin = Math.max(c.masViejaMin, espera);
  }
  return Object.values(colas).sort((a, b) => b.mensajes - a.mensajes || b.viejos - a.viejos);
}

/**
 * A cargo de cada uno (pedido 2/12, "que salte si alguna no contesta"): chats
 * derivados con mensajes del cliente en el período, según a quién están
 * asignados hoy (agente o área). Por chat: contestado (no quedó nada del
 * cliente sin respuesta de una persona), sin respuesta (sigue abierto con
 * mensajes del cliente sin contestar) o cerrado sin contestar.
 * Ojo: no hay historial de asignaciones; cuenta para quien lo tiene ahora.
 */
// "Gracias", "dale", "perfecto"… al final no piden respuesta.
const CIERRE = /^(muchas\s+|mil\s+)?gracias|^genial|^perfecto|^dale|^ok\b|^okey|^listo|^buen[ií]simo|^b[aá]rbaro|^joya|^excelente|^igualmente|^saludos|^👍|^❤|^🙏|^😊|^🙌|^s[uú]per/i;
const esCierre = (textos) => { const t = textos.join(' ').trim(); return t.length < 60 && CIERRE.test(t); };

export function aCargoPorAsignado(conversations, { startMs, endMs, agents = [], areas = [], now = new Date() } = {}) {
  const porEmail = new Map(agents.map((a) => [a.email, a]));
  const nombre = (k) => porEmail.get(k)?.name?.trim() ?? areas.find((a) => a.id === k)?.name ?? (k === 'sin_asignar' ? 'Sin asignar' : k);
  const out = {};
  for (const conv of conversations) {
    const escaladoMs = toDate(conv.escalatedAt)?.getTime();
    if (escaladoMs == null) continue;
    const msgs = mensajesOrdenados(conv);
    let enPeriodo = false, pendN = 0, pendDesde = null, pendTxt = [];
    for (const m of msgs) {
      const t = m._t.getTime();
      if (t < escaladoMs - DERIVA_TOL_MS) continue; // antes de derivar lo atendía el bot
      if (m.role === 'user') {
        if (t >= startMs && t <= endMs) enPeriodo = true;
        if (!pendN) pendDesde = m._t;
        pendN++;
        pendTxt.push(String(m.content ?? ''));
      } else if (m.role === 'admin' && !esDifusion(m) && porEmail.has(m.sentBy)) {
        pendN = 0; pendDesde = null; pendTxt = [];
      }
    }
    if (!enPeriodo) continue;
    const k = conv.assignedTo ?? 'sin_asignar';
    const x = (out[k] ??= { id: k, name: nombre(k), esArea: areas.some((a) => a.id === k), chats: 0, contestados: 0, sinRespuesta: 0, cerradosSinResp: 0, mensajesSinResp: 0, masViejaMin: 0 });
    x.chats++;
    if (!pendN || esCierre(pendTxt)) { x.contestados++; continue; }
    const st = conv.status ?? 'bot';
    if (st === 'resolved' || st === 'bot_archived') { x.cerradosSinResp++; continue; }
    x.sinRespuesta++;
    x.mensajesSinResp += pendN;
    x.masViejaMin = Math.max(x.masViejaMin, Math.floor((now.getTime() - pendDesde.getTime()) / 60000));
  }
  return Object.values(out).sort((a, b) => b.sinRespuesta - a.sinRespuesta || b.chats - a.chats);
}
