import { useEffect, useState } from 'react';
import { pesos } from '../api.js';
import { useTextos } from '../textos.js';
import { agruparEventos, partesFecha, fechaLarga, rangoHora } from './fechas.js';
import '../styles/eventos.css';
import * as medir from '../tracking.js';

// Sección "Eventos" (10/12, pedido de Sofi): la agenda del admin como tarjetas con
// el flyer y la fecha grande. Tocar un evento abre el flyer ampliado con toda la
// info y el botón para reservar (abre el formulario de reservas con ese evento
// ya elegido). Los eventos fijos (todos los jueves…) salen una vez con sus fechas.

function precioDe(e) {
  if (e.esPago === false) return 'Entrada libre';
  if (e.esPago !== true) return '';
  const d = String(e.precio ?? '').replace(/\D/g, '');
  if (d && !/%/.test(e.precio)) return `${pesos(Number(d))} por persona`;
  return e.precio || '';
}

function FichaFecha({ fecha, chica = false }) {
  const p = partesFecha(fecha);
  return (
    <span className={`ev-ficha${chica ? ' ev-ficha--chica' : ''}`} aria-hidden="true">
      <span className="ev-ficha__dia">{p.dia}</span>
      <span className="ev-ficha__num">{p.num}</span>
      <span className="ev-ficha__mes">{p.mes}</span>
    </span>
  );
}

function Detalle({ evento, onCerrar, onReservar }) {
  const { t } = useTextos();
  const [elegida, setElegida] = useState(evento.fechas[0]);
  const precio = precioDe(elegida);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', onKey);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = antes; };
  }, [onCerrar]);

  return (
    <div className="ev-modal" onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="ev-modal__caja" role="dialog" aria-modal="true" aria-label={evento.titulo}>
        <button type="button" className="ev-modal__cerrar" onClick={onCerrar} aria-label="Cerrar">✕</button>
        <div className="ev-modal__flyer">
          {elegida.imagen
            ? <img src={elegida.imagen} alt={`Flyer de ${evento.titulo}`} />
            : <span className="ev-modal__sinflyer">{evento.titulo}</span>}
        </div>
        <div className="ev-modal__info">
          <p className="ev-modal__kicker">{t("eventos.modalKicker", "Agenda Selvaggio")}</p>
          <h3 className="ev-modal__titulo">{evento.titulo}</h3>

          <div className="ev-modal__cuando">
            <FichaFecha fecha={elegida.fecha} />
            <span>
              <span className="ev-modal__fecha">{fechaLarga(elegida.fecha)}</span>
              {elegida.horaInicio && <span className="ev-modal__hora">{rangoHora(elegida.horaInicio, elegida.horaFin)}</span>}
            </span>
          </div>

          {evento.fechas.length > 1 && (
            <div className="ev-modal__fechas">
              <span className="ev-modal__lbl">{t("eventos.modalFecha", "Elegí la fecha")}</span>
              <div className="ev-modal__chips">
                {evento.fechas.map((f) => {
                  const p = partesFecha(f.fecha);
                  return (
                    <button key={f.id} type="button" className="ev-chip" aria-pressed={f.id === elegida.id} onClick={() => setElegida(f)}>
                      {p.dia} {p.num} {p.mes}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {precio && <p className="ev-modal__precio">{precio}{elegida.esPago === true && elegida.sena ? <span> · {t("eventos.modalSena", "se reserva con seña")}</span> : null}</p>}
          {elegida.descripcion && <p className="ev-modal__desc">{elegida.descripcion}</p>}

          <div className="ev-modal__acciones">
            {elegida.linkExterno ? (
              <a className="ev-btn" href={elegida.linkExterno} target="_blank" rel="noopener noreferrer">{elegida.linkTexto || 'Reservá acá'} ↗</a>
            ) : (
              <button type="button" className="ev-btn" onClick={() => onReservar(elegida.id)}>{t("eventos.modalBoton", "Reservar mi lugar")}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EventosV2({ eventos, onReservar }) {
  const { t } = useTextos();
  const [abierto, setAbierto] = useState(null);
  const lista = eventos ? agruparEventos(eventos) : null;

  return (
    <section id="eventos" className="ev-sec" aria-busy={!eventos}>
      <div className="ev-inner">
        <header className="ev-head">
          <div>
            <p className="ev-kicker">{t('eventos.kicker', 'Agenda')}</p>
            <h2 className="ev-title">
              <span>{t('eventos.titulo1', 'Próximos eventos')}</span>
              <span className="ev-title__script">{t('eventos.titulo2', 'noches para compartir')}</span>
            </h2>
          </div>
          <p className="ev-lead">{t('eventos.texto', 'Catas, menús de pasos, música y noches temáticas. Tocá un evento para ver el flyer y reservar tu lugar.')}</p>
        </header>

        {lista && lista.length === 0 && (
          <p className="ev-vacio">{t("eventos.vacio", "Por ahora no hay eventos publicados. Seguinos en Instagram para enterarte de las próximas noches.")}</p>
        )}

        <div className="ev-grid">
          {(lista ?? []).map((e) => {
            const precio = precioDe(e);
            const otras = e.fechas.length - 1;
            return (
              <button key={e.id} type="button" className="ev-card" onClick={() => { setAbierto(e); medir.verEvento(e.titulo); }}>
                <span className="ev-card__img">
                  {e.imagen ? <img src={e.imagen} alt="" loading="lazy" /> : <span className="ev-card__sinimg">{e.titulo}</span>}
                  <FichaFecha fecha={e.fecha} />
                </span>
                <span className="ev-card__body">
                  <span className="ev-card__titulo">{e.titulo}</span>
                  <span className="ev-card__cuando">
                    {fechaLarga(e.fecha)}{e.horaInicio ? ` · ${rangoHora(e.horaInicio, e.horaFin)}` : ''}
                  </span>
                  {otras > 0 && <span className="ev-card__mas">+ {otras} {otras === 1 ? 'fecha más' : 'fechas más'}</span>}
                  {precio && <span className="ev-card__precio">{precio}</span>}
                  <span className="ev-card__cta">{t("eventos.cardCta", "Ver evento y reservar →")}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {abierto && (
        <Detalle
          evento={abierto}
          onCerrar={() => setAbierto(null)}
          onReservar={(id) => { setAbierto(null); onReservar(id); }}
        />
      )}
    </section>
  );
}
