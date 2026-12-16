// Generado desde el diseño (index.html) con tools/html2jsx.cjs — 3 · LA CAVA
import { useTextos } from '../../textos.js';

export default function GenCava() {
  const { t, extraTxt, extraOn } = useTextos();
  return (
    <section id="cava" style={{ position: "relative", overflow: "hidden", background: "#1E0717", color: "#EDE9E2" }}>
      <div style={{ display: "flex", flexWrap: "wrap" }}>
        <div className="v2-padsec" style={{ flex: "1 1 520px", minWidth: "0", display: "flex", alignItems: "center", padding: "70px clamp(28px, 6vw, 100px)", position: "relative" }}>
          <div className="reveal" style={{ position: "relative", width: "100%" }}>
            <p data-txt="cava.kicker" style={{ margin: "0", fontFamily: "Jost, sans-serif", fontWeight: "500", fontSize: "13px", letterSpacing: ".4em", textTransform: "uppercase", color: "#E2B8A6" }}>{t("cava.kicker", "Eventos privados")}</p>
            {' '}
            <h2 style={{ margin: "14px 0 0", fontWeight: "400" }}>
              <span data-txt="cava.titulo1" style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "500", fontSize: "clamp(56px, 6vw, 96px)", lineHeight: ".95" }}>{t("cava.titulo1", "La Cava")}</span>
            </h2>
            {' '}
            <p data-txt="cava.texto" style={{ margin: "18px 0 0", maxWidth: "470px", fontSize: "17px", lineHeight: "1.75", color: "#E7DDE2" }}>{t("cava.texto", "Un espacio exclusivo para hasta 40 personas. Ideal para cumpleaños, despedidas, reuniones corporativas o cualquier celebración que merezca un ambiente diferente.")}</p>
            {' '}
            <p data-txt="cava.texto2" style={{ margin: "12px 0 0", maxWidth: "470px", fontSize: "17px", lineHeight: "1.75", color: "#E7DDE2" }}>{t("cava.texto2", "Carta privada, atención personalizada y una ambientación pensada para hacer de cada evento algo único e irrepetible.")}</p>
            {' '}
            <div style={{ marginTop: "24px", display: "flex", alignItems: "baseline", gap: "12px" }}>
              <span data-txt="cava.precio" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "52px", lineHeight: "1", color: "#FFFFFF" }}>{t("cava.precio", "$65.000", "{precio}")}</span>
              <span data-txt="cava.precioNota" style={{ fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".24em", color: "#CDBBC4" }}>{t("cava.precioNota", "por persona")}</span>
            </div>
            {' '}
            <ul style={{ listStyle: "none", margin: "14px 0 0", padding: "0", borderTop: "1px solid rgba(237,233,226,.15)" }}>
              <li style={{ display: "flex", gap: "12px", alignItems: "baseline", padding: "11px 0", borderBottom: "1px solid rgba(237,233,226,.15)", fontSize: "16px", color: "#E7DDE2" }}>
                <span aria-hidden="true" style={{ color: "#C9A27E" }}>✦</span>
                <span data-txt="cava.item1">{t("cava.item1", "Todo incluido: gastronomía, espacio exclusivo, maridaje libre.")}</span>
              </li>
              <li style={{ display: "flex", gap: "12px", alignItems: "baseline", padding: "11px 0", borderBottom: "1px solid rgba(237,233,226,.15)", fontSize: "16px", color: "#E7DDE2" }}>
                <span aria-hidden="true" style={{ color: "#C9A27E" }}>✦</span>
                <span data-txt="cava.item2">{t("cava.item2", "Podés traer tu torta")}</span>
              </li>
              <li style={{ display: "flex", gap: "12px", alignItems: "baseline", padding: "11px 0", borderBottom: "1px solid rgba(237,233,226,.15)", fontSize: "16px", color: "#E7DDE2" }}>
                <span aria-hidden="true" style={{ color: "#C9A27E" }}>✦</span>
                <span data-txt="cava.item3">{t("cava.item3", "Para 10 a 40 personas")}</span>
              </li>
              <li style={{ display: "flex", gap: "12px", alignItems: "baseline", padding: "11px 0", borderBottom: "1px solid rgba(237,233,226,.15)", fontSize: "16px", color: "#E7DDE2" }}>
                <span aria-hidden="true" style={{ color: "#C9A27E" }}>✦</span>
                <span data-txt="cava.item4">{t("cava.item4", "Ingreso de 19 a 22 hs · maridaje incluido hasta las 00 hs")}</span>
              </li>
              <li style={{ display: "flex", gap: "12px", alignItems: "baseline", padding: "11px 0", borderBottom: "1px solid rgba(237,233,226,.15)", fontSize: "16px", color: "#E7DDE2" }}>
                <span aria-hidden="true" style={{ color: "#C9A27E" }}>✦</span>
                <span data-txt="cava.item5">{t("cava.item5", "Reservás con una seña de $130.000", "Reservás con una seña de {sena}")}</span>
              </li>
            </ul>
            {' '}
            {extraOn("algun") && (
              <p data-txt="cava.extrasTitulo" style={{ margin: "24px 0 10px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "11px", letterSpacing: ".3em", color: "#E2B8A6" }}>{t("cava.extrasTitulo", "Sumale a tu noche")}</p>
            )}
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {extraOn("dj") && (
                <div style={{ flex: "1 1 220px", minWidth: "0", display: "flex", gap: "14px", alignItems: "center", padding: "12px", border: "1px solid rgba(237,233,226,.2)" }}>
                  <img src="/assets/dj.png" alt="DJ pasando vinilos" style={{ width: "64px", height: "64px", objectFit: "cover", flexShrink: "0" }} />
                  <span>
                    <span style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "600", fontSize: "20px", color: "#FFFFFF" }}>{extraTxt("dj", "nombre", "DJ set en vinilo")}</span>
                    <span style={{ display: "block", marginTop: "2px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".2em", color: "#C9A27E" }}>{extraTxt("dj", "detalle", "2 horas · $350.000")}</span>
                  </span>
                </div>
              )}
              {extraOn("cata") && (
                <div style={{ flex: "1 1 220px", minWidth: "0", display: "flex", gap: "14px", alignItems: "center", padding: "12px", border: "1px solid rgba(237,233,226,.2)" }}>
                  <img src="/assets/cata.png" alt="Copa de vino junto a corchos" style={{ width: "64px", height: "64px", objectFit: "cover", flexShrink: "0" }} />
                  <span>
                    <span style={{ display: "block", fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: "600", fontSize: "20px", color: "#FFFFFF" }}>{extraTxt("cata", "nombre", "Cata de vinos guiada")}</span>
                    <span style={{ display: "block", marginTop: "2px", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "10px", letterSpacing: ".2em", color: "#C9A27E" }}>{extraTxt("cata", "detalle", "3 horas · $250.000")}</span>
                  </span>
                </div>
              )}
            </div>
            {' '}
            <div style={{ marginTop: "26px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center" }}>
              <a className="btn btn-cream" data-txt="cava.boton1" href="#reservar" data-reserva="cava" style={{ display: "inline-flex", alignItems: "center", minHeight: "52px", padding: "0 30px", border: "1px solid #EDE9E2", background: "#EDE9E2", color: "#440A33", textDecoration: "none", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "13px", letterSpacing: ".24em" }}>{t("cava.boton1", "Reservá tu fecha")}</a>
              {' '}
              <a className="lnk" data-txt="cava.boton2" href="https://wa.me/5491166864692?text=Hola!%20Quiero%20cerrar%20Selvaggio%20entero%20para%20un%20evento.%20%C2%BFMe%20pasan%20info%20y%20disponibilidad%3F" target="_blank" rel="noopener noreferrer" style={{ color: "#EDE9E2", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "13px", letterSpacing: ".2em" }}>{t("cava.boton2", "Selvaggio entero para tu evento")}</a>
              {' '}
              <a className="lnk" data-txt="cava.boton3" href="https://wa.me/5491166864692?text=Hola!%20Quiero%20armar%20un%20evento%20personalizado%20en%20Selvaggio.%20%C2%BFMe%20ayudan%20con%20una%20propuesta%3F" target="_blank" rel="noopener noreferrer" style={{ color: "#EDE9E2", fontFamily: "Jost, sans-serif", fontWeight: "500", textTransform: "uppercase", fontSize: "13px", letterSpacing: ".2em" }}>{t("cava.boton3", "Quiero personalizar mi evento")}</a>
            </div>
          </div>
        </div>
        {' '}
        <div style={{ flex: "1 1 560px", minWidth: "0", minHeight: "520px", display: "grid", gridTemplateColumns: "1.35fr 1fr", gridTemplateRows: "1fr 1fr", gap: "8px", padding: "8px" }}>
          <div style={{ gridRow: "1 / span 2", position: "relative", overflow: "hidden" }}>
            <img className="zoomin" src="/assets/cava-table.jpg" alt="La mesa de madera maciza de La Cava con sillas de madera y la pared de vinos" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          {' '}
          <div style={{ position: "relative", overflow: "hidden" }}>
            <img className="zoomin" src="/assets/cava-door.jpg" alt="La Cava vista a través de su puerta de hierro y vidrio" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          {' '}
          <div style={{ position: "relative", overflow: "hidden" }}>
            <img className="zoomin" src="/assets/cava-night.jpg" alt="La puerta de La Cava abierta de noche, con el camino de piedras del jardín iluminado" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        </div>
      </div>
    </section>
  );
}
