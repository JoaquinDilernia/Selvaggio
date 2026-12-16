import { useTextos } from '../textos.js';
// Footer con el contacto editable desde el admin (Contenido web → Web nueva). Base: GenFooter15.
const lineas = (t) => String(t || '').split('\n').flatMap((l, i) => (i ? [<br key={i} />, l] : [l]));

export default function FooterV2({ contacto: c }) {
  const { t } = useTextos();
  return (
    <footer style={{ background: "#2A0B20", color: "#EDE9E2" }}>
      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "90px 40px 40px", textAlign: "center" }}>
        <img src="/assets/logo-cream.png" alt="Selvaggio" style={{ width: "220px", height: "auto", display: "block", margin: "0 auto" }} />
        {' '}
        <p style={{ margin: "18px 0 0", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".5em", color: "#CDBBC4", paddingLeft: ".5em" }}>{c.bajada}</p>
        {' '}
        <div aria-hidden="true" style={{ width: "60px", height: "1px", background: "#C9A27E", margin: "40px auto" }} />
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "36px 40px", textAlign: "center" }}>
          <div style={{ flex: "1 1 140px", minWidth: "0" }}>
            <p style={{ margin: "0 0 14px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".34em", color: "#C9A27E" }}>{t("pie.visitanos", "Visitanos")}</p>
            <p style={{ margin: "0", fontSize: "15px", lineHeight: "1.8", color: "#E7DDE2" }}>{lineas(c.direccion)}</p>
            <a className="flink" href={c.mapsUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginTop: "6px", fontSize: "13px", letterSpacing: ".2em", textTransform: "uppercase", fontFamily: "Jost, sans-serif", color: "#C9A27E", textDecoration: "none" }}>{t("pie.comoLlegar", "Cómo llegar →")}</a>
          </div>
          {' '}
          <div style={{ flex: "1 1 140px", minWidth: "0" }}>
            <p style={{ margin: "0 0 14px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".34em", color: "#C9A27E" }}>{t("pie.horarios", "Horarios")}</p>
            <p style={{ margin: "0", fontSize: "15px", lineHeight: "1.8", color: "#E7DDE2" }}>{lineas(c.horarios)}</p>
          </div>
          {' '}
          <div style={{ flex: "1 1 140px", minWidth: "0" }}>
            <p style={{ margin: "0 0 14px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".34em", color: "#C9A27E" }}>{t("pie.seguinos", "Seguinos")}</p>
            <a className="flink" href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener noreferrer" style={{ display: "block", padding: "4px 0", fontSize: "15px", color: "#E7DDE2", textDecoration: "none" }}>WhatsApp</a>
            <a className="flink" href={c.instagram} target="_blank" rel="noopener noreferrer" style={{ display: "block", padding: "4px 0", fontSize: "15px", color: "#E7DDE2", textDecoration: "none" }}>Instagram</a>
          </div>
          {' '}
          <div style={{ flex: "1 1 140px", minWidth: "0" }}>
            <p style={{ margin: "0 0 14px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".34em", color: "#C9A27E" }}>{t("pie.selvaggio", "Selvaggio")}</p>
            <a className="flink" href="#reservar" data-reserva="mesa" style={{ display: "block", padding: "4px 0", fontSize: "15px", color: "#E7DDE2", textDecoration: "none" }}>{t("pie.reservas", "Reservas")}</a>
            <a className="flink" href="#prensa" style={{ display: "block", padding: "4px 0", fontSize: "15px", color: "#E7DDE2", textDecoration: "none" }}>{t("pie.prensa", "Prensa")}</a>
            <a className="flink" href="#trabaja" style={{ display: "block", padding: "4px 0", fontSize: "15px", color: "#E7DDE2", textDecoration: "none" }}>{t("pie.trabaja", "Trabajá con nosotros")}</a>
          </div>
        </div>
        {' '}
        <div style={{ marginTop: "70px", paddingTop: "22px", borderTop: "1px solid rgba(237,233,226,.12)", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px 24px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".3em", color: "#9C8F95" }}>
          <span>{t("pie.copy", "© 2026 Selvaggio")}</span>
          <span>{t("pie.moderacion", "Beber con moderación")}</span>
        </div>
      </div>
    </footer>
  );
}
