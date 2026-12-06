import { useTextos } from '../../textos.js';
// "Cómo funciona" de la propuesta A (web actual): tres pasos con el número grande de fondo.
const pasos = (t) => [
  ['01', t('como.paso1Titulo', 'Reservá tu lugar'), t('como.paso1Texto', 'Elegí fecha, horario y cantidad de personas. Online, sin llamadas, sin esperas.')],
  ['02', t('como.paso2Titulo', 'Elegí y servite'), t('como.paso2Texto', 'Explorá +150 vinos en la cava autoservicio y armá tu picada con quesos y fiambres seleccionados.')],
  ['03', t('como.paso3Titulo', 'Disfrutá sin apuros'), t('como.paso3Texto', 'Tu mesa, tu ritmo, tu momento. El espacio está diseñado para que te quedes el tiempo que necesitás.')],
];

export default function ComoA() {
  const { t } = useTextos();
  return (
    <section id="como" className="a-sec a-sec--light">
      <div className="a-inner">
        <header className="a-head reveal">
          <p className="a-eyebrow">{t('como.kicker', 'El proceso')}</p>
          <h2 className="a-title">{t('como.titulo', 'Así de simple.')}</h2>
        </header>
        <ol className="a-steps">
          {pasos(t).map(([n, titulo, texto]) => (
            <li key={n} className="a-step reveal">
              <span className="a-step__num" aria-hidden="true">{n}</span>
              <h3 className="a-step__title">{titulo}</h3>
              <p className="a-step__body">{texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
