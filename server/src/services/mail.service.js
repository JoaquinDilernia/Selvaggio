// Mails por la API HTTP de Resend (Railway bloquea el SMTP saliente fuera del
// plan Pro). Reemplaza a EmailJS, que mandaba desde el navegador de la web vieja.
// El dominio de MAIL_FROM tiene que estar verificado en Resend.
//   RESEND_API_KEY=re_...
//   MAIL_FROM="Selvaggio <reservas@techdi.com.ar>"
//   MAIL_REPLY_TO=mail del local           (a dónde van las respuestas del cliente)
//   MAIL_AVISOS=mail del local             (aviso de cada pedido de take away; varios separados por coma)
//   MAIL_COPIA=dueño@...                  (copia oculta de cada mail de reserva y take away; varios por coma)
// Sin RESEND_API_KEY / MAIL_FROM no se manda nada (se loguea y sigue).

export const mailEnabled = () => !!process.env.RESEND_API_KEY && !!process.env.MAIL_FROM;

/** "a@x.com, b@y.com" → ['a@x.com', 'b@y.com'] (descarta lo que no parece un mail). */
export function listaMails(valor) {
  return String(valor ?? '').split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(s => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s));
}

export async function sendMail({ to, bcc, subject, html, text, replyTo }, fetchFn = fetch) {
  if (!mailEnabled()) throw new Error('Mail no configurado (faltan RESEND_API_KEY / MAIL_FROM)');
  const para = Array.isArray(to) ? to : [to];
  // Si alguien de la copia ya está en "para", no se le manda dos veces.
  const ocultos = (bcc ?? []).filter(m => !para.includes(m));
  const res = await fetchFn('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: para,
      ...(ocultos.length && { bcc: ocultos }),
      subject, html, text,
      ...(replyTo && { reply_to: replyTo }),
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Resend ${res.status}: ${data.message || data.name || 'no se pudo mandar el mail'}`);
  }
  return res.json();
}
