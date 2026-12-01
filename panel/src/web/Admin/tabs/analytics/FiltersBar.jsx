import { claveDiaAR } from '../../../utils/analyticsDate';
import { RANGOS, mesesElegibles } from './rangos';

const CATEGORIAS = [
  { id: 'todas', label: 'Todas' },
  { id: 'cava', label: 'La Cava' },
  { id: 'mesa', label: 'Mesa' },
  { id: 'takeaway', label: 'Take Away' },
];

function FiltersBar({ preset, fechaDesde, fechaHasta, categoria, onPreset, onMes, onFechaDesde, onFechaHasta, onCategoria }) {
  const hoy = claveDiaAR(new Date());
  const meses = mesesElegibles(hoy);
  const mesElegido = meses.find(m => m.desde === fechaDesde && m.hasta === fechaHasta)?.id ?? '';

  return (
    <div className="an-filters">
      <div className="an-filters__presets">
        {RANGOS.map(r => (
          <button
            key={r.id}
            type="button"
            className={`filter-btn${preset === r.id ? ' active' : ''}`}
            onClick={() => onPreset(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="an-filters__custom">
        <label className="an-filters__label">
          Mes
          <select
            className="an-filters__date"
            value={mesElegido}
            onChange={e => onMes(e.target.value)}
          >
            <option value="">Elegir mes…</option>
            {meses.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        <label className="an-filters__label">
          Desde
          <input
            type="date"
            className="an-filters__date"
            value={fechaDesde}
            max={fechaHasta}
            onChange={e => onFechaDesde(e.target.value)}
          />
        </label>
        <label className="an-filters__label">
          Hasta
          <input
            type="date"
            className="an-filters__date"
            value={fechaHasta}
            min={fechaDesde}
            max={hoy}
            onChange={e => onFechaHasta(e.target.value)}
          />
        </label>
      </div>

      <div className="an-filters__categoria">
        {CATEGORIAS.map(c => (
          <button
            key={c.id}
            type="button"
            className={`filter-btn${categoria === c.id ? ' active' : ''}`}
            onClick={() => onCategoria(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default FiltersBar;
