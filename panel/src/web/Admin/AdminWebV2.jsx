import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, deleteField, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { BASE_URL } from '../../lib/api.js';
import { Toast, CampoFoto, CEPAS_VA_CON } from './twComunes.jsx';
import './AdminTakeAway.css';
import { GuiaImagenes } from './FormatoImagen.jsx';

// Contenido de la web nueva (selvaggio.com.ar; antes v2.selvaggio.com.ar), 6/12: platos de "Nuestra
// gastronomía", el juego de maridaje y contacto/horarios del pie.
// Se guarda en selvaggio_configuracion/web_v2; lo que no se cargó sale del
// diseño original (server/src/services/contenidoWeb.js). La web tarda hasta
// 1 minuto en mostrar los cambios (caché del server).
const REF = () => doc(db, 'selvaggio_configuracion', 'web_v2');
const WEB_V2 = 'https://selvaggio.com.ar';
const absoluta = (u) => (u && u.startsWith('/assets/') ? WEB_V2 + u : u);
const TIPOS = ['Tinto', 'Tinto liviano', 'Blanco', 'Rosado', 'Burbujas'];

const TABS = [['textos', 'Textos'], ['platos', 'Platos'], ['maridaje', 'Maridaje'], ['contacto', 'Contacto y horarios'], ['imagenes', 'Imágenes y tamaños']];

export default function AdminWebV2() {
  const [tab, setTab] = useState('textos');
  const [base, setBase] = useState(null); // lo que muestra hoy la web (con lo del diseño donde no hay nada)
  const [guardado, setGuardado] = useState({}); // lo cargado en el admin (doc web_v2)
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  async function cargar() {
    setError('');
    try {
      const [r, snap] = await Promise.all([fetch(`${BASE_URL}/api/public/contenido?fresco=1`), getDoc(REF())]);
      if (!r.ok) throw new Error();
      setBase(await r.json());
      setGuardado(snap.exists() ? snap.data() : {});
    } catch { setError('No se pudo cargar el contenido de la web.'); }
  }
  useEffect(() => { cargar(); }, []);

  async function guardar(campos, msg) {
    try {
      await setDoc(REF(), { ...campos, updatedAt: serverTimestamp() }, { merge: true });
      setGuardado((g) => ({ ...g, ...campos }));
      setToast({ message: `${msg}. En la web se ve en hasta 1 minuto.`, type: 'success' });
      return true;
    } catch { setToast({ message: 'Error al guardar', type: 'error' }); return false; }
  }
  async function restaurar(campo, msg) {
    if (!window.confirm('¿Volver a lo del diseño original? Se pierde lo que cargaste en esta pestaña.')) return;
    if (await guardar({ [campo]: deleteField() }, msg)) cargar();
  }

  if (error) return <div className="atw__auto-aviso">{error} <button type="button" className="atw__ing-edit" onClick={cargar}>Reintentar</button></div>;
  if (!base) return <p className="atw__loading">Cargando…</p>;

  const desde = (campo) => guardado[campo] ?? base[campo];

  return (
    <div>
      <p className="atw__auto-ayuda">
        Lo que se edita acá se ve en la web nueva (<a href={WEB_V2} target="_blank" rel="noopener noreferrer">selvaggio.com.ar</a>).
        Si una pestaña nunca se guardó, muestra lo del diseño original.
      </p>
      <div className="atw__subtabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={`atw__stab${tab === id ? ' atw__stab--on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'platos' && (
        <Platos key={`p-${guardado.platos ? 'g' : 'b'}`} inicial={desde('platos')} propio={!!guardado.platos}
          onGuardar={(platos) => guardar({ platos }, 'Platos guardados')} onRestaurar={() => restaurar('platos', 'Platos del diseño original')}
          onError={(m) => setToast({ message: m, type: 'error' })} />
      )}
      {tab === 'maridaje' && (
        <Maridajes key={`m-${guardado.maridajes ? 'g' : 'b'}`} inicial={desde('maridajes')} propio={!!guardado.maridajes}
          onGuardar={(maridajes) => guardar({ maridajes }, 'Maridaje guardado')} onRestaurar={() => restaurar('maridajes', 'Maridaje del diseño original')}
          onError={(m) => setToast({ message: m, type: 'error' })} />
      )}
      {tab === 'contacto' && (
        <Contacto key={`c-${guardado.contacto ? 'g' : 'b'}`} inicial={{ ...base.contacto, ...(guardado.contacto || {}) }}
          propio={!!guardado.contacto} cartaVisible={guardado.cartaVisible !== false} hayCarta={!!base.carta || guardado.cartaVisible === false}
          onGuardar={(contacto, cartaVisible) => guardar({ contacto, cartaVisible }, 'Contacto guardado')}
          onRestaurar={() => restaurar('contacto', 'Contacto del diseño original')} />
      )}
      {tab === 'imagenes' && <GuiaImagenes />}
      {tab === 'textos' && (
        <Textos key={`t-${guardado.textos ? 'g' : 'b'}`} catalogo={base.catalogoTextos || []} inicial={guardado.textos || {}}
          propio={!!guardado.textos} onGuardar={(textos) => guardar({ textos }, 'Textos guardados')}
          onRestaurar={() => restaurar('textos', 'Textos del diseño original')} />
      )}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

/** Mover un elemento de una lista. */
const mover = (l, i, d) => { const c = [...l]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c; };

function Acciones({ i, total, onMover, onQuitar, nombre }) {
  return (
    <span className="atw__auto-mover" style={{ flexDirection: 'row', gap: 4 }}>
      <button type="button" aria-label={`Subir ${nombre}`} disabled={i === 0} onClick={() => onMover(i, -1)}>↑</button>
      <button type="button" aria-label={`Bajar ${nombre}`} disabled={i === total - 1} onClick={() => onMover(i, 1)}>↓</button>
      <button type="button" aria-label={`Quitar ${nombre}`} onClick={() => onQuitar(i)}>✕</button>
    </span>
  );
}

function Pie({ cambios, guardando, onGuardar, propio, onRestaurar, onDescartar }) {
  return (
    <div className="atw__form-actions atw__webv2-pie">
      <button type="button" className="atw__form-submit" disabled={!cambios || guardando} onClick={onGuardar}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
      {cambios && <button type="button" className="atw__form-cancel" onClick={onDescartar}>Descartar</button>}
      {propio && <button type="button" className="atw__ing-edit" style={{ marginLeft: 'auto' }} onClick={onRestaurar}>Volver al diseño original</button>}
    </div>
  );
}

function Platos({ inicial, propio, onGuardar, onRestaurar, onError }) {
  const [lista, setLista] = useState(inicial);
  const [cambios, setCambios] = useState(false);
  const [subiendo, setSubiendo] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const set = (l) => { setLista(l); setCambios(true); };
  const campo = (i, k, v) => set(lista.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  async function guardar() {
    const limpia = lista.map((p) => ({ nombre: p.nombre.trim(), vaCon: (p.vaCon || '').trim(), imagen: p.imagen || '', alt: (p.alt || '').trim() }));
    if (!limpia.length) { onError('Dejá al menos un plato (o volvé al diseño original)'); return; }
    if (limpia.some((p) => !p.nombre || !p.imagen)) { onError('Cada plato necesita nombre y foto'); return; }
    if (subiendo) { onError('Esperá que terminen de subir las fotos'); return; }
    setGuardando(true);
    if (await onGuardar(limpia)) setCambios(false);
    setGuardando(false);
  }

  return (
    <div>
      <p className="atw__auto-ayuda">«Nuestra gastronomía»: la cinta de platos que pasa sola. Foto vertical (se recorta 4:5). El orden es el de la cinta.</p>
      <div className="atw__webv2-grid">
        {lista.map((p, i) => (
          <div key={i} className="atw__form atw__webv2-card">
            <div className="atw__webv2-card-head">
              <b>{i + 1}. {p.nombre || 'Plato nuevo'}</b>
              <Acciones i={i} total={lista.length} nombre={p.nombre} onMover={(a, d) => set(mover(lista, a, d))} onQuitar={(a) => set(lista.filter((_, j) => j !== a))} />
            </div>
            <CampoFoto imagen={absoluta(p.imagen)} carpeta="web_v2/platos" onImagen={(url) => campo(i, 'imagen', url)}
              onSubiendo={(b) => setSubiendo((n) => n + (b ? 1 : -1))} onError={onError} />
            <div className="atw__form-group"><label>Nombre *</label>
              <input type="text" maxLength={80} value={p.nombre} onChange={(e) => campo(i, 'nombre', e.target.value)} placeholder="Ej: Burrata, pesto y limón" /></div>
            <div className="atw__form-group"><label>Va con</label>
              <input type="text" list="webv2-cepas" maxLength={60} value={p.vaCon || ''} onChange={(e) => campo(i, 'vaCon', e.target.value)} placeholder="Ej: Sauvignon Blanc" /></div>
            <div className="atw__form-group"><label>Descripción de la foto <small>(para lectores de pantalla)</small></label>
              <input type="text" maxLength={160} value={p.alt || ''} onChange={(e) => campo(i, 'alt', e.target.value)} placeholder="Ej: Burrata con pesto y ralladura de limón" /></div>
          </div>
        ))}
      </div>
      <datalist id="webv2-cepas">{CEPAS_VA_CON.map((c) => <option key={c} value={c} />)}</datalist>
      <button type="button" className="atw__ing-edit" style={{ margin: '12px 0' }} onClick={() => set([...lista, { nombre: '', vaCon: '', imagen: '', alt: '' }])}>+ Agregar plato</button>
      <Pie cambios={cambios} guardando={guardando} onGuardar={guardar} propio={propio} onRestaurar={onRestaurar} onDescartar={() => { setLista(inicial); setCambios(false); }} />
    </div>
  );
}

const CEPA_VACIA = { nombre: '', color: '#5A0F2E', tipo: 'Tinto', descripcion: '', productos: ['', '', ''], tip: '', dato: '' };

function Maridajes({ inicial, propio, onGuardar, onRestaurar, onError }) {
  const normal = (l) => l.map((m) => ({ ...CEPA_VACIA, ...m, productos: [0, 1, 2].map((k) => m.productos?.[k] || '') }));
  const [lista, setLista] = useState(() => normal(inicial));
  const [cambios, setCambios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const set = (l) => { setLista(l); setCambios(true); };
  const campo = (i, k, v) => set(lista.map((m, j) => (j === i ? { ...m, [k]: v } : m)));

  async function guardar() {
    const limpia = lista.map((m) => ({
      nombre: m.nombre.trim(), color: m.color, tipo: m.tipo.trim() || 'Tinto', descripcion: m.descripcion.trim(),
      productos: m.productos.map((x) => x.trim()).filter(Boolean), tip: m.tip.trim(), dato: m.dato.trim(),
    }));
    if (!limpia.length) { onError('Dejá al menos una cepa (o volvé al diseño original)'); return; }
    if (limpia.some((m) => !m.nombre)) { onError('Cada cepa necesita nombre'); return; }
    setGuardando(true);
    if (await onGuardar(limpia)) setCambios(false);
    setGuardando(false);
  }

  return (
    <div>
      <p className="atw__auto-ayuda">«¿Qué tomás hoy? te decimos con qué»: el cliente elige una cepa y ve con qué productos de la heladera va, un tip y un dato.</p>
      <div className="atw__webv2-grid">
        {lista.map((m, i) => (
          <div key={i} className="atw__form atw__webv2-card">
            <div className="atw__webv2-card-head">
              <b><span className="atw__webv2-dot" style={{ background: m.color }} />{m.nombre || 'Cepa nueva'}</b>
              <Acciones i={i} total={lista.length} nombre={m.nombre} onMover={(a, d) => set(mover(lista, a, d))} onQuitar={(a) => set(lista.filter((_, j) => j !== a))} />
            </div>
            <div className="atw__form-row atw__form-row--3">
              <div className="atw__form-group"><label>Cepa *</label>
                <input type="text" maxLength={40} value={m.nombre} onChange={(e) => campo(i, 'nombre', e.target.value)} placeholder="Ej: Malbec" /></div>
              <div className="atw__form-group"><label>Tipo</label>
                <input type="text" list="webv2-tipos" maxLength={30} value={m.tipo} onChange={(e) => campo(i, 'tipo', e.target.value)} /></div>
              <div className="atw__form-group"><label>Color</label>
                <input type="color" value={m.color} onChange={(e) => campo(i, 'color', e.target.value)} style={{ height: 38, padding: 2 }} /></div>
            </div>
            <div className="atw__form-group"><label>Descripción</label>
              <input type="text" maxLength={200} value={m.descripcion} onChange={(e) => campo(i, 'descripcion', e.target.value)} placeholder="Ej: Frutado, intenso y amable." /></div>
            <div className="atw__form-group"><label>Pedile a la heladera (hasta 3)</label>
              <div style={{ display: 'grid', gap: 6 }}>
                {m.productos.map((x, k) => (
                  <input key={k} type="text" maxLength={60} value={x} placeholder={`Producto ${k + 1}`}
                    onChange={(e) => campo(i, 'productos', m.productos.map((y, j) => (j === k ? e.target.value : y)))} />
                ))}
              </div>
            </div>
            <div className="atw__form-group"><label>Tip</label>
              <input type="text" maxLength={200} value={m.tip} onChange={(e) => campo(i, 'tip', e.target.value)} /></div>
            <div className="atw__form-group"><label>Dato de copa</label>
              <input type="text" maxLength={200} value={m.dato} onChange={(e) => campo(i, 'dato', e.target.value)} /></div>
          </div>
        ))}
      </div>
      <datalist id="webv2-tipos">{TIPOS.map((t) => <option key={t} value={t} />)}</datalist>
      <button type="button" className="atw__ing-edit" style={{ margin: '12px 0' }} onClick={() => set([...lista, { ...CEPA_VACIA, productos: ['', '', ''] }])}>+ Agregar cepa</button>
      <Pie cambios={cambios} guardando={guardando} onGuardar={guardar} propio={propio} onRestaurar={onRestaurar} onDescartar={() => { setLista(normal(inicial)); setCambios(false); }} />
    </div>
  );
}

const CAMPOS_CONTACTO = [
  ['bajada', 'Bajada debajo del logo', 'input', 'Wine bar · Las Lomas de San Isidro'],
  ['direccion', 'Dirección (una línea por renglón)', 'textarea', 'Av. Fondo de la Legua 59'],
  ['mapsUrl', 'Link de «Cómo llegar» (Google Maps)', 'input', 'https://www.google.com/maps/…'],
  ['horarios', 'Horarios (una línea por renglón)', 'textarea', 'Martes a domingo\ndesde las 18 hs'],
  ['whatsapp', 'WhatsApp (con código de país)', 'input', '5491166864692'],
  ['instagram', 'Link de Instagram', 'input', 'https://www.instagram.com/…'],
];

function Contacto({ inicial, propio, cartaVisible, hayCarta, onGuardar, onRestaurar }) {
  const [form, setForm] = useState(inicial);
  const [carta, setCarta] = useState(cartaVisible);
  const [cambios, setCambios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');

  async function guardar() {
    const c = Object.fromEntries(CAMPOS_CONTACTO.map(([k]) => [k, String(form[k] || '').trim()]));
    if ((c.mapsUrl && !/^https:\/\//.test(c.mapsUrl)) || (c.instagram && !/^https:\/\//.test(c.instagram))) { setAviso('Los links tienen que empezar con https://'); return; }
    if (c.whatsapp && c.whatsapp.replace(/\D/g, '').length < 10) { setAviso('El WhatsApp tiene que tener código de país y área (ej: 5491166864692)'); return; }
    setAviso('');
    setGuardando(true);
    if (await onGuardar(c, carta)) setCambios(false);
    setGuardando(false);
  }

  return (
    <div className="atw__form" style={{ maxWidth: 640 }}>
      <p className="atw__auto-ayuda" style={{ marginTop: 0 }}>El pie de la web: dirección, horarios y redes.</p>
      {CAMPOS_CONTACTO.map(([k, label, tipo, ph]) => (
        <div key={k} className="atw__form-group">
          <label>{label}</label>
          {tipo === 'textarea'
            ? <textarea rows={2} value={form[k] || ''} placeholder={ph} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setCambios(true); }} />
            : <input type="text" value={form[k] || ''} placeholder={ph} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setCambios(true); }} />}
        </div>
      ))}
      <label className="atw__toggle-wrap" style={{ margin: '8px 0' }}>
        <input type="checkbox" checked={carta} onChange={(e) => { setCarta(e.target.checked); setCambios(true); }} />
        Mostrar «Ver la carta completa» en Gastronomía {hayCarta ? '(usa el PDF de Contenido → Carta)' : '(todavía no hay PDF cargado en Contenido → Carta)'}
      </label>
      {aviso && <p className="atw__auto-aviso">{aviso}</p>}
      <Pie cambios={cambios} guardando={guardando} onGuardar={guardar} propio={propio} onRestaurar={onRestaurar}
        onDescartar={() => { setForm(inicial); setCarta(cartaVisible); setCambios(false); setAviso(''); }} />
    </div>
  );
}

// Textos fijos de la web (títulos, bajadas, botones), sección por sección. Vacío = el del diseño.
// Los que dicen {precio} {sena} {min} {max} se completan solos con Gestión → Capacidad.
function Textos({ catalogo, inicial, propio, onGuardar, onRestaurar }) {
  const secciones = [...new Set(catalogo.map((x) => x.s))];
  const [sec, setSec] = useState(secciones[0]);
  const [vals, setVals] = useState(() => Object.fromEntries(catalogo.map((x) => [x.k, inicial[x.k] || ''])));
  const [cambios, setCambios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => { setVals((o) => ({ ...o, [k]: v })); setCambios(true); };
  const editados = (s) => catalogo.filter((x) => x.s === s && vals[x.k].trim()).length;

  async function guardar() {
    setGuardando(true);
    if (await onGuardar(Object.fromEntries(catalogo.map((x) => [x.k, vals[x.k].trim()])))) setCambios(false);
    setGuardando(false);
  }

  if (!catalogo.length) return <p className="atw__auto-aviso">El servidor todavía no tiene la lista de textos. Probá en un minuto.</p>;
  return (
    <div>
      <p className="atw__auto-ayuda">
        Títulos, textos y botones de cada sección. Lo que dejes vacío muestra el texto original (el gris).
        En La Cava y Reservas podés escribir <b>{'{precio}'}</b>, <b>{'{sena}'}</b>, <b>{'{min}'}</b> y <b>{'{max}'}</b>: se completan solos con lo de Gestión → Capacidad.
      </p>
      <div className="atw__subtabs" style={{ flexWrap: 'wrap' }}>
        {secciones.map((s) => (
          <button key={s} type="button" className={`atw__stab${sec === s ? ' atw__stab--on' : ''}`} onClick={() => setSec(s)}>
            {s}{editados(s) ? ` · ${editados(s)}` : ''}
          </button>
        ))}
      </div>
      <div className="atw__form" style={{ maxWidth: 760 }}>
        {catalogo.filter((x) => x.s === sec).map((x) => (
          <div key={x.k} className="atw__form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>{x.l}</span>
              {vals[x.k] && <button type="button" className="atw__ing-edit" onClick={() => set(x.k, '')}>Volver al original</button>}
            </label>
            {x.d.length > 70
              ? <textarea rows={3} maxLength={400} value={vals[x.k]} placeholder={x.d} onChange={(e) => set(x.k, e.target.value)} />
              : <input type="text" maxLength={400} value={vals[x.k]} placeholder={x.d} onChange={(e) => set(x.k, e.target.value)} />}
          </div>
        ))}
      </div>
      <Pie cambios={cambios} guardando={guardando} onGuardar={guardar} propio={propio} onRestaurar={onRestaurar}
        onDescartar={() => { setVals(Object.fromEntries(catalogo.map((x) => [x.k, inicial[x.k] || '']))); setCambios(false); }} />
    </div>
  );
}
