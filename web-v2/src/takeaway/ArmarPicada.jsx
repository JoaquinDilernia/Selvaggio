import { useMemo, useState } from 'react';
import { pesos } from '../api.js';
import { cepasPara, esSeccionVino, opcionDeCepa } from './vino.js';
import { infoPicada, subtituloPicada } from './picadas.js';
import Hoja from './Hoja.jsx';

/** Hoja para elegir las opciones de una picada (secciones del catálogo: vino, conservas…). */
export default function ArmarPicada({ picada, inicial, onCerrar, onAgregar }) {
  const [sel, setSel] = useState(() => {
    const s = {};
    for (const sec of picada.secciones) s[sec.id] = inicial?.selecciones?.[sec.id] ?? [];
    return s;
  });
  const [cantidad, setCantidad] = useState(inicial?.cantidad ?? 1);
  const { corto } = infoPicada(picada);
  const sub = subtituloPicada(picada);

  function tocar(sec, id) {
    setSel((prev) => {
      const actual = prev[sec.id];
      if (actual.includes(id)) return { ...prev, [sec.id]: actual.filter((x) => x !== id) };
      if (sec.limite === 1) return { ...prev, [sec.id]: [id] };
      if (sec.limite && actual.length >= sec.limite) return prev;
      return { ...prev, [sec.id]: [...actual, id] };
    });
  }

  const faltan = picada.secciones.filter((s) => !s.opcional && s.opciones.length && sel[s.id].length === 0);
  // Vino recomendado: la mejor cepa (según lo que lleva la picada) que esté entre sus opciones.
  const secVino = picada.secciones.find(esSeccionVino) ?? null;
  const recomendada = useMemo(() => {
    if (!secVino) return null;
    const comida = [picada.nombre, picada.descripcion, ...picada.secciones.filter((s) => s !== secVino)
      .flatMap((s) => s.opciones.filter((o) => sel[s.id].includes(o.id)).map((o) => o.nombre))].join(' ');
    for (const c of cepasPara(comida)) {
      const o = opcionDeCepa(secVino, c);
      if (o) return o;
    }
    return null;
  }, [picada, secVino, sel]);

  return (
    <Hoja etiqueta={`Armá tu ${corto}`} onCerrar={onCerrar}>
      <div className="ta-det">
        {picada.imagen && <img className="ta-det__img" src={picada.imagen} alt="" />}
        {sub && <p className="ta-k ta-det__k">{sub}</p>}
        <h3 className="ta-h3">{corto}</h3>
        {picada.descripcion && <p className="ta-det__p">{picada.descripcion}</p>}

        {picada.secciones.map((sec) => (
          <fieldset key={sec.id} className="ta-sec">
            <legend className="ta-sec__leg">
              <span className="ta-k">{sec.nombre}</span>
              <span className="ta-sec__hint">
                {sec.limite === 1 ? 'Elegí 1' : sec.limite ? `Elegí hasta ${sec.limite}` : 'Elegí las que quieras'}
                {sec.opcional ? ' · opcional' : ''}
                {sec.limite > 1 ? ` · ${sel[sec.id].length}/${sec.limite}` : ''}
              </span>
            </legend>
            <div className="ta-chips">
              {sec.opciones.map((o) => {
                const on = sel[sec.id].includes(o.id);
                const lleno = !on && sec.limite > 1 && sel[sec.id].length >= sec.limite;
                return (
                  <button key={o.id} type="button" className="ta-chip" aria-pressed={on} disabled={lleno} onClick={() => tocar(sec, o.id)}>
                    {o.nombre.replace(/\s+/g, ' ').trim()}
                    {recomendada?.id === o.id && <small className="ta-chip__nota">✦ Va con esta picada</small>}
                  </button>
                );
              })}
              {!sec.opciones.length && <span className="ta-mut">Sin opciones disponibles hoy.</span>}
            </div>
          </fieldset>
        ))}

        <div className="ta-row ta-det__pie">
          <div className="ta-qty" role="group" aria-label="Cantidad">
            <button type="button" aria-label="Una menos" onClick={() => setCantidad((c) => Math.max(1, c - 1))}>−</button>
            <output aria-live="polite">{cantidad}</output>
            <button type="button" aria-label="Una más" onClick={() => setCantidad((c) => Math.min(20, c + 1))}>+</button>
          </div>
          <span className="ta-precio">{pesos(picada.precio * cantidad)}</span>
        </div>
        {faltan.length > 0 && <p className="ta-falta">Falta elegir: {faltan.map((s) => s.nombre.toLowerCase()).join(', ')}.</p>}
        <button
          type="button"
          className="ta-btn ta-btn--full"
          disabled={faltan.length > 0}
          onClick={() => onAgregar({ picadaId: picada.id, selecciones: sel, cantidad })}
        >
          {inicial ? 'Guardar cambios' : 'Sumar al pedido'}
        </button>
      </div>
    </Hoja>
  );
}
