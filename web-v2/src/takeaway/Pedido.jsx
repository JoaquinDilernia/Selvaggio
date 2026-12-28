import { useEffect, useMemo, useState } from 'react';
import { api, pesos } from '../api.js';
import * as medir from '../tracking.js';
import { fechasRetiro, etiquetaFecha } from './fechas.js';
import Hoja from './Hoja.jsx';
import Foto from './Foto.jsx';

// Productos del carrito para Meta: id del catálogo (picada o adicional) y cantidad.
const lineasMeta = (carrito) => carrito.map((i) => ({ id: i.picadaId || i.adicionalId, cantidad: i.cantidad }));

const PAGOS = [
  { id: 'efectivo', nombre: 'Efectivo' },
  { id: 'transferencia', nombre: 'Transferencia' },
  { id: 'tarjeta', nombre: 'Tarjeta' },
];

/** Hoja del pedido: primero el carrito, después los datos y el checkout real. */
export default function Pedido({ catalogo, carrito, lineas, subtotal, armado, alternativasDe, onCantidad, onQuitar, onReemplazar, onEditar, onAgregarMas, onReempezar, onCerrar, onListo }) {
  const [etapa, setEtapa] = useState('carrito');
  const [cambiando, setCambiando] = useState(null); // key de la línea con alternativas abiertas
  return (
    <Hoja etiqueta={armado ? 'Tu pedido armado' : 'Tu pedido'} onCerrar={onCerrar}>
      {etapa === 'carrito' || !lineas.length ? (
        <>
          <h3 className="ta-h3 ta-hoja__t">Tu pedido {armado && <span className="ta-script">armado</span>}</h3>
          {!lineas.length && <p className="ta-mut">Todavía no elegiste nada.</p>}
          <ul className="ta-lis">
            {lineas.map((l) => {
              const alts = cambiando === l.key ? alternativasDe(l) : null;
              return (
                <li key={l.key} className="ta-li ta-li--c">
                  <div className="ta-li__fila">
                    <Foto src={l.imagen} nombre={l.nombre} className="ta-li__ph" />
                    <span className="ta-li__n">
                      {l.nombre}
                      <small>{pesos(l.precio)}{l.sinDatos ? ' · revisá alérgenos' : ''}</small>
                      {l.detalle.map((d) => <small key={d} className="ta-li__det">{d}</small>)}
                      <span className="ta-li__acc">
                        <button type="button" className="ta-link" aria-expanded={cambiando === l.key} onClick={() => setCambiando((k) => (k === l.key ? null : l.key))}>Cambiar</button>
                        {l.picadaId && <button type="button" className="ta-link" onClick={() => onEditar(l)}>Elegir vino</button>}
                      </span>
                    </span>
                    <span className="ta-qty ta-qty--s" role="group" aria-label={`Cantidad de ${l.nombre}`}>
                      <button type="button" aria-label={`Una menos de ${l.nombre}`} onClick={() => onCantidad(l.key, -1)}>−</button>
                      <output>{l.cantidad}</output>
                      <button type="button" aria-label={`Una más de ${l.nombre}`} onClick={() => onCantidad(l.key, 1)}>+</button>
                    </span>
                    <button type="button" className="ta-li__x" aria-label={`Sacar ${l.nombre}`} onClick={() => onQuitar(l.key)}>×</button>
                  </div>
                  {alts && (
                    <div className="ta-alts">
                      {alts.length ? alts.map((p) => (
                        <button key={p.id} type="button" className="ta-alt" onClick={() => { onReemplazar(l, p); setCambiando(null); }}>
                          <Foto src={p.imagen} nombre={p.nombreCorto || p.nombre} className="ta-alt__ph" />
                          <span className="ta-alt__n">{p.nombreCorto || p.nombre}</span>
                          <span className="ta-alt__p">{pesos(p.precio)}</span>
                        </button>
                      )) : <p className="ta-mut ta-small">No hay otra opción parecida hoy.</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" className="ta-mas" onClick={onAgregarMas}>+ Agregar algo más</button>
          {lineas.length > 0 && (
            <>
              <div className="ta-tot"><div className="ta-tot__big"><span>Total</span><span>{pesos(subtotal)}</span></div></div>
              <p className="ta-mut ta-small">{catalogo.zonasEnvio.length > 0 ? 'Envío sin cargo en zona norte. Pagás al recibir o retirar.' : 'Pagás al retirar.'}</p>
              <p className="ta-mut ta-small">El descuento por efectivo y el cupón se aplican en el paso siguiente.</p>
              <button type="button" className="ta-btn ta-btn--full" onClick={() => { medir.confirmarCarrito(lineasMeta(carrito), subtotal); setEtapa('datos'); }}>Continuar</button>
            </>
          )}
          {armado && <button type="button" className="ta-back ta-reempezar" onClick={onReempezar}>↺ Volver a empezar</button>}
        </>
      ) : (
        <Checkout catalogo={catalogo} carrito={carrito} lineas={lineas} onVolver={() => setEtapa('carrito')} onListo={onListo} />
      )}
    </Hoja>
  );
}

function Checkout({ catalogo, carrito, lineas, onVolver, onListo }) {
  const [f, setF] = useState({
    nombre: '', apellido: '', telefono: '', email: '',
    metodoEnvio: 'retiro', localidadEnvio: '', direccionEnvio: '', pisoDeptoEnvio: '', referenciaEnvio: '',
    fechaRetiro: '', horaRetiro: '', metodoPago: 'efectivo', comentarios: '',
  });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const [cuponTxt, setCuponTxt] = useState('');
  const [cupon, setCupon] = useState('');
  const [cot, setCot] = useState(null);
  const [errCot, setErrCot] = useState('');
  const [horas, setHoras] = useState({ cargando: false, lista: [], motivo: '' });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const conFecha = catalogo.diasAbiertos.length > 0;
  const fechas = useMemo(() => fechasRetiro(catalogo.diasAbiertos), [catalogo]);
  const pagos = PAGOS.filter((p) => !catalogo.metodosPago?.length || catalogo.metodosPago.includes(p.id));
  const off = Math.round((catalogo.descuentoEfectivo || 0) * 100);
  const items = useMemo(() => carrito.map((i) => (i.adicionalId
    ? { adicionalId: i.adicionalId, cantidad: i.cantidad }
    : { picadaId: i.picadaId, cantidad: i.cantidad, selecciones: i.selecciones, cartId: i.key })), [carrito]);

  // Totales: los calcula el server con el catálogo (precios, cupón, efectivo).
  useEffect(() => {
    if (!items.length) return undefined;
    const t = setTimeout(() => {
      api.cotizar({ items, metodoPago: f.metodoPago, cuponCodigo: cupon || undefined, email: f.email || undefined })
        .then((c) => { setCot(c); setErrCot(''); })
        .catch((e) => setErrCot(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [items, f.metodoPago, cupon, f.email]);

  useEffect(() => {
    if (!f.fechaRetiro) return;
    setHoras({ cargando: true, lista: [], motivo: '' });
    api.horarios(f.fechaRetiro)
      .then((r) => setHoras({ cargando: false, lista: r.horarios || [], motivo: r.motivo || '' }))
      .catch((e) => setHoras({ cargando: false, lista: [], motivo: e.message }));
    setF((x) => ({ ...x, horaRetiro: '' }));
  }, [f.fechaRetiro]);

  const faltantes = [];
  if (!f.nombre.trim()) faltantes.push('tu nombre');
  if (f.telefono.replace(/\D/g, '').length < 8) faltantes.push('tu WhatsApp');
  if (conFecha && !f.fechaRetiro) faltantes.push('el día');
  if (conFecha && !f.horaRetiro) faltantes.push('el horario');
  if (f.metodoEnvio === 'envio' && !f.localidadEnvio) faltantes.push('la localidad');
  if (f.metodoEnvio === 'envio' && !f.direccionEnvio.trim()) faltantes.push('la dirección');
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) faltantes.push('un email válido');

  async function confirmar(e) {
    e.preventDefault();
    if (faltantes.length || enviando) return;
    setEnviando(true); setError('');
    try {
      const r = await api.crearPedido({
        ...f,
        comentarios: [f.comentarios.trim(), ...lineas.filter((l) => l.vino).map((l) => `Vino sugerido para ${l.nombre}: ${l.vino}`)].filter(Boolean).join(' · '),
        items,
        cuponId: cot?.cuponId || '',
      });
      if (!r.sandbox) medir.pedidoHecho({ numeroPedido: r.numeroPedido, total: r.total, lineas: lineasMeta(carrito) }, f);
      onListo({ ...r, nombre: f.nombre, telefono: f.telefono, metodoEnvio: f.metodoEnvio, fechaRetiro: f.fechaRetiro, horaRetiro: f.horaRetiro, metodoPago: f.metodoPago });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const pick = (k, v) => () => setF((x) => ({ ...x, [k]: v }));

  return (
    <form className="ta-form" onSubmit={confirmar} noValidate>
      <button type="button" className="ta-back" onClick={onVolver}>← Volver al pedido</button>
      <h3 className="ta-h3 ta-hoja__t">Tus <span className="ta-script">datos</span></h3>

      <div className="ta-fields">
        <label className="ta-field"><span>Nombre *</span><input value={f.nombre} onChange={set('nombre')} autoComplete="given-name" /></label>
        <label className="ta-field"><span>Apellido</span><input value={f.apellido} onChange={set('apellido')} autoComplete="family-name" /></label>
        <label className="ta-field"><span>WhatsApp *</span><input value={f.telefono} onChange={set('telefono')} inputMode="tel" autoComplete="tel" placeholder="11 2345-6789" /></label>
        <label className="ta-field"><span>Email</span><input value={f.email} onChange={set('email')} inputMode="email" autoComplete="email" placeholder="Opcional" /></label>
      </div>

      <p className="ta-k ta-form__k">Entrega</p>
      <div className="ta-seg">
        {catalogo.zonasEnvio.length > 0 && (
          <button type="button" aria-pressed={f.metodoEnvio === 'envio'} onClick={pick('metodoEnvio', 'envio')}>Envío a domicilio<small>Sin cargo en zona norte</small></button>
        )}
        <button type="button" aria-pressed={f.metodoEnvio === 'retiro'} onClick={pick('metodoEnvio', 'retiro')}>Retiro en Selvaggio<small>Fondo de la Legua 59</small></button>
      </div>
      {f.metodoEnvio === 'envio' && (
        <div className="ta-fields">
          <label className="ta-field"><span>Localidad *</span>
            <select value={f.localidadEnvio} onChange={set('localidadEnvio')}>
              <option value="">Elegí…</option>
              {catalogo.zonasEnvio.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </label>
          <label className="ta-field"><span>Dirección *</span><input value={f.direccionEnvio} onChange={set('direccionEnvio')} autoComplete="street-address" /></label>
          <label className="ta-field"><span>Piso / depto</span><input value={f.pisoDeptoEnvio} onChange={set('pisoDeptoEnvio')} /></label>
          <label className="ta-field"><span>Referencia</span><input value={f.referenciaEnvio} onChange={set('referenciaEnvio')} placeholder="Entre calles, timbre…" /></label>
        </div>
      )}

      {conFecha && (
        <>
          <p className="ta-k ta-form__k">¿Qué día?</p>
          <div className="ta-dias">
            {fechas.map((iso) => {
              const e = etiquetaFecha(iso);
              return (
                <button key={iso} type="button" className="ta-dia" aria-pressed={f.fechaRetiro === iso} onClick={pick('fechaRetiro', iso)}>
                  <b>{e.dia}</b><span>{e.fecha}</span>
                </button>
              );
            })}
          </div>
          {f.fechaRetiro && (
            <>
              <p className="ta-k ta-form__k">¿A qué hora?</p>
              {horas.cargando && <p className="ta-mut">Buscando horarios…</p>}
              {!horas.cargando && !horas.lista.length && <p className="ta-mut">{horas.motivo || 'Ese día ya no quedan horarios. Probá con otro.'}</p>}
              <div className="ta-chips">
                {horas.lista.map((h) => (
                  <button key={h} type="button" className="ta-chip" aria-pressed={f.horaRetiro === h} onClick={pick('horaRetiro', h)}>{h}</button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <p className="ta-k ta-form__k">Pago</p>
      <div className="ta-seg ta-seg--3">
        {pagos.map((p) => (
          <button key={p.id} type="button" aria-pressed={f.metodoPago === p.id} onClick={pick('metodoPago', p.id)}>
            {p.nombre}<small>{p.id === 'efectivo' && off ? `${off}% off` : `Al ${f.metodoEnvio === 'envio' ? 'recibir' : 'retirar'}`}</small>
          </button>
        ))}
      </div>

      <div className="ta-cupon">
        <label className="ta-field"><span>Cupón</span><input value={cuponTxt} onChange={(e) => setCuponTxt(e.target.value.toUpperCase())} placeholder="Si tenés uno" /></label>
        <button type="button" className="ta-btn ta-btn--ghost" disabled={!cuponTxt.trim()} onClick={() => setCupon(cuponTxt.trim())}>Aplicar</button>
      </div>
      {cupon && cot?.avisoCupon && <p className="ta-error">{cot.avisoCupon}</p>}
      {cupon && cot?.cuponId && <p className="ta-ok">Cupón {cupon} aplicado.</p>}

      <label className="ta-field"><span>Comentarios</span><textarea rows={3} value={f.comentarios} onChange={set('comentarios')} placeholder="Alergias, algo que quieras que sepamos…" /></label>

      <div className="ta-tot">
        {lineas.map((l) => (
          <div key={l.key}><span>{l.cantidad} × {l.nombre}</span><span>{pesos(l.precio * l.cantidad)}</span></div>
        ))}
        {errCot && <p className="ta-error">{errCot}</p>}
        {cot && (
          <>
            {cot.descuentoCupon > 0 && <div><span>Cupón</span><span>−{pesos(cot.descuentoCupon)}</span></div>}
            {cot.descuentoEfectivo > 0 && <div><span>Efectivo · {off}% off</span><span>−{pesos(cot.descuentoEfectivo)}</span></div>}
            <div><span>{f.metodoEnvio === 'envio' ? 'Envío' : 'Retiro'}</span><span>Sin cargo</span></div>
            <div className="ta-tot__big"><span>Total</span><span>{pesos(cot.total)}</span></div>
          </>
        )}
      </div>

      {error && <p className="ta-error" role="alert">{error}</p>}
      {faltantes.length > 0 && <p className="ta-mut ta-small">Falta: {faltantes.join(', ')}.</p>}
      <button type="submit" className="ta-btn ta-btn--full" disabled={faltantes.length > 0 || enviando || !cot}>
        {enviando ? 'Enviando…' : `Confirmar pedido${cot ? ` · ${pesos(cot.total)}` : ''}`}
      </button>
    </form>
  );
}
