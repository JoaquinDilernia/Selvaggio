import { useMemo, useState } from 'react';
import { pesos } from '../api.js';
import * as medir from '../tracking.js';
import { familias, infoPicada } from './picadas.js';
import { vaCon, esVino, esBebida, cepaDeVino, tipoVino, colorCepa, etiquetaCepa } from './maridaje.js';
import Foto from './Foto.jsx';

const VINOS = 'Vinos';
// Orden por defecto (pedido 2/12) si el server todavía no manda las categorías del admin.
const ORDEN_DEFAULT = ['Platitos', 'Quesos', 'Charcutería', 'Conservas y acompañamientos', 'Vinos tintos', 'Vinos blancos', 'Vinos rosados', 'Cervezas y gaseosas', 'Postres'];
const FUERA = /^c[oó]cteles$/i;

/**
 * "Abrí la heladera": pestañas sticky con las categorías que hay de verdad.
 * Picadas en carrusel 4:5, categorías con fotos en grilla y el resto (vinos,
 * bebidas, lo que no tiene foto) en lista.
 */
export default function Autoservicio({ catalogo, cantidad, cantidadPicada, onSumar, onPicada, onDetalle, cepasPedido }) {
  // Categorías del admin (orden + vista). Las que empiezan con "Vino" van juntas en "Vinos".
  const vistaDe = useMemo(() => new Map((catalogo.categorias || []).map((c) => [c.nombre, c.vista])), [catalogo]);
  const tabs = useMemo(() => {
    const orden = catalogo.categoriasSueltos?.length ? catalogo.categoriasSueltos : ORDEN_DEFAULT;
    const cats = [...new Set(catalogo.adicionales.filter((a) => !FUERA.test(a.categoria)).map((a) => (esVino(a.categoria) ? VINOS : a.categoria)))]
      .sort((x, y) => {
        const ix = x === VINOS ? orden.findIndex(esVino) : orden.indexOf(x);
        const iy = y === VINOS ? orden.findIndex(esVino) : orden.indexOf(y);
        return (ix + 1 || 99) - (iy + 1 || 99);
      });
    return [...(catalogo.picadas.length ? ['Picadas'] : []), ...cats];
  }, [catalogo]);
  const [tab, setTab] = useState(tabs[0]);
  const actual = tabs.includes(tab) ? tab : tabs[0];

  function elegir(t) {
    setTab(t);
    const el = document.getElementById('autoservicio-lista');
    if (el && el.getBoundingClientRect().top < 130) el.scrollIntoView({ block: 'start' });
  }

  const productos = catalogo.adicionales.filter((a) => (actual === VINOS ? esVino(a.categoria) : a.categoria === actual));
  // Comida en grilla de fotos 4:5 (sin foto: fondo oscuro con el nombre); bebidas en lista.
  const enGrilla = actual !== VINOS && (vistaDe.has(actual) ? vistaDe.get(actual) === 'grilla' : !esBebida(actual));

  return (
    <section className="ta-sec-block ta-auto" id="autoservicio" aria-labelledby="ta-auto-h">
      <div className="ta-sech">
        <p className="ta-num" aria-hidden="true">✦</p>
        <p className="ta-k ta-center">Autoservicio</p>
        <h2 className="ta-h2" id="ta-auto-h">Abrí la <span className="ta-script">heladera</span></h2>
        <p className="ta-lead">Como en el local: elegí uno por uno lo que quieras. Te decimos con qué vino va cada cosa.</p>
      </div>

      <div className="ta-tabs" role="tablist" aria-label="Categorías">
        {tabs.map((t) => (
          <button key={t} type="button" role="tab" id={`ta-tab-${t}`} aria-selected={t === actual} aria-controls="autoservicio-lista" className="ta-tab" onClick={() => elegir(t)}>{t}</button>
        ))}
      </div>

      <div id="autoservicio-lista" role="tabpanel" aria-labelledby={`ta-tab-${actual}`} className="ta-auto__body">
        {actual === 'Picadas' && (
          <div className="ta-rail">
            {familias(catalogo.picadas).map((f) => <PicadaCard key={f.nombre} familia={f} cantidadPicada={cantidadPicada} onPicada={onPicada} />)}
          </div>
        )}

        {actual === VINOS && <Vinos vinos={productos} cantidad={cantidad} onSumar={onSumar} cepasPedido={cepasPedido} />}

        {actual !== 'Picadas' && actual !== VINOS && enGrilla && (
          <ul className="ta-grid">
            {productos.map((a) => {
              const n = cantidad(a.id);
              const c = vaCon(a);
              return (
                <li key={a.id} className={`ta-card${a.sinStock ? ' ta-card--sin' : ''}`}>
                  <button type="button" className="ta-card__abrir" onClick={() => onDetalle(a)} aria-label={`Ver ${a.nombre}`}>
                    <span className="ta-card__ph"><Foto src={a.imagen} nombre={a.nombre} />{a.sinStock && <span className="ta-agotado">Sin stock</span>}</span>
                    {a.etiqueta && <span className="ta-etq">{a.etiqueta}</span>}
                    <b className="ta-card__n">{a.nombre}</b>
                    {a.presentacion && <span className="ta-va ta-va--p">{a.presentacion}</span>}
                    {c && <span className="ta-va">✦ {etiquetaCepa(c)}</span>}
                    <span className="ta-precio ta-precio--s">{pesos(a.precio)}</span>
                  </button>
                  {!a.sinStock && <button type="button" className={`ta-plus ta-card__plus${n ? ' on' : ''}`} aria-label={`Sumar ${a.nombre}${n ? ` (llevás ${n})` : ''}`} onClick={() => onSumar(a)}>{n ? `×${n}` : '+'}</button>}
                </li>
              );
            })}
          </ul>
        )}

        {actual !== 'Picadas' && actual !== VINOS && !enGrilla && (
          <ul className="ta-list">
            {productos.map((a) => {
              const n = cantidad(a.id);
              const c = vaCon(a);
              const conDetalle = a.descripcion || a.alergenos || a.imagen;
              return (
                <li key={a.id} className="ta-w">
                  <span className="ta-w__bt" style={{ background: c ? colorCepa(c) : 'rgba(243,236,225,.25)' }} aria-hidden="true" />
                  <span className="ta-w__n">
                    <span className="ta-w__k">{a.categoria}</span>
                    {conDetalle
                      ? <button type="button" className="ta-w__nm ta-w__nm--btn" onClick={() => onDetalle(a)}>{a.nombre}</button>
                      : <span className="ta-w__nm">{a.nombre}</span>}
                    {a.etiqueta && <span className="ta-etq ta-etq--l">{a.etiqueta}</span>}
                    {c && <span className="ta-va">✦ Va con {etiquetaCepa(c)}</span>}
                  </span>
                  <span className="ta-precio ta-precio--s">{pesos(a.precio)}</span>
                  {a.sinStock
                    ? <span className="ta-agotado ta-agotado--l">Sin stock</span>
                    : <button type="button" className={`ta-plus${n ? ' on' : ''}`} aria-label={`Sumar ${a.nombre}${n ? ` (llevás ${n})` : ''}`} onClick={() => onSumar(a)}>{n ? `×${n}` : '+'}</button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function Vinos({ vinos, cantidad, onSumar, cepasPedido }) {
  // Filtros: tipo (si hay más de uno) + las cepas con al menos 3 etiquetas.
  const filtros = useMemo(() => {
    const tipos = [...new Set(vinos.map((v) => tipoVino(v.categoria)))];
    const cuenta = {};
    vinos.forEach((v) => { const c = cepaDeVino(v); if (c && c !== 'Rosé' && c !== 'Blend') cuenta[c] = (cuenta[c] || 0) + 1; });
    const cepas = Object.entries(cuenta).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).map(([c]) => c);
    return ['Todos', ...(tipos.length > 1 ? tipos : []), ...cepas];
  }, [vinos]);
  const [f, setF] = useState('Todos');
  const lista = vinos
    .filter((v) => f === 'Todos' || tipoVino(v.categoria) === f || cepaDeVino(v) === f)
    .map((v, i) => ({ v, i, rec: cepasPedido.has(cepaDeVino(v)) || (cepasPedido.has('Blanco') && tipoVino(v.categoria) === 'Blancos') || (cepasPedido.has('Tinto') && tipoVino(v.categoria) === 'Tintos') }))
    .sort((a, b) => (b.rec ? 1 : 0) - (a.rec ? 1 : 0) || a.i - b.i);

  return (
    <>
      <div className="ta-tabs ta-tabs--sub" role="group" aria-label="Filtrar vinos">
        {filtros.map((c) => <button key={c} type="button" className="ta-tab ta-tab--sub" aria-pressed={c === f} onClick={() => setF(c)}>{c}</button>)}
      </div>
      <ul className="ta-list">
        {lista.map(({ v, rec }) => {
          const n = cantidad(v.id);
          const c = cepaDeVino(v);
          return (
            <li key={v.id} className="ta-w">
              <span className="ta-w__bt" style={{ background: colorCepa(c && c !== 'Blend' ? c : tipoVino(v.categoria).replace(/s$/, '')) }} aria-hidden="true" />
              <span className="ta-w__n">
                <span className="ta-w__k">{[tipoVino(v.categoria).replace(/s$/, ''), c && c !== 'Rosé' ? c : null, v.bodega || null].filter(Boolean).join(' · ')}</span>
                <span className="ta-w__nm">{v.nombre}</span>
                {v.etiqueta && <span className="ta-etq ta-etq--l">{v.etiqueta}</span>}
                {rec && <span className="ta-va">✦ Recomendado para tu pedido</span>}
              </span>
              <span className="ta-precio ta-precio--s">{pesos(v.precio)}</span>
              {v.sinStock
                ? <span className="ta-agotado ta-agotado--l">Sin stock</span>
                : <button type="button" className={`ta-plus${n ? ' on' : ''}`} aria-label={`Sumar ${v.nombre}${n ? ` (llevás ${n})` : ''}`} onClick={() => onSumar(v)}>{n ? `×${n}` : '+'}</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Una picada con sus variantes (Para 2 / Para 4): el selector cambia precio y lo que incluye. */
function PicadaCard({ familia, cantidadPicada, onPicada }) {
  const vars = [...familia.variantes].sort((a, b) => (a.personas ?? 0) - (b.personas ?? 0));
  const [i, setI] = useState(0);
  const p = vars[i].p;
  const { vinos } = infoPicada(p);
  const n = vars.reduce((s, v) => s + cantidadPicada(v.p.id), 0);
  const incluye = [vinos && `${vinos} ${vinos === 1 ? 'botella' : 'botellas'} de vino`, p.presentacion].filter(Boolean).join(' · ');
  return (
    <article className="ta-story">
      <div className="ta-story__ph">
        {p.imagen ? <img src={p.imagen} alt="" loading="lazy" /> : <span className="ta-sinfoto ta-story__sin" aria-hidden="true" />}
      </div>
      <div className="ta-story__bd">
        {vars.length > 1 && (
          <div className="ta-pseg" role="group" aria-label={`Tamaño de ${familia.nombre}`}>
            {vars.map((v, k) => <button key={v.p.id} type="button" aria-pressed={k === i} onClick={() => { setI(k); medir.verPicada({ id: v.p.id, nombre: `${familia.nombre} · Para ${v.personas}`, precio: v.p.precio }); }}>Para {v.personas}</button>)}
          </div>
        )}
        <h3 className="ta-h3">{familia.nombre}</h3>
        {incluye && <p className="ta-k ta-story__inc">Incluye {incluye}</p>}
        {p.descripcion && <p className="ta-story__d">{p.descripcion}</p>}
        <div className="ta-row">
          <span className="ta-precio">{pesos(p.precio)}{p.etiqueta && <span className="ta-etq ta-story__etq">{p.etiqueta}</span>}</span>
          {p.sinStock
            ? <span className="ta-agotado ta-agotado--l">Sin stock</span>
            : <button type="button" className={`ta-plus${n ? ' on' : ''}`} aria-label={`Armar ${familia.nombre} para ${vars[i].personas}${n ? ` (llevás ${n})` : ''}`} onClick={() => onPicada(p)}>{n ? `×${n}` : '+'}</button>}
        </div>
      </div>
    </article>
  );
}
