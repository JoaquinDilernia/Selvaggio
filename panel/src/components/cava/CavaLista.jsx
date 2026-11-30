import { useNavigate } from 'react-router-dom';
import './CavaLista.css';

// Tabla de reservas de La Cava: quién, cuántos, total, por dónde reservó y su
// chat con el bot. La usan Estadísticas (mes a mes) y Gestión → Analytics.

const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const fecha = (iso) => {
  if (!iso) return '—';
  const f = iso.slice(0, 10);
  const [, m, d] = f.split('-');
  return `${DIAS[new Date(`${f}T12:00:00Z`).getUTCDay()]} ${Number(d)}/${Number(m)}`;
};

export function resumenOrigen(lista) {
  const bot = lista.filter(r => r.origen === 'bot').length;
  return {
    total: lista.length,
    personas: lista.reduce((s, r) => s + (r.personas || 0), 0),
    web: lista.length - bot,
    bot,
    conChat: lista.filter(r => r.chatId).length,
  };
}

export default function CavaLista({ lista, mostrarCarga = false }) {
  const navigate = useNavigate();
  if (!lista.length) return <p className="cl-vacio">No hay cavas.</p>;
  return (
    <div className="cl-wrap">
      <table className="cl-tabla">
        <thead>
          <tr>
            <th>Fecha</th><th>Nombre</th><th className="cl-num">Personas</th><th className="cl-num">Total</th>
            <th>Reservó por</th>{mostrarCarga && <th>Cargada</th>}<th>Chat</th><th>Seña</th>
          </tr>
        </thead>
        <tbody>
          {lista.map(r => (
            <tr key={r.id}>
              <td className="cl-nowrap">{fecha(r.fecha)}{r.horario ? <small className="cl-sub">{r.horario}</small> : null}</td>
              <td>{r.nombre || '—'}{r.comentarios ? <small className="cl-sub">{r.comentarios}</small> : null}</td>
              <td className="cl-num">{r.personas || '—'}</td>
              <td className="cl-num cl-nowrap">{r.importe ? pesos.format(r.importe) : '—'}</td>
              <td><span className={`cl-origen${r.origen === 'bot' ? ' cl-origen--bot' : ''}`}>{r.origen === 'bot' ? 'Bot (WhatsApp)' : 'Web'}</span></td>
              {mostrarCarga && <td className="cl-nowrap">{fecha(r.cargada)}</td>}
              <td>
                {r.chatId
                  ? <button type="button" className="cl-link" onClick={() => navigate(`/conversations?contact=${encodeURIComponent(r.chatId)}`)}>Ver chat</button>
                  : <span className="cl-sin">sin chat</span>}
              </td>
              <td>{r.comprobanteUrl ? <a className="cl-link" href={r.comprobanteUrl} target="_blank" rel="noreferrer">Comprobante</a> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
