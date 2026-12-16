// Generado desde el diseño (index.html) con tools/html2jsx.cjs — 4 · RESERVÁ
import { useTextos } from '../../textos.js';

export default function GenReservar() {
  const { t } = useTextos();
  return (
    <section className="res" id="reservar" style={{ background: "#151113", color: "#EDE9E2", borderTop: "1px solid rgba(237,233,226,.12)" }}>
      <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "110px 40px", display: "flex", flexWrap: "wrap", gap: "50px 80px", alignItems: "stretch" }}>
        <div style={{ flex: "1 1 380px", minWidth: "0", display: "flex", flexDirection: "column" }}>
          <p data-txt="reservar.kicker" style={{ margin: "0", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "12px", letterSpacing: ".4em", color: "#C9A27E" }}>{t("reservar.kicker", "Reservas")}</p>
          {' '}
          <h2 style={{ margin: "16px 0 0", fontWeight: "400" }}>
            <span data-txt="reservar.titulo1" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(44px, 4.6vw, 72px)", lineHeight: "1" }}>{t("reservar.titulo1", "¿Qué querés")}</span>
            <span data-txt="reservar.titulo2" style={{ display: "block", fontFamily: "'Pinyon Script', cursive", fontSize: "clamp(44px, 4.4vw, 68px)", lineHeight: "1.1", color: "#C9A27E" }}>{t("reservar.titulo2", "reservar?")}</span>
          </h2>
          {' '}
          <div className="rpic" style={{ position: "relative", marginTop: "34px", flex: "1", minHeight: "340px", overflow: "hidden", background: "#0B0909" }}>
            <img className="rimg rimg1" src="/assets/n-patio.jpg" alt="El patio de noche con luces" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", objectPosition: "center" }} />
            <img className="rimg rimg2" src="/assets/n-salmon.jpg" alt="Un evento de la agenda de Selvaggio" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", objectPosition: "center" }} />
            <img className="rimg rimg3" src="/assets/cava-table.jpg" alt="La mesa de madera de La Cava" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", objectPosition: "center" }} />
            <img className="rimg rimg4" src="/assets/n-mirrors.jpg" alt="Rincón del salón con espejos dorados" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", objectPosition: "center" }} />
          </div>
        </div>
        {' '}
        <div style={{ flex: "1.3 1 520px", minWidth: "0", display: "flex", flexDirection: "column", justifyContent: "center", borderBottom: "1px solid rgba(237,233,226,.2)" }}>
          <a className="rrow rrow1" href="#reservar" data-reserva="mesa" style={{ display: "grid", gridTemplateColumns: "56px 1fr auto", gap: "6px 24px", alignItems: "baseline", padding: "30px 0", borderTop: "1px solid rgba(237,233,226,.2)", textDecoration: "none", color: "#EDE9E2" }}>
            <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontStyle: "italic", fontSize: "22px", color: "#C9A27E" }}>01</span>
            {' '}
            <span>
              <span className="rname" data-txt="reservar.mesa" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(30px, 3vw, 44px)", lineHeight: "1.05" }}>{t("reservar.mesa", "Experiencia Selvaggio")}</span>
              <span data-txt="reservar.mesaTexto" style={{ display: "block", marginTop: "8px", maxWidth: "520px", fontSize: "15px", lineHeight: "1.7", color: "#BFB2B8" }}>{t("reservar.mesaTexto", "Descubrí una forma diferente de disfrutar el vino y la gastronomía. Elegí tu mesa y compartí un momento especial en nuestro living, pérgola o jardín.")}</span>
              <span data-txt="reservar.mesaHorario" style={{ display: "block", marginTop: "6px", maxWidth: "520px", fontSize: "15px", lineHeight: "1.7", color: "#C9A27E" }}>{t("reservar.mesaHorario", "Martes a domingo desde las 18 hs.")}</span>
            </span>
            {' '}
            <span className="rcta" style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", letterSpacing: ".3em", textTransform: "uppercase", fontSize: "11px", color: "#C9A27E", whiteSpace: "nowrap" }}>{t("reservar.ctaMesa", "Reservar mesa →")}</span>
          </a>
          {' '}
          <a className="rrow rrow2" href="#reservar" data-reserva="evento" style={{ display: "grid", gridTemplateColumns: "56px 1fr auto", gap: "6px 24px", alignItems: "baseline", padding: "30px 0", borderTop: "1px solid rgba(237,233,226,.2)", textDecoration: "none", color: "#EDE9E2" }}>
            <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontStyle: "italic", fontSize: "22px", color: "#C9A27E" }}>02</span>
            {' '}
            <span>
              <span className="rname" data-txt="reservar.evento" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(30px, 3vw, 44px)", lineHeight: "1.05" }}>{t("reservar.evento", "Un evento de la agenda")}</span>
              <span data-txt="reservar.eventoTexto" style={{ display: "block", marginTop: "8px", maxWidth: "520px", fontSize: "15px", lineHeight: "1.7", color: "#BFB2B8" }}>{t("reservar.eventoTexto", "Sumate a nuestras noches: vinilos y vino, catas guiadas, noches temáticas y más.")}</span>
            </span>
            {' '}
            <span className="rcta" style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", letterSpacing: ".3em", textTransform: "uppercase", fontSize: "11px", color: "#C9A27E", whiteSpace: "nowrap" }}>{t("reservar.ctaEvento", "Ver agenda →")}</span>
          </a>
          {' '}
          <a className="rrow rrow3" href="#reservar" data-reserva="cava" style={{ display: "grid", gridTemplateColumns: "56px 1fr auto", gap: "6px 24px", alignItems: "baseline", padding: "30px 0", borderTop: "1px solid rgba(237,233,226,.2)", textDecoration: "none", color: "#EDE9E2" }}>
            <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontStyle: "italic", fontSize: "22px", color: "#C9A27E" }}>03</span>
            {' '}
            <span>
              <span className="rname" data-txt="reservar.cava" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(30px, 3vw, 44px)", lineHeight: "1.05" }}>{t("reservar.cava", "La Cava")}</span>
              <span data-txt="reservar.cavaTexto" style={{ display: "block", marginTop: "8px", maxWidth: "520px", fontSize: "15px", lineHeight: "1.7", color: "#BFB2B8" }}>{t("reservar.cavaTexto", "Salón privado para 10 a 40 personas. Todo incluido.")}</span>
            </span>
            {' '}
            <span className="rcta" style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", letterSpacing: ".3em", textTransform: "uppercase", fontSize: "11px", color: "#C9A27E", whiteSpace: "nowrap" }}>{t("reservar.ctaCava", "Reservar La Cava →")}</span>
          </a>
          {' '}
          <a className="rrow rrow4" href="#presupuesto" style={{ display: "grid", gridTemplateColumns: "56px 1fr auto", gap: "6px 24px", alignItems: "baseline", padding: "30px 0", borderTop: "1px solid rgba(237,233,226,.2)", textDecoration: "none", color: "#EDE9E2" }}>
            <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontStyle: "italic", fontSize: "22px", color: "#C9A27E" }}>04</span>
            {' '}
            <span>
              <span className="rname" data-txt="reservar.medida" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(30px, 3vw, 44px)", lineHeight: "1.05" }}>{t("reservar.medida", "Tu evento a medida")}</span>
              <span data-txt="reservar.medidaTexto" style={{ display: "block", marginTop: "8px", maxWidth: "520px", fontSize: "15px", lineHeight: "1.7", color: "#BFB2B8" }}>{t("reservar.medidaTexto", "Celebrá cumpleaños, aniversarios o encuentros corporativos con una experiencia gastronómica premium, espacios exclusivos y propuestas personalizadas.")}</span>
            </span>
            {' '}
            <span className="rcta" style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", letterSpacing: ".3em", textTransform: "uppercase", fontSize: "11px", color: "#C9A27E", whiteSpace: "nowrap" }}>{t("reservar.ctaMedida", "Cotizá tu evento →")}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
