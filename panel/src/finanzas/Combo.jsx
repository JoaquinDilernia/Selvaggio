import { useId, useState } from 'react';
import { buscar, norm } from './calc';

/**
 * Campo con buscador tolerante a errores (wapi / wappi / quesra) y lista de
 * sugerencias navegable con teclado. `onNuevo` agrega "+ Agregar «x»" cuando
 * lo escrito no existe.
 */
export default function Combo({ label, value, onChange, opciones, pista, placeholder, onNuevo, nuevoTxt, invalido }) {
  const id = useId();
  const [q, setQ] = useState(null); // null = muestra value
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const texto = q ?? value ?? '';
  const sug = buscar(opciones, texto);
  const exacto = opciones.find((o) => norm(o) === norm(texto));
  const puedeNuevo = onNuevo && texto.trim().length >= 2 && !exacto;
  const items = [...sug.map((o) => ({ o })), ...(puedeNuevo ? [{ nuevo: texto.trim() }] : [])];

  function elegir(it) {
    if (!it) return;
    if (it.nuevo) onNuevo(it.nuevo);
    else onChange(it.o);
    setQ(null);
    setAbierto(false);
  }

  function tipear(v) {
    setQ(v);
    setAbierto(true);
    setActivo(0);
    const ex = opciones.find((o) => norm(o) === norm(v));
    onChange(ex ?? '');
  }

  function tecla(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setActivo((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter' && abierto && items.length) { e.preventDefault(); elegir(items[activo]); }
    else if (e.key === 'Escape' && abierto) { e.stopPropagation(); setAbierto(false); setQ(null); }
  }

  const estado = value ? 'ok' : texto ? 'tipeado' : '';
  return (
    <div className="fz-field fz-combo">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={`fz-input ${estado === 'ok' ? 'is-ok' : ''} ${estado === 'tipeado' || invalido ? 'is-warn' : ''}`}
        value={texto}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        onChange={(e) => tipear(e.target.value)}
        onFocus={() => setAbierto(true)}
        onBlur={() => setTimeout(() => { setAbierto(false); setQ(null); }, 150)}
        onKeyDown={tecla}
      />
      {abierto && items.length > 0 && (
        <ul className="fz-sug" id={`${id}-lista`} role="listbox">
          {items.map((it, i) => (
            <li key={it.o ?? `nuevo-${it.nuevo}`} role="option" aria-selected={i === activo}
              className={`${i === activo ? 'is-on' : ''} ${it.nuevo ? 'is-nuevo' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); elegir(it); }}
              onMouseEnter={() => setActivo(i)}>
              {it.nuevo ? <span>{nuevoTxt ? nuevoTxt(it.nuevo) : `+ Agregar «${it.nuevo}»`}</span> : (
                <>
                  <span>{it.o}</span>
                  {pista?.(it.o) && <small>{pista(it.o)}</small>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {abierto && !items.length && texto && <div className="fz-sug fz-sug-vacia">Sin coincidencias</div>}
    </div>
  );
}
