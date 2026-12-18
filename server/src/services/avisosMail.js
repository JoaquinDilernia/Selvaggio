import { listaMails, mailEnabled, sendMail } from './mail.service.js';

// Mails de reservas y take away (antes EmailJS desde la web vieja; ahora salen
// del server, así cubren la web v2 y lo que toma el bot por WhatsApp/IG):
//   - Reserva con email del cliente → confirmación al cliente, copia oculta a MAIL_COPIA.
//   - Reserva sin email (casi siempre las del bot) → aviso a MAIL_COPIA con los datos.
//   - Pedido de take away → aviso a MAIL_AVISOS (el local), copia oculta a MAIL_COPIA.
// Nunca tiran error: un mail caído no puede romper una reserva ya guardada.

const LOGO = 'https://firebasestorage.googleapis.com/v0/b/pedidos-lett-2.appspot.com/o/branding%2Flogotipo-sin-fondo-blanco.png?alt=media';
const WHATSAPP = 'https://wa.me/5491166864692';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Tildes y ñ como entidades: se ven bien aunque el cliente de correo ignore el charset.
const toAscii = (s) => s.replace(/[^\x00-\x7f]/gu, c => `&#${c.codePointAt(0)};`);
const pesos = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-AR');

/** '2026-12-19' → 'sábado 19 de diciembre de 2026' */
export function fechaLarga(fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) return fecha || '';
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-AR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

const nombreCompleto = (r) => [r.nombre, r.apellido].filter(Boolean).join(' ');

// ── Plantilla (mismo diseño que tenía EmailJS: fondo negro, logo, tarjeta oscura) ──

const celda = ([label, valor]) => `<td width="50%" valign="top" style="padding:0 8px 18px 0">
<p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:rgba(236,231,224,0.45)">${esc(label)}</p>
<p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:16px;color:#ECE7E0">${esc(valor)}</p></td>`;

function grilla(filas) {
  const visibles = filas.filter(([, v]) => v !== '' && v != null);
  const pares = [];
  for (let i = 0; i < visibles.length; i += 2) pares.push(visibles.slice(i, i + 2));
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 6px;border-top:1px solid rgba(236,231,224,0.12);padding-top:20px">
${pares.map(p => `<tr>${p.map(celda).join('')}${p.length === 1 ? '<td width="50%"></td>' : ''}</tr>`).join('')}</table>`;
}

function plantilla({ titulo, intro, cuerpo, pie }) {
  return toAscii(`<!doctype html><html><head><meta http-equiv="Content-Type" content="text/html; charset=utf-8"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0A0A0A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0A;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;border-radius:14px;overflow:hidden">
<tr><td align="center" style="background:#430A33;background-image:linear-gradient(135deg,#430A33 0%,#1F1A24 55%,#0F3D2E 100%);padding:28px 24px 22px">
<img src="${LOGO}" width="140" height="140" alt="Selvaggio" style="display:block;width:140px;height:auto;border:0">
<p style="margin:6px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:4px;text-transform:uppercase;color:rgba(236,231,224,0.6)">Wine Bar</p></td></tr>
<tr><td style="background:#141414;padding:30px 28px 26px">
<h1 style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:22px;color:#ECE7E0">${esc(titulo)}</h1>
<p style="margin:0 0 18px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:rgba(236,231,224,0.6)">${intro}</p>
${cuerpo}
</td></tr>
<tr><td align="center" style="background:#0F0F0F;padding:18px 24px;font-family:Arial,Helvetica,sans-serif">
<p style="margin:0 0 4px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:rgba(236,231,224,0.5)">Selvaggio &middot; Wine Bar</p>
<p style="margin:0;font-size:11px;color:rgba(236,231,224,0.35)">${pie}</p></td></tr>
</table></td></tr></table></body></html>`);
}

const parrafo = (html) => `<p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:rgba(236,231,224,0.6)">${html}</p>`;
const textoPlano = (lineas) => lineas.filter(l => l !== null && l !== undefined && l !== false).join('\n');

// ── Reservas ─────────────────────────────────────────────────────────────

const TIPOS = { mesa: 'mesa', evento: 'evento', cava: 'La Cava' };

function filasReserva(tipo, r) {
  return [
    ['Fecha', fechaLarga(r.fecha)],
    ['Horario', r.horario ? `${r.horario} hs` : ''],
    ['Personas', r.cantidadPersonas ? String(r.cantidadPersonas) : ''],
    ['Espacio', tipo === 'cava' ? 'La Cava' : tipo === 'evento' ? (r.evento || 'Evento') : (r.preferencia || '')],
  ];
}

/** Confirmación al cliente (el mismo mail que mandaba EmailJS). */
export function mailReservaCliente(tipo, r) {
  const nombre = nombreCompleto(r) || 'Hola';
  const sena = tipo === 'cava' && r.senaPendiente
    ? parrafo('<b style="color:#ECE7E0">La seña queda pendiente:</b> te pasamos los datos de transferencia por WhatsApp.')
    : r.senaPendiente && tipo === 'evento' ? parrafo(`<b style="color:#ECE7E0">Seña pendiente:</b> ${esc(r.senaPendiente)}. Te pasamos los datos por WhatsApp.`) : '';
  const html = plantilla({
    titulo: '¡Reserva confirmada!',
    intro: `Hola <strong style="color:#ECE7E0">${esc(r.nombre || '')}</strong>, tu reserva${tipo === 'cava' ? ' de La Cava' : tipo === 'evento' && r.evento ? ` para <strong style="color:#ECE7E0">${esc(r.evento)}</strong>` : ''} fue registrada con éxito.`,
    cuerpo: grilla(filasReserva(tipo, r)) + sena
      + parrafo(`<b style="color:#ECE7E0">¿Necesitás modificar tu reserva?</b><br>Escribinos por <a href="${WHATSAPP}" style="color:#C9A27E">WhatsApp</a> o respondé este email y te ayudamos.`),
    pie: 'Av. Fondo de la Legua 59, San Isidro &middot; Este email fue enviado automáticamente.',
  });
  const text = textoPlano([
    `Hola ${r.nombre || ''}, tu reserva fue registrada con éxito.`, '',
    ...filasReserva(tipo, r).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
    '¿Necesitás modificar tu reserva? Escribinos por WhatsApp (+54 9 11 6686-4692) o respondé este email.',
    '', 'Selvaggio · Wine Bar · Av. Fondo de la Legua 59, San Isidro',
  ]);
  return { subject: `Selvaggio — Confirmación de reserva para ${nombre}`, html, text };
}

/** Aviso interno de una reserva (para cuando el cliente no dejó email). */
export function mailAvisoReserva(tipo, r) {
  const canal = r.origen === 'web' ? 'Web' : r.canal === 'instagram' ? 'Instagram (bot)' : 'WhatsApp (bot)';
  const filas = [
    ...filasReserva(tipo, r),
    ['Nombre', nombreCompleto(r)],
    ['Teléfono', r.telefono || ''],
    ['Tomada por', canal],
    ['Seña', r.senaPendiente ? (r.senaPendiente === true ? 'Pendiente' : `Pendiente ${r.senaPendiente}`) : ''],
  ];
  const notas = [r.restricciones && `Restricciones: ${r.restricciones}`, r.comentarios && `Comentarios: ${r.comentarios}`].filter(Boolean);
  const html = plantilla({
    titulo: `Nueva reserva · ${TIPOS[tipo]}`,
    intro: 'Entró una reserva nueva. Este es un aviso interno: el cliente no dejó email.',
    cuerpo: grilla(filas) + (notas.length ? parrafo(notas.map(esc).join('<br>')) : ''),
    pie: 'Aviso automático del sistema de reservas.',
  });
  const text = textoPlano([...filas.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), ...notas]);
  return { subject: `Nueva reserva ${TIPOS[tipo]} — ${fechaLarga(r.fecha)}${r.horario ? ` ${r.horario}` : ''} — ${nombreCompleto(r) || 'sin nombre'}`, html, text };
}

// ── Take away ────────────────────────────────────────────────────────────

function lineasItems(items = []) {
  return items.map(it => {
    const extras = Object.values(it.selecciones || {}).filter(s => s.items?.length).map(s => `${s.nombre}: ${s.items.map(x => x.nombre).join(', ')}`);
    return { linea: `${it.cantidad}× ${it.nombre} — ${pesos(it.subtotal ?? it.precio * it.cantidad)}`, extras };
  });
}

/** Aviso de pedido de take away al local (el que mandaba EmailJS a selvaggioba@gmail.com). */
export function mailAvisoTakeaway(p) {
  const envio = p.metodoEnvio === 'envio'
    ? `Envío — ${p.localidadEnvio}: ${p.direccionEnvio}${p.pisoDeptoEnvio ? `, ${p.pisoDeptoEnvio}` : ''}${p.referenciaEnvio ? ` (${p.referenciaEnvio})` : ''}`
    : 'Retiro en el local';
  const canal = p.origen === 'web' ? 'Web' : p.instagramId ? 'Instagram (bot)' : 'WhatsApp (bot)';
  const items = lineasItems(p.items);
  const filas = [
    ['Pedido', p.numeroPedido],
    ['Para', `${fechaLarga(p.fechaRetiro)}${p.horaRetiro ? ` · ${p.horaRetiro} hs` : ''}`],
    ['Cliente', nombreCompleto(p)],
    ['Teléfono', p.telefono || ''],
    ['Email', p.email || ''],
    ['Pago', p.metodoPago ? p.metodoPago.charAt(0).toUpperCase() + p.metodoPago.slice(1) : ''],
    ['Entrega', envio],
    ['Hecho por', canal],
  ];
  const tablaItems = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 0;border-top:1px solid rgba(236,231,224,0.12)">
${items.map(i => `<tr><td style="padding:10px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#ECE7E0">${esc(i.linea)}${i.extras.map(e => `<br><span style="font-size:12px;color:rgba(236,231,224,0.5)">${esc(e)}</span>`).join('')}</td></tr>`).join('')}
</table>`;
  const totales = [
    ['Subtotal', pesos(p.subtotal)],
    p.descuento > 0 ? ['Descuento', `−${pesos(p.descuento)}`] : null,
    ['Total', pesos(p.total)],
  ].filter(Boolean);
  const tablaTotales = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 0;border-top:1px solid rgba(236,231,224,0.12)">
${totales.map(([k, v], i) => `<tr><td style="padding:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:${i === totales.length - 1 ? 16 : 13}px;color:${i === totales.length - 1 ? '#ECE7E0' : 'rgba(236,231,224,0.6)'}">${esc(k)}</td><td align="right" style="padding:8px 0 0;font-family:Georgia,serif;font-size:${i === totales.length - 1 ? 18 : 14}px;color:#ECE7E0">${esc(v)}</td></tr>`).join('')}
</table>`;
  const html = plantilla({
    titulo: `Nuevo pedido ${p.numeroPedido}`,
    intro: 'Entró un pedido de take away.',
    cuerpo: grilla(filas) + tablaItems + tablaTotales + (p.comentarios ? parrafo(`Comentarios: ${esc(p.comentarios)}`) : ''),
    pie: 'Aviso automático del take away.',
  });
  const text = textoPlano([
    ...filas.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
    ...items.flatMap(i => [i.linea, ...i.extras.map(e => `   ${e}`)]), '',
    ...totales.map(([k, v]) => `${k}: ${v}`),
    p.comentarios ? `\nComentarios: ${p.comentarios}` : null,
  ]);
  return { subject: `Nuevo pedido take away ${p.numeroPedido} — ${nombreCompleto(p)}`, html, text };
}

// ── Envío ────────────────────────────────────────────────────────────────

const replyTo = () => listaMails(process.env.MAIL_REPLY_TO)[0];

/** Manda la confirmación (o el aviso interno) de una reserva nueva. tipo: mesa | evento | cava. */
export async function avisarReserva(tipo, r, { send = sendMail } = {}) {
  if (!mailEnabled()) return 'off';
  const copia = listaMails(process.env.MAIL_COPIA);
  try {
    if (r.email) {
      await send({ to: r.email, bcc: copia, replyTo: replyTo(), ...mailReservaCliente(tipo, r) });
      return 'cliente';
    }
    if (!copia.length) return 'none';
    await send({ to: copia, replyTo: replyTo(), ...mailAvisoReserva(tipo, r) });
    return 'aviso';
  } catch (e) {
    console.error(`[mail] reserva ${tipo} ${r.id ?? ''}:`, e.message);
    return 'failed';
  }
}

/** Avisa al local (y copia) de un pedido de take away nuevo. */
export async function avisarPedidoTakeaway(p, { send = sendMail } = {}) {
  if (!mailEnabled()) return 'off';
  const avisos = listaMails(process.env.MAIL_AVISOS);
  const copia = listaMails(process.env.MAIL_COPIA);
  const to = avisos.length ? avisos : copia;
  if (!to.length) return 'none';
  try {
    await send({ to, bcc: avisos.length ? copia : [], replyTo: p.email || undefined, ...mailAvisoTakeaway(p) });
    return 'sent';
  } catch (e) {
    console.error(`[mail] take away ${p.numeroPedido}:`, e.message);
    return 'failed';
  }
}
