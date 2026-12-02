// Finanzas = el tablero que diseñó Agus (prototipo "Control de gastos",
// 28/11/2026) tal cual: ProtoView es su HTML y logica.js su lógica, conectados
// a los datos reales del servidor.
import { useEffect, useReducer, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { finanzasApi } from './api';
import { exportarExcel } from './exportar';
import { Logica } from './logica';
import ProtoView from './ProtoView';

const FUENTES = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap';

function usarFuentes() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FUENTES}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = FUENTES;
    document.head.appendChild(l);
  }, []);
}

const caja = { minHeight: '100vh', background: '#151110', color: '#f3ece1', fontFamily: 'Inter, system-ui, sans-serif', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '14px', padding: '24px', boxSizing: 'border-box' };

export default function Finanzas() {
  usarFuentes();
  const { agent } = useAuth();
  const navigate = useNavigate();
  const [, render] = useReducer((n) => n + 1, 0);
  const logica = useRef(null);
  const [estado, setEstado] = useState({ cargando: true, error: '' });

  async function cargar() {
    setEstado({ cargando: true, error: '' });
    try {
      const [catalogo, g, c] = await Promise.all([
        finanzasApi.catalogo(), finanzasApi.gastos(), finanzasApi.cierres().catch(() => ({ cierres: [] })),
      ]);
      logica.current = new Logica({
        gastos: g.gastos, cierres: c.cierres, catalogo, agent,
        api: finanzasApi, navigate, exportar: exportarExcel, onChange: render,
      });
      setEstado({ cargando: false, error: '' });
    } catch (err) {
      setEstado({ cargando: false, error: err.message });
    }
  }
  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = '#151110';
    return () => { document.body.style.background = prev; };
  }, []);

  if (estado.error) {
    return (
      <div style={caja}>
        <div>{estado.error}</div>
        <button type="button" onClick={cargar} style={{ height: 44, padding: '0 22px', borderRadius: 10, border: 'none', background: '#a14482', color: '#f3ece1', fontWeight: 600, cursor: 'pointer' }}>Reintentar</button>
      </div>
    );
  }
  if (estado.cargando || !logica.current) return <div style={caja}><div style={{ color: '#a89c8e' }}>Cargando gastos…</div></div>;
  return <ProtoView v={logica.current.renderVals()} />;
}
