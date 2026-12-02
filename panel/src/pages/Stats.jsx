import { Fragment, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authFetch, BASE_URL } from '../lib/api';
import { useBrand } from '../contexts/BrandContext';
import BotFace from '../components/ui/BotFace';
import Skeleton from '../components/ui/Skeleton';
import { useCountUp } from '../hooks/useCountUp';
import { useFirstLoad } from '../hooks/useFirstLoad';
import { avatarColor, initials } from '../lib/conversationView';
import { delta, stackedDays } from '../lib/statsView';
import styles from './Stats.module.css';
import CavaLista, { resumenOrigen } from '../components/cava/CavaLista';

const PERIODS = [
  { key: 'day',    label: 'Hoy' },
  { key: 'week',   label: '7 días' },
  { key: 'month',  label: '30 días' },
  { key: 'custom', label: 'Elegir fechas' },
];

const STATUS_META = {
  bot:          { label: 'Bot activo',        color: 'var(--brand)' },
  escalated:    { label: 'Escalado',          color: '#8b5cf6' },
  resolved:     { label: 'Resuelto',          color: 'var(--color-status-resolved)' },
  bot_archived: { label: 'Archivado por bot', color: '#94a3b8' },
};

const CHANNEL_META = {
  whatsapp:  { label: 'WhatsApp',  color: '#25d366' },
  instagram: { label: 'Instagram', color: '#dd2a7b' },
};

const LABEL_TONES = [
  { bg: 'var(--brand-soft)', fg: 'var(--brand-ink)' },
  { bg: '#fff4d6', fg: '#9a6a00' },
  { bg: '#ede9fe', fg: '#6d28d9' },
  { bg: '#fdecea', fg: '#c0392b' },
  { bg: '#f0f2f5', fg: '#54656f' },
];

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) : 0; }

function fmtMoney(n) {
  return '$' + Math.round(n ?? 0).toLocaleString('es-AR');
}

/** Minutos (pueden ser decimales) -> "8s", "14m", "1h 5m". */
function fmtMin(min) {
  if (min === null || min === undefined || Number.isNaN(min)) return '—';
  if (min < 1) return `${Math.round(min * 60)}s`;
  const total = Math.round(min);
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function fmtDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function fmtDateLong(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${WEEKDAYS[d.getDay()]} ${fmtDate(iso)}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isoDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Pasa de 0 a 1 un instante después de montar (para transiciones CSS de entrada). */
function useGrown(animate) {
  const [k, setK] = useState(animate ? 0 : 1);
  useEffect(() => {
    if (k === 1) return undefined;
    const t = setTimeout(() => setK(1), 40);
    return () => clearTimeout(t);
  }, [k]);
  return k;
}

/** Fundido corto cuando cambia `k` (cambio de período); no se dispara en el montaje. */
function Swap({ k, children }) {
  const prev = useRef(k);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (prev.current !== k) { prev.current = k; setTick(t => t + 1); }
  }, [k]);
  return <span key={tick} className={tick ? styles.swap : undefined}>{children}</span>;
}

function Num({ value, animate, suffix = '' }) {
  const v = useCountUp(Number(value) || 0, { animate });
  return <Swap k={value}>{v}{suffix}</Swap>;
}

function Delta({ d }) {
  if (!d) return <span className={`${styles.delta} ${styles.deltaNone}`}>—</span>;
  return <span className={`${styles.delta} ${d.good ? '' : styles.deltaBad}`}>{d.text}</span>;
}

export default function Stats() {
  const { botName } = useBrand();
  const [period, setPeriod] = useState('week');
  const [customFrom, setCustomFrom] = useState(isoDaysAgo(7));
  const [customTo, setCustomTo]     = useState(todayIso());
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true); // solo la carga inicial: cambiar de período no vuelve al esqueleto
  const [error, setError]   = useState(null);

  const firstLoad = useFirstLoad(loading);

  const qs = period === 'custom'
    ? `period=custom&from=${customFrom}&to=${customTo}`
    : `period=${period}`;

  useEffect(() => {
    if (period === 'custom' && (!customFrom || !customTo)) return undefined;

    let cancelled = false;
    setError(null);
    authFetch(BASE_URL + `/api/stats?${qs}`)
      .then(r => {
        if (!r.ok) throw new Error(`Error ${r.status} al cargar estadísticas`);
        return r.json();
      })
      .then(d => { if (!cancelled) setData(d); })
      // Sin datos viejos al lado del error: los números serían de otro período.
      .catch(err => { if (!cancelled) { setData(null); setError(err.message); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [period, customFrom, customTo]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`${styles.page} ${firstLoad ? 'is-entering' : ''}`}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Estadísticas</h1>
            <p className={styles.subtitle}>Rendimiento de {botName} y del equipo</p>
          </div>
          <div className={styles.headerControls}>
            {period === 'custom' && (
              <div className={styles.rangeInputs}>
                <input
                  type="date" className={styles.dateInput} value={customFrom}
                  max={customTo}
                  onChange={e => setCustomFrom(e.target.value)}
                />
                <span className={styles.rangeSep}>–</span>
                <input
                  type="date" className={styles.dateInput} value={customTo}
                  min={customFrom} max={todayIso()}
                  onChange={e => setCustomTo(e.target.value)}
                />
              </div>
            )}
            <div className={styles.chips} role="tablist" aria-label="Período">
              {PERIODS.map(p => (
                <button
                  key={p.key}
                  type="button"
                  role="tab"
                  aria-selected={period === p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`${styles.chip} ${period === p.key ? styles.chipOn : ''}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {error && <div className={styles.error}>{error}</div>}

        {loading ? (
          <StatsSkeleton />
        ) : !data ? null : (
          <StatsBody data={data} botName={botName} animate={firstLoad} qs={qs} />
        )}
      </div>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className={styles.body} aria-busy="true">
      <div className={styles.top}>
        <Skeleton h={190} radius={16} />
        <div className={styles.tiles}>
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} h={74} radius={12} />)}
        </div>
      </div>
      <div className={styles.row3}>
        <Skeleton h={220} radius={14} />
        <Skeleton h={220} radius={14} />
        <Skeleton h={220} radius={14} />
      </div>
    </div>
  );
}

function StatsBody({ data, botName, animate, qs }) {
  const prev = data.previous ?? {};
  const rate = data.botResolutionRate ?? 0;
  const total = data.total ?? 0;
  const hours = data.byBusinessHours ?? { inside: 0, outside: 0 };
  const waitSub = data.oldestAwaitingMin != null ? `la más vieja hace ${fmtMin(data.oldestAwaitingMin)}` : null;

  const tiles = [
    { key: 'conv',  label: 'Conversaciones',      value: total,                      d: delta(total, prev.total, { kind: 'pct', goodWhen: 'up' }), sub: 'tocadas en el período' },
    { key: 'new',   label: 'Nuevos contactos',    value: data.conversationsStarted,  d: delta(data.conversationsStarted, prev.conversationsStarted, { kind: 'pct', goodWhen: 'up' }), sub: 'iniciadas en el período' },
    { key: 'esc',   label: 'Derivadas al equipo', value: data.escalatedCount,        d: delta(data.escalatedCount, prev.escalatedCount, { kind: 'pct', goodWhen: 'down' }) },
    { key: 'urg',   label: 'Urgentes',            value: data.urgentCount,           d: null, sub: 'abiertas y marcadas urgentes', color: data.urgentCount > 0 ? 'var(--color-status-urgent)' : undefined },
    { key: 'first', label: '1ª respuesta (prom.)', text: fmtMin(data.avgFirstResponseMin), d: delta(data.avgFirstResponseMin, prev.avgFirstResponseMin, { kind: 'min', goodWhen: 'down' }), sub: data.avgFirstResponseMin == null ? 'Sin datos suficientes' : undefined },
    { key: 'res',   label: 'Resolución (prom.)',  text: fmtMin(data.avgResolutionMin), d: delta(data.avgResolutionMin, prev.avgResolutionMin, { kind: 'min', goodWhen: 'down' }), sub: data.avgResolutionMin == null ? 'Sin datos suficientes' : undefined },
    { key: 'wait',  label: 'Esperando ahora',     value: data.awaitingAgent,         d: undefined, sub: waitSub ?? 'ahora mismo, no acotado al período', color: data.awaitingAgent > 0 ? 'var(--color-status-urgent)' : undefined },
    { key: 'rate',  label: 'Tasa de derivación',  value: data.escalationRate, suffix: '%', d: delta(data.escalationRate, prev.escalationRate, { kind: 'abs', goodWhen: 'down' }), sub: 'del total de conversaciones' },
  ];

  return (
    <div className={styles.body}>
      <div className={styles.top}>
        <Hero data={data} botName={botName} rate={rate} animate={animate} />
        <div className={styles.tiles}>
          {tiles.map((t, i) => (
            <div key={t.key} className={`${styles.tile} anim-rise`} style={{ '--d': `${80 + i * 50}ms` }}>
              <small>{t.label}</small>
              <div className={styles.tileRow}>
                <strong style={t.color ? { color: t.color } : undefined}>
                  {t.text !== undefined ? <Swap k={t.text}>{t.text}</Swap> : <Num value={t.value ?? 0} animate={animate} suffix={t.suffix} />}
                </strong>
                {t.d !== undefined && <Delta d={t.d} />}
              </div>
              {t.sub && <span className={styles.tileSub}>{t.sub}</span>}
            </div>
          ))}
        </div>
      </div>

      <section className={`${styles.card} ${styles.statusCard} anim-rise`} style={{ '--d': '300ms' }}>
        <h2 className={styles.cardTitle}>Por estado</h2>
        <div className={styles.statusChips}>
          {Object.entries(data.byStatus ?? {}).map(([k, v]) => (
            <span key={k} className={styles.statusChip} title={`${pct(v, total)}% del total`}>
              <i style={{ background: STATUS_META[k]?.color ?? 'var(--brand)' }} />
              {STATUS_META[k]?.label ?? k}
              <b>{v}</b>
            </span>
          ))}
        </div>
      </section>

      <div className={styles.row2}>
        <DaysCard data={data} botName={botName} animate={animate} />
        <DayNight hours={hours} botName={botName} />
      </div>

      <div className={styles.row3}>
        <ChannelCard byChannel={data.byChannel ?? {}} total={total} animate={animate} />
        <AreaCard byArea={data.byArea ?? []} total={total} />
        <AgentCard byAgent={data.byAgent ?? []} total={total} botName={botName} />
      </div>

      {data.atencion && <TeamCard atencion={data.atencion} />}

      {data.byReason?.length > 0 && <ReasonStats key={`why-${qs}`} byReason={data.byReason} botName={botName} />}

      {data.labelCounts?.length > 0 && (
        <LabelStats key={qs} labels={data.labelCounts} total={total} periodQs={qs} />
      )}

      <BotReservasStats key={`res-${qs}`} periodQs={qs} botName={botName} />

      <CavaMensual />
    </div>
  );
}

const MESES_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
function fmtMes(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MESES_ES[m - 1]} ${y}`;
}

// La Cava mes a mes: las que se hicieron (fecha del evento ya pasada) contra
// las que se reservaron en el mes. No depende del período elegido arriba.
function CavaMensual() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [abierto, setAbierto] = useState(null); // { mes, tipo }
  const ver = (mes, tipo) => setAbierto(a => (a?.mes === mes && a?.tipo === tipo ? null : { mes, tipo }));

  useEffect(() => {
    authFetch(BASE_URL + '/api/stats/cava-mensual')
      .then(r => { if (!r.ok) throw new Error(`Error ${r.status}`); return r.json(); })
      .then(setData)
      .catch(err => setError(err.message));
  }, []);

  if (error) {
    return (
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>La Cava mes a mes</h2>
        <p className={styles.empty}>No se pudo cargar ({error}).</p>
      </section>
    );
  }
  if (!data) return null;

  const filas = [...data.meses].reverse(); // lo más nuevo arriba
  const max = Math.max(1, ...data.meses.map(m => m.realizadas + m.agendadas));

  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '760ms' }}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>La Cava mes a mes</h2>
        <small>últimos 12 meses y próximos 3 · no depende del período de arriba</small>
      </div>
      <p className={styles.labelHint}>
        <b>Se hicieron</b>: cavas cuya fecha ya pasó, contadas en el mes del evento. <b>Agendadas</b>: las que todavía no llegaron.
        {' '}<b>Reservas nuevas</b>: las que se cargaron ese mes, sea para la fecha que sea (por eso no coincide con las que se hicieron).
        {' '}Tocá cualquier número para ver el detalle: quién, cuántos, por dónde reservó y su chat.
      </p>
      <div className={styles.tiles}>
        <div className={`${styles.tile} ${styles.tileFlat}`}>
          <small>Cavas que se hicieron (12 meses)</small>
          <div className={styles.tileRow}><strong>{data.totales.realizadas}</strong></div>
          <span className={styles.tileSub}>{data.totales.personas} personas</span>
        </div>
        <div className={`${styles.tile} ${styles.tileFlat}`}>
          <small>Reservas nuevas cargadas (12 meses)</small>
          <div className={styles.tileRow}><strong>{data.totales.reservadas}</strong></div>
        </div>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr><th>Mes</th><th></th><th>Se hicieron</th><th>Personas</th><th>Facturado*</th><th>Agendadas</th><th>Reservas nuevas</th></tr>
          </thead>
          <tbody>
            {filas.map(m => (<Fragment key={m.mes}>
              <tr className={m.actual ? styles.cavaActual : undefined}>
                <td>{fmtMes(m.mes)}{m.actual ? ' (este mes)' : ''}</td>
                <td className={styles.cavaBarCell}>
                  <span className={styles.cavaBar} style={{ width: `${(m.realizadas / max) * 100}%` }} title={`${m.realizadas} realizadas`} />
                  <span className={`${styles.cavaBar} ${styles.cavaBarFut}`} style={{ width: `${(m.agendadas / max) * 100}%` }} title={`${m.agendadas} agendadas`} />
                </td>
                <td>{m.futuro ? '—' : <NumCava n={m.realizadas} on={abierto?.mes === m.mes && abierto.tipo === 'realizadas'} onClick={() => ver(m.mes, 'realizadas')} bold />}</td>
                <td>{m.futuro ? '—' : m.personas}</td>
                <td>{m.conImporte ? fmtMoney(m.importe) : '—'}{m.conImporte && m.conImporte < m.realizadas ? ` (${m.conImporte} de ${m.realizadas})` : ''}</td>
                <td>{m.agendadas ? <NumCava n={m.agendadas} on={abierto?.mes === m.mes && abierto.tipo === 'agendadas'} onClick={() => ver(m.mes, 'agendadas')} /> : '—'}</td>
                <td><NumCava n={m.reservadas} on={abierto?.mes === m.mes && abierto.tipo === 'reservadas'} onClick={() => ver(m.mes, 'reservadas')} /></td>
              </tr>
              {abierto?.mes === m.mes && (
                <tr className={styles.cavaDetRow}><td colSpan={7}><CavaDetalle mes={m.mes} tipo={abierto.tipo} onClose={() => setAbierto(null)} /></td></tr>
              )}
            </Fragment>))}
          </tbody>
        </table>
      </div>
      <p className={styles.labelConvsMsg}>* Suma solo las reservas que tienen el precio guardado; cuando faltan, se aclara cuántas de las realizadas entran en el monto.</p>
    </section>
  );
}

function NumCava({ n, on, onClick, bold }) {
  if (!n) return <span>{n}</span>;
  return (
    <button type="button" className={`${styles.cavaNum} ${on ? styles.cavaNumOn : ''}`} onClick={onClick} aria-expanded={on} title="Ver detalle">
      {bold ? <b>{n}</b> : n}
    </button>
  );
}

const TITULO_DET = { realizadas: 'Cavas que se hicieron en', agendadas: 'Cavas agendadas para', reservadas: 'Reservas nuevas cargadas en' };

// Detalle de un mes de La Cava: quién, cuántos, por dónde reservó y su chat.
function CavaDetalle({ mes, tipo, onClose }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    setLista(null); setError(null);
    authFetch(BASE_URL + `/api/stats/cava-mensual/${mes}?tipo=${tipo}`)
      .then(r => { if (!r.ok) throw new Error(`Error ${r.status}`); return r.json(); })
      .then(d => setLista(d.reservas))
      .catch(err => setError(err.message));
  }, [mes, tipo]);
  const r = lista ? resumenOrigen(lista) : null;
  return (
    <div className={styles.cavaDet}>
      <div className={styles.cavaDetHead}>
        <strong>{TITULO_DET[tipo]} {fmtMes(mes).toLowerCase()}</strong>
        {r && <small>{r.total} · {r.personas} personas · reservaron por la web {r.web} · por el bot {r.bot} · {r.conChat} hablaron con el bot</small>}
        <button type="button" className={styles.cavaDetClose} onClick={onClose} aria-label="Cerrar detalle">×</button>
      </div>
      {error && <p className={styles.empty}>No se pudo cargar ({error}).</p>}
      {!lista && !error && <p className={styles.empty}>Cargando…</p>}
      {lista && <CavaLista lista={lista} mostrarCarga={tipo === 'reservadas'} />}
    </div>
  );
}

const RING_R = 40;
const RING_C = 2 * Math.PI * RING_R;

function Hero({ data, botName, rate, animate }) {
  const k = useGrown(animate);
  const resolved = data.resolved ?? 0;
  return (
    <div className={`${styles.hero} anim-rise`}>
      <div className={styles.heroFrom}><BotFace size={22} tone="light" />Resolvió {botName} solo</div>
      <div className={styles.ringWrap}>
        <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
          <circle cx="48" cy="48" r={RING_R} fill="none" stroke="#ffffff22" strokeWidth="10" />
          <circle
            className={styles.ring}
            cx="48" cy="48" r={RING_R} fill="none" style={{ stroke: 'color-mix(in srgb, var(--brand) 45%, white)' }} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - (Math.min(rate, 100) / 100) * k)}
            transform="rotate(-90 48 48)"
          />
        </svg>
        <div>
          <div className={styles.heroPct}><Num value={rate} animate={animate} suffix="%" /></div>
          <p className={styles.heroText}>
            {resolved > 0
              ? <>{data.resolvedByBot} de {resolved} conversaciones resueltas<br />sin que intervenga nadie</>
              : 'Sin conversaciones resueltas en el período'}
          </p>
        </div>
      </div>
      <div className={styles.heroSplit}>
        <span style={{ '--c': 'color-mix(in srgb, var(--brand) 45%, white)' }}>{botName} {data.resolvedByBot}</span>
        <span style={{ '--c': '#ffffff66' }}>Equipo {data.resolvedByAgent}</span>
      </div>
    </div>
  );
}

function barLabel(dateStr, idx, count, fallback) {
  if (count <= 7) return fallback;
  const step = Math.ceil(count / 8);
  return (idx % step === 0 || idx === count - 1) ? fmtDate(dateStr) : '';
}

const CHART_H = 110;

function DaysCard({ data, botName, animate }) {
  const trend = data.dailyTrend ?? [];
  const days = stackedDays(trend);
  const max = Math.max(...days.map(d => d.bot + d.team), 1);
  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '350ms' }}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Conversaciones por día</h2>
        <small>{botName} vs equipo{data.from && data.to ? ` · ${fmtDate(data.from)} – ${fmtDate(data.to)}` : ''}</small>
      </div>
      <div className={styles.chart} style={{ height: CHART_H + 20 }}>
        {days.map((d, i) => {
          const sum = d.bot + d.team;
          return (
            <div key={trend[i].date} className={styles.col} title={`${fmtDateLong(trend[i].date)}: ${d.bot} ${botName}, ${d.team} equipo`}>
              <span className={styles.colNum}>{sum > 0 ? sum : ''}</span>
              <div className={styles.stackWrap} style={{ height: CHART_H }}>
                <div
                  className={`${styles.stack} ${animate ? 'anim-grow-y' : ''}`}
                  style={{ height: `${(sum / max) * 100}%`, '--d': `${500 + Math.min(i * 25, 400)}ms` }}
                >
                  {d.team > 0 && <i className={styles.segTeam} style={{ flex: d.team }} />}
                  {d.bot > 0 && <i className={styles.segBot} style={{ flex: d.bot }} />}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className={styles.days}>
        {days.map((d, i) => (
          <span key={trend[i].date}>{barLabel(trend[i].date, i, days.length, d.label)}</span>
        ))}
      </div>
      <div className={styles.legend}>
        <span style={{ '--c': 'var(--brand)' }}>Resolvió {botName}</span>
        <span style={{ '--c': 'var(--brand-soft)' }}>Atendió el equipo</span>
      </div>
      <details className={styles.details}>
        <summary>Ver detalle por día</summary>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Día</th>
                <th>Nuevas</th>
                <th>Resueltas por bot</th>
                <th>Derivadas</th>
                <th>Resueltas por agente</th>
              </tr>
            </thead>
            <tbody>
              {trend.map(d => (
                <tr key={d.date}>
                  <td>{fmtDateLong(d.date)}</td>
                  <td>{d.started}</td>
                  <td>{d.resolvedByBot}</td>
                  <td>{d.escalated}</td>
                  <td>{d.resolvedByAgent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function DayNight({ hours, botName }) {
  const inside = hours.inside ?? 0;
  const outside = hours.outside ?? 0;
  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '420ms' }}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Día vs noche</h2>
        <small>según el horario de atención</small>
      </div>
      <div className={styles.dn}>
        <div className={styles.day}>
          <span className={styles.sun} />
          <strong><Swap k={inside}>{inside}</Swap></strong>
          <small>en horario de atención</small>
        </div>
        <div className={styles.night}>
          <span className={styles.moon} />
          <span className={styles.star} style={{ left: 14, top: 16 }} />
          <span className={styles.star} style={{ left: 40, top: 30, animationDelay: '.8s' }} />
          <span className={styles.star} style={{ left: 24, top: 46, animationDelay: '1.4s' }} />
          <strong><Swap k={outside}>{outside}</Swap></strong>
          <small>fuera de horario: las cubrió {botName}</small>
        </div>
      </div>
    </section>
  );
}

const DONUT_R = 34;
const DONUT_C = 2 * Math.PI * DONUT_R;

function ChannelCard({ byChannel, total, animate }) {
  const k = useGrown(animate);
  const entries = Object.entries(byChannel).map(([key, v]) => ({
    key, value: v,
    label: CHANNEL_META[key]?.label ?? key,
    color: CHANNEL_META[key]?.color ?? 'var(--brand)',
  }));
  const sum = entries.reduce((s, e) => s + e.value, 0);
  let acc = 0;
  const segs = entries.map(e => {
    const len = sum > 0 ? (e.value / sum) * DONUT_C : 0;
    const seg = { ...e, len, start: acc };
    acc += len;
    return seg;
  });
  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '470ms' }}>
      <div className={styles.cardHead}><h2 className={styles.cardTitle}>Por canal</h2></div>
      <div className={styles.donut}>
        <svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true">
          <circle cx="46" cy="46" r={DONUT_R} fill="none" stroke="var(--color-surface-alt)" strokeWidth="14" />
          <g transform="rotate(-90 46 46)">
            {segs.filter(s => s.len > 0).map(s => (
              <circle
                key={s.key} className={styles.seg}
                cx="46" cy="46" r={DONUT_R} fill="none" stroke={s.color} strokeWidth="14"
                strokeDasharray={`${Math.max(s.len * k - 1.5, 0)} ${DONUT_C}`} strokeDashoffset={-s.start}
              />
            ))}
          </g>
        </svg>
        <div className={styles.donutLegend}>
          {entries.length === 0 && <span className={styles.empty}>Sin conversaciones</span>}
          {entries.map(e => (
            <div key={e.key} className={styles.donutRow}>
              <i style={{ background: e.color }} />
              <span>{e.label}</span>
              <b>{e.value}</b>
              <small>{pct(e.value, sum || total)}%</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function AreaCard({ byArea, total }) {
  const max = Math.max(...byArea.map(a => a.handled), 1);
  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '520ms' }}>
      <div className={styles.cardHead}><h2 className={styles.cardTitle}>Por área</h2><small>derivadas</small></div>
      {byArea.length === 0 ? (
        <p className={styles.empty}>Sin derivaciones en el período</p>
      ) : byArea.map((a, i) => (
        <div key={a.id} className={styles.hb}>
          <div className={styles.hbName}>
            <span>{a.name}</span>
            <small>
              {a.handled} conv · {a.resolved} res.
              {a.avgFirstResponseMin != null && ` · ⏱ ${fmtMin(a.avgFirstResponseMin)}`} · {pct(a.handled, total)}%
            </small>
          </div>
          <div className={styles.hbTrack}>
            <i
              className={`${styles.hbFill} anim-grow-x`}
              style={{
                width: `${(a.handled / max) * 100}%`,
                background: `color-mix(in srgb, var(--brand) ${Math.max(100 - i * 22, 28)}%, white)`,
                '--d': `${700 + Math.min(i * 60, 300)}ms`,
              }}
            />
          </div>
          <b>{a.handled}</b>
        </div>
      ))}
    </section>
  );
}

function AgentCard({ byAgent, total, botName }) {
  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '570ms' }}>
      <div className={styles.cardHead}><h2 className={styles.cardTitle}>Por agente</h2><small>resueltas</small></div>
      {byAgent.length === 0 && <p className={styles.empty}>Sin actividad en el período</p>}
      {byAgent.map(a => {
        const isBot = a.id === 'bot';
        const name = isBot ? botName : a.name;
        return (
          <div key={a.id} className={styles.ag}>
            {isBot ? <BotFace size={30} /> : (
              <span className={styles.av} style={{ background: avatarColor(a.id || a.name) }}>{initials(a.name)}</span>
            )}
            <div className={styles.agBody}>
              <b>{name}</b>
              <small>{a.handled} conv · {a.messages ?? 0} msj · {pct(a.handled, total)}% del total</small>
            </div>
            <strong><Swap k={a.resolved}>{a.resolved}</Swap></strong>
          </div>
        );
      })}
    </section>
  );
}

// Atención del equipo: mensajes que le entran a cada agente y cuánto tarda en
// contestarlos (mediana y % rápido; el promedio lo infla lo que entra de noche).
function TeamCard({ atencion }) {
  const agentes = atencion.agentes ?? [];
  const prev = new Map((atencion.agentesPrev ?? []).map(a => [a.id, a]));
  const esperando = atencion.esperando ?? [];
  const pctTxt = (v) => (v == null ? '—' : v + '%');
  const vs = (a) => {
    const p = prev.get(a.id);
    if (!p || !p.recibidos) return null;
    const d = Math.round(((a.recibidos - p.recibidos) / p.recibidos) * 100);
    return <small className={styles.teamVs}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {Math.abs(d)}% vs. período anterior</small>;
  };
  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '600ms' }}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Atención del equipo</h2>
        <small>chats que le tocaron a cada una y si los contestó; abajo, cuánto tarda</small>
      </div>
      <ACargo atencion={atencion} />
      <p className={styles.teamSub}>Respuestas y tiempos (mensajes de clientes que contestó cada uno, desde el primer mensaje sin respuesta)</p>
      {agentes.length === 0 ? <p className={styles.empty}>Ningún agente respondió en el período</p> : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Agente</th><th className={styles.num}>Recibidos</th><th className={styles.num}>Enviados</th><th className={styles.num}>Chats</th>
                <th className={styles.num} title="La mitad de las respuestas tardó menos que esto">Tarda (mediana)</th>
                <th className={styles.num}>En ≤5 min</th><th className={styles.num}>En ≤30 min</th>
                <th className={styles.num} title="Mediana cuando el cliente escribió con el local abierto (horario de Config) · cantidad de respuestas">Local abierto</th>
                <th className={styles.num} title="Mediana cuando el cliente escribió con el local cerrado · cantidad de respuestas">Local cerrado</th>
              </tr>
            </thead>
            <tbody>
              {agentes.map(a => (
                <tr key={a.id}>
                  <td>
                    <span className={styles.teamName}>
                      <span className={styles.av} style={{ background: avatarColor(a.id || a.name) }}>{initials(a.name)}</span>
                      <span><b>{a.name}</b>{vs(a)}</span>
                    </span>
                  </td>
                  <td className={styles.num}>{a.enviados ? <b>{a.recibidos}</b> : <b className={styles.teamMal}>No respondió</b>}</td>
                  <td className={styles.num}>{a.enviados}</td>
                  <td className={styles.num}>{a.chats}</td>
                  <td className={styles.num}><b>{fmtMin(a.medianaMin)}</b></td>
                  <td className={styles.num}>{pctTxt(a.en5)}</td>
                  <td className={styles.num}>{pctTxt(a.en30)}</td>
                  <td className={styles.num}>{fmtMin(a.medianaHorarioMin)}<small className={styles.teamN}> · {a.respuestasHorario}</small></td>
                  <td className={styles.num}>{fmtMin(a.medianaFueraMin)}<small className={styles.teamN}> · {a.respuestasFuera}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.teamWait}>
        <b>Esperando respuesta ahora</b>
        {esperando.every(c => !c.mensajes) ? <span className={styles.empty}> · nada pendiente de la última semana 🎉</span> : esperando.filter(c => c.mensajes).map(c => (
          <span key={c.id} className={styles.teamChip}>
            {c.name}{c.esArea ? ' (área)' : ''}: <b>{c.mensajes}</b> msj en {c.chats} {c.chats === 1 ? 'chat' : 'chats'} · el más viejo hace {fmtMin(c.masViejaMin)}
          </span>
        ))}
        {esperando.some(c => c.viejos) && (
          <small className={styles.teamN} title="Derivados hace más de 7 días con el último mensaje del cliente sin contestar: conviene cerrarlos">
            + {esperando.reduce((a, c) => a + c.viejos, 0)} chats de hace más de 7 días sin cerrar ({esperando.filter(c => c.viejos).map(c => `${c.name.trim()} ${c.viejos}`).join(', ')})
          </small>
        )}
      </div>
    </section>
  );
}

/** Por persona del equipo: chats que le tocaron (asignados hoy) y cuántos quedaron sin respuesta. */
function ACargo({ atencion }) {
  const filas = atencion.aCargo ?? [];
  const equipo = atencion.equipo ?? [];
  if (!equipo.length && !filas.length) return null;
  const de = (k) => filas.find(f => f.id === k);
  const vacio = { chats: 0, contestados: 0, sinRespuesta: 0, cerradosSinResp: 0, mensajesSinResp: 0, masViejaMin: 0 };
  const estado = (f) => (!f.sinRespuesta ? 'ok' : f.sinRespuesta / Math.max(1, f.chats) >= 0.2 || f.masViejaMin > 24 * 60 ? 'mal' : 'medio');
  const otros = filas.filter(f => !equipo.some(e => e.email === f.id) && !equipo.some(e => e.areaIds.includes(f.id)) && f.sinRespuesta);
  return (
    <div className={styles.cargoGrid}>
      {equipo.map(e => {
        const f = de(e.email) ?? vacio;
        const est = estado(f);
        const pct = (n) => (f.chats ? (n / f.chats) * 100 : 0);
        const areasDe = e.areaIds.map(id => de(id)).filter(Boolean);
        return (
          <div key={e.id} className={`${styles.cargo} ${styles['cargo_' + est]}`}>
            <div className={styles.cargoHead}>
              <span className={styles.av} style={{ background: avatarColor(e.id || e.name) }}>{initials(e.name)}</span>
              <b>{e.name}</b>
              <span className={styles.cargoSem}>{est === 'ok' ? '✓ Al día' : `⚠ ${f.sinRespuesta} sin contestar`}</span>
            </div>
            {f.chats ? (
              <>
                <p className={styles.cargoTxt}>
                  Le tocaron <b>{f.chats}</b> {f.chats === 1 ? 'chat' : 'chats'} · contestó <b>{f.contestados}</b>
                  {f.sinRespuesta > 0 && <> · <b className={styles.teamMal}>{f.sinRespuesta} sin respuesta</b> ({f.mensajesSinResp} msj, el más viejo hace {fmtMin(f.masViejaMin)})</>}
                  {f.cerradosSinResp > 0 && <> · {f.cerradosSinResp} cerrados sin contestar</>}
                </p>
                <div className={styles.cargoBar} aria-hidden="true">
                  <i className={styles.cargoOk} style={{ width: pct(f.contestados) + '%' }} />
                  <i className={styles.cargoMal} style={{ width: pct(f.sinRespuesta) + '%' }} />
                  <i className={styles.cargoGris} style={{ width: pct(f.cerradosSinResp) + '%' }} />
                </div>
              </>
            ) : <p className={styles.cargoTxt}>No tiene chats asignados a su nombre en el período.</p>}
            {areasDe.map(a => (
              <p key={a.id} className={styles.cargoArea}>
                Área {a.name} (compartida): {a.chats} chats · {a.sinRespuesta ? <b className={styles.teamMal}>{a.sinRespuesta} sin respuesta</b> : 'todo contestado'}
                {a.sinRespuesta > 0 && <> · el más viejo hace {fmtMin(a.masViejaMin)}</>}
              </p>
            ))}
          </div>
        );
      })}
      {otros.length > 0 && (
        <p className={styles.cargoOtros}>
          También sin respuesta: {otros.map(f => `${f.name}${f.esArea ? ' (área)' : ''} ${f.sinRespuesta}`).join(' · ')}
        </p>
      )}
      <small className={styles.teamN}>Cuenta los chats derivados donde el cliente escribió en el período, según a quién están asignados hoy. Contestado = una persona respondió todo lo del cliente.</small>
    </div>
  );
}

const LABELS_COLLAPSED = 10;

function normalize(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function fmtActivity(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function LabelStats({ labels, total, periodQs }) {
  const navigate = useNavigate();
  const [query, setQuery]       = useState('');
  const [showAll, setShowAll]   = useState(false);
  const [openLabel, setOpenLabel] = useState(null);
  const [convs, setConvs]       = useState(null); // null = cargando
  const [convsError, setConvsError] = useState(null);

  function toggleLabel(name) {
    if (openLabel === name) { setOpenLabel(null); return; }
    setOpenLabel(name);
    setConvs(null);
    setConvsError(null);
    authFetch(BASE_URL + `/api/stats/labels/conversations?${periodQs}&label=${encodeURIComponent(name)}`)
      .then(r => {
        if (!r.ok) throw new Error(`Error ${r.status} al cargar conversaciones`);
        return r.json();
      })
      .then(d => setConvs(d.conversations))
      .catch(err => setConvsError(err.message));
  }

  const q = normalize(query.trim());
  const matches = q ? labels.filter(l => normalize(l.name).includes(q)) : labels;
  const visible = q || showAll ? matches : matches.slice(0, LABELS_COLLAPSED);
  const max = labels[0].count;
  const min = labels[labels.length - 1].count;
  const fontSize = (c) => (max === min ? 13 : 11.5 + ((c - min) / (max - min)) * 3.5);

  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '620ms' }}>
      <div className={styles.labelHeader}>
        <h2 className={styles.cardTitle}>Etiquetas</h2>
        <input
          type="search"
          className={styles.labelSearch}
          placeholder={`Buscar entre ${labels.length} etiquetas…`}
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>
      <p className={styles.labelHint}>
        Conversaciones con actividad en el período. Tocá una etiqueta para ver sus conversaciones.
      </p>

      {visible.length === 0 ? (
        <p className={styles.empty}>Ninguna etiqueta coincide con "{query}" en este período.</p>
      ) : (
        <div className={styles.tags}>
          {visible.map((l, i) => {
            const tone = LABEL_TONES[i % LABEL_TONES.length];
            const isOpen = openLabel === l.name;
            return (
              <button
                key={l.name}
                type="button"
                className={`${styles.tag} ${isOpen ? styles.tagOpen : ''} anim-pop`}
                style={{ background: tone.bg, color: tone.fg, fontSize: `${fontSize(l.count).toFixed(1)}px`, '--d': `${760 + Math.min(i * 50, 400)}ms` }}
                onClick={() => toggleLabel(l.name)}
                aria-expanded={isOpen}
                title={`${pct(l.count, total)}% del total`}
              >
                {l.name} <b>{l.count}</b>
              </button>
            );
          })}
        </div>
      )}

      {openLabel && (
        <div className={styles.labelPanel}>
          <p className={styles.labelPanelTitle}>{openLabel}</p>
          {convsError && <p className={styles.labelConvsMsg}>{convsError}</p>}
          {!convsError && !convs && <p className={styles.labelConvsMsg}>Cargando conversaciones…</p>}
          {convs && (
            <ul className={styles.labelConvs}>
              {convs.map(c => (
                <li key={c.id} className={styles.labelConv}>
                  <span className={styles.labelConvName}>{c.contactName || c.id}</span>
                  <span className={styles.labelConvMeta}>{c.contactName ? c.id : ''}</span>
                  <span className={styles.labelConvMeta}>{CHANNEL_META[c.channel]?.label ?? c.channel}</span>
                  <span className={styles.labelConvMeta}>{STATUS_META[c.status]?.label ?? c.status}</span>
                  <span className={styles.labelConvMeta}>{fmtActivity(c.lastActivityAt)}</span>
                  <button
                    type="button"
                    className={styles.labelConvOpen}
                    onClick={() => navigate(`/conversations?open=${encodeURIComponent(c.id)}`)}
                  >
                    Abrir
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!q && matches.length > LABELS_COLLAPSED && (
        <button type="button" className={styles.labelMore} onClick={() => setShowAll(v => !v)}>
          {showAll ? 'Ver menos' : `Ver todas (${matches.length})`}
        </button>
      )}
    </section>
  );
}

// Por qué se derivaron las charlas del período: lo que el bot no pudo
// resolver (con el motivo que eligió al derivar) separado de lo que el equipo
// tomó o arrancó por su cuenta. Tocá un motivo para ver las charlas.
function ReasonStats({ byReason, botName }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(null);
  const groups = [
    { key: 'bot',  title: `Derivó ${botName}`, hint: 'no lo pudo resolver solo', items: byReason.filter(r => !r.team && r.reason !== 'sin_dato') },
    { key: 'team', title: 'Lo tomó el equipo', hint: 'plantillas, mensajes o tomas manuales', items: byReason.filter(r => r.team) },
    { key: 'old',  title: 'Sin motivo', hint: 'derivadas antes de que se empezara a registrar', items: byReason.filter(r => r.reason === 'sin_dato') },
  ].filter(g => g.items.length);
  const max = Math.max(...byReason.map(r => r.count), 1);

  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '600ms' }}>
      <div className={styles.cardHead}><h2 className={styles.cardTitle}>Motivos de derivación</h2><small>derivadas en el período</small></div>
      <p className={styles.labelHint}>Tocá un motivo para ver las conversaciones y el detalle que anotó {botName}.</p>
      {groups.map(g => (
        <div key={g.key} className={styles.reasonGroup}>
          <p className={styles.reasonGroupTitle}>
            {g.title} <small>· {g.items.reduce((s, r) => s + r.count, 0)} · {g.hint}</small>
          </p>
          {g.items.map((r, i) => {
            const isOpen = open === r.reason;
            return (
              <div key={r.reason}>
                <button
                  type="button"
                  className={`${styles.hb} ${styles.reasonRow} ${isOpen ? styles.reasonRowOpen : ''}`}
                  onClick={() => setOpen(isOpen ? null : r.reason)}
                  aria-expanded={isOpen}
                >
                  <div className={styles.hbName}><span>{r.label}</span></div>
                  <div className={styles.hbTrack}>
                    <i
                      className={`${styles.hbFill} anim-grow-x`}
                      style={{
                        width: `${(r.count / max) * 100}%`,
                        background: g.key === 'bot'
                          ? `color-mix(in srgb, var(--brand) ${Math.max(100 - i * 14, 35)}%, white)`
                          : 'color-mix(in srgb, var(--mute) 55%, white)',
                        '--d': `${680 + Math.min(i * 50, 300)}ms`,
                      }}
                    />
                  </div>
                  <b>{r.count}</b>
                </button>
                {isOpen && (
                  <ul className={`${styles.labelConvs} ${styles.reasonConvs}`}>
                    {r.examples.map((c, j) => (
                      <li key={`${c.id}-${j}`} className={styles.labelConv}>
                        <span className={styles.labelConvName}>{c.name || c.id}</span>
                        <span className={styles.labelConvMeta}>{c.detail || '—'}</span>
                        <span className={styles.labelConvMeta}>{fmtActivity(c.at)}</span>
                        {c.id && (
                          <button type="button" className={styles.labelConvOpen}
                            onClick={() => navigate(`/conversations?open=${encodeURIComponent(c.id)}`)}>
                            Abrir
                          </button>
                        )}
                      </li>
                    ))}
                    {r.count > r.examples.length && <li className={styles.labelConvsMsg}>…y {r.count - r.examples.length} más</li>}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}

const RESERVA_TIPO = {
  mesa:     'Mesa',
  evento:   'Evento',
  takeaway: 'Take away',
};

// Reservas de mesa / eventos y pedidos de take away que tomó el bot en el
// período, y qué parte del total representan contra lo que entró por la web.
function BotReservasStats({ periodQs, botName }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    authFetch(BASE_URL + `/api/stats/reservas?${periodQs}`)
      .then(r => { if (!r.ok) throw new Error(`Error ${r.status}`); return r.json(); })
      .then(setData)
      .catch(err => setError(err.message));
  }, [periodQs]);

  if (error) {
    return (
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Reservas y take away del bot</h2>
        <p className={styles.empty}>No se pudieron cargar ({error}).</p>
      </section>
    );
  }
  if (!data) return null;

  const { mesas, takeaway } = data;
  const tiles = [
    { key: 'mesas',   label: 'Reservas de mesa', text: mesas.bot, sub: mesas.bot ? `${mesas.personasBot} personas${mesas.eventosBot ? ` · ${mesas.eventosBot} a eventos` : ''}` : 'ninguna en el período' },
    { key: 'mesasPct', label: 'Del total de reservas', text: `${mesas.sharePct}%`, sub: `${mesas.bot} por WhatsApp · ${mesas.web} por la web` },
    { key: 'tw',      label: 'Pedidos de take away', text: takeaway.bot, sub: takeaway.bot ? `${fmtMoney(takeaway.totalBot)} en pedidos` : 'ninguno en el período' },
    { key: 'twPct',   label: 'Del total de take away', text: `${takeaway.sharePct}%`, sub: `${takeaway.bot} por WhatsApp · ${takeaway.web} por la web` },
  ];
  const shown = showAll ? data.recientes : data.recientes.slice(0, 10);

  return (
    <section className={`${styles.card} anim-rise`} style={{ '--d': '700ms' }}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Reservas y take away del bot</h2>
      </div>
      <p className={styles.labelHint}>
        Lo que {botName} cargó solo por WhatsApp en el período (sin contar canceladas), comparado con lo que entró por la web. La Cava se sigue reservando por la web.
      </p>
      <div className={styles.tiles}>
        {tiles.map(t => (
          <div key={t.key} className={`${styles.tile} ${styles.tileFlat}`}>
            <small>{t.label}</small>
            <div className={styles.tileRow}>
              <strong>{t.text}</strong>
            </div>
            {t.sub && <span className={styles.tileSub}>{t.sub}</span>}
          </div>
        ))}
      </div>
      {data.recientes.length === 0 ? (
        <p className={styles.empty}>El bot no tomó reservas ni pedidos en este período.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Cargada</th><th>Tipo</th><th>Cliente</th><th>Detalle</th><th>Total</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {shown.map(r => (
                <tr
                  key={`${r.tipo}-${r.id}`}
                  className={r.contactId ? styles.rowLink : undefined}
                  onClick={r.contactId ? () => navigate(`/conversations?open=${encodeURIComponent(r.contactId)}`) : undefined}
                >
                  <td>{fmtActivity(r.createdAt)}</td>
                  <td>{RESERVA_TIPO[r.tipo] ?? r.tipo}</td>
                  <td>{r.nombre || r.contactId || '—'}</td>
                  <td>{r.detalle || '—'}</td>
                  <td>{r.total != null ? fmtMoney(r.total) : '—'}</td>
                  <td>{r.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.recientes.length > 10 && (
            <button type="button" className={styles.labelMore} onClick={() => setShowAll(v => !v)}>
              {showAll ? 'Ver menos' : `Ver las ${data.recientes.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
