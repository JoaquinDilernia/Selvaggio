import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import GenIntro from '../sections/gen/GenIntro.jsx';
import GenInicio from '../sections/gen/GenInicio.jsx';
import GenCava from '../sections/gen/GenCava.jsx';
import GenReservar from '../sections/gen/GenReservar.jsx';
import GenPlatos from '../sections/gen/GenPlatos.jsx';
import GenTakeaway from '../sections/gen/GenTakeaway.jsx';
import GenMaridaje from '../sections/gen/GenMaridaje.jsx';
import GenPresuModal from '../sections/gen/GenPresuModal.jsx';
import GenFooter from '../sections/gen/GenFooter15.jsx';
import { initMaridaje, initPresupuesto } from '../legacy/disenoScripts.js';
import ReservaModal from '../reservas/ReservaModal.jsx';
import { clickReservar } from '../tracking.js';
import EventosV2 from '../eventos/EventosV2.jsx';
import { agruparEventos } from '../eventos/fechas.js';
import { api } from '../api.js';
// Propuesta A (web actual): Cómo funciona, Galería, Prensa y Trabajá con nosotros.
import ComoA from '../sections/a/ComoA.jsx';
import GaleriaA from '../sections/a/GaleriaA.jsx';
import PrensaA from '../sections/a/PrensaA.jsx';
import TrabajaA from '../sections/a/TrabajaA.jsx';
import '../styles/seccionesA.css';
// Contenido editable desde el admin; mientras carga (o si falla) se ve lo del diseño.
import { useContenido } from '../contenido.js';
import PlatosV2 from '../sections/PlatosV2.jsx';
import MaridajeV2 from '../sections/MaridajeV2.jsx';
import FooterV2 from '../sections/FooterV2.jsx';

const TIPOS_RESERVA = new Set(['mesa', 'evento', 'cava']);

// La bienvenida se muestra una vez por sesión.
function introYaVista() {
  try { return sessionStorage.getItem('v2-intro') === '1'; } catch { return false; }
}

// Links de la web vieja (difusiones, bot, Google): /reserva-cava, /reserva-mesas y
// /#/reserva-cava abren la reserva; /eventos baja a la agenda.
function reservaDelLink(abrir) {
  if (abrir) return abrir;
  const h = typeof window !== 'undefined' ? window.location.hash : '';
  if (h === '#/reserva-cava') return 'cava';
  if (h === '#/reserva-mesas') return 'mesa';
  return null;
}

export default function Home({ abrir = null, ir = null }) {
  const navigate = useNavigate();
  const raiz = useRef(null);
  const reservaInicial = reservaDelLink(abrir);
  const [intro, setIntro] = useState(() => !reservaInicial && !ir && !introYaVista());
  const [reserva, setReserva] = useState(reservaInicial); // 'mesa' | 'evento' | 'cava' | null
  const [eventoElegido, setEventoElegido] = useState('');
  const [eventos, setEventos] = useState(null);
  const contenido = useContenido();

  // Bienvenida animada: se va sola (5,3 s) o con "Saltear".
  useEffect(() => {
    if (!intro) return undefined;
    document.body.style.overflow = 'hidden';
    let reducido = false;
    try { reducido = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* sin matchMedia */ }
    const t = setTimeout(() => setIntro(false), reducido ? 2500 : 5300);
    return () => { clearTimeout(t); document.body.style.overflow = ''; };
  }, [intro]);
  useEffect(() => {
    if (!intro) { try { sessionStorage.setItem('v2-intro', '1'); } catch { /* modo privado */ } }
  }, [intro]);

  // Scripts del diseño (maridaje y presupuesto) + video del banner.
  useEffect(() => {
    const el = raiz.current;
    if (!el || el.dataset.listo) return;
    el.dataset.listo = '1';
    initMaridaje();
    initPresupuesto();
    const v = el.querySelector('video');
    if (v) { v.muted = true; v.play()?.catch(() => {}); }
  }, []);

  // Agenda: la sección Eventos y la foto de "Un evento de la agenda" en Reservas
  // (el flyer del próximo evento; si no hay, queda la foto del diseño).
  useEffect(() => {
    let vivo = true;
    api.eventos().then(r => { if (vivo) setEventos(r.eventos ?? []); }).catch(() => { if (vivo) setEventos([]); });
    return () => { vivo = false; };
  }, []);
  useEffect(() => {
    const prox = agruparEventos(eventos).find(e => e.imagen);
    const img = raiz.current?.querySelector('#reservar .rimg2');
    if (prox && img) img.src = prox.imagen;
  }, [eventos]);

  // /eventos: baja a la sección cuando ya está en pantalla.
  useEffect(() => {
    if (!ir) return undefined;
    const t = setTimeout(() => document.getElementById(ir)?.scrollIntoView({ behavior: 'instant', block: 'start' }), 300);
    return () => clearTimeout(t);
  }, [ir, eventos]);

  const cerrarReserva = useCallback(() => { setReserva(null); setEventoElegido(''); }, []);
  const reservarEvento = useCallback((id) => { setEventoElegido(id); setReserva('evento'); }, []);

  // Clicks del diseño que ahora van a la app.
  function onClick(e) {
    if (e.target.closest('#skip')) { setIntro(false); return; }
    const a = e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href === '#armar') { e.preventDefault(); navigate('/take-away'); return; }
    const tipo = a.dataset.reserva;
    if (TIPOS_RESERVA.has(tipo)) { e.preventDefault(); clickReservar(tipo); setReserva(tipo); }
  }

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div ref={raiz} onClick={onClick} style={{ fontFamily: 'Lora, Georgia, serif', color: '#3A2A33', background: '#EFECE2', width: '100%', overflowX: 'hidden' }}>
      {intro && <GenIntro />}
      <GenInicio />
      <ComoA />
      <GenCava />
      <EventosV2 eventos={eventos} onReservar={reservarEvento} />
      <GenReservar />
      <GaleriaA />
      {contenido ? <PlatosV2 platos={contenido.platos} carta={contenido.carta} /> : <GenPlatos />}
      <GenTakeaway />
      <PrensaA />
      {contenido ? <MaridajeV2 maridajes={contenido.maridajes} /> : <GenMaridaje />}
      <TrabajaA />
      <GenPresuModal />
      {contenido ? <FooterV2 contacto={contenido.contacto} /> : <GenFooter />}
      {reserva && <ReservaModal tipo={reserva} eventoInicial={eventoElegido} onClose={cerrarReserva} />}
    </div>
  );
}
