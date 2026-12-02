// Solapa "Base de datos" (pedido de Agus, 2/12): administración suma y corrige
// proveedores, tipos de gasto (categorías) y rubros. Mismo estilo que el
// prototipo del tablero.
import { useMemo, useState } from 'react';
import { norm } from './calc';

const card = { background: '#1e1814', border: '1px solid #33291f', borderRadius: '14px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px', boxSizing: 'border-box', minWidth: 0 };
const titulo = { fontFamily: "'Playfair Display', Georgia, serif", fontSize: '18px', fontWeight: 600 };
const sub = { color: '#a89c8e', fontSize: '12px', marginTop: '2px' };
const input = { height: '40px', padding: '0 10px', borderRadius: '8px', border: '1px solid #45382c', background: '#151110', color: '#f3ece1', fontSize: '13px', boxSizing: 'border-box', minWidth: 0 };
const btnPrim = { height: '40px', padding: '0 16px', borderRadius: '8px', border: 'none', background: '#a14482', color: '#f3ece1', fontWeight: 600, fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' };
const btnSec = { height: '40px', padding: '0 14px', borderRadius: '8px', border: '1px solid #45382c', background: 'transparent', color: '#f3ece1', fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' };
const icono = { width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #33291f', background: 'transparent', color: '#a89c8e', cursor: 'pointer', flex: 'none' };
const link = { border: 'none', background: 'transparent', color: '#9fdcbc', fontSize: '13px', cursor: 'pointer', padding: '6px 0', textAlign: 'left' };
const fila = { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderBottom: '1px solid #2a221c' };
const muted = { color: '#a89c8e', fontSize: '12px' };

const Lapiz = () => (
  <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
);
const Tacho = () => (
  <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
);

function Msg({ m }) {
  if (!m) return null;
  const err = m.err;
  return <div role="status" style={{ fontSize: '13px', padding: '10px 12px', borderRadius: '8px', background: err ? '#3a1d22' : '#1d3328', color: err ? '#f2a3b1' : '#9fdcbc' }}>{m.t}</div>;
}

export default function BaseDatos({ b }) {
  // b: { rubros: [[nombre, tipos]], proveedores: [{nombre, tipo}], usos: {prov:{}, tipo:{}}, col(r), fmt(n), op(nombre, ...args) }
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [edTipo, setEdTipo] = useState(null); // { nombre, nuevo, rubro }
  const [edRubro, setEdRubro] = useState(null); // { nombre, nuevo }
  const [nuevoTipo, setNuevoTipo] = useState({}); // rubro -> texto
  const [nuevoRubro, setNuevoRubro] = useState('');
  const [prov, setProv] = useState({ nombre: '', tipo: '' });
  const [edProv, setEdProv] = useState(null); // { nombre, nuevo, tipo }
  const [q, setQ] = useState('');
  const [fTipo, setFTipo] = useState('');

  const tipos = useMemo(() => b.rubros.flatMap(([, t]) => t), [b.rubros]);
  const provsPorTipo = useMemo(() => {
    const o = {};
    b.proveedores.forEach((p) => { o[p.tipo] = (o[p.tipo] || 0) + 1; });
    return o;
  }, [b.proveedores]);
  const lista = useMemo(() => {
    const t = norm(q);
    return b.proveedores
      .filter((p) => (!fTipo || p.tipo === fTipo) && (!t || norm(p.nombre).includes(t)))
      .sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  }, [b.proveedores, q, fTipo]);

  async function hacer(op, args, ok, despues) {
    if (ocupado) return;
    setOcupado(true);
    setMsg(null);
    const r = await b.op(op, ...args);
    setOcupado(false);
    if (r.error) { setMsg({ t: r.error, err: true }); return; }
    setMsg({ t: typeof ok === 'function' ? ok(r) : ok });
    despues?.();
  }

  const opcionesTipo = (
    <>
      {b.rubros.map(([r, ts]) => (
        <optgroup key={r} label={r}>
          {ts.map((t) => <option key={t} value={t}>{t}</option>)}
        </optgroup>
      ))}
    </>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ background: '#1e1814', border: '1px solid #33291f', borderRadius: '14px', padding: '14px 18px', fontSize: '13px', color: '#a89c8e' }}>
        {'Acá se cargan las listas de la carga de gastos: rubros, tipos de gasto y proveedores. Si cambiás un nombre, los gastos ya cargados se actualizan solos. Solo se puede borrar lo que no tiene gastos.'}
      </div>
      <Msg m={msg} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'flex-start' }}>
        {/* Rubros y tipos de gasto */}
        <section aria-label="Rubros y tipos de gasto" style={{ ...card, flex: '1 1 440px' }}>
          <div>
            <div style={titulo}>{'Rubros y tipos de gasto'}</div>
            <div style={sub}>{'Cada tipo de gasto (categoría) pertenece a un rubro'}</div>
          </div>
          {b.rubros.map(([r, ts]) => (
            <div key={r} style={{ padding: '10px 0 6px', borderTop: '1px solid #33291f' }}>
              {edRubro?.nombre === r ? (
                <form style={{ display: 'flex', gap: '8px' }} onSubmit={(e) => { e.preventDefault(); hacer('renombrarRubro', [r, edRubro.nuevo], 'Rubro actualizado.', () => setEdRubro(null)); }}>
                  <input autoFocus value={edRubro.nuevo} onChange={(e) => setEdRubro({ ...edRubro, nuevo: e.target.value })} style={{ ...input, flex: 1 }} aria-label="Nombre del rubro" />
                  <button type="submit" style={btnPrim}>{'Guardar'}</button>
                  <button type="button" style={btnSec} onClick={() => setEdRubro(null)}>{'Cancelar'}</button>
                </form>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: b.col(r) }} />
                  <span style={{ fontWeight: 600, fontSize: '14px', flex: 1 }}>{r}</span>
                  <span style={muted}>{ts.length + (ts.length === 1 ? ' tipo' : ' tipos')}</span>
                  <button type="button" style={icono} aria-label={`Renombrar rubro ${r}`} title="Renombrar" onClick={() => setEdRubro({ nombre: r, nuevo: r })}><Lapiz /></button>
                  {!ts.length && <button type="button" style={icono} aria-label={`Borrar rubro ${r}`} title="Borrar" onClick={() => hacer('borrarRubro', [r], 'Rubro borrado.')}><Tacho /></button>}
                </div>
              )}
              <div style={{ paddingLeft: '18px' }}>
                {ts.map((t) => {
                  const u = b.usos.tipo[t] || 0, np = provsPorTipo[t] || 0;
                  return edTipo?.nombre === t ? (
                    <form key={t} style={{ ...fila, flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); hacer('editarTipo', [t, { nuevoNombre: edTipo.nuevo, rubro: edTipo.rubro }], (res) => (res.renombrados ? `Tipo actualizado · ${res.renombrados} gastos renombrados.` : 'Tipo actualizado.'), () => setEdTipo(null)); }}>
                      <input autoFocus value={edTipo.nuevo} onChange={(e) => setEdTipo({ ...edTipo, nuevo: e.target.value })} style={{ ...input, flex: '1 1 160px' }} aria-label="Nombre del tipo de gasto" />
                      <select value={edTipo.rubro} onChange={(e) => setEdTipo({ ...edTipo, rubro: e.target.value })} style={{ ...input, flex: '0 1 160px' }} aria-label="Rubro">
                        {b.rubros.map(([x]) => <option key={x} value={x}>{x}</option>)}
                      </select>
                      <button type="submit" style={btnPrim}>{'Guardar'}</button>
                      <button type="button" style={btnSec} onClick={() => setEdTipo(null)}>{'Cancelar'}</button>
                    </form>
                  ) : (
                    <div key={t} style={fila}>
                      <span style={{ flex: 1, fontSize: '13px', color: '#d9cfc1' }}>{t}</span>
                      <span style={muted}>{np + (np === 1 ? ' proveedor' : ' proveedores') + ' · ' + u + (u === 1 ? ' gasto' : ' gastos')}</span>
                      <button type="button" style={icono} aria-label={`Editar ${t}`} title="Renombrar o mover de rubro" onClick={() => setEdTipo({ nombre: t, nuevo: t, rubro: r })}><Lapiz /></button>
                      {!u && !np && <button type="button" style={icono} aria-label={`Borrar ${t}`} title="Borrar" onClick={() => hacer('borrarTipo', [t], 'Tipo de gasto borrado.')}><Tacho /></button>}
                    </div>
                  );
                })}
                <form style={{ display: 'flex', gap: '8px', marginTop: '8px' }} onSubmit={(e) => { e.preventDefault(); hacer('nuevoTipo', [(nuevoTipo[r] || '').trim(), r], 'Tipo de gasto agregado.', () => setNuevoTipo({ ...nuevoTipo, [r]: '' })); }}>
                  <input value={nuevoTipo[r] || ''} onChange={(e) => setNuevoTipo({ ...nuevoTipo, [r]: e.target.value })} placeholder={`Nuevo tipo de gasto en ${r}`} style={{ ...input, flex: 1 }} aria-label={`Nuevo tipo de gasto en ${r}`} />
                  <button type="submit" style={btnSec} disabled={!(nuevoTipo[r] || '').trim()}>{'+ Agregar'}</button>
                </form>
              </div>
            </div>
          ))}
          <form style={{ display: 'flex', gap: '8px', borderTop: '1px solid #33291f', paddingTop: '14px' }} onSubmit={(e) => { e.preventDefault(); hacer('nuevoRubro', [nuevoRubro.trim()], 'Rubro agregado.', () => setNuevoRubro('')); }}>
            <input value={nuevoRubro} onChange={(e) => setNuevoRubro(e.target.value)} placeholder="Nuevo rubro" style={{ ...input, flex: 1 }} aria-label="Nuevo rubro" />
            <button type="submit" style={btnSec} disabled={!nuevoRubro.trim()}>{'+ Nuevo rubro'}</button>
          </form>
        </section>

        {/* Proveedores */}
        <section aria-label="Proveedores" style={{ ...card, flex: '1.3 1 520px' }}>
          <div>
            <div style={titulo}>{'Proveedores'}</div>
            <div style={sub}>{b.proveedores.length + ' proveedores · el tipo de gasto se completa solo al elegirlo en la carga'}</div>
          </div>
          <form style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr) auto', gap: '8px', alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); hacer('nuevoProveedor', [prov.nombre.trim(), prov.tipo], 'Proveedor agregado.', () => setProv({ nombre: '', tipo: prov.tipo })); }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#a89c8e' }}>
              {'Nuevo proveedor'}
              <input value={prov.nombre} onChange={(e) => setProv({ ...prov, nombre: e.target.value })} placeholder="Nombre" style={input} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#a89c8e' }}>
              {'Tipo de gasto'}
              <select value={prov.tipo} onChange={(e) => setProv({ ...prov, tipo: e.target.value })} style={input}>
                <option value="">{'— Elegí —'}</option>
                {opcionesTipo}
              </select>
            </label>
            <button type="submit" style={btnPrim} disabled={!prov.nombre.trim() || !prov.tipo}>{'+ Agregar'}</button>
          </form>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: '8px', borderTop: '1px solid #33291f', paddingTop: '14px' }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar proveedor" style={input} aria-label="Buscar proveedor" />
            <select value={fTipo} onChange={(e) => setFTipo(e.target.value)} style={input} aria-label="Filtrar por tipo">
              <option value="">{'Todos los tipos'}</option>
              {opcionesTipo}
            </select>
          </div>
          <div style={{ maxHeight: '640px', overflowY: 'auto' }}>
            {lista.map((p) => {
              const u = b.usos.prov[p.nombre] || { n: 0, t: 0 };
              return edProv?.nombre === p.nombre ? (
                <form key={p.nombre} style={{ ...fila, flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); hacer('editarProveedor', [p.nombre, { nuevoNombre: edProv.nuevo, tipo: edProv.tipo }], (res) => (res.renombrados ? `Proveedor actualizado · ${res.renombrados} gastos renombrados.` : 'Proveedor actualizado.'), () => setEdProv(null)); }}>
                  <input autoFocus value={edProv.nuevo} onChange={(e) => setEdProv({ ...edProv, nuevo: e.target.value })} style={{ ...input, flex: '1 1 160px' }} aria-label="Nombre del proveedor" />
                  <select value={edProv.tipo} onChange={(e) => setEdProv({ ...edProv, tipo: e.target.value })} style={{ ...input, flex: '1 1 160px' }} aria-label="Tipo de gasto">
                    {opcionesTipo}
                  </select>
                  <button type="submit" style={btnPrim}>{'Guardar'}</button>
                  <button type="button" style={btnSec} onClick={() => setEdProv(null)}>{'Cancelar'}</button>
                </form>
              ) : (
                <div key={p.nombre} style={fila}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 500, fontSize: '13px' }}>{p.nombre}</div>
                    <div style={muted}>{u.n ? u.n + (u.n === 1 ? ' compra · ' : ' compras · ') + b.fmt(u.t) : 'Sin compras cargadas'}</div>
                  </div>
                  <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: '999px', background: tipos.includes(p.tipo) ? '#33291f' : '#3a1d22', color: tipos.includes(p.tipo) ? '#f3ece1' : '#f2a3b1', fontSize: '12px', whiteSpace: 'nowrap' }}>{p.tipo || 'Sin tipo'}</span>
                  <button type="button" style={icono} aria-label={`Editar ${p.nombre}`} title="Renombrar o cambiar el tipo" onClick={() => setEdProv({ nombre: p.nombre, nuevo: p.nombre, tipo: tipos.includes(p.tipo) ? p.tipo : tipos[0] })}><Lapiz /></button>
                  {!u.n && <button type="button" style={icono} aria-label={`Borrar ${p.nombre}`} title="Borrar" onClick={() => hacer('borrarProveedor', [p.nombre], 'Proveedor borrado.')}><Tacho /></button>}
                </div>
              );
            })}
            {!lista.length && <div style={{ ...muted, padding: '16px 0' }}>{'No hay proveedores con ese filtro.'}</div>}
          </div>
          <button type="button" style={link} onClick={() => { setQ(''); setFTipo(''); }}>{q || fTipo ? 'Limpiar búsqueda' : ''}</button>
        </section>
      </div>
    </div>
  );
}
