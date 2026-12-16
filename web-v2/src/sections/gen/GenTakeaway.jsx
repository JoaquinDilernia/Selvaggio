// Generado desde el diseño (index.html) con tools/html2jsx.cjs — 5 · TAKE AWAY
import { useTextos } from '../../textos.js';

export default function GenTakeaway() {
  const { t } = useTextos();
  return (
    <section id="takeaway" style={{ position: "relative", overflow: "hidden", background: "#151113", color: "#EDE9E2" }}>
      <img className="zoomin" src="/assets/d-mesa.jpg" alt="Mesa con platos para compartir, panera y copas de vino" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", filter: "brightness(.55)" }} />
      {' '}
      <div aria-hidden="true" style={{ position: "absolute", inset: "0", background: "linear-gradient(90deg, rgba(21,17,19,.92) 0%, rgba(21,17,19,.7) 45%, rgba(21,17,19,.35) 100%)" }} />
      {' '}
      <div style={{ position: "relative", maxWidth: "1400px", margin: "0 auto", padding: "100px 40px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "50px 80px" }}>
        <div className="reveal" style={{ flex: "1 1 440px", minWidth: "0" }}>
          <p data-txt="takeaway.kicker" style={{ margin: "0", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "12px", letterSpacing: ".4em", color: "#E2B8A6" }}>{t("takeaway.kicker", "Take away")}</p>
          {' '}
          <h2 style={{ margin: "16px 0 0", fontWeight: "400" }}>
            <span data-txt="takeaway.titulo1" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(42px, 4.6vw, 72px)", lineHeight: "1", color: "#FFFFFF" }}>{t("takeaway.titulo1", "El plan de hoy:")}</span>
            <span data-txt="takeaway.titulo2" style={{ display: "block", fontFamily: "'Pinyon Script', cursive", fontSize: "clamp(46px, 4.8vw, 76px)", lineHeight: "1.15", color: "#E2B8A6" }}>{t("takeaway.titulo2", "picada en casa")}</span>
          </h2>
          {' '}
          <p data-txt="takeaway.texto" style={{ margin: "18px 0 0", maxWidth: "470px", fontSize: "17px", lineHeight: "1.75", color: "#E7DDE2" }}>{t("takeaway.texto", "Llevate la experiencia Selvaggio. Armás tu picada a medida, te recomendamos el vino que la acompaña y te la dejamos lista para disfrutar.")}</p>
          {' '}
          <div style={{ marginTop: "24px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", minHeight: "34px", padding: "0 16px", border: "1px solid rgba(237,233,226,.45)", borderRadius: "999px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".2em", color: "#EDE9E2" }}>{t("takeaway.chip1", "A medida")}</span>
            <span style={{ display: "inline-flex", alignItems: "center", minHeight: "34px", padding: "0 16px", border: "1px solid rgba(237,233,226,.45)", borderRadius: "999px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".2em", color: "#EDE9E2" }}>{t("takeaway.chip2", "Con maridaje")}</span>
            <span style={{ display: "inline-flex", alignItems: "center", minHeight: "34px", padding: "0 16px", border: "1px solid rgba(237,233,226,.45)", borderRadius: "999px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".2em", color: "#EDE9E2" }}>{t("takeaway.chip3", "Retiro o envío")}</span>
          </div>
          {' '}
          <div style={{ marginTop: "32px", display: "flex", flexWrap: "wrap", gap: "14px 26px", alignItems: "center" }}>
            <a className="btn btn-cream" data-txt="takeaway.boton" href="#armar" style={{ display: "inline-flex", alignItems: "center", minHeight: "52px", padding: "0 30px", border: "1px solid #EDE9E2", background: "#EDE9E2", color: "#440A33", textDecoration: "none", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "13px", letterSpacing: ".24em" }}>{t("takeaway.boton", "Armá tu picada")}</a>
            {' '}
            <a className="btn btn-ghost" href="https://wa.me/5491166864692?text=Hola%20Uvita!%20Quiero%20armar%20una%20picada%20para%20llevar" target="_blank" rel="noopener" style={{ display: "inline-flex", alignItems: "center", gap: "10px", minHeight: "52px", padding: "0 26px", border: "1px solid #EDE9E2", color: "#EDE9E2", textDecoration: "none", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "12px", letterSpacing: ".2em" }}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
                <path d="M9 8.8c0 3.3 2.9 6.2 6.2 6.2l1.1-1.6-1.9-.9-.9.8c-1.1-.4-2.3-1.6-2.7-2.7l.8-.9-.9-1.9z" />
              </svg>
              Que te la arme Uvita
            </a>
          </div>
        </div>
        {' '}
        <div className="reveal" style={{ flex: "0 1 380px", minWidth: "0", margin: "0 auto" }}>
          <div className="ticket" style={{ background: "#F4EFE6", color: "#2A0B20", padding: "30px 28px 26px", boxShadow: "0 30px 60px rgba(0,0,0,.45)", transform: "rotate(-2.5deg)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingBottom: "12px", borderBottom: "1px solid #440A33" }}>
              <span style={{ fontFamily: "'Pinyon Script', cursive", fontSize: "34px", color: "#440A33" }}>{t("takeaway.ejTitulo", "Tu picada")}</span>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#6B5A63" }}>{t("takeaway.ejBajada", "Pedido de ejemplo")}</span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottom: "1px dashed rgba(68,10,51,.25)" }}>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#B5654E", paddingTop: "4px" }}>{t("takeaway.ejPara", "Para")}</span>
              <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "19px", textAlign: "right", color: "#2A0B20" }}>{t("takeaway.ejPersonas", "4 personas")}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottom: "1px dashed rgba(68,10,51,.25)" }}>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#B5654E", paddingTop: "4px" }}>{t("takeaway.ej1", "Quesos")}</span>
              <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "19px", textAlign: "right", color: "#2A0B20" }}>{t("takeaway.ej1d", "Brie · Grana Padano")}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottom: "1px dashed rgba(68,10,51,.25)" }}>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#B5654E", paddingTop: "4px" }}>{t("takeaway.ej2", "Fiambres")}</span>
              <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "19px", textAlign: "right", color: "#2A0B20" }}>{t("takeaway.ej2d", "Jamón crudo · Mortadella con pistacho")}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottom: "1px dashed rgba(68,10,51,.25)" }}>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#B5654E", paddingTop: "4px" }}>{t("takeaway.ej3", "Conservas")}</span>
              <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "19px", textAlign: "right", color: "#2A0B20" }}>{t("takeaway.ej3d", "Tomatitos & oliva")}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottom: "1px dashed rgba(68,10,51,.25)" }}>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#B5654E", paddingTop: "4px" }}>{t("takeaway.ej4", "Maridaje")}</span>
              <span style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "19px", textAlign: "right", color: "#2A0B20" }}>{t("takeaway.ej4d", "Casa de Uco Malbec")}</span>
            </div>
            {' '}
            <div style={{ marginTop: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".26em", color: "#440A33" }}>{t("takeaway.ejEstado", "Lista para retirar")}</span>
              <span aria-hidden="true" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "22px", color: "#B5654E" }}>✦</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
