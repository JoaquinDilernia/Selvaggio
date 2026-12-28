import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, pesos, waLink } from '../api.js';
import * as medir from '../tracking.js';
import ArmarPicada from '../takeaway/ArmarPicada.jsx';
import Experiencia from '../takeaway/Experiencia.jsx';
import Autoservicio from '../takeaway/Autoservicio.jsx';
import Pedido from '../takeaway/Pedido.jsx';
import Hoja from '../takeaway/Hoja.jsx';
import Foto from '../takeaway/Foto.jsx';
import { etiquetaFecha } from '../takeaway/fechas.js';
import { nombrePicada, seleccionesSugeridas } from '../takeaway/picadas.js';
import { alternativas, sinDatos } from '../takeaway/armado.js';
import { vaCon, vinosPara, esVino, etiquetaCepa } from '../takeaway/maridaje.js';
import '../styles/takeaway3.css';

const CLAVE_CARRITO = 'selvaggio-v2-carrito';
const UVITA = 'Hola Uvita! Quiero armar un take away';
// Take away por pasos (pedido de Sofi 5/12): cada paso reemplaza al anterior.
const PASOS = {
  inicio: { titulo: 'Take away', padre: null },
  armar: { titulo: 'Armá tu picada', padre: 'inicio' },
  auto: { titulo: 'Autoservicio', padre: 'armar' },
  medida: { titulo: 'Experiencia a medida', padre: 'armar' },
};
const migas = (p) => (p ? [...migas(PASOS[p].padre), p] : []);
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const leerCarrito = () => { try { return JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || []; } catch { return []; } };
const guardarCarrito = (c) => { try { localStorage.setItem(CLAVE_CARRITO, JSON.stringify(c)); } catch { /* sin storage */ } };
const nuevaKey = () => `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/** "Mar a dom" si los días abiertos son seguidos (semana de lunes a domingo). */
function rangoDias(abiertos) {
  if (!abiertos.length || abiertos.length === 7) return 'Todos los días';
  const semana = [1, 2, 3, 4, 5, 6, 0];
  const on = semana.filter((d) => abiertos.includes(d));
  const i0 = semana.indexOf(on[0]);
  const seguidos = on.every((d, k) => semana.indexOf(d) === i0 + k);
  return seguidos && on.length > 2 ? `${DIAS[on[0]]} a ${DIAS[on.at(-1)].toLowerCase()}` : on.map((d) => DIAS[d]).join(' · ');
}

export default function TakeAway() {
  const [catalogo, setCatalogo] = useState(null);
  const [errorCatalogo, setErrorCatalogo] = useState('');
  const [carrito, setCarrito] = useState(leerCarrito);
  const [hoja, setHoja] = useState(null); // { tipo: 'pedido' } | { tipo: 'picada', picada, inicial?, key? } | { tipo: 'producto', a }
  const [pedidoListo, setPedidoListo] = useState(null);
  const [toast, setToast] = useState(null); // { msg, accion?, label? }
  const [bump, setBump] = useState(0);
  const [respuestas, setRespuestas] = useState(null); // las de la Experiencia a medida (para "Cambiar")
  const [reinicio, setReinicio] = useState(0);
  const toastT = useRef(null);
  const [params, setParams] = useSearchParams();
  const pasoUrl = params.get('paso');
  const paso = PASOS[pasoUrl] && (pasoUrl === 'inicio' || catalogo?.activo !== false) ? pasoUrl : 'inicio';
  const ir = useCallback((p) => { setToast(null); setParams(p === 'inicio' ? {} : { paso: p }); }, [setParams]);
  // Al cambiar de paso la pantalla vuelve arriba.
  useEffect(() => { window.scrollTo(0, 0); }, [paso]);
  useEffect(() => { medir.verTakeAway(); }, []);

  const cargar = useCallback(() => {
    setErrorCatalogo('');
    api.catalogo().then(setCatalogo).catch((e) => setErrorCatalogo(e.message));
  }, []);
  useEffect(cargar, [cargar]);
  useEffect(() => guardarCarrito(carrito), [carrito]);
  useEffect(() => () => clearTimeout(toastT.current), []);
  // Con una hoja abierta el aviso taparía el título, "Volver" y la X.
  useEffect(() => { if (hoja) setToast(null); }, [hoja]);

  // Si algo del carrito ya no está en el catálogo, se saca.
  useEffect(() => {
    if (!catalogo) return;
    const ids = new Set([...catalogo.picadas.map((p) => p.id), ...catalogo.adicionales.map((a) => a.id)]);
    const agotados = new Set(catalogo.adicionales.filter((a) => a.sinStock).map((a) => a.id));
    setCarrito((c) => c.filter((i) => ids.has(i.picadaId || i.adicionalId) && !agotados.has(i.adicionalId)));
  }, [catalogo]);

  const picadaPorId = useMemo(() => new Map((catalogo?.picadas || []).map((p) => [p.id, p])), [catalogo]);
  const adicionalPorId = useMemo(() => new Map((catalogo?.adicionales || []).map((a) => [a.id, a])), [catalogo]);
  const vinos = useMemo(() => (catalogo?.adicionales || []).filter((a) => esVino(a.categoria)), [catalogo]);

  const lineas = carrito.map((i) => {
    if (i.adicionalId) {
      const a = adicionalPorId.get(i.adicionalId);
      return { ...i, tipo: 'adicional', a, nombre: a?.nombre ?? '', precio: a?.precio ?? 0, imagen: a?.imagen || null, detalle: [], sinDatos: !!(a && i.armado && sinDatos(a, respuestas?.evitar)) };
    }
    const p = picadaPorId.get(i.picadaId);
    const detalle = (p?.secciones || []).map((s) => {
      const nombres = s.opciones.filter((o) => (i.selecciones?.[s.id] || []).includes(o.id)).map((o) => o.nombre.replace(/\s+/g, ' ').trim());
      return nombres.length ? `${s.nombre}: ${nombres.join(', ')}` : null;
    }).filter(Boolean);
    return { ...i, tipo: 'picada', picada: p, nombre: p ? nombrePicada(p) : '', precio: p?.precio ?? 0, imagen: p?.imagen || null, detalle, sinDatos: !!(p && i.armado && sinDatos(p, respuestas?.evitar)) };
  });
  const subtotal = lineas.reduce((a, l) => a + l.precio * l.cantidad, 0);
  const unidades = lineas.reduce((a, l) => a + l.cantidad, 0);

  // Cepas que pide lo que hay en el carrito (para destacar vinos).
  const cepasPedido = useMemo(() => new Set(carrito.map((i) => vaCon(adicionalPorId.get(i.adicionalId))).filter(Boolean)), [carrito, adicionalPorId]);

  function avisar(t) {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 5000);
  }

  function sumarAdicional(a, { silencioso } = {}) {
    medir.agregarAlCarrito({ id: a.id, nombre: a.nombre, precio: a.precio });
    const primera = !carrito.some((x) => x.adicionalId === a.id);
    setCarrito((c) => {
      const ya = c.find((x) => x.adicionalId === a.id);
      if (ya) return c.map((x) => (x === ya ? { ...x, cantidad: x.cantidad + 1 } : x));
      return [...c, { key: `a-${a.id}`, adicionalId: a.id, cantidad: 1 }];
    });
    setBump((b) => b + 1);
    if (silencioso || !primera) return;
    // Sugerencia del sommelier: solo con un vino real de esa cepa que no esté ya en el pedido.
    const cepa = vaCon(a);
    const opciones = vinosPara(cepa, vinos);
    const yaTiene = carrito.some((x) => opciones.some((v) => v.id === x.adicionalId));
    if (opciones.length && !yaTiene) {
      const v = opciones[0];
      avisar({ msg: <><b>{a.nombre}</b> va con <i>{etiquetaCepa(cepa)}</i>. El sommelier sugiere <b>{v.nombre}</b> · {pesos(v.precio)}</>, accion: () => sumarAdicional(v, { silencioso: true }), label: 'Sumar' });
    }
  }

  function cambiarCantidad(key, delta) {
    setCarrito((c) => c.map((x) => (x.key === key ? { ...x, cantidad: x.cantidad + delta } : x)).filter((x) => x.cantidad > 0));
  }
  const cantidadAdicional = (id) => carrito.find((x) => x.adicionalId === id)?.cantidad ?? 0;
  const cantidadPicada = (id) => carrito.filter((x) => x.picadaId === id).reduce((s, x) => s + x.cantidad, 0);

  function guardarPicada(item, key) {
    setCarrito((c) => (key
      ? c.map((x) => (x.key === key ? { ...x, ...item } : x))
      : [...c, { ...item, key: nuevaKey() }]));
    setBump((b) => b + 1);
    setHoja(key ? { tipo: 'pedido' } : null);
    if (!key) {
      const p = picadaPorId.get(item.picadaId);
      medir.agregarAlCarrito({ id: item.picadaId, nombre: p ? nombrePicada(p) : 'Picada', precio: p?.precio != null ? p.precio * (item.cantidad || 1) : null });
    }
    if (!key) avisar({ msg: <>Sumaste <b>{nombrePicada(picadaPorId.get(item.picadaId))}</b>.</> });
  }

  // Experiencia a medida: el pedido armado reemplaza al armado anterior (lo sumado a mano queda).
  function cargarArmado(ls, r) {
    const nuevos = ls.map((l) => (l.tipo === 'picada'
      ? { key: nuevaKey(), picadaId: l.picada.id, selecciones: l.selecciones, cantidad: l.cantidad, armado: true }
      : { key: `a-${l.a.id}`, adicionalId: l.a.id, cantidad: l.cantidad, armado: true }));
    setCarrito((c) => {
      const aMano = c.filter((x) => !x.armado && !nuevos.some((n) => n.adicionalId && n.adicionalId === x.adicionalId));
      return [...nuevos, ...aMano];
    });
    setRespuestas(r);
    setBump((b) => b + 1);
    setHoja({ tipo: 'pedido' });
    ls.forEach((l) => medir.agregarAlCarrito(l.tipo === 'picada'
      ? { id: l.picada.id, nombre: nombrePicada(l.picada), precio: l.picada.precio * l.cantidad }
      : { id: l.a.id, nombre: l.a.nombre, precio: l.a.precio * l.cantidad }));
  }

  function reempezar() {
    setCarrito((c) => c.filter((x) => !x.armado));
    setRespuestas(null);
    setReinicio((n) => n + 1);
    setHoja(null);
    ir('medida');
    window.scrollTo(0, 0);
  }

  const alternativasDe = (l) => alternativas(catalogo, l, { evitar: respuestas?.evitar || [], enPedido: carrito.map((x) => x.adicionalId).filter(Boolean) })
    .map((p) => (l.tipo === 'picada' ? { ...p, nombreCorto: nombrePicada(p) } : p));

  function reemplazar(l, p) {
    setCarrito((c) => c.map((x) => {
      if (x.key !== l.key) return x;
      return l.tipo === 'picada'
        ? { ...x, picadaId: p.id, selecciones: seleccionesSugeridas(p, respuestas?.vino) }
        : { ...x, key: `a-${p.id}`, adicionalId: p.id };
    }));
  }

  const quitar = (key) => setCarrito((c) => c.filter((x) => x.key !== key));

  function agregarMas() {
    setHoja(null);
    ir('auto');
  }

  const cerrarHoja = useCallback(() => setHoja(null), []);

  if (pedidoListo) return <Listo pedido={pedidoListo} />;

  const activo = catalogo?.activo;
  return (
    <div className={`ta${paso !== 'inicio' ? ' ta--paso' : ''}`}>
      <Top />

      {paso === 'inicio' ? (
      <header className="ta-hero">
        <img src="/assets/tw-hero.jpg" alt="" className="ta-hero__img" />
        <div className="ta-hero__in">
          <h1 className="ta-title ta-fade"><span className="ta-title__sc">Take</span><span className="ta-title__sr">Away</span></h1>
          <div className="ta-star ta-fade" aria-hidden="true"><i />✦<i /></div>
          <p className="ta-tag ta-fade">Selvaggio, en tu mesa</p>
          <p className="ta-hero__p ta-fade ta-d2">Picadas, platitos y vinos de Selvaggio, listos para disfrutar en casa.</p>
          <nav className="ta-3 ta-fade ta-d3" aria-label="Elegí cómo armar tu pedido">
            {activo !== false && (
              <>
                <button type="button" className="ta-3o on" onClick={() => ir('armar')}><span className="t">Armá tu picada</span><span className="d">Elegís vos o te la armamos</span><span className="ar" aria-hidden="true">→</span></button>
                <a className="ta-3o" href={waLink(UVITA)} target="_blank" rel="noopener noreferrer"><span className="t">Que te la arme Uvita</span><span className="d">Por WhatsApp</span><span className="ar" aria-hidden="true">→</span></a>
              </>
            )}
          </nav>
          {catalogo && (
            <dl className="ta-facts ta-fade ta-d4">
              <div><dt>Pedidos</dt><dd>{rangoDias(catalogo.diasAbiertos)}</dd>{catalogo.horarioDesde != null && <dd className="s">{catalogo.horarioDesde} a {catalogo.horarioHasta} hs</dd>}</div>
              {catalogo.zonasEnvio.length > 0 && <div><dt>Envío</dt><dd>Sin cargo</dd><dd className="s">Zona norte</dd></div>}
              {catalogo.descuentoEfectivo > 0 && <div><dt>Efectivo</dt><dd>{Math.round(catalogo.descuentoEfectivo * 100)}% off</dd><dd className="s">En todo el pedido</dd></div>}
            </dl>
          )}
        </div>
      </header>
      ) : (
        <nav className="ta-pasonav" aria-label="Dónde estás">
          <button type="button" className="ta-back ta-pasonav__v" onClick={() => ir(PASOS[paso].padre)}>← Volver</button>
          <ol className="ta-migas">
            {migas(paso).map((p) => (
              <li key={p}>{p === paso ? <span aria-current="step">{PASOS[p].titulo}</span> : <button type="button" onClick={() => ir(p)}>{PASOS[p].titulo}</button>}</li>
            ))}
          </ol>
        </nav>
      )}

      {errorCatalogo && (
        <div className="ta-aviso">
          <p>No pudimos cargar el menú: {errorCatalogo}</p>
          <button type="button" className="ta-btn" onClick={cargar}>Reintentar</button>
        </div>
      )}
      {!catalogo && !errorCatalogo && <p className="ta-cargando" role="status">Cargando el menú…</p>}
      {catalogo && !activo && (
        <div className="ta-aviso">
          <p>Hoy el take away no está tomando pedidos online. Uvita te ayuda por WhatsApp.</p>
          <a className="ta-btn" href={waLink(UVITA)} target="_blank" rel="noopener noreferrer">Escribile a Uvita</a>
        </div>
      )}

      {activo && paso === 'armar' && (
        <section className="ta-sec-block ta-paso2" aria-labelledby="ta-armar-h">
          <p className="ta-num" aria-hidden="true">✦</p>
          <h2 className="ta-h2" id="ta-armar-h">Armá tu <span className="ta-script">picada</span></h2>
          <p className="ta-lead">¿Elegís vos o te la armamos?</p>
          <div className="ta-3 ta-3--paso">
            <button type="button" className="ta-3o" onClick={() => ir('auto')}><span className="t">Abrí la heladera</span><span className="d">Autoservicio · elegís uno por uno, como en el local</span><span className="ar" aria-hidden="true">→</span></button>
            <button type="button" className="ta-3o" onClick={() => ir('medida')}><span className="t">Te la armamos nosotros</span><span className="d">Respondé 4 preguntas y te armamos el pedido</span><span className="ar" aria-hidden="true">→</span></button>
          </div>
        </section>
      )}
      {activo && paso === 'medida' && <Experiencia catalogo={catalogo} reinicio={reinicio} onArmado={cargarArmado} />}
      {activo && paso === 'auto' && (
        <>
          <Autoservicio
            catalogo={catalogo}
            cantidad={cantidadAdicional}
            cantidadPicada={cantidadPicada}
            onSumar={(a) => sumarAdicional(a)}
            onPicada={(p) => setHoja({ tipo: 'picada', picada: p })}
            onDetalle={(a) => setHoja({ tipo: 'producto', a })}
            cepasPedido={cepasPedido}
          />
        </>
      )}

      {paso === 'inicio' && (
      <section className="ta-end" aria-labelledby="ta-end-h">
        <p className="ta-num" aria-hidden="true">✦</p>
        <p className="ta-k ta-center">Así llega</p>
        <h2 className="ta-h2" id="ta-end-h">Lista para <span className="ta-script">servir</span></h2>
        <p className="ta-lead">
          La armamos en el momento y la retirás en Fondo de la Legua 59{catalogo?.zonasEnvio.length ? ' o te la llevamos sin cargo' : ''}. ¿Dudas? Uvita te ayuda por WhatsApp.
        </p>
        {catalogo?.zonasEnvio.length > 0 && <p className="ta-zonas">Envíos a {catalogo.zonasEnvio.join(' · ')}</p>}
        <p className="ta-end__seg"><Link to="/take-away/seguimiento">¿Ya pediste? Seguí tu pedido</Link></p>
      </section>
      )}

      {activo && unidades > 0 && !hoja && (
        <div className="ta-float">
          <button type="button" key={bump} className="ta-float__btn" onClick={() => setHoja({ tipo: 'pedido' })} aria-label={`Ver tu pedido: ${unidades} ${unidades === 1 ? 'ítem' : 'ítems'}, ${pesos(subtotal)}`}>
            <span className="ta-thumbs" aria-hidden="true">
              {lineas.slice(-4).map((l) => (l.imagen ? <img key={l.key} src={l.imagen} alt="" /> : <span key={l.key}>{l.nombre.slice(0, 1)}</span>))}
            </span>
            <span className="ta-float__l">Tu pedido<b>{pesos(subtotal)} · {unidades} {unidades === 1 ? 'ítem' : 'ítems'}</b></span>
            <span className="ta-float__go">Ver</span>
          </button>
        </div>
      )}

      {toast && (
        <div className="ta-toast" role="status">
          <span className="ta-toast__m">{toast.msg}</span>
          {toast.accion && <button type="button" className="ta-btn ta-btn--s" onClick={() => { toast.accion(); setToast(null); }}>{toast.label}</button>}
          <button type="button" className="ta-toast__x" aria-label="Cerrar aviso" onClick={() => setToast(null)}>×</button>
        </div>
      )}

      {hoja?.tipo === 'pedido' && catalogo && (
        <Pedido
          catalogo={catalogo}
          carrito={carrito}
          lineas={lineas}
          subtotal={subtotal}
          armado={carrito.some((x) => x.armado)}
          alternativasDe={alternativasDe}
          onCantidad={cambiarCantidad}
          onQuitar={quitar}
          onReemplazar={reemplazar}
          onAgregarMas={agregarMas}
          onReempezar={reempezar}
          onEditar={(l) => setHoja({ tipo: 'picada', picada: picadaPorId.get(l.picadaId), inicial: l, key: l.key })}
          onCerrar={cerrarHoja}
          onListo={(p) => { setPedidoListo(p); setCarrito([]); setHoja(null); window.scrollTo(0, 0); }}
        />
      )}
      {hoja?.tipo === 'picada' && hoja.picada && (
        <ArmarPicada picada={hoja.picada} inicial={hoja.inicial} onCerrar={cerrarHoja} onAgregar={(item) => guardarPicada(item, hoja.key)} />
      )}
      {hoja?.tipo === 'producto' && (
        <DetalleProducto a={hoja.a} vinos={vinos} cantidad={cantidadAdicional(hoja.a.id)} onSumar={sumarAdicional} onCerrar={cerrarHoja} cantidadDe={cantidadAdicional} />
      )}
    </div>
  );
}

function Top() {
  return (
    <div className="ta-top">
      <Link to="/" className="ta-top__logo" aria-label="Selvaggio · inicio"><img src="/assets/logo-cream.png" alt="Selvaggio" /></Link>
      <nav className="ta-top__nav" aria-label="Take away">
        <Link to="/take-away/seguimiento">Seguí tu pedido</Link>
        <Link to="/">Inicio</Link>
      </nav>
    </div>
  );
}

function DetalleProducto({ a, vinos, cantidad, cantidadDe, onSumar, onCerrar }) {
  const cepa = vaCon(a);
  const vino = vinosPara(cepa, vinos)[0] ?? null;
  const alergenos = a.alergenos && a.alergenos.trim();
  return (
    <Hoja etiqueta={a.nombre} onCerrar={onCerrar}>
      <div className="ta-det">
        <Foto src={a.imagen} nombre={a.nombre} className="ta-det__img" />
        <p className="ta-k ta-det__k">{[a.categoria, a.bodega, a.cepa].filter(Boolean).join(' · ')}</p>
        {a.etiqueta && <span className="ta-etq ta-etq--l">{a.etiqueta}</span>}
        <h3 className="ta-h3">{a.nombre}</h3>
        {a.descripcion && <p className="ta-det__p">{a.descripcion}</p>}
        {a.presentacion && <p className="ta-det__al">{a.presentacion}</p>}
        {alergenos && <p className="ta-det__al">Alérgenos: {alergenos}</p>}
        {a.maridaje && <p className="ta-det__al">Maridaje de la casa: {a.maridaje}</p>}
        {cepa && vino && (
          <div className="ta-pair">
            <span className="ta-pair__s" aria-hidden="true">✦</span>
            <span className="ta-pair__t">Va con <b>{etiquetaCepa(cepa)}</b><br /><span className="ta-mut">{vino.nombre} · {pesos(vino.precio)}</span></span>
            <button type="button" className={`ta-plus${cantidadDe(vino.id) ? ' on' : ''}`} aria-label={`Sumar ${vino.nombre}`} onClick={() => onSumar(vino, { silencioso: true })}>{cantidadDe(vino.id) ? `×${cantidadDe(vino.id)}` : '+'}</button>
          </div>
        )}
        <div className="ta-row ta-det__pie">
          <span className="ta-precio">{pesos(a.precio)}</span>
          {a.sinStock
            ? <span className="ta-agotado ta-agotado--l">Sin stock</span>
            : <button type="button" className="ta-btn" onClick={() => { onSumar(a); onCerrar(); }}>{cantidad ? `Sumar otro (llevás ${cantidad})` : 'Sumar al pedido'}</button>}
        </div>
      </div>
    </Hoja>
  );
}

function Listo({ pedido }) {
  const tel4 = pedido.telefono.replace(/\D/g, '').slice(-4);
  const e = pedido.fechaRetiro ? etiquetaFecha(pedido.fechaRetiro) : null;
  const cuando = e ? `${e.dia.toLowerCase()} ${e.fecha} a las ${pedido.horaRetiro}` : '';
  return (
    <div className="ta">
      <Top />
      <section className="ta-listo">
        <p className="ta-num" aria-hidden="true">✦</p>
        <p className="ta-k ta-center">¡Gracias, {pedido.nombre}!</p>
        <h1 className="ta-h2">Pedido <span className="ta-script">recibido</span></h1>
        <div className="ta-box ta-box--listo">
          <div className="ta-box__bd">
            <div className="ta-row"><span className="ta-k">Pedido</span><span className="ta-listo__num">{pedido.numeroPedido}</span></div>
            <div className="ta-tot">
              {pedido.items.map((i, n) => <div key={n}><span>{i.cantidad} × {i.nombre}</span><span>{pesos(i.subtotal)}</span></div>)}
              <div className="ta-tot__big"><span>Total</span><span>{pesos(pedido.total)}</span></div>
            </div>
            <p className="ta-det__p">
              {pedido.metodoEnvio === 'envio' ? 'Te lo llevamos' : 'Lo retirás en Av. Fondo de la Legua 59'}{cuando ? ` el ${cuando}` : ''}. Pagás con {pedido.metodoPago} al {pedido.metodoEnvio === 'envio' ? 'recibirlo' : 'retirarlo'}. Te avisamos por WhatsApp cuando esté listo.
            </p>
          </div>
        </div>
        <div className="ta-listo__acc">
          <Link className="ta-btn" to={`/take-away/seguimiento?numero=${pedido.numeroPedido}&tel=${tel4}`}>Seguir mi pedido</Link>
          <a className="ta-btn ta-btn--ghost" href={waLink(`¡Hola! Hice el pedido ${pedido.numeroPedido} por la web.`)} target="_blank" rel="noopener noreferrer">Escribirnos por WhatsApp</a>
        </div>
        {pedido.sandbox && <p className="ta-mut ta-center">Este pedido es de prueba: no llega a la cocina.</p>}
      </section>
    </div>
  );
}

