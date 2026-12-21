import { useEffect, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home.jsx';
import TakeAway from './pages/TakeAway.jsx';
import Seguimiento from './pages/Seguimiento.jsx';
import { EN_PRUEBA } from './api.js';
import Terminos from './legales/Terminos.jsx';
import Privacidad from './legales/Privacidad.jsx';
import { pagina, escucharWhatsApp } from './tracking.js';

// La web vieja tenía el admin, la caja y la cocina en este dominio: ahora viven en el panel.
const PANEL = 'https://panel.selvaggio.com.ar';
function AlPanel({ a }) {
  // El hosting del panel no resuelve rutas profundas: se entra por la raíz y el panel lleva a cada uno a lo suyo.
  useEffect(() => { window.location.replace(PANEL + '/'); }, [a]);
  return null;
}

function ScrollArriba() {
  const { pathname, hash } = useLocation();
  // 'instant': el CSS tiene scroll-behavior smooth y al cambiar de página quedaba a mitad de camino.
  useEffect(() => { if (!hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [pathname, hash]);
  return null;
}

// Medición: page_view propio en cada ruta + PageView de Meta en las navegaciones
// internas (el primero lo manda index.html) + WhatsAppClick en todos los links a WhatsApp.
function Medicion() {
  const { pathname } = useLocation();
  const primera = useRef(true);
  useEffect(() => { pagina(pathname, primera.current); primera.current = false; }, [pathname]);
  useEffect(() => escucharWhatsApp(), []);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollArriba />
      <Medicion />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/take-away" element={<TakeAway />} />
        <Route path="/take-away/seguimiento" element={<Seguimiento />} />
        <Route path="/terminos" element={<Terminos />} />
        <Route path="/privacidad" element={<Privacidad />} />
        <Route path="/reserva-cava" element={<Home abrir="cava" />} />
        <Route path="/reserva-mesas" element={<Home abrir="mesa" />} />
        <Route path="/eventos" element={<Home ir="eventos" />} />
        <Route path="/admin" element={<AlPanel a="/hub" />} />
        <Route path="/admin-contenidos" element={<AlPanel a="/contenido/web-v2" />} />
        <Route path="/caja" element={<AlPanel a="/caja" />} />
        <Route path="/cocina" element={<AlPanel a="/cocina" />} />
        <Route path="*" element={<Home />} />
      </Routes>
      {EN_PRUEBA && (
        <div className="v2-prueba" role="note">Versión de prueba · los pedidos no llegan a la cocina</div>
      )}
    </>
  );
}
