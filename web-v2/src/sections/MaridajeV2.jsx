import { useTextos } from '../textos.js';
import { useState } from 'react';

// "¿Qué tomás hoy?": las cepas se cargan en el admin (Contenido web → Web nueva).
// Mismo diseño que GenMaridaje; la interacción antes era el script del diseño (initMaridaje).
const CHIP = { display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 18px', fontFamily: 'Lora, Georgia, serif', fontSize: 15, cursor: 'pointer' };
const CHIP_OFF = { ...CHIP, border: '1px solid rgba(68,10,51,.25)', background: '#FFFFFF', color: '#2A0B20' };
const CHIP_ON = { ...CHIP, border: '1px solid #440A33', background: '#440A33', color: '#EDE9E2' };
const K = { display: 'block', fontFamily: 'Jost, sans-serif', fontWeight: 500, textTransform: 'uppercase', fontSize: 10, letterSpacing: '.3em', color: '#B5654E' };
const ITEM = { display: 'flex', gap: 12, alignItems: 'baseline', padding: '12px 0', borderBottom: '1px solid rgba(68,10,51,.15)', fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: 24, color: '#2A0B20' };

export default function MaridajeV2({ maridajes }) {
  const { t } = useTextos();
  const [sel, setSel] = useState(null); // null: se muestra la primera sin marcar (como el diseño)
  const m = maridajes[sel ?? 0] ?? maridajes[0];
  if (!m) return null;
  return (
    <section id="maridaje" style={{ background: '#EFECE2', color: '#3A2A33' }}>
      <div style={{ maxWidth: 1400, margin: '0 auto', padding: '100px 40px', display: 'flex', flexWrap: 'wrap', gap: '50px 70px', alignItems: 'center' }}>
        <div style={{ flex: '1 1 420px', minWidth: 0 }}>
          <p style={{ margin: 0, fontFamily: 'Jost, sans-serif', fontWeight: 500, textTransform: 'uppercase', fontSize: 12, letterSpacing: '.4em', color: '#B5654E' }}>{t('maridaje.kicker', 'Maridaje · Tips de la casa')}</p>
          <h2 style={{ margin: '16px 0 0', fontWeight: 400 }}>
            <span style={{ display: 'block', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 500, fontSize: 'clamp(42px, 4.4vw, 68px)', lineHeight: 1, color: '#440A33' }}>{t('maridaje.titulo1', '¿Qué tomás hoy?')}</span>
            <span style={{ display: 'block', fontFamily: "'Pinyon Script', cursive", fontSize: 'clamp(40px, 4vw, 60px)', lineHeight: 1.2, color: '#B5654E' }}>{t('maridaje.titulo2', 'te decimos con qué')}</span>
          </h2>
          <p style={{ margin: '16px 0 0', maxWidth: 460, fontSize: 17, lineHeight: 1.75 }}>{t('maridaje.texto', 'Elegí una cepa y armá tu tabla perfecta con lo que tenés en nuestras heladeras.')}</p>
          <div role="group" aria-label="Elegí una cepa" style={{ marginTop: 26, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {maridajes.map((x, i) => (
              <button key={`${x.nombre}-${i}`} type="button" aria-pressed={sel === i} style={sel === i ? CHIP_ON : CHIP_OFF} onClick={() => setSel(i)}>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: x.color, flexShrink: 0 }} />
                {x.nombre}
              </button>
            ))}
          </div>
        </div>
        <div style={{ flex: '1 1 460px', minWidth: 0 }}>
          <div aria-live="polite" style={{ position: 'relative', background: '#FFFFFF', padding: 'clamp(28px, 3vw, 44px)', boxShadow: '0 24px 60px rgba(42,11,32,.1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0, background: m.color, boxShadow: 'inset 0 -8px 14px rgba(0,0,0,.18)' }} />
              <div>
                <span style={{ ...K, color: '#6B5A63' }}>{m.tipo}</span>
                <span style={{ display: 'block', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 600, fontSize: 44, lineHeight: 1, color: '#440A33' }}>{m.nombre}</span>
              </div>
            </div>
            {m.descripcion && <p style={{ margin: '12px 0 0', fontStyle: 'italic', fontSize: 16, color: '#5A4651' }}>{m.descripcion}</p>}
            {m.productos.length > 0 && (
              <>
                <p style={{ ...K, margin: '24px 0 4px' }}>{t("maridaje.pedile", "Pedile a la heladera")}</p>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {m.productos.map((p) => (
                    <li key={p} style={ITEM}><span aria-hidden="true" style={{ color: '#B5654E', fontSize: 16 }}>✦</span><span>{p}</span></li>
                  ))}
                </ul>
              </>
            )}
            {(m.tip || m.dato) && (
              <div style={{ marginTop: 22, display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                {m.tip && <div style={{ flex: '1 1 200px', padding: '16px 18px', background: '#F6F3EC' }}><span style={K}>{t("maridaje.tip", "Tip")}</span><span style={{ display: 'block', marginTop: 6, fontSize: 15, lineHeight: 1.6 }}>{m.tip}</span></div>}
                {m.dato && <div style={{ flex: '1 1 200px', padding: '16px 18px', background: '#F6F3EC' }}><span style={K}>{t("maridaje.dato", "Dato de copa")}</span><span style={{ display: 'block', marginTop: 6, fontSize: 15, lineHeight: 1.6 }}>{m.dato}</span></div>}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
