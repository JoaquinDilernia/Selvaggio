import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { finanzasApi } from './api';
import { indices, hoyAR, mesesDisponibles } from './calc';
import { exportarExcel } from './exportar';
import { filtrar, filtrosVacios } from './filtros';
import Carga from './Carga';
import Resumen from './Resumen';
import Comparativos from './Comparativos';
import Proveedores from './Proveedores';
import Movimientos from './Movimientos';
import { EditarGasto, PagarDialog, ConfirmarBorrado, EditarCierre } from './Dialogos';
import './finanzas.css';

const TABS = [
  ['carga', 'Carga', false],
  ['resumen', 'Resumen', true],
  ['comparativos', 'Comparativos', true],
  ['proveedores', 'Proveedores', true],
  ['movimientos', 'Movimientos', false],
];
const TAB_KEY = 'selvaggio_finanzas_tab';

export default function Finanzas() {
  const { agent } = useAuth();
  const navigate = useNavigate();
  const [catalogo, setCatalogo] = useState(null);
  const [gastos, setGastos] = useState([]);
  const [cierres, setCierres] = useState([]);
  const [editandoCierre, setEditandoCierre] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [tab, setTab] = useState(() => localStorage.getItem(TAB_KEY) || 'carga');
  const [filtros, setFiltros] = useState(filtrosVacios);
  const [editando, setEditando] = useState(null);
  const [pagando, setPagando] = useState(null); // ids
  const [borrando, setBorrando] = useState(null);
  const [aviso, setAviso] = useState('');
  const hoy = hoyAR();

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [c, g, ci] = await Promise.all([finanzasApi.catalogo(), finanzasApi.gastos(), finanzasApi.cierres().catch(() => ({ cierres: [] }))]);
      setCatalogo(c);
      setGastos(g.gastos);
      setCierres(ci.cierres);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(''), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const reportes = !!catalogo?.reportes;
  const tabs = TABS.filter(([, , soloReportes]) => reportes || !soloReportes);
  const tabActual = tabs.some(([id]) => id === tab) ? tab : 'carga';
  const elegirTab = (id) => { setTab(id); localStorage.setItem(TAB_KEY, id); window.scrollTo({ top: 0 }); };

  const idx = useMemo(() => indices(catalogo), [catalogo]);
  const meses = useMemo(() => mesesDisponibles([...gastos, ...cierres], hoy), [gastos, cierres, hoy]);
  const puedeEditar = (g) => reportes || (g.porId && g.porId === agent?.id);

  const reemplazar = (lista) => setGastos((prev) => {
    const m = new Map(lista.map((g) => [g.id, g]));
    return prev.map((g) => m.get(g.id) ?? g);
  });

  const ctx = {
    gastos, cierres, idx, hoy, meses, reportes, agent, puedeEditar,
    guardarCierreLocal: (c) => setCierres((prev) => [...prev.filter((x) => x.fecha !== c.fecha), c]),
    quitarCierreLocal: (fecha) => setCierres((prev) => prev.filter((x) => x.fecha !== fecha)),
    editarCierre: setEditandoCierre,
    irA: elegirTab,
    agregar: (g) => setGastos((prev) => [...prev, g]),
    reemplazar,
    setCatalogoProveedores: (proveedores) => setCatalogo((c) => ({ ...c, proveedores })),
    editar: setEditando,
    borrar: setBorrando,
    pagar: setPagando,
    verMovimientos: (f) => { setFiltros({ ...filtrosVacios(), ...f }); elegirTab('movimientos'); },
    filtros, setFiltros,
    recargar: cargar,
  };

  const [exportando, setExportando] = useState(false);
  async function exportar() {
    const enMov = tabActual === 'movimientos';
    const lista = enMov ? filtrar(gastos, filtros, idx) : gastos;
    const porFecha = (a, b) => a.fecha.localeCompare(b.fecha);
    const cierresMes = enMov && filtros.mes ? cierres.filter((c) => c.fecha.startsWith(filtros.mes)) : cierres;
    setExportando(true);
    try {
      await exportarExcel({ gastos: [...lista].sort(porFecha), cierres: [...cierresMes].sort(porFecha), idx, nombre: `selvaggio-finanzas-${hoy}.xlsx` });
    } catch (err) {
      setAviso(`No se pudo exportar: ${err.message}`);
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="fz">
      <div className="fz-wrap">
        <header className="fz-head">
          <div className="fz-brand">
            <button className="fz-back" onClick={() => navigate('/hub')} aria-label="Volver al inicio">←</button>
            <div>
              <span className="fz-kicker">Selvaggio · Vinos & Picadas</span>
              <h1>Finanzas</h1>
              <p className="fz-sub">Gastos e ingresos · {agent?.name}{reportes ? ' · administración' : ''}</p>
            </div>
          </div>
          {reportes && gastos.length > 0 && (
            <button className="fz-btn" onClick={exportar} disabled={exportando} title={tabActual === 'movimientos' ? 'Exporta los gastos filtrados y los ingresos del mes' : 'Exporta todos los gastos e ingresos'}>
              {exportando ? 'Exportando…' : 'Exportar a Excel'}
            </button>
          )}
        </header>

        <nav className="fz-tabs" role="tablist" aria-label="Secciones de Finanzas">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tabActual === id} className={tabActual === id ? 'is-on' : ''} onClick={() => elegirTab(id)}>{label}</button>
          ))}
        </nav>

        {aviso && <div className="fz-msg is-ok fz-aviso" role="status">{aviso}<button className="fz-link" onClick={() => setAviso('')}>Cerrar</button></div>}

        {error ? (
          <div className="fz-card fz-vacio">
            <p>{error}</p>
            <button className="fz-btn is-primary" onClick={cargar}>Reintentar</button>
          </div>
        ) : cargando && !catalogo ? (
          <div className="fz-card fz-vacio"><p>Cargando gastos…</p></div>
        ) : (
          <main>
            {tabActual === 'carga' && <Carga ctx={ctx} />}
            {tabActual === 'resumen' && <Resumen ctx={ctx} />}
            {tabActual === 'comparativos' && <Comparativos ctx={ctx} />}
            {tabActual === 'proveedores' && <Proveedores ctx={ctx} />}
            {tabActual === 'movimientos' && <Movimientos ctx={ctx} />}
          </main>
        )}
      </div>

      {editando && (
        <EditarGasto gasto={editando} ctx={ctx} onClose={() => setEditando(null)}
          onSaved={(g) => { reemplazar([g]); setEditando(null); setAviso('Cambios guardados.'); }} />
      )}
      {editandoCierre && (
        <EditarCierre cierre={editandoCierre} ctx={ctx} onClose={() => setEditandoCierre(null)}
          onSaved={() => { setEditandoCierre(null); setAviso('Cierre actualizado.'); }}
          onDeleted={(fecha) => { ctx.quitarCierreLocal(fecha); setEditandoCierre(null); setAviso('Cierre eliminado.'); }} />
      )}
      {pagando && (
        <PagarDialog ids={pagando} ctx={ctx} onClose={() => setPagando(null)}
          onPaid={(lista) => { reemplazar(lista); setPagando(null); setAviso(`${lista.length === 1 ? 'Pago registrado' : `${lista.length} pagos registrados`}.`); }} />
      )}
      {borrando && (
        <ConfirmarBorrado gasto={borrando} onClose={() => setBorrando(null)}
          onDeleted={(id) => { setGastos((prev) => prev.filter((g) => g.id !== id)); setBorrando(null); setAviso('Gasto eliminado.'); }} />
      )}
    </div>
  );
}
