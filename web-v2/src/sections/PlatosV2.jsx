import { useTextos } from '../textos.js';
// "Nuestra gastronomía" con los platos cargados en el admin (Contenido web → Web nueva).
// Mismo diseño que GenPlatos (generado del diseño); la cinta se duplica para el loop.
const ICONO_COPA = (
  <svg aria-hidden="true" width="12" height="16" viewBox="0 0 12 16" fill="none" stroke="currentColor" strokeWidth="1.2">
    <path d="M1.5 1h9c.3 3.6-1.4 6-4.5 6.3C2.9 7 1.2 4.6 1.5 1zM6 7.3V14M3 15h6" />
  </svg>
);

function Tarjeta({ p, oculto }) {
  return (
    <figure className="card" style={{ margin: 0, width: 260, flexShrink: 0 }}>
      <div style={{ height: 340, overflow: 'hidden' }}>
        <img className="ph" src={p.imagen} alt={oculto ? '' : (p.alt || p.nombre)} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
      <figcaption style={{ paddingTop: 12, fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: 22 }}>
        {p.nombre}
        {p.vaCon && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontFamily: 'Jost, sans-serif', fontWeight: 500, fontSize: 11, letterSpacing: '.2em', textTransform: 'uppercase', color: '#E2B8A6' }}>
            {ICONO_COPA}Va con {p.vaCon}
          </span>
        )}
      </figcaption>
    </figure>
  );
}

export default function PlatosV2({ platos, carta }) {
  const { t } = useTextos();
  // Pocos platos: la cinta se repite para que siempre llene la pantalla.
  const base = platos.length >= 6 ? platos : Array.from({ length: Math.ceil(6 / Math.max(platos.length, 1)) }, () => platos).flat();
  return (
    <section id="platos" aria-label="Nuestra gastronomía" style={{ background: '#1E0717', color: '#EDE9E2', padding: '90px 0 96px' }}>
      <div className="reveal" style={{ maxWidth: 1400, margin: '0 auto', padding: '0 40px 34px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <h2 style={{ margin: 0, fontWeight: 400 }}>
          <span style={{ display: 'block', fontFamily: 'Jost, sans-serif', fontWeight: 500, fontSize: 13, letterSpacing: '.4em', textTransform: 'uppercase', color: '#E2B8A6' }}>{t('platos.kicker', 'Platos nuevos')}</span>
          {' '}
          <span style={{ display: 'block', marginTop: 14, fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 500, fontSize: 'clamp(40px, 4.4vw, 68px)', lineHeight: 1 }}>
            {t('platos.titulo1', 'Nuestra')} <span style={{ fontFamily: "'Pinyon Script', cursive", color: '#E2B8A6' }}>{t('platos.titulo2', 'gastronomía')}</span>
          </span>
        </h2>
        <div style={{ maxWidth: 420 }}>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.7, color: '#DCCFD6' }}>{t('platos.texto', 'Platos para compartir, pensados para acompañar cada copa.')}</p>
          {carta && (
            <a className="flink" href={carta.url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 14, color: '#E2B8A6', fontFamily: 'Jost, sans-serif', fontWeight: 500, fontSize: 12, letterSpacing: '.24em', textTransform: 'uppercase' }}>
              Ver la carta completa →
            </a>
          )}
        </div>
      </div>
      <div style={{ overflow: 'hidden' }}>
        <div className="track" style={{ animationDuration: `${Math.max(30, base.length * 7)}s` }}>
          <div style={{ display: 'flex', gap: 16, paddingRight: 16 }}>
            {base.map((p, i) => <Tarjeta key={i} p={p} oculto={i >= platos.length} />)}
          </div>
          <div aria-hidden="true" style={{ display: 'flex', gap: 16, paddingRight: 16 }}>
            {base.map((p, i) => <Tarjeta key={i} p={p} oculto />)}
          </div>
        </div>
      </div>
    </section>
  );
}
