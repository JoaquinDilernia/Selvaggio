import { useState } from 'react';
import { PREGUNTAS, armarPedido } from './armado.js';

/**
 * "Experiencia a medida": 5 preguntas, una por pantalla, y el pedido queda
 * armado en el carrito ("Tu pedido armado"), donde se puede editar.
 */
export default function Experiencia({ catalogo, reinicio, onArmado }) {
  const [paso, setPaso] = useState(0);
  const [r, setR] = useState({ evitar: [] });
  const [visto, setVisto] = useState(reinicio);
  // "Volver a empezar" desde el carrito vuelve al paso 1.
  if (reinicio !== visto) { setVisto(reinicio); setPaso(0); setR({ evitar: [] }); }

  const q = PREGUNTAS[paso];
  const total = PREGUNTAS.length;

  function responder(v) {
    setR((x) => ({ ...x, [q.k]: v }));
    setTimeout(() => setPaso((p) => p + 1), 200);
  }

  function tocarEvitar(v) {
    setR((x) => {
      if (v === 'nada') return { ...x, evitar: ['nada'] };
      const sin = x.evitar.filter((e) => e !== 'nada');
      return { ...x, evitar: sin.includes(v) ? sin.filter((e) => e !== v) : [...sin, v] };
    });
  }

  function armar() {
    onArmado(armarPedido(catalogo, r), r);
  }

  return (
    <section className="ta-sec-block ta-con" id="a-medida" aria-labelledby="ta-con-h">
      <p className="ta-num" aria-hidden="true">✦</p>
      <h2 className="ta-h2" id="ta-con-h">Experiencia <span className="ta-script">a medida</span></h2>
      <p className="ta-lead">Respondé 5 preguntas y te armamos el pedido. Después lo podés editar.</p>

      <div className="ta-paso">
        <span className="ta-k">Paso {paso + 1} de {total}</span>
        <div className="ta-prog" aria-hidden="true">{PREGUNTAS.map((_, i) => <i key={i} className={i <= paso ? 'on' : ''} />)}</div>
      </div>

      <div className="ta-q" key={paso}>
        <h3 className="ta-h3 ta-center" aria-live="polite">{q.t}</h3>
        {q.varias && <p className="ta-mut ta-small ta-center">Podés marcar más de una.</p>}
        <div className={`ta-opts${q.o.length > 4 ? ' ta-opts--5' : ''}`} role={q.varias ? 'group' : undefined} aria-label={q.t}>
          {q.o.map(([v, label]) => {
            const on = q.varias ? r.evitar.includes(v) : r[q.k] === v;
            return (
              <button key={v} type="button" className="ta-opt ta-opt--w" aria-pressed={on} onClick={() => (q.varias ? tocarEvitar(v) : responder(v))}>
                <b>{label}</b>
              </button>
            );
          })}
        </div>
        {q.varias && (
          <button type="button" className="ta-btn ta-btn--full" disabled={!r.evitar.length} onClick={armar}>Armar mi pedido</button>
        )}
        {paso > 0 && <button type="button" className="ta-back" onClick={() => setPaso((p) => p - 1)}>← Volver</button>}
      </div>
    </section>
  );
}
