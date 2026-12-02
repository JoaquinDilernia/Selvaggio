import { useMemo, useState } from 'react';
import { pesos } from '../api.js';
import { familias, seleccionesSugeridas, vinosElegidos, infoPicada } from './picadas.js';
import { tipoOpcionVino, vaCon, etiquetaCepa } from './maridaje.js';
import { esSeccionVino } from './vino.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const PERSONAS = [['2', 'Para dos'], ['4', 'Grupo chico'], ['6', 'Juntada'], ['8+', 'Gran mesa']];
const PLANES = [['Cena', 'Tranqui en casa'], ['Juntada', 'Con amigos'], ['Festejo', 'Algo especial'], ['Previa', 'Antes de salir']];
const VINOS = {
  Tinto: 'Malbec, Cabernet, Pinot', Blanco: 'Fresco, aromático', Rosado: 'Liviano y frutado',
  Burbujas: 'Para brindar', Sorprendeme: 'Elige el sommelier',
};
// Qué picada y qué platitos van mejor con cada plan (palabras del nombre).
const PICADA_PLAN = { Cena: /quesos/, Juntada: /charcuterie/, Festejo: /degustacion|completa/, Previa: /charcuterie/ };
const PLATITOS_PLAN = {
  Cena: ['brie', 'camembert', 'honey', 'burratina'],
  Juntada: ['burratina', 'jamon y melon', 'boquerones', 'honey'],
  Festejo: ['trucha', 'burratina', 'camembert', 'jamon y melon'],
  Previa: ['boquerones', 'jamon y melon', 'flore', 'trucha'],
};

/** Arma la propuesta con datos reales del catálogo. */
function proponer(catalogo, r) {
  const fams = familias(catalogo.picadas);
  const fam = fams.find((f) => PICADA_PLAN[r.plan]?.test(norm(f.nombre))) ?? fams[0];
  const picadas = [];
  if (fam) {
    const de = (n) => fam.variantes.find((v) => v.personas === n)?.p;
    const chica = de(2) ?? fam.variantes[0].p;
    const grande = de(4) ?? null;
    const plan = { '2': [[chica, 1]], '4': grande ? [[grande, 1]] : [[chica, 2]], '6': grande ? [[grande, 1], [chica, 1]] : [[chica, 3]], '8+': grande ? [[grande, 2]] : [[chica, 4]] }[r.pers];
    for (const [p, cantidad] of plan) {
      const selecciones = seleccionesSugeridas(p, r.vino);
      picadas.push({ p, cantidad, selecciones, vinos: vinosElegidos(p, selecciones) });
    }
  }
  const claves = PLATITOS_PLAN[r.plan] ?? [];
  const rank = (a) => { const i = claves.findIndex((k) => norm(a.nombre).includes(k)); return i < 0 ? 99 : i; };
  const platitos = catalogo.adicionales
    .filter((a) => a.categoria === 'Platitos')
    .map((a, i) => ({ a, i }))
    .sort((x, y) => rank(x.a) - rank(y.a) || (y.a.imagen ? 1 : 0) - (x.a.imagen ? 1 : 0) || x.i - y.i)
    .slice(0, r.pers === '8+' ? 3 : 2)
    .map((x) => x.a);
  const total = picadas.reduce((s, x) => s + x.p.precio * x.cantidad, 0) + platitos.reduce((s, a) => s + a.precio, 0);
  return { picadas, platitos, total };
}

export default function Concierge({ catalogo, onSumarTodo }) {
  const [paso, setPaso] = useState(0);
  const [r, setR] = useState({});

  // Solo se ofrecen los estilos de vino que hay de verdad en las picadas.
  const estilos = useMemo(() => {
    const hay = new Set(catalogo.picadas.flatMap((p) => p.secciones.filter(esSeccionVino).flatMap((s) => s.opciones.map((o) => tipoOpcionVino(o.nombre)))));
    return ['Tinto', 'Blanco', 'Rosado', 'Burbujas'].filter((t) => hay.has(t)).concat('Sorprendeme');
  }, [catalogo]);

  const preguntas = [
    { k: 'pers', t: '¿Cuántos son?', o: PERSONAS },
    { k: 'plan', t: '¿Qué plan tienen?', o: PLANES, w: true },
    { k: 'vino', t: '¿Qué vino les gusta?', o: estilos.map((e) => [e, VINOS[e]]), w: true },
  ];
  const propuesta = useMemo(() => (paso >= 3 ? proponer(catalogo, r) : null), [paso, catalogo, r]);

  function responder(k, v) {
    setR((x) => ({ ...x, [k]: v }));
    setTimeout(() => setPaso((p) => p + 1), 220);
  }

  const q = preguntas[paso];
  return (
    <section className="ta-sec-block ta-con" id="concierge" aria-labelledby="ta-con-h">
      <p className="ta-num" aria-hidden="true">✦</p>
      <p className="ta-k ta-center">Concierge</p>
      <h2 className="ta-h2" id="ta-con-h">Te armamos <span className="ta-script">la recomendación</span></h2>
      <p className="ta-lead">Tres preguntas y te proponemos la combinación de picada, platitos y vino.</p>
      <div className="ta-prog" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= Math.min(paso, 2) ? 'on' : ''} />)}</div>

      {q && (
        <div className="ta-q" key={paso}>
          <h3 className="ta-h3 ta-center" aria-live="polite">{q.t} <span className="ta-sr">Pregunta {paso + 1} de 3</span></h3>
          <div className="ta-opts">
            {q.o.map(([v, d]) => (
              <button key={v} type="button" className={`ta-opt${q.w ? ' ta-opt--w' : ''}`} aria-pressed={r[q.k] === v} onClick={() => responder(q.k, v)}>
                <b>{v}</b><span>{d}</span>
              </button>
            ))}
          </div>
          {paso > 0 && <button type="button" className="ta-back" onClick={() => setPaso((p) => p - 1)}>← Volver</button>}
        </div>
      )}

      {propuesta && (
        <div className="ta-box">
          <div className="ta-box__ph">
            {propuesta.picadas[0]?.p.imagen && <img src={propuesta.picadas[0].p.imagen} alt="" />}
            <span className="ta-chip-k">Selección del sommelier</span>
          </div>
          <div className="ta-box__bd">
            <p className="ta-k">Para {r.pers} · {r.plan}</p>
            <h4 className="ta-h3">Tu experiencia <span className="ta-script">Selvaggio</span></h4>
            <ul className="ta-lis">
              {propuesta.picadas.map(({ p, cantidad, vinos }) => (
                <li key={p.id} className="ta-li">
                  {p.imagen ? <img src={p.imagen} alt="" /> : <span className="ta-dot" aria-hidden="true">✦</span>}
                  <span className="ta-li__n">{infoPicada(p).corto}<small>{[infoPicada(p).personas && `Para ${infoPicada(p).personas}`, vinos.length && `Vino: ${vinos.join(' + ')}`].filter(Boolean).join(' · ')}</small></span>
                  <span className="ta-li__p">{cantidad > 1 ? `${cantidad} × ` : ''}{pesos(p.precio)}</span>
                </li>
              ))}
              {propuesta.platitos.map((a) => {
                const c = vaCon(a);
                return (
                  <li key={a.id} className="ta-li">
                    {a.imagen ? <img src={a.imagen} alt="" /> : <span className="ta-dot" aria-hidden="true">✦</span>}
                    <span className="ta-li__n">{a.nombre}{c && <small>Va con {etiquetaCepa(c)}</small>}</span>
                    <span className="ta-li__p">{pesos(a.precio)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="ta-sum"><span className="ta-k">Total</span><span className="ta-sum__t">{pesos(propuesta.total)}</span></div>
            <button type="button" className="ta-btn ta-btn--full" onClick={() => onSumarTodo(propuesta)}>Sumar todo a mi experiencia</button>
            <div className="ta-nav">
              <button type="button" className="ta-back" onClick={() => { setPaso(0); setR({}); }}>↺ Volver a armar</button>
              <a className="ta-back" href="#autoservicio">Ajustar a mano →</a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
