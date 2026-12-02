/** Foto del producto; sin foto: fondo oscuro con el nombre. */
export default function Foto({ src, nombre, className = '' }) {
  return src
    ? <img className={className} src={src} alt="" loading="lazy" />
    : <span className={`ta-sinfoto ${className}`} aria-hidden="true"><span>{nombre}</span></span>;
}
