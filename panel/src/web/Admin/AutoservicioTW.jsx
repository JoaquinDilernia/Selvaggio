import { useState, useEffect, useMemo } from 'react';
import {
  collection, getDocs, addDoc, deleteDoc, doc, getDoc, setDoc, updateDoc, writeBatch, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { Toast, CampoFoto, CampoDescripcion, CamposAclaraciones, CampoEtiqueta, CEPAS_VA_CON } from './twComunes.jsx';

// Autoservicio: productos sueltos que el cliente suma a su gusto (como en la
// heladera del local). Se suman al mapa de "adicionales" que ya entienden el
// checkout, la cocina y el bot. Sin precio no se muestran en la web ni el bot.
//
// Categorías editables (6/12): selvaggio_configuracion/tw_categorias
// { lista: [{ nombre, visible, vista: 'grilla'|'lista' }] }. El orden de la
// lista es el de la web y el bot. Misma lógica en server/src/services/twCategorias.js.
const COL_AUTO = 'selvaggio_tw_autoservicio';
const CFG = 'selvaggio_configuracion';
const DOC_CATS = 'tw_categorias';

const CATEGORIAS_DEFAULT = [
  { nombre: 'Platitos', visible: true, vista: 'grilla' },
  { nombre: 'Quesos', visible: true, vista: 'grilla' },
  { nombre: 'Charcutería', visible: true, vista: 'grilla' },
  { nombre: 'Conservas y acompañamientos', visible: true, vista: 'grilla' },
  { nombre: 'Vinos tintos', visible: true, vista: 'lista' },
  { nombre: 'Vinos blancos', visible: true, vista: 'lista' },
  { nombre: 'Vinos rosados', visible: true, vista: 'lista' },
  { nombre: 'Cervezas y gaseosas', visible: true, vista: 'lista' },
  { nombre: 'Postres', visible: true, vista: 'grilla' },
  { nombre: 'Cócteles', visible: false, vista: 'lista' },
  { nombre: 'Otros', visible: true, vista: 'grilla' },
];
const ALIAS_CATEGORIA = { Fiambres: 'Charcutería', Conservas: 'Conservas y acompañamientos' };
const categoriaDe = (a) => ALIAS_CATEGORIA[a.categoria] || a.categoria || 'Otros';
const esVino = (c) => /^vinos?\b/i.test(c || '');
const tienePrecio = (a) => Number(a.precio) > 0;
const fmt = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n || 0);

function normalizar(data) {
  const lista = Array.isArray(data?.lista) ? data.lista : null;
  if (!lista?.length) return CATEGORIAS_DEFAULT.map(c => ({ ...c }));
  const vistos = new Set();
  return lista.map(c => ({ nombre: String(c?.nombre ?? '').trim(), visible: c?.visible !== false, vista: c?.vista === 'lista' ? 'lista' : 'grilla' }))
    .filter(c => c.nombre && !vistos.has(c.nombre.toLowerCase()) && vistos.add(c.nombre.toLowerCase()));
}

const AUTO_EMPTY = {
  nombre: '', categoria: 'Platitos', descripcion: '', presentacion: '', alergenos: '', maridaje: '',
  bodega: '', cepa: '', etiqueta: '', precio: '', imagen: '', activo: true, sinStock: false,
};

/** Firestore deja 500 escrituras por lote. */
async function escribirEnLotes(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    ops.slice(i, i + 400).forEach(([id, campos]) => b.update(doc(db, COL_AUTO, id), { ...campos, updatedAt: serverTimestamp() }));
    await b.commit();
  }
}

export default function AutoservicioTW() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState(CATEGORIAS_DEFAULT);
  const [loading, setLoading] = useState(false);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState(AUTO_EMPTY);
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [toast, setToast] = useState(null);
  const [filtro, setFiltro] = useState('todas');
  const [buscar, setBuscar] = useState('');
  const [precios, setPrecios] = useState({}); // edición rápida de precio en la lista
  const [modal, setModal] = useState(null); // 'categorias' | 'precios'
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { cargar(); }, []);

  async function cargar() {
    setLoading(true);
    try {
      const [snap, cats] = await Promise.all([getDocs(collection(db, COL_AUTO)), getDoc(doc(db, CFG, DOC_CATS))]);
      setProductos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setCategorias(normalizar(cats.exists() ? cats.data() : null));
    } catch { setToast({ message: 'No se pudo cargar el autoservicio', type: 'error' }); }
    finally { setLoading(false); }
  }

  const ordenados = useMemo(() => [...productos].sort((a, b) => (a.orden || 0) - (b.orden || 0) || (a.nombre || '').localeCompare(b.nombre || '')), [productos]);
  const cuentaPorCat = useMemo(() => ordenados.reduce((m, a) => { const c = categoriaDe(a); m[c] = (m[c] || 0) + 1; return m; }, {}), [ordenados]);
  const visiblesCats = categorias.filter(c => c.visible).map(c => c.nombre);

  // ── Categorías ───────────────────────────────────────────────
  async function guardarCategorias(lista, msg) {
    setOcupado(true);
    try {
      await setDoc(doc(db, CFG, DOC_CATS), { lista, updatedAt: serverTimestamp() }, { merge: true });
      setCategorias(lista);
      if (msg) setToast({ message: msg, type: 'success' });
    } catch { setToast({ message: 'Error al guardar las categorías', type: 'error' }); }
    finally { setOcupado(false); }
  }

  async function renombrarCategoria(i, nuevo) {
    const viejo = categorias[i].nombre;
    nuevo = nuevo.trim();
    if (!nuevo || nuevo === viejo) return true;
    if (categorias.some((c, k) => k !== i && c.nombre.toLowerCase() === nuevo.toLowerCase())) {
      setToast({ message: `Ya existe «${nuevo}»`, type: 'error' }); return false;
    }
    setOcupado(true);
    try {
      const afectados = productos.filter(a => categoriaDe(a) === viejo);
      await escribirEnLotes(afectados.map(a => [a.id, { categoria: nuevo }]));
      setProductos(l => l.map(a => (categoriaDe(a) === viejo ? { ...a, categoria: nuevo } : a)));
      await guardarCategorias(categorias.map((c, k) => (k === i ? { ...c, nombre: nuevo } : c)),
        `«${viejo}» ahora se llama «${nuevo}» (${afectados.length} producto${afectados.length === 1 ? '' : 's'})`);
      if (filtro === viejo) setFiltro(nuevo);
      return true;
    } catch { setToast({ message: 'Error al renombrar', type: 'error' }); setOcupado(false); return false; }
  }

  // ── Productos ────────────────────────────────────────────────
  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const nuevo = () => { setForm({ ...AUTO_EMPTY, categoria: visiblesCats[0] || 'Otros' }); setEditandoId(null); setMostrarForm(true); };
  const cancelar = () => { setForm(AUTO_EMPTY); setEditandoId(null); setMostrarForm(false); };

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nombre.trim()) { setToast({ message: 'El nombre es obligatorio', type: 'error' }); return; }
    if (form.precio !== '' && (isNaN(Number(form.precio)) || Number(form.precio) < 0)) { setToast({ message: 'Ingresá un precio válido', type: 'error' }); return; }
    if (subiendo) { setToast({ message: 'Esperá que termine de subir la foto', type: 'error' }); return; }
    setGuardando(true);
    try {
      const vino = esVino(form.categoria);
      const data = {
        nombre: form.nombre.trim(), categoria: form.categoria, descripcion: form.descripcion.trim(),
        presentacion: form.presentacion.trim(), alergenos: form.alergenos.trim(), maridaje: form.maridaje.trim(),
        bodega: vino ? form.bodega.trim() : '', cepa: vino ? form.cepa.trim() : '', etiqueta: form.etiqueta.trim(),
        precio: form.precio === '' ? null : Number(form.precio), imagen: form.imagen || '',
        activo: form.activo, disponible: !form.sinStock,
      };
      if (editandoId) {
        await updateDoc(doc(db, COL_AUTO, editandoId), { ...data, updatedAt: serverTimestamp() });
        setToast({ message: 'Producto actualizado', type: 'success' });
      } else {
        const ultimo = Math.max(0, ...productos.filter(a => categoriaDe(a) === form.categoria).map(a => a.orden || 0));
        await addDoc(collection(db, COL_AUTO), { ...data, orden: ultimo + 10, createdAt: serverTimestamp() });
        setToast({ message: 'Producto creado', type: 'success' });
      }
      cancelar();
      cargar();
    } catch { setToast({ message: 'Error al guardar', type: 'error' }); }
    finally { setGuardando(false); }
  }

  function editar(a) {
    const cat = categoriaDe(a);
    setForm({
      ...AUTO_EMPTY,
      nombre: a.nombre || '', categoria: cat, descripcion: a.descripcion || '',
      presentacion: a.presentacion || '', alergenos: a.alergenos || '', maridaje: a.maridaje || '',
      bodega: a.bodega || '', cepa: a.cepa || '', etiqueta: a.etiqueta || '',
      precio: tienePrecio(a) ? String(a.precio) : '', imagen: a.imagen || '',
      activo: a.activo !== false, sinStock: a.disponible === false,
    });
    setEditandoId(a.id); setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function duplicar(a) {
    try {
      const { id, createdAt, updatedAt, ...resto } = a; // eslint-disable-line no-unused-vars
      await addDoc(collection(db, COL_AUTO), { ...resto, nombre: `${a.nombre} (copia)`, activo: false, orden: (a.orden || 0) + 1, createdAt: serverTimestamp() });
      setToast({ message: `Copia de «${a.nombre}» creada (inactiva: revisala y activala)`, type: 'success' });
      cargar();
    } catch { setToast({ message: 'Error al duplicar', type: 'error' }); }
  }

  async function cambiar(a, campos) {
    try {
      await updateDoc(doc(db, COL_AUTO, a.id), { ...campos, updatedAt: serverTimestamp() });
      setProductos(l => l.map(x => (x.id === a.id ? { ...x, ...campos } : x)));
    } catch { setToast({ message: 'Error al guardar', type: 'error' }); }
  }

  /** Sube o baja un producto dentro de su categoría (renumera la categoría de a 10). */
  async function mover(lista, i, delta) {
    const j = i + delta;
    if (j < 0 || j >= lista.length) return;
    const nueva = [...lista];
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
    const ops = nueva.map((a, k) => [a.id, (k + 1) * 10]).filter(([id, o]) => productos.find(a => a.id === id)?.orden !== o);
    setProductos(l => l.map(a => { const op = ops.find(([id]) => id === a.id); return op ? { ...a, orden: op[1] } : a; }));
    try { await escribirEnLotes(ops.map(([id, orden]) => [id, { orden }])); }
    catch { setToast({ message: 'Error al ordenar', type: 'error' }); cargar(); }
  }

  async function guardarPrecio(a) {
    const v = precios[a.id];
    if (v === undefined) return;
    const n = v === '' ? null : Number(v);
    if (n !== null && (isNaN(n) || n < 0)) { setToast({ message: 'Precio inválido', type: 'error' }); return; }
    await cambiar(a, { precio: n });
    setPrecios(p => { const c = { ...p }; delete c[a.id]; return c; });
    setToast({ message: `Precio de «${a.nombre}» guardado`, type: 'success' });
  }

  async function eliminar(a) {
    if (!window.confirm(`¿Eliminar «${a.nombre}»? Si solo querés esconderlo, usá «Desactivar».`)) return;
    try {
      await deleteDoc(doc(db, COL_AUTO, a.id));
      setToast({ message: 'Producto eliminado', type: 'success' });
      cargar();
    } catch { setToast({ message: 'Error al eliminar', type: 'error' }); }
  }

  const sinPrecio = productos.filter(a => !tienePrecio(a)).length;
  const q = buscar.trim().toLowerCase();
  const visibles = ordenados.filter(a => (filtro === 'todas' || (filtro === 'sinprecio' ? !tienePrecio(a) : categoriaDe(a) === filtro))
    && (!q || `${a.nombre} ${a.bodega || ''} ${a.cepa || ''}`.toLowerCase().includes(q)));
  const nombresCats = categorias.map(c => c.nombre);
  const grupos = nombresCats
    .concat([...new Set(visibles.map(categoriaDe))].filter(c => !nombresCats.includes(c)))
    .map(c => [c, visibles.filter(a => categoriaDe(a) === c)])
    .filter(([, l]) => l.length);
  const ocultaCat = (c) => categorias.find(x => x.nombre === c)?.visible === false;
  const huerfana = (c) => !nombresCats.includes(c);
  const filtros = nombresCats.filter(c => cuentaPorCat[c]);
  const ordenando = !q && filtro !== 'sinprecio';

  return (
    <div>
      <div className="atw__prod-header">
        <h3 className="atw__prod-title">Autoservicio ({productos.length})</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="atw__cats-btn" onClick={() => setModal('categorias')}>⊞ Categorías</button>
          <button className="atw__cats-btn" onClick={() => setModal('precios')}>％ Precios en lote</button>
          {!mostrarForm && <button className="atw__add-btn" onClick={nuevo}>+ Nuevo producto</button>}
        </div>
      </div>
      <p className="atw__auto-ayuda">
        Productos sueltos para armar el take away a gusto, como en la heladera del local. En la web van las picadas y después:{' '}
        <b>{visiblesCats.join(' · ')}</b> (el orden y las categorías se cambian en «Categorías»).
        <strong> Sin precio no se muestran.</strong> «Sin stock» se ve en la web pero no se puede pedir.
      </p>
      {sinPrecio > 0 && (
        <p className="atw__auto-aviso">
          {sinPrecio} producto{sinPrecio === 1 ? '' : 's'} sin precio: no aparecen hasta que les cargues uno.{' '}
          <button type="button" className="atw__ing-edit" onClick={() => setFiltro('sinprecio')}>Ver cuáles</button>
        </p>
      )}

      {mostrarForm && (
        <div className="atw__form" style={{ marginBottom: 20 }}>
          <p className="atw__form-title">{editandoId ? 'Editar producto' : 'Nuevo producto'}</p>
          <form onSubmit={handleSubmit}>
            <div className="atw__form-row atw__form-row--3">
              <div className="atw__form-group">
                <label>Nombre *</label>
                <input type="text" value={form.nombre} onChange={set('nombre')} required placeholder="Ej: Queso Azul, Honey, Malbec…" />
              </div>
              <div className="atw__form-group">
                <label>Categoría</label>
                <select value={form.categoria} onChange={set('categoria')}>
                  {categorias.map(c => <option key={c.nombre} value={c.nombre}>{c.nombre}{c.visible ? '' : ' (oculta en la web)'}</option>)}
                  {!nombresCats.includes(form.categoria) && <option value={form.categoria}>{form.categoria} (no existe: elegí otra)</option>}
                </select>
              </div>
              <div className="atw__form-group">
                <label>Precio</label>
                <input type="number" min={0} value={form.precio} onChange={set('precio')} placeholder="Sin precio = no se muestra" />
              </div>
            </div>
            {esVino(form.categoria) && (
              <div className="atw__form-row atw__form-row--3">
                <div className="atw__form-group">
                  <label>Bodega</label>
                  <input type="text" value={form.bodega} onChange={set('bodega')} placeholder="Ej: Bodega Niven" />
                </div>
                <div className="atw__form-group">
                  <label>Cepa</label>
                  <input type="text" list="atw-cepas-vino" value={form.cepa} onChange={set('cepa')} placeholder="Ej: Malbec, Blend" />
                  <datalist id="atw-cepas-vino">{[...CEPAS_VA_CON.filter(c => !/^vino /i.test(c)), 'Blend'].map(c => <option key={c} value={c} />)}</datalist>
                </div>
                <div className="atw__form-group" />
              </div>
            )}
            <div className="atw__form-row">
              <CampoDescripcion value={form.descripcion} onChange={v => setForm(p => ({ ...p, descripcion: v }))} />
            </div>
            <CamposAclaraciones form={form} set={set} />
            <CampoEtiqueta value={form.etiqueta} onChange={set('etiqueta')} />
            <p className="atw__sub">Foto</p>
            <CampoFoto imagen={form.imagen} onImagen={url => setForm(p => ({ ...p, imagen: url }))} onSubiendo={setSubiendo} onError={m => setToast({ message: m, type: 'error' })} />
            <div className="atw__estado">
              <label className="atw__toggle-wrap"><input type="checkbox" checked={form.activo} onChange={set('activo')} /> Activo (se muestra)</label>
              <label className="atw__toggle-wrap"><input type="checkbox" checked={form.sinStock} onChange={set('sinStock')} /> Sin stock</label>
            </div>
            <div className="atw__form-actions">
              <button type="submit" className="atw__form-submit" disabled={guardando || subiendo}>
                {subiendo ? 'Subiendo foto…' : guardando ? 'Guardando…' : editandoId ? 'Actualizar' : 'Crear'}
              </button>
              <button type="button" className="atw__form-cancel" onClick={cancelar}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      <div className="atw__auto-filtros">
        <input type="search" className="atw__auto-buscar" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Buscar producto, bodega o cepa…" />
        {[['todas', 'Todas'], ...filtros.map(c => [c, c]), ...(sinPrecio ? [['sinprecio', `Sin precio (${sinPrecio})`]] : [])].map(([id, label]) => (
          <button key={id} type="button" className={`atw__filter-btn${filtro === id ? ' atw__filter-btn--on' : ''}`} onClick={() => setFiltro(id)}>{label}</button>
        ))}
      </div>

      {loading ? <p className="atw__loading">Cargando…</p>
        : productos.length === 0 ? (
          <p className="atw__empty">No hay productos. Creá el primero para que los clientes puedan sumarlo al pedido.</p>
        ) : grupos.length === 0 ? <p className="atw__empty">Nada coincide con la búsqueda.</p>
        : grupos.map(([cat, lista]) => (
          <div key={cat} style={{ marginBottom: 18 }}>
            <h4 className="atw__auto-grupo">
              {cat} ({lista.length})
              {ocultaCat(cat) && <span className="atw__auto-grupo-aviso"> · categoría oculta: no se muestran en la web</span>}
              {huerfana(cat) && <span className="atw__auto-grupo-aviso"> · esta categoría no existe: editalos para pasarlos a otra</span>}
            </h4>
            <div className="atw__ings-list">
              {lista.map((a, i) => (
                <div key={a.id} className={`atw__ing-row atw__auto-row${a.activo === false ? ' atw__ing-row--off' : ''}`}>
                  {ordenando && (
                    <span className="atw__auto-mover">
                      <button type="button" aria-label={`Subir ${a.nombre}`} disabled={i === 0} onClick={() => mover(lista, i, -1)}>↑</button>
                      <button type="button" aria-label={`Bajar ${a.nombre}`} disabled={i === lista.length - 1} onClick={() => mover(lista, i, 1)}>↓</button>
                    </span>
                  )}
                  {a.imagen
                    ? <img src={a.imagen} alt="" className="atw__auto-foto" />
                    : <span className="atw__auto-foto atw__auto-foto--sin">{a.nombre}</span>}
                  <span className="atw__ing-nombre">
                    {a.nombre}
                    {a.etiqueta && <span className="atw__etiqueta">{a.etiqueta}</span>}
                    {(a.bodega || a.cepa || a.presentacion) && <small style={{ display: 'block', color: '#8a7e76' }}>{[a.bodega, a.cepa, a.presentacion].filter(Boolean).join(' · ')}</small>}
                  </span>
                  {a.activo === false && <span style={{ fontSize: 11, color: '#8a7e76' }}>Inactivo</span>}
                  {a.disponible === false && <span style={{ fontSize: 11, color: '#c62828' }}>Sin stock</span>}
                  <span className="atw__auto-precio">
                    $<input
                      type="number" min={0} aria-label={`Precio de ${a.nombre}`}
                      value={precios[a.id] ?? (tienePrecio(a) ? a.precio : '')}
                      placeholder="sin precio"
                      onChange={e => setPrecios(p => ({ ...p, [a.id]: e.target.value }))}
                      onKeyDown={e => { if (e.key === 'Enter') guardarPrecio(a); }}
                      style={{ borderColor: tienePrecio(a) ? '#ddd5cb' : '#e0b25c' }}
                    />
                    {precios[a.id] !== undefined && <button type="button" className="atw__ing-edit" onClick={() => guardarPrecio(a)}>Guardar</button>}
                  </span>
                  <div className="atw__ing-actions">
                    <button className="atw__ing-disp" onClick={() => cambiar(a, { disponible: a.disponible === false })}>
                      {a.disponible !== false ? 'Sin stock' : 'Hay stock'}
                    </button>
                    <button className="atw__ing-disp" onClick={() => cambiar(a, { activo: a.activo === false })}>
                      {a.activo !== false ? 'Desactivar' : 'Activar'}
                    </button>
                    <button className="atw__ing-edit" onClick={() => editar(a)}>Editar</button>
                    <button className="atw__ing-edit" onClick={() => duplicar(a)}>Duplicar</button>
                    <button className="atw__ing-del" aria-label={`Eliminar ${a.nombre}`} onClick={() => eliminar(a)}>×</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

      {modal === 'categorias' && (
        <ModalCategorias
          categorias={categorias} cuenta={cuentaPorCat} ocupado={ocupado}
          onGuardar={guardarCategorias} onRenombrar={renombrarCategoria} onCerrar={() => setModal(null)}
          onError={m => setToast({ message: m, type: 'error' })}
        />
      )}
      {modal === 'precios' && (
        <ModalPrecios
          productos={ordenados} categorias={categorias}
          onAplicado={(msg) => { setModal(null); setToast({ message: msg, type: 'success' }); cargar(); }}
          onError={m => setToast({ message: m, type: 'error' })}
          onCerrar={() => setModal(null)}
        />
      )}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

function Modal({ titulo, onCerrar, children }) {
  return (
    <div className="atw__modal-overlay" onClick={onCerrar}>
      <div className="atw__modal atw__modal--ancho" onClick={e => e.stopPropagation()}>
        <div className="atw__modal-head">
          <span className="atw__modal-title">{titulo}</span>
          <button className="atw__modal-close" aria-label="Cerrar" onClick={onCerrar}>✕</button>
        </div>
        <div className="atw__modal-body">{children}</div>
      </div>
    </div>
  );
}

function ModalCategorias({ categorias, cuenta, ocupado, onGuardar, onRenombrar, onCerrar, onError }) {
  const [renombrando, setRenombrando] = useState(null); // { i, valor }
  const [nueva, setNueva] = useState('');
  const [vistaNueva, setVistaNueva] = useState('grilla');

  const mover = (i, d) => {
    const l = [...categorias];
    [l[i], l[i + d]] = [l[i + d], l[i]];
    onGuardar(l);
  };
  const cambiar = (i, campos) => onGuardar(categorias.map((c, k) => (k === i ? { ...c, ...campos } : c)));
  const borrar = (i) => {
    if (cuenta[categorias[i].nombre]) { onError('Tiene productos: pasalos a otra categoría o ocultala'); return; }
    onGuardar(categorias.filter((_, k) => k !== i), `Categoría «${categorias[i].nombre}» eliminada`);
  };
  const agregar = () => {
    const n = nueva.trim();
    if (!n) return;
    if (categorias.some(c => c.nombre.toLowerCase() === n.toLowerCase())) { onError(`Ya existe «${n}»`); return; }
    onGuardar([...categorias, { nombre: n, visible: true, vista: vistaNueva }], `Categoría «${n}» creada`);
    setNueva('');
  };
  async function confirmarRenombre() {
    if (await onRenombrar(renombrando.i, renombrando.valor)) setRenombrando(null);
  }

  return (
    <Modal titulo="Categorías del autoservicio" onCerrar={onCerrar}>
      <p className="atw__auto-ayuda" style={{ marginTop: 0 }}>
        El orden de esta lista es el de la web y el del bot. «Con fotos» muestra tarjetas; «Lista» es para bebidas y vinos.
        Las categorías que empiezan con «Vino» se juntan en la pestaña «Vinos» de la web.
      </p>
      <div className="atw__cats-list">
        {categorias.map((c, i) => (
          <div key={c.nombre} className={`atw__cat-row atw__cat-row--auto${c.visible ? '' : ' atw__cat-row--off'}`}>
            {renombrando?.i === i ? (
              <span className="atw__cat-renombrar">
                <input autoFocus value={renombrando.valor} onChange={e => setRenombrando({ i, valor: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter') confirmarRenombre(); if (e.key === 'Escape') setRenombrando(null); }} />
                <button type="button" onClick={confirmarRenombre} disabled={ocupado}>Guardar</button>
                <button type="button" onClick={() => setRenombrando(null)}>Cancelar</button>
              </span>
            ) : (
              <span className="atw__cat-name">{c.nombre} <span className="atw__cat-count">{cuenta[c.nombre] || 0} prod.</span></span>
            )}
            <label className="atw__toggle-wrap atw__cat-vis">
              <input type="checkbox" checked={c.visible} disabled={ocupado} onChange={e => cambiar(i, { visible: e.target.checked })} /> Se muestra
            </label>
            <select value={c.vista} disabled={ocupado} onChange={e => cambiar(i, { vista: e.target.value })} aria-label={`Vista de ${c.nombre}`}>
              <option value="grilla">Con fotos</option>
              <option value="lista">Lista</option>
            </select>
            <div className="atw__cat-actions">
              <button type="button" onClick={() => mover(i, -1)} disabled={i === 0 || ocupado} aria-label={`Subir ${c.nombre}`}>↑</button>
              <button type="button" onClick={() => mover(i, 1)} disabled={i === categorias.length - 1 || ocupado} aria-label={`Bajar ${c.nombre}`}>↓</button>
              <button type="button" onClick={() => setRenombrando({ i, valor: c.nombre })} disabled={ocupado} title="Renombrar (también cambia los productos)">✎</button>
              <button type="button" className="atw__cat-del" onClick={() => borrar(i)} disabled={ocupado || !!cuenta[c.nombre]}
                title={cuenta[c.nombre] ? 'Tiene productos: pasalos a otra categoría o ocultala' : 'Eliminar'}>✕</button>
            </div>
          </div>
        ))}
      </div>
      <div className="atw__cats-add">
        <input type="text" value={nueva} onChange={e => setNueva(e.target.value)} maxLength={60}
          placeholder="Nueva categoría (ej: Panes, Regalos)…" onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), agregar())} />
        <select value={vistaNueva} onChange={e => setVistaNueva(e.target.value)} aria-label="Vista de la nueva categoría">
          <option value="grilla">Con fotos</option>
          <option value="lista">Lista</option>
        </select>
        <button type="button" onClick={agregar} disabled={!nueva.trim() || ocupado}>Agregar</button>
      </div>
    </Modal>
  );
}

const REDONDEOS = [[1, 'Sin redondear'], [100, 'A $100'], [500, 'A $500'], [1000, 'A $1.000']];

/** Nuevo precio con el ajuste (porcentaje o monto) y el redondeo. */
export function ajustarPrecio(precio, { modo, valor, redondeo }) {
  const v = Number(valor) || 0;
  const bruto = modo === 'porcentaje' ? precio * (1 + v / 100) : precio + v;
  const r = Number(redondeo) || 1;
  return Math.max(0, Math.round(bruto / r) * r);
}

function ModalPrecios({ productos, categorias, onAplicado, onError, onCerrar }) {
  const [cat, setCat] = useState('todas');
  const [modo, setModo] = useState('porcentaje');
  const [valor, setValor] = useState('');
  const [redondeo, setRedondeo] = useState(500);
  const [confirmar, setConfirmar] = useState(false);
  const [aplicando, setAplicando] = useState(false);

  const vinos = cat === 'vinos';
  const alcance = productos.filter(a => tienePrecio(a) && (cat === 'todas' || (vinos ? esVino(categoriaDe(a)) : categoriaDe(a) === cat)));
  const cambios = Number(valor) ? alcance.map(a => ({ a, nuevo: ajustarPrecio(Number(a.precio), { modo, valor, redondeo }) })).filter(x => x.nuevo !== Number(x.a.precio)) : [];

  async function aplicar() {
    setAplicando(true);
    try {
      await escribirEnLotes(cambios.map(({ a, nuevo }) => [a.id, { precio: nuevo }]));
      onAplicado(`Precios actualizados: ${cambios.length} producto${cambios.length === 1 ? '' : 's'}`);
    } catch { onError('Error al actualizar los precios'); setAplicando(false); }
  }

  return (
    <Modal titulo="Actualizar precios en lote" onCerrar={onCerrar}>
      <div className="atw__lote">
        <label>Qué productos
          <select value={cat} onChange={e => { setCat(e.target.value); setConfirmar(false); }}>
            <option value="todas">Todos los que tienen precio</option>
            {categorias.some(c => esVino(c.nombre)) && <option value="vinos">Todos los vinos</option>}
            {categorias.map(c => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}
          </select>
        </label>
        <label>Cómo
          <select value={modo} onChange={e => { setModo(e.target.value); setConfirmar(false); }}>
            <option value="porcentaje">Porcentaje (%)</option>
            <option value="monto">Monto fijo ($)</option>
          </select>
        </label>
        <label>{modo === 'porcentaje' ? 'Cuánto %' : 'Cuántos $'} <small>(negativo para bajar)</small>
          <input type="number" value={valor} onChange={e => { setValor(e.target.value); setConfirmar(false); }} placeholder={modo === 'porcentaje' ? 'Ej: 10' : 'Ej: 2000'} />
        </label>
        <label>Redondeo
          <select value={redondeo} onChange={e => { setRedondeo(Number(e.target.value)); setConfirmar(false); }}>
            {REDONDEOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      {cambios.length > 0 ? (
        <>
          <p className="atw__auto-ayuda">Cambian {cambios.length} de {alcance.length} productos. Así quedan:</p>
          <ul className="atw__lote-prev">
            {cambios.slice(0, 12).map(({ a, nuevo }) => <li key={a.id}><span>{a.nombre}</span><span>{fmt(a.precio)} → <b>{fmt(nuevo)}</b></span></li>)}
            {cambios.length > 12 && <li><span>… y {cambios.length - 12} más</span></li>}
          </ul>
          {!confirmar
            ? <button type="button" className="atw__form-submit" onClick={() => setConfirmar(true)}>Aplicar a {cambios.length} productos</button>
            : (
              <div className="atw__lote-conf">
                <span>¿Seguro? Se cambian los precios en la web y en el bot.</span>
                <button type="button" className="atw__form-submit" onClick={aplicar} disabled={aplicando}>{aplicando ? 'Aplicando…' : 'Sí, aplicar'}</button>
                <button type="button" className="atw__form-cancel" onClick={() => setConfirmar(false)}>No</button>
              </div>
            )}
        </>
      ) : <p className="atw__auto-ayuda">{alcance.length} productos con precio en esta selección. Poné un valor para ver cómo quedan.</p>}
    </Modal>
  );
}
