// GENERADO desde el prototipo de Agus (Selvaggio_Tablero_Gastos_Prototipo.html,
// versión 28/11/2026) con tree2jsx. Mismo HTML y estilos que el prototipo;
// los valores (v) los arma logica.js.
import { Fragment } from 'react';
import logo from './logo-selvaggio.png';
import { css, s } from './proto-util';

export default function ProtoView({ v }) {
  return (
    <>
    <div style={{"minHeight":"100vh","background":"#151110","color":"#f3ece1","fontFamily":"Inter, system-ui, sans-serif","fontSize":"14px"}}>
      <div style={{"maxWidth":"1360px","margin":"0 auto","padding":"28px 32px 56px","boxSizing":"border-box","display":"flex","flexDirection":"column","gap":"20px"}}>
        <header style={{"display":"flex","flexWrap":"wrap","alignItems":"center","justifyContent":"space-between","gap":"16px"}}>
          <div style={{"display":"flex","alignItems":"center","gap":"14px"}}>
            <button type="button" onClick={v.volver} aria-label="Volver al panel" style={{"height":"44px","padding":"0 16px","borderRadius":"10px","border":"1px solid #45382c","background":"#1e1814","color":"#f3ece1","fontSize":"13px","fontWeight":"500","cursor":"pointer","whiteSpace":"nowrap"}}>
              {"← Volver al panel"}
            </button>
            <button type="button" onClick={v.volver} title="Volver al inicio del panel" style={{"padding":"0","border":"none","background":"transparent","cursor":"pointer"}}>
              <img src={logo} alt="Selvaggio · volver al inicio" style={{"height":"58px","width":"auto","display":"block"}} />
            </button>
            <div>
              <div style={{"fontSize":"11px","letterSpacing":"0.22em","textTransform":"uppercase","color":"#d9a45b"}}>
                {"Vinos & picadas"}
              </div>
              <div style={{"color":"#a89c8e","fontSize":"13px","marginTop":"2px"}}>
                {s(v.subTitle)}
              </div>
            </div>
          </div>
          <div style={{"display":"flex","alignItems":"center","gap":"10px","flexWrap":"wrap"}}>
            <label style={{"display":"flex","alignItems":"center","gap":"8px","fontSize":"12px","color":"#a89c8e"}}>
              {"Usuario "}
              <span style={{"height":"44px","padding":"0 14px","borderRadius":"10px","border":"1px solid #45382c","background":"#1e1814","color":"#f3ece1","fontSize":"13px","display":"inline-flex","alignItems":"center"}}>
                {s(v.userName)}
              </span>
            </label>
            {v.reportes && (<>
              <button type="button" onClick={v.exportar} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #33291f","background":"transparent","color":"#f3ece1","fontWeight":"500","cursor":"pointer"}}>
                {s(v.exportTxt)}
              </button>
            </>)}
          </div>
        </header>
        <nav role="tablist" aria-label="Secciones" style={{"display":"flex","flexWrap":"wrap","gap":"6px","borderBottom":"1px solid #33291f","paddingBottom":"0"}}>
          {(v.tabs || []).map((t, $index) => (<Fragment key={$index}>
            <button type="button" role="tab" onClick={t?.pick} style={css(t?.style)}>
              {s(t?.label)}
            </button>
          </Fragment>))}
        </nav>
        {v.hayAviso && (<>
          <div role="status" style={{"position":"fixed","left":"50%","bottom":"24px","transform":"translateX(-50%)","zIndex":"60","fontSize":"13px","padding":"12px 18px","borderRadius":"10px","background":"#1d3328","color":"#9fdcbc","border":"1px solid #4f9a74","boxShadow":"0 12px 28px rgba(0,0,0,0.5)"}}>
            {s(v.aviso)}
          </div>
        </>)}
        {v.tabCarga && (<>
          <div style={{"display":"flex","flexDirection":"column","gap":"20px"}}>
            <div style={{"display":"flex","flexWrap":"wrap","gap":"20px","alignItems":"flex-start"}}>
              <div style={{"flex":"1 1 380px","minWidth":"0","display":"flex","flexDirection":"column","gap":"20px"}}>
              <form onSubmit={v.add} style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
                <div>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Cargar gasto"}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"4px"}}>
                    {"Escribí y elegí de la lista · el tipo se completa solo según el proveedor"}
                  </div>
                  <div style={{"fontSize":"12px","color":"#a89c8e","marginTop":"4px"}}>
                    <span style={{"color":"#e3a3cc"}}>
                      {"*"}
                    </span>
                    {" Solo la fecha es obligatoria. Si falta algún dato, el gasto se guarda como "}
                    <span style={{"color":"#d9a45b","fontWeight":"600"}}>
                      {"INCOMPLETO"}
                    </span>
                    {" y se completa después en Movimientos."}
                  </div>
                </div>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    <span>
                      {"Fecha"}
                      <span style={{"color":"#e3a3cc"}} aria-hidden="true">
                        {" *"}
                      </span>
                    </span>
                    <input type="date" required value={v.form?.fecha ?? ''} onChange={v.on?.fecha} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","colorScheme":"dark"}} />
                  </label>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    <span>
                      {"Monto (ARS)"}
                    </span>
                    <input type="text" inputMode="decimal" autoComplete="off" placeholder="$ 0,00" value={v.montoView ?? ''} onChange={v.on?.monto} style={{"height":"44px","padding":"0 12px","textAlign":"right","fontVariantNumeric":"tabular-nums","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
                  </label>
                </div>
                <div style={{"position":"relative","display":"flex","flexDirection":"column","gap":"6px"}}>
                  <label htmlFor="in-prov" style={{"fontSize":"12px","color":"#a89c8e"}}>
                    {"Proveedor"}
                  </label>
                  <input id="in-prov" type="text" autoComplete="off" role="combobox" aria-autocomplete="list" placeholder="Escribí para buscar… ej: wapi" value={v.q?.prov ?? ''} onChange={v.qOn?.prov} onFocus={v.qOpen?.prov} onBlur={v.qClose} onKeyDown={v.qKey?.prov} style={css(v.inStyle?.prov)} />
                  {v.ok?.prov && (<>
                    <span style={{"fontSize":"12px","color":"#9fdcbc"}}>
                      {s(v.okText?.prov)}
                    </span>
                  </>)}
                  {v.show?.prov && (<>
                    <div role="listbox" style={{"position":"absolute","top":"74px","left":"0","right":"0","zIndex":"10","background":"#2a221c","border":"1px solid #45382c","borderRadius":"10px","maxHeight":"280px","overflowY":"auto","padding":"6px","boxShadow":"0 12px 28px rgba(0,0,0,0.5)"}}>
                      {(v.sug?.prov || []).map((o, $index) => (<Fragment key={$index}>
                        <button type="button" role="option" onMouseDown={o?.pick} style={{"display":"flex","justifyContent":"space-between","gap":"10px","width":"100%","minHeight":"40px","padding":"8px 10px","border":"none","borderRadius":"6px","background":"transparent","color":"#f3ece1","fontSize":"14px","textAlign":"left","cursor":"pointer"}}>
                          <span>
                            {s(o?.label)}
                          </span>
                          <span style={{"color":"#a89c8e","fontSize":"12px"}}>
                            {s(o?.hint)}
                          </span>
                        </button>
                      </Fragment>))}
                      {v.none?.prov && (<>
                        <div style={{"padding":"10px","fontSize":"13px","color":"#a89c8e","display":"flex","flexDirection":"column","gap":"8px"}}>
                          {"Sin coincidencias"}
                          {v.isAdmin && (<>
                            <button type="button" onMouseDown={v.altaProv} style={{"alignSelf":"flex-start","minHeight":"40px","padding":"0 12px","borderRadius":"8px","border":"1px solid #d9a45b","background":"transparent","color":"#d9a45b","fontSize":"13px","fontWeight":"600","cursor":"pointer"}}>
                              {"+ Dar de alta como proveedor nuevo"}
                            </button>
                          </>)}
                          {v.notAdmin && (<>
                            <span>
                              {"Pedí el alta al administrativo"}
                            </span>
                          </>)}
                        </div>
                      </>)}
                    </div>
                  </>)}
                </div>
                <div style={{"position":"relative","display":"flex","flexDirection":"column","gap":"6px"}}>
                  <label htmlFor="in-tipo" style={{"fontSize":"12px","color":"#a89c8e"}}>
                    {"Tipo de gasto"}
                  </label>
                  <input id="in-tipo" type="text" autoComplete="off" role="combobox" aria-autocomplete="list" placeholder="Escribí para buscar… ej: queso" value={v.q?.tipo ?? ''} onChange={v.qOn?.tipo} onFocus={v.qOpen?.tipo} onBlur={v.qClose} onKeyDown={v.qKey?.tipo} style={css(v.inStyle?.tipo)} />
                  <span style={{"fontSize":"12px","color":"#d9a45b"}}>
                    {`Rubro: ${s(v.formRubro)}`}
                  </span>
                  {v.show?.tipo && (<>
                    <div role="listbox" style={{"position":"absolute","top":"74px","left":"0","right":"0","zIndex":"10","background":"#2a221c","border":"1px solid #45382c","borderRadius":"10px","maxHeight":"280px","overflowY":"auto","padding":"6px","boxShadow":"0 12px 28px rgba(0,0,0,0.5)"}}>
                      {(v.sug?.tipo || []).map((o, $index) => (<Fragment key={$index}>
                        <button type="button" role="option" onMouseDown={o?.pick} style={{"display":"flex","justifyContent":"space-between","gap":"10px","width":"100%","minHeight":"40px","padding":"8px 10px","border":"none","borderRadius":"6px","background":"transparent","color":"#f3ece1","fontSize":"14px","textAlign":"left","cursor":"pointer"}}>
                          <span>
                            {s(o?.label)}
                          </span>
                          <span style={{"color":"#a89c8e","fontSize":"12px"}}>
                            {s(o?.hint)}
                          </span>
                        </button>
                      </Fragment>))}
                      {v.none?.tipo && (<>
                        <div style={{"padding":"10px","fontSize":"13px","color":"#a89c8e","display":"flex","flexDirection":"column","gap":"8px"}}>
                          {"Sin coincidencias"}
                          {v.isAdmin && (<>
                            <button type="button" onMouseDown={v.altaTipo} style={{"alignSelf":"flex-start","minHeight":"40px","padding":"0 12px","borderRadius":"8px","border":"1px solid #d9a45b","background":"transparent","color":"#d9a45b","fontSize":"13px","fontWeight":"600","cursor":"pointer"}}>
                              {"+ Dar de alta como tipo de gasto nuevo"}
                            </button>
                          </>)}
                          {v.notAdmin && (<>
                            <span>
                              {"Pedí el alta al administrativo"}
                            </span>
                          </>)}
                        </div>
                      </>)}
                    </div>
                  </>)}
                </div>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    <span>
                      {"Forma de pago"}
                    </span>
                    <select value={v.form?.pago ?? ''} onChange={v.on?.pago} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}}>
                      {(v.pagos || []).map((p, $index) => (<Fragment key={$index}>
                        <option value={p}>
                          {s(p)}
                        </option>
                      </Fragment>))}
                    </select>
                  </label>
                  {v.esCC && (<>
                    <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#d9a45b"}}>
                      <span>
                        {"Vencimiento"}
                      </span>
                      <input type="date" value={v.form?.vence ?? ''} onChange={v.on?.vence} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #d9a45b","background":"#151110","color":"#f3ece1","fontSize":"14px","colorScheme":"dark"}} />
                    </label>
                  </>)}
                </div>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  <span>
                    {"Descripción"}
                  </span>
                  <input type="text" placeholder="Ej: reposición de quesos" value={v.form?.desc ?? ''} onChange={v.on?.desc} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
                </label>
                <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                  <span style={{"fontSize":"12px","color":"#a89c8e"}}>
                    {"Comprobante · foto o PDF"}
                  </span>
                  {v.noFile && (<>
                    <label style={{"display":"flex","alignItems":"center","justifyContent":"center","gap":"10px","minHeight":"64px","border":"1px dashed #4a3a30","borderRadius":"10px","background":"#151110","color":"#d9cfc1","fontSize":"13px","cursor":"pointer","padding":"10px"}}>
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                      </svg>
                      <span>
                        {"Sacar foto o adjuntar archivo"}
                      </span>
                      <input type="file" accept="image/*,application/pdf" onChange={v.onFile} style={{"position":"absolute","width":"1px","height":"1px","opacity":"0","overflow":"hidden"}} />
                    </label>
                  </>)}
                  {v.hasFile && (<>
                    <div style={{"display":"flex","alignItems":"center","gap":"12px","padding":"8px","border":"1px solid #4f9a74","borderRadius":"10px","background":"#151110"}}>
                      {v.fileIsImg && (<>
                        <img src={v.form?.img} alt="Vista previa del comprobante" style={{"width":"56px","height":"56px","objectFit":"cover","borderRadius":"6px"}} />
                      </>)}
                      {v.fileIsPdf && (<>
                        <div style={{"width":"56px","height":"56px","borderRadius":"6px","background":"#33291f","display":"flex","alignItems":"center","justifyContent":"center","fontSize":"12px","fontWeight":"600","color":"#d9a45b"}}>
                          {"PDF"}
                        </div>
                      </>)}
                      <div style={{"flex":"1","minWidth":"0","fontSize":"13px","overflow":"hidden","textOverflow":"ellipsis","whiteSpace":"nowrap"}}>
                        {s(v.form?.imgName)}
                      </div>
                      <button type="button" onClick={v.clearFile} aria-label="Quitar comprobante" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","cursor":"pointer"}}>
                        {"✕"}
                      </button>
                    </div>
                  </>)}
                </div>
                {v.msg && (<>
                  <div style={css(v.msgStyle)}>
                    {s(v.msg)}
                  </div>
                </>)}
                <button type="submit" style={{"height":"48px","border":"none","borderRadius":"10px","background":"#a14482","color":"#f3ece1","fontWeight":"600","fontSize":"15px","cursor":"pointer","marginTop":"4px"}}>
                  {s(v.guardarTxt)}
                </button>
              </form>
              {/* 🆕 Cierre del día (ingresos), pedido del 1/12: al lado de los gastos */}
              <form onSubmit={v.guardarCierre} aria-label="Cierre del día" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
                <div>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Cierre del día"}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"4px"}}>
                    {"Ventas del día por medio de cobro · hay un cierre por día: si ya está cargado, se edita"}
                  </div>
                </div>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    <span>
                      {"Fecha"}
                      <span style={{"color":"#e3a3cc"}} aria-hidden="true">
                        {" *"}
                      </span>
                    </span>
                    <input type="date" required value={v.cierre?.fecha ?? ''} onChange={v.cOn?.fecha} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","colorScheme":"dark"}} />
                  </label>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    <span>
                      {"Cubiertos o tickets"}
                    </span>
                    <input type="text" inputMode="numeric" autoComplete="off" placeholder="Opcional" value={v.cierre?.cubiertos ?? ''} onChange={v.cOn?.cubiertos} style={{"height":"44px","padding":"0 12px","textAlign":"right","fontVariantNumeric":"tabular-nums","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
                  </label>
                </div>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                  {[['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['qr', 'QR / Mercado Pago'], ['transferencia', 'Transferencia']].map(([k, l]) => (
                    <label key={k} style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                      <span>
                        {l}
                      </span>
                      <input type="text" inputMode="decimal" autoComplete="off" placeholder="$ 0,00" value={v.cMontoView?.[k] ?? ''} onChange={v.cOn?.[k]} style={{"height":"44px","padding":"0 12px","textAlign":"right","fontVariantNumeric":"tabular-nums","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
                    </label>
                  ))}
                </div>
                <div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline","padding":"10px 0","borderTop":"1px solid #33291f","borderBottom":"1px solid #33291f"}}>
                  <span style={{"color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em"}}>
                    {"Total del día"}
                  </span>
                  <span style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"24px","fontWeight":"600","color":"#7fc4a0"}}>
                    {s(v.cTotal)}
                  </span>
                </div>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  <span>
                    {"Observaciones"}
                  </span>
                  <input type="text" placeholder="Ej: lluvia, evento privado, faltante de caja" value={v.cierre?.obs ?? ''} onChange={v.cOn?.obs} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
                </label>
                <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                  <span style={{"fontSize":"12px","color":"#a89c8e"}}>
                    {"Comprobante · foto o PDF (opcional)"}
                  </span>
                  {v.cNoFile && (<>
                    <label style={{"position":"relative","display":"flex","alignItems":"center","justifyContent":"center","gap":"10px","minHeight":"64px","border":"1px dashed #4a3a30","borderRadius":"10px","background":"#151110","color":"#d9cfc1","fontSize":"13px","cursor":"pointer","padding":"10px"}}>
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                      </svg>
                      <span>
                        {"Sacar foto o adjuntar archivo"}
                      </span>
                      <input type="file" accept="image/*,application/pdf" onChange={v.cOnFile} style={{"position":"absolute","width":"1px","height":"1px","opacity":"0","overflow":"hidden"}} />
                    </label>
                  </>)}
                  {v.cHasFile && (<>
                    <div style={{"display":"flex","alignItems":"center","gap":"12px","padding":"8px","border":"1px solid #4f9a74","borderRadius":"10px","background":"#151110"}}>
                      {v.cFileIsImg && (<>
                        <img src={v.cierre?.img} alt="Vista previa del comprobante" style={{"width":"56px","height":"56px","objectFit":"cover","borderRadius":"6px"}} />
                      </>)}
                      {v.cFileIsPdf && (<>
                        <div style={{"width":"56px","height":"56px","borderRadius":"6px","background":"#33291f","display":"flex","alignItems":"center","justifyContent":"center","fontSize":"12px","fontWeight":"600","color":"#d9a45b"}}>
                          {"PDF"}
                        </div>
                      </>)}
                      <div style={{"flex":"1","minWidth":"0","fontSize":"13px","overflow":"hidden","textOverflow":"ellipsis","whiteSpace":"nowrap"}}>
                        {s(v.cierre?.imgName)}
                      </div>
                      <button type="button" onClick={v.cClearFile} aria-label="Quitar comprobante" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","cursor":"pointer"}}>
                        {"✕"}
                      </button>
                    </div>
                  </>)}
                </div>
                {v.cExiste && (<>
                  <div style={{"fontSize":"12px","color":"#d9a45b"}}>
                    {s(v.cExisteTxt)}
                  </div>
                </>)}
                {v.cMsg && (<>
                  <div style={css(v.cMsgStyle)}>
                    {s(v.cMsg)}
                  </div>
                </>)}
                <button type="submit" style={{"height":"48px","border":"none","borderRadius":"10px","background":"#a14482","color":"#f3ece1","fontWeight":"600","fontSize":"15px","cursor":"pointer","marginTop":"4px"}}>
                  {s(v.cGuardarTxt)}
                </button>
              </form>
              </div>
              <section aria-label="Últimos cargados" style={{"flex":"999 1 520px","minWidth":"0","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"10px","boxSizing":"border-box"}}>
                <div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline"}}>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Últimos cargados"}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                    {`Hoy: ${s(v.cargadosHoy)}`}
                  </div>
                </div>
                {(v.ultimos || []).map((r, $index) => (<Fragment key={$index}>
                  <div style={{"display":"flex","alignItems":"center","gap":"12px","padding":"10px 0","borderBottom":"1px solid #2a221c"}}>
                    <div style={{"width":"52px","color":"#a89c8e","fontSize":"12px"}}>
                      {s(r?.fechaC)}
                    </div>
                    <div style={{"flex":"1","minWidth":"0"}}>
                      <div style={{"fontWeight":"500"}}>
                        {s(r?.proveedor)}
                      </div>
                      <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                        {s(r?.sub)}
                      </div>
                      {r?.inc && (<>
                        <button type="button" onClick={r?.edit} style={{"marginTop":"6px","height":"28px","padding":"0 10px","borderRadius":"999px","border":"1px solid #d9a45b","background":"transparent","color":"#d9a45b","fontSize":"11px","fontWeight":"600","cursor":"pointer"}}>
                          {"INCOMPLETO · completar"}
                        </button>
                      </>)}
                    </div>
                    <div style={{"fontWeight":"600","fontVariantNumeric":"tabular-nums"}}>
                      {s(r?.montoF)}
                    </div>
                    {r?.hasImg && (<>
                      <button type="button" onClick={r?.ver} aria-label="Ver comprobante" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #4f9a74","background":"transparent","color":"#9fdcbc","cursor":"pointer"}}>
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                        </svg>
                      </button>
                    </>)}
                    {r?.puede && (<>
                    <button type="button" onClick={r?.del} aria-label="Eliminar movimiento" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","cursor":"pointer"}}>
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
                      </svg>
                    </button>
                    </>)}
                  </div>
                </Fragment>))}
              </section>
            </div>
          </div>
        </>)}
        {v.tabResumen && (<>
          <div style={{"display":"flex","flexDirection":"column","gap":"20px"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"12px 20px","flexWrap":"wrap","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"12px 16px"}}>
              <div role="group" aria-label="Mes" style={{"display":"flex","gap":"6px","flexWrap":"wrap"}}>
                {(v.monthChips || []).map((c, $index) => (<Fragment key={$index}>
                  <button type="button" onClick={c?.pick} style={css(c?.style)}>
                    {s(c?.label)}
                  </button>
                </Fragment>))}
              </div>
              <div style={{"display":"flex","alignItems":"center","gap":"10px","marginLeft":"auto"}}>
                <span style={{"fontSize":"13px","color":"#a89c8e"}}>
                  {"Ver por"}
                </span>
                <div role="group" aria-label="Ver por gasto o caja" style={{"display":"flex","background":"#151110","border":"1px solid #33291f","borderRadius":"10px","padding":"3px"}}>
                  <button type="button" onClick={v.setGasto} style={css(v.gastoBtn)}>
                    {"Gasto"}
                  </button>
                  <button type="button" onClick={v.setCaja} style={css(v.cajaBtn)}>
                    {"Caja"}
                  </button>
                </div>
              </div>
              <div style={{"flexBasis":"100%","fontSize":"12px","color":"#a89c8e"}}>
                {s(v.vistaTxt)}
              </div>
            </div>
            <section aria-label="Indicadores" style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(240px, 1fr))","gap":"14px"}}>
              {(v.kpis || []).map((k, $index) => (<Fragment key={$index}>
                <div style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"18px 20px"}}>
                  <div style={{"color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em"}}>
                    {s(k?.label)}
                  </div>
                  <div style={css(k?.valStyle)}>
                    {s(k?.value)}
                  </div>
                  <div style={css(k?.subStyle)}>
                    {s(k?.sub)}
                  </div>
                </div>
              </Fragment>))}
            </section>
            {v.hayVentasKpis && (<>
              <section aria-label="Ventas y resultado" style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(240px, 1fr))","gap":"14px"}}>
                {(v.ventasKpis || []).map((k, $index) => (<Fragment key={$index}>
                  <div style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"18px 20px"}}>
                    <div style={{"color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em"}}>
                      {s(k?.label)}
                    </div>
                    <div style={css(k?.valStyle)}>
                      {s(k?.value)}
                    </div>
                    <div style={css(k?.subStyle)}>
                      {s(k?.sub)}
                    </div>
                  </div>
                </Fragment>))}
              </section>
            </>)}
            {v.hayAlertas && (<>
              <section aria-label="Alertas" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"12px"}}>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {s(v.alertTitle)}
                </div>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(260px, 1fr))","gap":"12px"}}>
                  {(v.alertas || []).map((a, $index) => (<Fragment key={$index}>
                    <div style={css(a?.box)}>
                      <div style={css(a?.tagStyle)}>
                        {s(a?.tag)}
                      </div>
                      <div style={{"fontWeight":"600","marginTop":"6px"}}>
                        {s(a?.title)}
                      </div>
                      <div style={{"color":"#a89c8e","fontSize":"13px","marginTop":"4px"}}>
                        {s(a?.detail)}
                      </div>
                    </div>
                  </Fragment>))}
                </div>
              </section>
            </>)}
            <div style={{"display":"flex","flexWrap":"wrap","gap":"20px","alignItems":"flex-start"}}>
              <section aria-label="Gasto mensual" style={{"flex":"1 1 420px","minWidth":"0","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"16px","boxSizing":"border-box"}}>
                <div>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Gasto por mes"}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"2px"}}>
                    {s(v.barsSub)}
                  </div>
                  {v.hayVentas && (<>
                    <div style={{"display":"flex","gap":"16px","marginTop":"8px","fontSize":"12px","color":"#a89c8e"}}>
                      <span style={{"display":"flex","alignItems":"center","gap":"6px"}}>
                        <span style={{"width":"10px","height":"10px","borderRadius":"3px","background":"#a14482"}}>
                        </span>
                        {"Gastos"}
                      </span>
                      <span style={{"display":"flex","alignItems":"center","gap":"6px"}}>
                        <span style={{"width":"10px","height":"10px","borderRadius":"3px","background":"#4f9a74"}}>
                        </span>
                        {"Ventas"}
                      </span>
                    </div>
                  </>)}
                </div>
                <div style={{"height":"280px","display":"flex","alignItems":"flex-end","gap":"14px","borderBottom":"1px solid #45382c"}}>
                  {(v.bars || []).map((b, $index) => (<Fragment key={$index}>
                    <button type="button" onClick={b?.pick} aria-label={b?.label} style={css(b?.colStyle)}>
                      <div style={{"fontSize":"12px","fontWeight":"600","color":"#f3ece1"}}>
                        {s(b?.val)}
                        {v.hayVentas && b?.hayV && (<>
                          <span style={{"color":"#7fc4a0"}}>
                            {` · ${s(b?.ventasVal)}`}
                          </span>
                        </>)}
                      </div>
                      {!v.hayVentas && (<>
                        <div style={css(b?.style)}>
                        </div>
                      </>)}
                      {v.hayVentas && (<>
                        <div style={{"width":"100%","maxWidth":"92px","height":"82%","display":"flex","alignItems":"flex-end","justifyContent":"center","gap":"4px"}}>
                          <div style={css(b?.gastoStyle)}>
                          </div>
                          <div style={css(b?.ventaStyle)}>
                          </div>
                        </div>
                      </>)}
                    </button>
                  </Fragment>))}
                </div>
                <div style={{"display":"flex","gap":"14px","marginTop":"-8px"}}>
                  {(v.bars || []).map((b, $index) => (<Fragment key={$index}>
                    <div style={{"flex":"1","textAlign":"center","fontSize":"12px","color":"#a89c8e"}}>
                      {s(b?.label)}
                    </div>
                  </Fragment>))}
                </div>
              </section>
              <section aria-label="Composición del gasto" style={{"flex":"1.3 1 480px","minWidth":"0","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"4px","boxSizing":"border-box"}}>
                <div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline","gap":"10px","flexWrap":"wrap"}}>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {`En qué se fue la plata · ${s(v.resLbl)}`}
                  </div>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"22px","fontWeight":"600"}}>
                    {s(v.resTotF)}
                  </div>
                </div>
                <div style={{"color":"#a89c8e","fontSize":"12px","marginBottom":"10px"}}>
                  {"Total del mes → rubro → categoría · % sobre el total del mes"}
                </div>
                {(v.compo || []).map((g, $index) => (<Fragment key={$index}>
                  <div style={{"padding":"10px 0 8px","borderTop":"1px solid #33291f"}}>
                    <div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline","gap":"10px"}}>
                      <span style={{"display":"flex","alignItems":"center","gap":"8px","fontWeight":"600","fontSize":"14px"}}>
                        <span style={css(g?.dot)}>
                        </span>
                        {s(g?.name)}
                      </span>
                      <span style={{"whiteSpace":"nowrap","fontVariantNumeric":"tabular-nums"}}>
                        <span style={{"fontWeight":"600"}}>
                          {s(g?.val)}
                        </span>
                        {' '}
                        <span style={css(g?.pctStyle)}>
                          {s(g?.pct)}
                        </span>
                      </span>
                    </div>
                    <div style={{"height":"8px","background":"#33291f","borderRadius":"4px","overflow":"hidden","margin":"8px 0 6px"}}>
                      <div style={css(g?.bar)}>
                      </div>
                    </div>
                    {(g?.cats || []).map((c, $index) => (<Fragment key={$index}>
                      <div style={{"display":"flex","justifyContent":"space-between","gap":"10px","padding":"4px 0 4px 18px","fontSize":"13px","color":"#d9cfc1"}}>
                        <span>
                          {s(c?.name)}
                        </span>
                        <span style={{"whiteSpace":"nowrap","fontVariantNumeric":"tabular-nums"}}>
                          {`${s(c?.val)} `}
                          <span style={{"display":"inline-block","minWidth":"44px","textAlign":"right","color":"#a89c8e"}}>
                            {s(c?.pct)}
                          </span>
                        </span>
                      </div>
                    </Fragment>))}
                  </div>
                </Fragment>))}
              </section>
            </div>
          </div>
        </>)}
        {v.tabComp && (<>
          <div style={{"display":"flex","flexDirection":"column","gap":"20px"}}>
            <section aria-label="Elegir períodos" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexWrap":"wrap","alignItems":"flex-end","gap":"14px"}}>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#e3a3cc","fontWeight":"600"}}>
                {"PERÍODO A "}
                <select value={v.cmpA ?? ''} onChange={v.setA} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","minWidth":"190px","borderColor":"#a14482"}}>
                  {(v.monthOpts || []).map((o, $index) => (<Fragment key={$index}>
                    <option value={o?.v}>
                      {s(o?.l)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <button type="button" onClick={v.swapAB} aria-label="Invertir períodos" style={{"height":"44px","width":"44px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#a89c8e","cursor":"pointer","fontSize":"16px"}}>
                {"⇄"}
              </button>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#c9bcb0","fontWeight":"600"}}>
                {"PERÍODO B "}
                <select value={v.cmpB ?? ''} onChange={v.setB} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","minWidth":"190px"}}>
                  {(v.monthOpts || []).map((o, $index) => (<Fragment key={$index}>
                    <option value={o?.v}>
                      {s(o?.l)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <div style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Rango "}
                <div role="group" aria-label="Rango de días" style={{"display":"flex","background":"#151110","border":"1px solid #33291f","borderRadius":"10px","padding":"3px"}}>
                  <button type="button" onClick={v.setSame} style={css(v.sameBtn)}>
                    {"Mismos días"}
                  </button>
                  <button type="button" onClick={v.setFull} style={css(v.fullBtn)}>
                    {"Mes completo"}
                  </button>
                </div>
              </div>
              <div style={{"flex":"1","minWidth":"200px","color":"#a89c8e","fontSize":"12px","alignSelf":"center"}}>
                {`${s(v.rangoTxt)} · "Mismos días" compara parejo cuando uno de los meses está en curso.`}
              </div>
            </section>
            {v.hayAviso2 && (<>
              <div style={{"background":"#2a2318","border":"1px solid #6b5530","borderRadius":"12px","padding":"12px 16px","color":"#d9a45b","fontSize":"13px"}}>
                {`⚠ ${s(v.avisoTxt)}`}
              </div>
            </>)}
            <section aria-label="Totales" style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(240px, 1fr))","gap":"14px"}}>
              {(v.cmpKpis || []).map((k, $index) => (<Fragment key={$index}>
                <div style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"18px 20px"}}>
                  <div style={{"color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em"}}>
                    {s(k?.label)}
                  </div>
                  <div style={css(k?.valStyle)}>
                    {s(k?.value)}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"6px"}}>
                    {s(k?.sub)}
                  </div>
                </div>
              </Fragment>))}
            </section>
            {v.hayCmpVentas && (<>
              <section aria-label="Ventas y resultado A vs. B" style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(240px, 1fr))","gap":"14px"}}>
                {(v.cmpVentasKpis || []).map((k, $index) => (<Fragment key={$index}>
                  <div style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"18px 20px"}}>
                    <div style={{"color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em"}}>
                      {s(k?.label)}
                    </div>
                    <div style={css(k?.valStyle)}>
                      {s(k?.value)}
                    </div>
                    <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"6px"}}>
                      {s(k?.sub)}
                    </div>
                  </div>
                </Fragment>))}
              </section>
            </>)}
            <div style={{"display":"flex","flexWrap":"wrap","gap":"20px"}}>
              <section aria-label="Top 5 subas por categoría" style={{"flex":"1 1 420px","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"12px","boxSizing":"border-box"}}>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {"Top 5 subas por categoría"}
                </div>
                {(v.subas || []).map((r, $index) => (<Fragment key={$index}>
                  <div style={{"display":"flex","flexDirection":"column","gap":"5px"}}>
                    <div style={{"display":"flex","justifyContent":"space-between","gap":"10px","fontSize":"13px"}}>
                      <span style={{"fontWeight":"500"}}>
                        {`${s(r?.name)} `}
                        <span style={{"color":"#a89c8e","fontWeight":"400"}}>
                          {`· ${s(r?.rubro)}`}
                        </span>
                      </span>
                      <span style={{"whiteSpace":"nowrap"}}>
                        <span style={{"fontWeight":"600"}}>
                          {s(r?.dif)}
                        </span>
                        {' '}
                        <span style={css(r?.vStyle)}>
                          {s(r?.v)}
                        </span>
                      </span>
                    </div>
                    <div style={{"height":"6px","background":"#33291f","borderRadius":"3px","overflow":"hidden"}}>
                      <div style={css(r?.bar)}>
                      </div>
                    </div>
                    <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                      {s(r?.ab)}
                    </div>
                  </div>
                </Fragment>))}
                {v.subasEmpty && (<>
                  <div style={{"color":"#a89c8e","fontSize":"13px"}}>
                    {"Ninguna categoría bajó."}
                  </div>
                </>)}
              </section>
              <section aria-label="Top 5 bajas por categoría" style={{"flex":"1 1 420px","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"12px","boxSizing":"border-box"}}>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {"Top 5 bajas por categoría"}
                </div>
                {(v.bajas || []).map((r, $index) => (<Fragment key={$index}>
                  <div style={{"display":"flex","flexDirection":"column","gap":"5px"}}>
                    <div style={{"display":"flex","justifyContent":"space-between","gap":"10px","fontSize":"13px"}}>
                      <span style={{"fontWeight":"500"}}>
                        {`${s(r?.name)} `}
                        <span style={{"color":"#a89c8e","fontWeight":"400"}}>
                          {`· ${s(r?.rubro)}`}
                        </span>
                      </span>
                      <span style={{"whiteSpace":"nowrap"}}>
                        <span style={{"fontWeight":"600"}}>
                          {s(r?.dif)}
                        </span>
                        {' '}
                        <span style={css(r?.vStyle)}>
                          {s(r?.v)}
                        </span>
                      </span>
                    </div>
                    <div style={{"height":"6px","background":"#33291f","borderRadius":"3px","overflow":"hidden"}}>
                      <div style={css(r?.bar)}>
                      </div>
                    </div>
                    <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                      {s(r?.ab)}
                    </div>
                  </div>
                </Fragment>))}
                {v.bajasEmpty && (<>
                  <div style={{"color":"#a89c8e","fontSize":"13px"}}>
                    {"Ninguna categoría bajó."}
                  </div>
                </>)}
              </section>
            </div>
            <section aria-label="Variación por proveedor" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"12px"}}>
              <div>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {`Proveedores con mayor variación · ${s(v.labA)} vs. ${s(v.labB)}`}
                </div>
                <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"2px"}}>
                  {"¿Compré más veces o me cobraron más caro? · más compras = consumo · ticket más alto = posible aumento de precio"}
                </div>
              </div>
              <div style={{"overflowX":"auto"}}>
                <table style={{"width":"100%","minWidth":"820px","borderCollapse":"collapse","fontSize":"13px"}}>
                  <thead>
                    <tr style={{"textAlign":"right","color":"#a89c8e","fontSize":"11px","textTransform":"uppercase","letterSpacing":"0.05em"}}>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500","textAlign":"left"}}>
                        {"Proveedor"}
                      </th>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500","color":"#e3a3cc"}}>
                        {"A · total"}
                      </th>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                        {"B · total"}
                      </th>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                        {"Diferencia"}
                      </th>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                        {"Compras A / B"}
                      </th>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                        {"Ticket prom. A / B"}
                      </th>
                      <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500","textAlign":"left"}}>
                        {"Lectura"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(v.provVar || []).map((r, $index) => (<Fragment key={$index}>
                      <tr style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","textAlign":"left","fontWeight":"500"}}>
                          {`${s(r?.name)} `}
                          <div style={{"color":"#a89c8e","fontSize":"11px","fontWeight":"400"}}>
                            {s(r?.cat)}
                          </div>
                        </td>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","fontWeight":"600","whiteSpace":"nowrap"}}>
                          {s(r?.a)}
                        </td>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","color":"#a89c8e","whiteSpace":"nowrap"}}>
                          {s(r?.b)}
                        </td>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","whiteSpace":"nowrap"}}>
                          <span style={css(r?.vStyle)}>
                            {s(r?.dif)}
                          </span>
                        </td>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c"}}>
                          {s(r?.n)}
                        </td>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","whiteSpace":"nowrap"}}>
                          {s(r?.tk)}
                        </td>
                        <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","textAlign":"left"}}>
                          <span style={css(r?.lecStyle)}>
                            {s(r?.lec)}
                          </span>
                        </td>
                      </tr>
                    </Fragment>))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>)}
        {v.tabProv && (<>
          <div style={{"display":"flex","flexDirection":"column","gap":"20px"}}>
            <div style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"14px 18px","display":"flex","flexWrap":"wrap","gap":"8px 24px","alignItems":"baseline"}}>
              <span style={{"fontSize":"13px","color":"#a89c8e"}}>
                {"Cuenta corriente:"}
              </span>
              {v.sinVenc && (<>
                <span style={{"fontSize":"13px","color":"#9fdcbc"}}>
                  {"sin compras a cuenta pendientes"}
                </span>
              </>)}
              <span style={{"fontSize":"15px"}}>
                <span style={{"color":"#a89c8e"}}>
                  {"Deuda total "}
                </span>
                <span style={{"fontWeight":"700","color":"#d9a45b"}}>
                  {s(v.ccDeuda)}
                </span>
              </span>
              <span style={{"fontSize":"15px"}}>
                <span style={{"color":"#a89c8e"}}>
                  {"Vencido "}
                </span>
                <span style={css(v.ccVencStyle)}>
                  {s(v.ccVencido)}
                </span>
              </span>
              <span style={{"fontSize":"15px"}}>
                <span style={{"color":"#a89c8e"}}>
                  {"Vence en 7 días "}
                </span>
                <span style={{"fontWeight":"700"}}>
                  {s(v.ccSemana)}
                </span>
              </span>
            </div>
            {v.hayPend && (<>
              <div style={{"display":"flex","flexWrap":"wrap","gap":"20px"}}>
                <section aria-label="Vencimientos" style={{"flex":"999 1 560px","minWidth":"0","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"10px","boxSizing":"border-box"}}>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Vencimientos · cuenta corriente"}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"-6px"}}>
                    {"Compras a cuenta pendientes, ordenadas por vencimiento · marcá varias para pagarlas juntas"}
                  </div>
                  {v.hayPaySel && (<>
                    <button type="button" onClick={v.payMany} style={{"alignSelf":"flex-start","height":"40px","padding":"0 16px","borderRadius":"10px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","fontSize":"13px","cursor":"pointer"}}>
                      {s(v.paySelTxt)}
                    </button>
                  </>)}
                  {(v.venc || []).map((vv, $index) => (<Fragment key={$index}>
                    <div style={{"display":"flex","alignItems":"center","gap":"12px","padding":"10px 0","borderBottom":"1px solid #2a221c","flexWrap":"wrap"}}>
                      <input type="checkbox" checked={!!vv?.sel} onChange={vv?.toggle} aria-label="Seleccionar para pagar" style={{"width":"20px","height":"20px","accentColor":"#d9a45b","cursor":"pointer"}} />
                      <span style={css(vv?.tagStyle)}>
                        {s(vv?.tag)}
                      </span>
                      <div style={{"flex":"1","minWidth":"160px"}}>
                        <div style={{"fontWeight":"500"}}>
                          {s(vv?.proveedor)}
                        </div>
                        <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                          {`Compra ${s(vv?.fechaC)} · vence ${s(vv?.venceC)} · ${s(vv?.tipo)}`}
                        </div>
                      </div>
                      <div style={{"fontWeight":"600","fontVariantNumeric":"tabular-nums"}}>
                        {s(vv?.montoF)}
                      </div>
                      <button type="button" onClick={vv?.pagar} style={{"height":"36px","padding":"0 14px","borderRadius":"8px","border":"1px solid #d9a45b","background":"transparent","color":"#d9a45b","fontSize":"12px","fontWeight":"600","cursor":"pointer"}}>
                        {"Marcar pagado"}
                      </button>
                    </div>
                  </Fragment>))}
                  {v.sinVenc && (<>
                    <div style={{"color":"#9fdcbc"}}>
                      {"No hay compras a cuenta pendientes."}
                    </div>
                  </>)}
                </section>
                <section aria-label="Deuda por proveedor" style={{"flex":"1 1 340px","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"12px","boxSizing":"border-box"}}>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Saldo por proveedor"}
                  </div>
                  {(v.deudaRows || []).map((r, $index) => (<Fragment key={$index}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                      <div style={{"display":"flex","justifyContent":"space-between","fontSize":"13px"}}>
                        <span>
                          {s(r?.name)}
                        </span>
                        <span style={{"color":"#d9a45b","fontWeight":"600"}}>
                          {s(r?.val)}
                        </span>
                      </div>
                      <div style={{"height":"6px","background":"#33291f","borderRadius":"3px","overflow":"hidden"}}>
                        <div style={css(r?.style)}>
                        </div>
                      </div>
                    </div>
                  </Fragment>))}
                </section>
              </div>
            </>)}
            <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"12px","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"14px 18px"}}>
              <label style={{"display":"flex","alignItems":"center","gap":"10px","fontSize":"13px","color":"#a89c8e"}}>
                {"Ver proveedores de "}
                <select value={v.provMes ?? ''} onChange={v.setProvMes} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px","minWidth":"200px"}}>
                  <option value="">
                    {s(v.todosMesesLbl)}
                  </option>
                  {(v.monthOpts || []).map((o, $index) => (<Fragment key={$index}>
                    <option value={o?.v}>
                      {s(o?.l)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <div role="group" aria-label="Mes anterior o siguiente" style={{"display":"flex","gap":"6px"}}>
                <button type="button" onClick={v.provPrev} aria-label="Mes anterior" style={{"height":"40px","width":"40px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"‹"}
                </button>
                <button type="button" onClick={v.provNext} aria-label="Mes siguiente" style={{"height":"40px","width":"40px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"›"}
                </button>
              </div>
            </div>
            <div style={{"display":"flex","flexWrap":"wrap","gap":"20px"}}>
              <section aria-label="Top 10 proveedores" style={{"flex":"1 1 480px","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"12px","boxSizing":"border-box"}}>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {`Top 10 proveedores · ${s(v.provMesLbl)}`}
                </div>
                <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"-6px"}}>
                  {"Sin sueldos, alquiler, impuestos ni gastos sin proveedor fijo · tocá uno para ver su evolución mes a mes"}
                </div>
                {(v.top10 || []).map((r, $index) => (<Fragment key={$index}>
                  <button type="button" onClick={r?.go} title="Ver sus movimientos mes a mes" style={{"display":"flex","alignItems":"center","gap":"12px","width":"100%","padding":"6px 4px","border":"none","borderRadius":"8px","background":"transparent","color":"#f3ece1","fontFamily":"inherit","textAlign":"left","cursor":"pointer"}}>
                    <div style={{"width":"22px","color":"#a89c8e","fontSize":"12px","textAlign":"right"}}>
                      {s(r?.pos)}
                    </div>
                    <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"5px"}}>
                      <div style={{"display":"flex","justifyContent":"space-between","fontSize":"13px","gap":"8px"}}>
                        <span>
                          {`${s(r?.name)} `}
                          <span style={{"color":"#a89c8e"}}>
                            {`· ${s(r?.cat)}`}
                          </span>
                        </span>
                        <span style={{"fontWeight":"600"}}>
                          {s(r?.val)}
                        </span>
                      </div>
                      <div style={{"height":"6px","background":"#33291f","borderRadius":"3px","overflow":"hidden"}}>
                        <div style={css(r?.style)}>
                        </div>
                      </div>
                    </div>
                  </button>
                </Fragment>))}
              </section>
            </div>
          </div>
        </>)}
        {v.tabMov && (<>
          <section aria-label="Movimientos" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"16px"}}>
            <div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline","flexWrap":"wrap","gap":"8px"}}>
              <div style={{"display":"flex","alignItems":"center","gap":"12px","flexWrap":"wrap"}}>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {"Movimientos"}
                </div>
                <div role="group" aria-label="Gastos o ingresos" style={{"display":"flex","background":"#151110","border":"1px solid #33291f","borderRadius":"10px","padding":"3px"}}>
                  <button type="button" onClick={v.verGastos} style={css(v.movGBtn)}>
                    {"Gastos"}
                  </button>
                  <button type="button" onClick={v.verIngresos} style={css(v.movIBtn)}>
                    {"Ingresos"}
                  </button>
                </div>
                {v.hayInc && (<>
                  <button type="button" onClick={v.verInc} style={{"height":"32px","padding":"0 12px","borderRadius":"999px","border":"1px solid #6b2f3a","background":"#3a1d22","color":"#f2a3b1","fontSize":"12px","fontWeight":"600","cursor":"pointer"}}>
                    {s(v.incTxt)}
                  </button>
                </>)}
              </div>
              <div style={{"fontSize":"13px"}}>
                <span style={{"color":"#a89c8e"}}>
                  {`${s(v.fCount)} · `}
                </span>
                <span style={{"fontWeight":"600"}}>
                  {s(v.fTotal)}
                </span>
              </div>
            </div>
            <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(170px, 1fr))","gap":"10px","alignItems":"end"}}>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Mes "}
                <select value={v.f?.mes ?? ''} onChange={v.fOn?.mes} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todos"}
                  </option>
                  {(v.monthOptsDesc || []).map((o, $index) => (<Fragment key={$index}>
                    <option value={o?.v}>
                      {s(o?.l)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              {v.movGastos && (<>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Rubro "}
                <select value={v.f?.rubro ?? ''} onChange={v.fOn?.rubro} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todos"}
                  </option>
                  {(v.rubroNames || []).map((c, $index) => (<Fragment key={$index}>
                    <option value={c}>
                      {s(c)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Tipo de gasto "}
                <select value={v.f?.tipo ?? ''} onChange={v.fOn?.tipo} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todos"}
                  </option>
                  {(v.cats || []).map((c, $index) => (<Fragment key={$index}>
                    <option value={c}>
                      {s(c)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Proveedor "}
                <select value={v.f?.prov ?? ''} onChange={v.fOn?.prov} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todos"}
                  </option>
                  {(v.prov || []).map((c, $index) => (<Fragment key={$index}>
                    <option value={c}>
                      {s(c)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Forma de pago "}
                <select value={v.f?.pago ?? ''} onChange={v.fOn?.pago} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todas"}
                  </option>
                  {(v.pagos || []).map((c, $index) => (<Fragment key={$index}>
                    <option value={c}>
                      {s(c)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Estado "}
                <select value={v.f?.estado ?? ''} onChange={v.fOn?.estado} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todos"}
                  </option>
                  <option value="inc">
                    {"Incompletos"}
                  </option>
                  <option value="pend">
                    {"Pendientes de pago"}
                  </option>
                  <option value="sinimg">
                    {"Sin comprobante"}
                  </option>
                </select>
              </label>
              </>)}
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Cargado por "}
                <select value={v.f?.por ?? ''} onChange={v.fOn?.por} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}}>
                  <option value="">
                    {"Todos"}
                  </option>
                  {(v.porOpts || []).map((c, $index) => (<Fragment key={$index}>
                    <option value={c}>
                      {s(c)}
                    </option>
                  </Fragment>))}
                </select>
              </label>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Buscar "}
                <input type="text" placeholder={v.movGastos ? "Descripción o proveedor" : "Observaciones"} value={v.f?.txt ?? ''} onChange={v.fOn?.txt} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px"}} />
              </label>
            </div>
            <div style={{"display":"flex","justifyContent":"flex-end"}}>
              <button type="button" onClick={v.fClear} style={{"height":"36px","padding":"0 14px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","fontSize":"12px","cursor":"pointer"}}>
                {"Limpiar filtros"}
              </button>
            </div>
            {v.evoOpen && (<>
              <div style={{"background":"#151110","border":"1px solid #45382c","borderRadius":"12px","padding":"14px 16px","display":"flex","flexDirection":"column","gap":"10px"}}>
                <div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline","gap":"10px","flexWrap":"wrap"}}>
                  <div style={{"fontWeight":"600"}}>
                    {`${s(v.evoTitle)} · mes a mes`}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                    {`Tocá un mes para filtrar la tabla · ${s(v.evoTotal)}`}
                  </div>
                </div>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(150px, 1fr))","gap":"10px"}}>
                  {(v.evo || []).map((e, $index) => (<Fragment key={$index}>
                    <button type="button" onClick={e?.pick} style={css(e?.box)}>
                      <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                        {s(e?.mes)}
                      </div>
                      <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"20px","fontWeight":"600","marginTop":"4px"}}>
                        {s(e?.val)}
                      </div>
                      <div style={{"color":"#a89c8e","fontSize":"12px","marginTop":"2px"}}>
                        {s(e?.n)}
                      </div>
                      <div style={{"marginTop":"6px"}}>
                        <span style={css(e?.vStyle)}>
                          {s(e?.v)}
                        </span>
                      </div>
                    </button>
                  </Fragment>))}
                </div>
                {v.evoSinMonto && (<>
                  <div style={{"color":"#d9a45b","fontSize":"12px"}}>
                    {s(v.evoSinMontoTxt)}
                  </div>
                </>)}
              </div>
            </>)}
            {v.movIngresos && (<>
            <div style={{"overflow":"auto","maxHeight":"620px","border":"1px solid #2a221c","borderRadius":"10px"}}>
              <table style={{"width":"100%","minWidth":"1260px","borderCollapse":"collapse","fontSize":"13px"}}>
                <thead>
                  <tr style={{"textAlign":"left","color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.05em","position":"sticky","top":"0","background":"#1e1814"}}>
                    {['Fecha', 'Efectivo', 'Tarjeta', 'QR / Mercado Pago', 'Transferencia', 'Total', 'Cubiertos', 'Observaciones', 'Comprob.', 'Cargado por'].map((h, i) => (
                      <th key={h} style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500","textAlign":i >= 1 && i <= 6 ? "right" : "left"}}>
                        {h}
                      </th>
                    ))}
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f"}}>
                      <span style={{"position":"absolute","width":"1px","height":"1px","overflow":"hidden","clip":"rect(0 0 0 0)"}}>
                        {"Acciones"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(v.ingRows || []).map((r, $index) => (<Fragment key={$index}>
                    <tr>
                      <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","color":"#a89c8e"}}>
                        {s(r?.fechaF)}
                      </td>
                      {['efectivoF', 'tarjetaF', 'qrF', 'transferenciaF'].map((k) => (
                        <td key={k} style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","textAlign":"right","whiteSpace":"nowrap","fontVariantNumeric":"tabular-nums","color":"#d9cfc1"}}>
                          {s(r?.[k])}
                        </td>
                      ))}
                      <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","textAlign":"right","whiteSpace":"nowrap","fontVariantNumeric":"tabular-nums","fontWeight":"600","color":"#9fdcbc"}}>
                        {s(r?.totalF)}
                      </td>
                      <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","textAlign":"right","color":"#a89c8e"}}>
                        {s(r?.cub)}
                      </td>
                      <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","color":"#a89c8e"}}>
                        {s(r?.obsF)}
                      </td>
                      <td style={{"padding":"4px 12px","borderBottom":"1px solid #2a221c"}}>
                        {r?.hasImg && (<>
                          <button type="button" onClick={r?.ver} style={{"height":"30px","padding":"0 12px","borderRadius":"999px","border":"1px solid #4f9a74","background":"transparent","color":"#9fdcbc","fontSize":"12px","cursor":"pointer"}}>
                            {"Ver"}
                          </button>
                        </>)}
                        {r?.noImg && (<>
                          <span style={{"color":"#7a6e62"}}>
                            {"—"}
                          </span>
                        </>)}
                      </td>
                      <td style={{"padding":"8px 12px","borderBottom":"1px solid #2a221c","whiteSpace":"nowrap"}}>
                        <div style={css(r?.porStyle)}>
                          {s(r?.por)}
                        </div>
                        {r?.porSub && (<>
                          <div style={{"color":"#a89c8e","fontSize":"11px","marginTop":"2px"}}>
                            {s(r?.porSub)}
                          </div>
                        </>)}
                      </td>
                      <td style={{"padding":"4px 12px","borderBottom":"1px solid #2a221c","textAlign":"right","whiteSpace":"nowrap"}}>
                        {r?.puede && (<>
                          <button type="button" onClick={r?.edit} aria-label="Editar cierre" style={{"width":"34px","height":"34px","borderRadius":"8px","cursor":"pointer","background":"transparent","border":"1px solid #33291f","color":"#a89c8e"}}>
                            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                            </svg>
                          </button>
                        </>)}
                      </td>
                    </tr>
                  </Fragment>))}
                </tbody>
              </table>
              {v.sinIng && (<>
                <div style={{"padding":"24px","textAlign":"center","color":"#a89c8e"}}>
                  {"Todavía no hay cierres de caja en este período · se cargan en Carga → Cierre del día."}
                </div>
              </>)}
            </div>
            </>)}
            {v.movGastos && (<>
            <div style={{"overflow":"auto","maxHeight":"620px","border":"1px solid #2a221c","borderRadius":"10px"}}>
              <table style={{"width":"100%","minWidth":"1260px","borderCollapse":"collapse","fontSize":"13px"}}>
                <thead>
                  <tr style={{"textAlign":"left","color":"#a89c8e","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.05em","position":"sticky","top":"0","background":"#1e1814"}}>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Fecha"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Proveedor"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Tipo de gasto"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500","textAlign":"right"}}>
                      {"Monto"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Forma de pago"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Descripción"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Estado"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Comprob."}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f","fontWeight":"500"}}>
                      {"Cargado por"}
                    </th>
                    <th style={{"padding":"10px 12px","borderBottom":"1px solid #33291f"}}>
                      <span style={{"position":"absolute","width":"1px","height":"1px","overflow":"hidden","clip":"rect(0 0 0 0)"}}>
                        {"Acciones"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(v.rows || []).map((r, $index) => (<Fragment key={$index}>
                    <tr>
                      <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","color":"#a89c8e"}}>
                        {s(r?.fechaF)}
                      </td>
                      <td style={css(r?.provTd)}>
                        {s(r?.proveedor)}
                      </td>
                      <td style={css(r?.tipoTd)}>
                        <span style={css(r?.tipoChip)}>
                          {s(r?.tipo)}
                        </span>
                      </td>
                      <td style={css(r?.montoTd)}>
                        {s(r?.montoF)}
                      </td>
                      <td style={css(r?.pagoTd)}>
                        {s(r?.pago)}
                      </td>
                      <td style={{"padding":"10px 12px","borderBottom":"1px solid #2a221c","color":"#a89c8e"}}>
                        {s(r?.desc)}
                      </td>
                      <td style={{"padding":"6px 12px","borderBottom":"1px solid #2a221c","whiteSpace":"nowrap"}}>
                        {r?.inc && (<>
                          <div style={{"fontSize":"11px","fontWeight":"600","color":"#f2a3b1","marginBottom":"4px"}}>
                            {"INCOMPLETO"}
                          </div>
                        </>)}
                        {r?.pendNo && (<>
                          <span style={{"display":"inline-block","padding":"4px 12px","borderRadius":"999px","border":"1px solid #d9a45b","color":"#d9a45b","fontSize":"12px","fontWeight":"600"}}>
                            {"Pendiente"}
                          </span>
                        </>)}
                        {r?.pendPagar && (<>
                          <button type="button" onClick={r?.pagar} style={{"height":"30px","padding":"0 12px","borderRadius":"999px","border":"1px solid #d9a45b","background":"transparent","color":"#d9a45b","fontSize":"12px","fontWeight":"600","cursor":"pointer"}}>
                            {"Pendiente · pagar"}
                          </button>
                        </>)}
                        {r?.ok && (<>
                          <span style={{"display":"inline-block","padding":"4px 12px","borderRadius":"999px","background":"#1d3328","color":"#9fdcbc","fontSize":"12px"}}>
                            {s(r?.okTxt)}
                          </span>
                        </>)}
                        {r?.na && (<>
                          <span style={{"color":"#7a6e62"}}>
                            {"—"}
                          </span>
                        </>)}
                      </td>
                      <td style={{"padding":"4px 12px","borderBottom":"1px solid #2a221c"}}>
                        {r?.hasImg && (<>
                          <button type="button" onClick={r?.ver} style={{"height":"30px","padding":"0 12px","borderRadius":"999px","border":"1px solid #4f9a74","background":"transparent","color":"#9fdcbc","fontSize":"12px","cursor":"pointer"}}>
                            {"Ver"}
                          </button>
                        </>)}
                        {r?.noImg && (<>
                          <span style={{"color":"#7a6e62"}}>
                            {"—"}
                          </span>
                        </>)}
                      </td>
                      <td style={{"padding":"8px 12px","borderBottom":"1px solid #2a221c","whiteSpace":"nowrap"}}>
                        <div style={css(r?.porStyle)}>
                          {s(r?.por)}
                        </div>
                        {r?.porSub && (<>
                          <div style={{"color":"#a89c8e","fontSize":"11px","marginTop":"2px"}}>
                            {s(r?.porSub)}
                          </div>
                        </>)}
                      </td>
                      <td style={{"padding":"4px 12px","borderBottom":"1px solid #2a221c","textAlign":"right","whiteSpace":"nowrap"}}>
                        {r?.puede && (<>
                        <button type="button" onClick={r?.edit} aria-label="Editar movimiento" style={css(r?.editStyle)}>
                          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                          </svg>
                        </button>
                        {' '}
                        <button type="button" onClick={r?.del} aria-label="Eliminar movimiento" style={{"width":"34px","height":"34px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","cursor":"pointer"}}>
                          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
                          </svg>
                        </button>
                        </>)}
                      </td>
                    </tr>
                  </Fragment>))}
                </tbody>
              </table>
            </div>
            </>)}
          </section>
        </>)}
        {v.tabCfg && (<>
          <div style={{"display":"flex","flexDirection":"column","gap":"20px"}}>
            <div style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"16px 20px","display":"flex","flexWrap":"wrap","gap":"6px 24px","alignItems":"baseline","justifyContent":"space-between"}}>
              <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"20px","fontWeight":"600"}}>
                {"Configuración de listas"}
              </div>
              <div style={{"color":"#a89c8e","fontSize":"13px"}}>
                {"Solo Administrativo · lo que agregues acá aparece al instante en Carga, filtros y gráficos"}
              </div>
            </div>
            <div style={{"display":"flex","flexWrap":"wrap","gap":"20px","alignItems":"flex-start"}}>
              <section aria-label="Proveedores" style={{"flex":"1.25 1 560px","minWidth":"0","background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
                <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"12px","flexWrap":"wrap"}}>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Proveedores"}
                  </div>
                  <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                    {s(v.cfProvCount)}
                  </div>
                </div>
                <form onSubmit={v.cfAddProv} style={{"display":"grid","gridTemplateColumns":"minmax(0, 1.2fr) minmax(0, 1fr) auto","gap":"10px","alignItems":"end"}}>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    {"Nuevo proveedor"}
                    <input type="text" autoComplete="off" placeholder="Ej: Quesería La Suiza" value={v.cf?.provN ?? ''} onChange={v.cfOn?.provN} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","boxSizing":"border-box","width":"100%"}} />
                  </label>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    {"Tipo de gasto por defecto"}
                    <select value={v.cf?.provT ?? ''} onChange={v.cfOn?.provT} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","width":"100%"}}>
                      <option value="">
                        {"Elegí…"}
                      </option>
                      {(v.catGroups || []).map((g, $index) => (<Fragment key={$index}>
                        <optgroup label={g?.label}>
                          {(g?.items || []).map((c, $index) => (<Fragment key={$index}>
                            <option value={c}>
                              {s(c)}
                            </option>
                          </Fragment>))}
                        </optgroup>
                      </Fragment>))}
                    </select>
                  </label>
                  <button type="submit" style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","fontSize":"14px","cursor":"pointer","whiteSpace":"nowrap"}}>
                    {"+ Agregar"}
                  </button>
                </form>
                {v.cfMsgAt?.prov && (<>
                  <div style={css(v.cfMsgStyle)}>
                    {s(v.cf?.msg)}
                  </div>
                </>)}
                <input type="search" aria-label="Buscar proveedor" placeholder="Buscar proveedor o tipo de gasto…" value={v.cf?.q ?? ''} onChange={v.cfOn?.q} style={{"height":"40px","padding":"0 12px","borderRadius":"8px","border":"1px solid #33291f","background":"#151110","color":"#f3ece1","fontSize":"13px","boxSizing":"border-box","width":"100%"}} />
                <div style={{"maxHeight":"640px","overflowY":"auto","display":"flex","flexDirection":"column","gap":"14px","paddingRight":"4px"}}>
                  {(v.cfProvGroups || []).map((g, $index) => (<Fragment key={$index}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                      <div style={{"display":"flex","alignItems":"center","gap":"8px","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em","color":"#a89c8e"}}>
                        <span style={css(g?.dot)}>
                        </span>
                        {s(g?.label)}
                        <span style={{"textTransform":"none","letterSpacing":"0","color":"#7a6e62"}}>
                          {`· ${s(g?.rubro)}`}
                        </span>
                      </div>
                      {(g?.items || []).map((p, $index) => (<Fragment key={$index}>
                        {p?.notEditing && (<>
                          <div style={{"display":"flex","alignItems":"center","gap":"10px","minHeight":"44px","padding":"4px 6px 4px 12px","borderRadius":"8px","border":"1px solid #2a221c"}}>
                            <span style={{"flex":"1","minWidth":"0","fontWeight":"500"}}>
                              {s(p?.name)}
                            </span>
                            <span style={{"fontSize":"12px","color":"#a89c8e","whiteSpace":"nowrap"}}>
                              {s(p?.uso)}
                            </span>
                            <button type="button" onClick={p?.startEd} aria-label="Editar proveedor" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#d9cfc1","cursor":"pointer"}}>
                              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 20h9" />
                                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                              </svg>
                            </button>
                            <button type="button" onClick={p?.del} aria-label="Eliminar proveedor" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","cursor":"pointer"}}>
                              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
                              </svg>
                            </button>
                          </div>
                        </>)}
                        {p?.editing && (<>
                          <form onSubmit={p?.save} style={{"display":"grid","gridTemplateColumns":"minmax(0, 1.2fr) minmax(0, 1fr) auto auto","gap":"8px","alignItems":"center","padding":"8px","borderRadius":"8px","border":"1px solid #d9a45b","background":"#2b211b"}}>
                            <input type="text" aria-label="Nombre del proveedor" value={p?.edVal ?? ''} onChange={p?.onEdVal} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","boxSizing":"border-box","width":"100%"}} />
                            <select aria-label="Tipo de gasto por defecto" value={p?.edT ?? ''} onChange={p?.onEdT} style={{"height":"40px","padding":"0 8px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px","width":"100%"}}>
                              {(p?.catGroups || []).map((cg, $index) => (<Fragment key={$index}>
                                <optgroup label={cg?.label}>
                                  {(cg?.items || []).map((c, $index) => (<Fragment key={$index}>
                                    <option value={c}>
                                      {s(c)}
                                    </option>
                                  </Fragment>))}
                                </optgroup>
                              </Fragment>))}
                            </select>
                            <button type="submit" style={{"height":"40px","padding":"0 14px","borderRadius":"8px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","cursor":"pointer"}}>
                              {"Guardar"}
                            </button>
                            <button type="button" onClick={p?.cancel} style={{"height":"40px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                              {"Cancelar"}
                            </button>
                            <div style={{"gridColumn":"1 / -1","fontSize":"12px","color":"#a89c8e"}}>
                              {"Si le ponés el nombre de otro proveedor que ya existe, se unifican y sus movimientos pasan a ese."}
                            </div>
                          </form>
                        </>)}
                      </Fragment>))}
                    </div>
                  </Fragment>))}
                  {v.cfProvEmpty && (<>
                    <div style={{"color":"#a89c8e","fontSize":"13px","padding":"8px"}}>
                      {"No hay proveedores que coincidan con la búsqueda."}
                    </div>
                  </>)}
                </div>
              </section>
              <div style={{"flex":"1 1 440px","minWidth":"0","display":"flex","flexDirection":"column","gap":"20px"}}>
                <section aria-label="Tipos de gasto y rubros" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
                  <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"12px","flexWrap":"wrap"}}>
                    <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                      {"Tipos de gasto y rubros"}
                    </div>
                    <div style={{"color":"#a89c8e","fontSize":"12px"}}>
                      {s(v.cfCatCount)}
                    </div>
                  </div>
                  <form onSubmit={v.cfAddCat} style={{"display":"grid","gridTemplateColumns":"minmax(0, 1.2fr) minmax(0, 1fr) auto","gap":"10px","alignItems":"end"}}>
                    <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                      {"Nuevo tipo de gasto"}
                      <input type="text" autoComplete="off" placeholder="Ej: Carnes" value={v.cf?.catN ?? ''} onChange={v.cfOn?.catN} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","boxSizing":"border-box","width":"100%"}} />
                    </label>
                    <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                      {"Rubro"}
                      <select value={v.cf?.catR ?? ''} onChange={v.cfOn?.catR} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","width":"100%"}}>
                        {(v.rubroNames || []).map((r, $index) => (<Fragment key={$index}>
                          <option value={r}>
                            {s(r)}
                          </option>
                        </Fragment>))}
                      </select>
                    </label>
                    <button type="submit" style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","fontSize":"14px","cursor":"pointer","whiteSpace":"nowrap"}}>
                      {"+ Agregar"}
                    </button>
                  </form>
                  <form onSubmit={v.cfAddRub} style={{"display":"grid","gridTemplateColumns":"minmax(0, 1fr) auto","gap":"10px","alignItems":"end"}}>
                    <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                      {"Nuevo rubro (agrupa tipos de gasto)"}
                      <input type="text" autoComplete="off" placeholder="Ej: Inversiones" value={v.cf?.rubN ?? ''} onChange={v.cfOn?.rubN} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","boxSizing":"border-box","width":"100%"}} />
                    </label>
                    <button type="submit" style={{"height":"44px","padding":"0 16px","borderRadius":"10px","border":"1px solid #d9a45b","background":"transparent","color":"#d9a45b","fontWeight":"600","fontSize":"14px","cursor":"pointer","whiteSpace":"nowrap"}}>
                      {"+ Rubro"}
                    </button>
                  </form>
                  {v.cfMsgAt?.cat && (<>
                    <div style={css(v.cfMsgStyle)}>
                      {s(v.cf?.msg)}
                    </div>
                  </>)}
                  <div style={{"display":"flex","flexDirection":"column","gap":"14px"}}>
                    {(v.cfRubros || []).map((r, $index) => (<Fragment key={$index}>
                      <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"8px","fontSize":"12px","textTransform":"uppercase","letterSpacing":"0.06em","color":"#a89c8e"}}>
                          <span style={css(r?.dot)}>
                          </span>
                          <span style={{"flex":"1"}}>
                            {s(r?.name)}
                          </span>
                          {r?.vacio && (<>
                            <button type="button" onClick={r?.del} style={{"height":"30px","padding":"0 10px","borderRadius":"999px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","fontSize":"11px","cursor":"pointer","textTransform":"none","letterSpacing":"0"}}>
                              {"Eliminar rubro vacío"}
                            </button>
                          </>)}
                        </div>
                        {(r?.cats || []).map((c, $index) => (<Fragment key={$index}>
                          {c?.notEditing && (<>
                            <div style={{"display":"flex","alignItems":"center","gap":"10px","minHeight":"44px","padding":"4px 6px 4px 12px","borderRadius":"8px","border":"1px solid #2a221c"}}>
                              <span style={{"flex":"1","minWidth":"0","fontWeight":"500"}}>
                                {s(c?.name)}
                              </span>
                              <span style={{"fontSize":"12px","color":"#a89c8e","whiteSpace":"nowrap"}}>
                                {s(c?.uso)}
                              </span>
                              <button type="button" onClick={c?.startEd} aria-label="Editar tipo de gasto" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#d9cfc1","cursor":"pointer"}}>
                                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M12 20h9" />
                                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                                </svg>
                              </button>
                              <button type="button" onClick={c?.del} aria-label="Eliminar tipo de gasto" style={{"width":"36px","height":"36px","borderRadius":"8px","border":"1px solid #33291f","background":"transparent","color":"#a89c8e","cursor":"pointer"}}>
                                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                  <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
                                </svg>
                              </button>
                            </div>
                          </>)}
                          {c?.editing && (<>
                            <form onSubmit={c?.save} style={{"display":"grid","gridTemplateColumns":"minmax(0, 1.2fr) minmax(0, 1fr) auto auto","gap":"8px","alignItems":"center","padding":"8px","borderRadius":"8px","border":"1px solid #d9a45b","background":"#2b211b"}}>
                              <input type="text" aria-label="Nombre del tipo de gasto" value={c?.edVal ?? ''} onChange={c?.onEdVal} style={{"height":"40px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","boxSizing":"border-box","width":"100%"}} />
                              <select aria-label="Rubro" value={c?.edT ?? ''} onChange={c?.onEdT} style={{"height":"40px","padding":"0 8px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"13px","width":"100%"}}>
                                {(c?.rubros || []).map((rn, $index) => (<Fragment key={$index}>
                                  <option value={rn}>
                                    {s(rn)}
                                  </option>
                                </Fragment>))}
                              </select>
                              <button type="submit" style={{"height":"40px","padding":"0 14px","borderRadius":"8px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","cursor":"pointer"}}>
                                {"Guardar"}
                              </button>
                              <button type="button" onClick={c?.cancel} style={{"height":"40px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                                {"Cancelar"}
                              </button>
                              <div style={{"gridColumn":"1 / -1","fontSize":"12px","color":"#a89c8e"}}>
                                {"Si le ponés el nombre de otro tipo que ya existe, se unifican (movimientos y proveedores pasan a ese)."}
                              </div>
                            </form>
                          </>)}
                        </Fragment>))}
                        {r?.sinCats && (<>
                          <div style={{"fontSize":"12px","color":"#7a6e62","padding":"4px 12px"}}>
                            {"Sin tipos de gasto todavía"}
                          </div>
                        </>)}
                      </div>
                    </Fragment>))}
                  </div>
                </section>
                <section aria-label="Formas de pago" style={{"background":"#1e1814","border":"1px solid #33291f","borderRadius":"14px","padding":"22px","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
                  <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                    {"Formas de pago"}
                  </div>
                  <form onSubmit={v.cfAddPago} style={{"display":"grid","gridTemplateColumns":"minmax(0, 1fr) auto","gap":"10px","alignItems":"end"}}>
                    <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                      {"Nueva forma de pago"}
                      <input type="text" autoComplete="off" placeholder="Ej: Cheque" value={v.cf?.pagoN ?? ''} onChange={v.cfOn?.pagoN} style={{"height":"44px","padding":"0 12px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","boxSizing":"border-box","width":"100%"}} />
                    </label>
                    <button type="submit" style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","fontSize":"14px","cursor":"pointer","whiteSpace":"nowrap"}}>
                      {"+ Agregar"}
                    </button>
                  </form>
                  {v.cfMsgAt?.pago && (<>
                    <div style={css(v.cfMsgStyle)}>
                      {s(v.cf?.msg)}
                    </div>
                  </>)}
                  <div style={{"display":"flex","flexWrap":"wrap","gap":"8px"}}>
                    {(v.cfPagos || []).map((p, $index) => (<Fragment key={$index}>
                      <div style={{"display":"flex","alignItems":"center","gap":"6px","minHeight":"40px","padding":"2px 4px 2px 14px","borderRadius":"999px","border":"1px solid #33291f","background":"#151110"}}>
                        <span style={{"fontSize":"13px"}}>
                          {s(p?.name)}
                        </span>
                        <span style={{"fontSize":"11px","color":"#7a6e62"}}>
                          {s(p?.uso)}
                        </span>
                        {p?.borrable && (<>
                          <button type="button" onClick={p?.del} aria-label="Eliminar forma de pago" style={{"width":"32px","height":"32px","borderRadius":"999px","border":"none","background":"transparent","color":"#a89c8e","cursor":"pointer","fontSize":"16px","lineHeight":"1"}}>
                            {"×"}
                          </button>
                        </>)}
                        {p?.fija && (<>
                          <span style={{"fontSize":"11px","color":"#7a6e62","paddingRight":"10px"}}>
                            {"fija"}
                          </span>
                        </>)}
                      </div>
                    </Fragment>))}
                  </div>
                  <div style={{"fontSize":"12px","color":"#7a6e62"}}>
                    {"Cuenta corriente y Sin cargo son fijas: el sistema las usa para vencimientos y muestras."}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </>)}
        {v.payOpen && (<>
          <div role="dialog" aria-label="Registrar pago" style={{"position":"fixed","inset":"0","zIndex":"45","background":"rgba(10,8,7,0.85)","display":"flex","alignItems":"center","justifyContent":"center","padding":"24px"}}>
            <form onSubmit={v.confirmPay} style={{"background":"#1e1814","border":"1px solid #45382c","borderRadius":"14px","padding":"22px","maxWidth":"480px","width":"100%","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
              <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                {"Registrar pago"}
              </div>
              <div style={{"color":"#a89c8e","fontSize":"13px"}}>
                {s(v.pdTxt)}
              </div>
              <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Fecha de pago"}
                  <input type="date" value={v.pd?.fecha ?? ''} onChange={v.pdOn?.fecha} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","colorScheme":"dark"}} />
                </label>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Se pagó con"}
                  <select value={v.pd?.forma ?? ''} onChange={v.pdOn?.forma} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}}>
                    {(v.pdFormas || []).map((f, $index) => (<Fragment key={$index}>
                      <option value={f}>
                        {s(f)}
                      </option>
                    </Fragment>))}
                  </select>
                </label>
              </div>
              <div style={{"fontSize":"12px","color":"#a89c8e"}}>
                {"En la vista CAJA este pago cuenta en la fecha de pago; en GASTO la compra sigue en su fecha de compra."}
              </div>
              {v.pdErr && (<>
                <div style={css(v.pdErrStyle)}>
                  {s(v.pdErr)}
                </div>
              </>)}
              <div style={{"display":"flex","justifyContent":"flex-end","gap":"10px"}}>
                <button type="button" onClick={v.cancelPay} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"Cancelar"}
                </button>
                <button type="submit" style={{"height":"44px","padding":"0 22px","borderRadius":"10px","border":"none","background":"#d9a45b","color":"#151110","fontWeight":"600","cursor":"pointer"}}>
                  {"Confirmar pago"}
                </button>
              </div>
            </form>
          </div>
        </>)}
        {v.editOpen && (<>
          <div role="dialog" aria-label="Editar gasto" style={{"position":"fixed","inset":"0","zIndex":"40","background":"rgba(10,8,7,0.85)","display":"flex","alignItems":"flex-start","justifyContent":"center","padding":"32px 16px","overflowY":"auto"}}>
            <form onSubmit={v.saveEdit} style={{"background":"#1e1814","border":"1px solid #45382c","borderRadius":"14px","padding":"22px","maxWidth":"620px","width":"100%","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","gap":"12px"}}>
                <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                  {"Editar gasto"}
                </div>
                {v.edInc && (<>
                  <span style={{"fontSize":"12px","fontWeight":"600","color":"#d9a45b"}}>
                    {`Falta: ${s(v.edFalta)}`}
                  </span>
                </>)}
              </div>
              <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Fecha"}
                  <input type="date" value={v.ed?.fecha ?? ''} onChange={v.edOn?.fecha} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","colorScheme":"dark"}} />
                </label>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Monto (ARS)"}
                  <input type="text" inputMode="decimal" value={v.edMonto ?? ''} onChange={v.edOn?.monto} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","textAlign":"right"}} />
                </label>
              </div>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Proveedor "}
                <select value={v.ed?.proveedor ?? ''} onChange={v.edOn?.proveedor} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}}>
                  <option value="">
                    {"— Sin completar —"}
                  </option>
                  {(v.provGroups || []).map((g, $index) => (<Fragment key={$index}>
                    <optgroup label={g?.label}>
                      {(g?.items || []).map((p, $index) => (<Fragment key={$index}>
                        <option value={p}>
                          {s(p)}
                        </option>
                      </Fragment>))}
                    </optgroup>
                  </Fragment>))}
                </select>
              </label>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Tipo de gasto "}
                <select value={v.ed?.tipo ?? ''} onChange={v.edOn?.tipo} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}}>
                  <option value="">
                    {"— Sin completar —"}
                  </option>
                  {(v.catGroups || []).map((g, $index) => (<Fragment key={$index}>
                    <optgroup label={g?.label}>
                      {(g?.items || []).map((c, $index) => (<Fragment key={$index}>
                        <option value={c}>
                          {s(c)}
                        </option>
                      </Fragment>))}
                    </optgroup>
                  </Fragment>))}
                </select>
              </label>
              <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Forma de pago "}
                  <select value={v.ed?.pago ?? ''} onChange={v.edOn?.pago} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}}>
                    <option value="">
                      {"— Sin completar —"}
                    </option>
                    {(v.pagos || []).map((p, $index) => (<Fragment key={$index}>
                      <option value={p}>
                        {s(p)}
                      </option>
                    </Fragment>))}
                  </select>
                </label>
                {v.edCC && (<>
                  <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#d9a45b"}}>
                    {"Vencimiento"}
                    <input type="date" value={v.ed?.vence ?? ''} onChange={v.edOn?.vence} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","colorScheme":"dark"}} />
                  </label>
                </>)}
              </div>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Descripción"}
                <input type="text" value={v.ed?.desc ?? ''} onChange={v.edOn?.desc} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
              </label>
              <div style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Comprobante "}
                {v.edHasImg && (<>
                  <div style={{"display":"flex","alignItems":"center","gap":"10px","color":"#9fdcbc","fontSize":"13px"}}>
                    {`✓ ${s(v.ed?.imgName)} `}
                    <button type="button" onClick={v.edClearImg} style={{"height":"30px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#a89c8e","fontSize":"12px","cursor":"pointer"}}>
                      {"Quitar"}
                    </button>
                  </div>
                </>)}
                {v.edNoImg && (<>
                  <label style={{"display":"flex","alignItems":"center","justifyContent":"center","minHeight":"48px","border":"1px dashed #4a3a30","borderRadius":"10px","color":"#d9cfc1","fontSize":"13px","cursor":"pointer"}}>
                    {"Adjuntar foto o PDF"}
                    <input type="file" accept="image/*,application/pdf" onChange={v.edFile} style={{"position":"absolute","width":"1px","height":"1px","opacity":"0","overflow":"hidden"}} />
                  </label>
                </>)}
              </div>
              {v.edErr && (<>
                <div style={css(v.edErrStyle)}>
                  {s(v.edErr)}
                </div>
              </>)}
              <div style={{"display":"flex","justifyContent":"flex-end","gap":"10px","marginTop":"6px"}}>
                <button type="button" onClick={v.cancelEdit} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"Cancelar"}
                </button>
                <button type="submit" style={{"height":"44px","padding":"0 22px","borderRadius":"10px","border":"none","background":"#a14482","color":"#f3ece1","fontWeight":"600","cursor":"pointer"}}>
                  {"Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </>)}
        {v.viewOpen && (<>
          <div role="dialog" aria-label="Comprobante" style={{"position":"fixed","inset":"0","zIndex":"50","background":"rgba(10,8,7,0.85)","display":"flex","alignItems":"center","justifyContent":"center","padding":"24px"}}>
            <div style={{"background":"#1e1814","border":"1px solid #45382c","borderRadius":"14px","padding":"16px","maxWidth":"760px","width":"100%","display":"flex","flexDirection":"column","gap":"12px"}}>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","gap":"12px"}}>
                <div style={{"fontWeight":"600"}}>
                  {s(v.viewTitle)}
                </div>
                <button type="button" onClick={v.closeView} style={{"height":"40px","padding":"0 16px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"Cerrar"}
                </button>
              </div>
              {v.viewIsImg && (<>
                <img src={v.viewUrl} alt="Comprobante adjunto" style={{"maxWidth":"100%","maxHeight":"70vh","objectFit":"contain","borderRadius":"8px","alignSelf":"center"}} />
              </>)}
              {v.viewIsPdf && (<>
                <iframe src={v.viewUrl} title="Comprobante en PDF" style={{"width":"100%","height":"70vh","border":"none","borderRadius":"8px","background":"#f3ece1"}} />
                <a href={v.viewUrl} target="_blank" rel="noreferrer" style={{"alignSelf":"center","fontSize":"13px"}}>
                  {"Abrir el PDF en otra pestaña"}
                </a>
              </>)}
            </div>
          </div>
        </>)}
        {v.borrarOpen && (<>
          <div role="dialog" aria-label="Eliminar gasto" style={{"position":"fixed","inset":"0","zIndex":"55","background":"rgba(10,8,7,0.85)","display":"flex","alignItems":"center","justifyContent":"center","padding":"24px"}}>
            <div style={{"background":"#1e1814","border":"1px solid #45382c","borderRadius":"14px","padding":"22px","maxWidth":"440px","width":"100%","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
              <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                {"¿Eliminar este gasto?"}
              </div>
              <div style={{"color":"#a89c8e","fontSize":"13px"}}>
                {s(v.borrarTxt)}
              </div>
              <div style={{"display":"flex","justifyContent":"flex-end","gap":"10px"}}>
                <button type="button" onClick={v.cancelDel} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"Cancelar"}
                </button>
                <button type="button" onClick={v.confirmDel} style={{"height":"44px","padding":"0 22px","borderRadius":"10px","border":"none","background":"#6b2f3a","color":"#f3ece1","fontWeight":"600","cursor":"pointer"}}>
                  {"Eliminar"}
                </button>
              </div>
            </div>
          </div>
        </>)}
        {v.ceOpen && (<>
          <div role="dialog" aria-label="Editar cierre" style={{"position":"fixed","inset":"0","zIndex":"40","background":"rgba(10,8,7,0.85)","display":"flex","alignItems":"flex-start","justifyContent":"center","padding":"32px 16px","overflowY":"auto"}}>
            <form onSubmit={v.saveCierreEdit} style={{"background":"#1e1814","border":"1px solid #45382c","borderRadius":"14px","padding":"22px","maxWidth":"620px","width":"100%","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
              <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                {s(v.ceTitulo)}
              </div>
              <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"12px"}}>
                {[['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['qr', 'QR / Mercado Pago'], ['transferencia', 'Transferencia']].map(([k, l]) => (
                  <label key={k} style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                    {l}
                    <input type="text" inputMode="decimal" value={v.ceMontoView?.[k] ?? ''} onChange={v.ceOn?.[k]} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","textAlign":"right"}} />
                  </label>
                ))}
                <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Cubiertos o tickets"}
                  <input type="text" inputMode="numeric" value={v.ce?.cubiertos ?? ''} onChange={v.ceOn?.cubiertos} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px","textAlign":"right"}} />
                </label>
                <div style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                  {"Total del día"}
                  <span style={{"height":"44px","display":"flex","alignItems":"center","justifyContent":"flex-end","fontFamily":"'Playfair Display', Georgia, serif","fontSize":"20px","fontWeight":"600","color":"#7fc4a0"}}>
                    {s(v.ceTotal)}
                  </span>
                </div>
              </div>
              <label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Observaciones"}
                <input type="text" value={v.ce?.obs ?? ''} onChange={v.ceOn?.obs} style={{"height":"44px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"#151110","color":"#f3ece1","fontSize":"14px"}} />
              </label>
              <div style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"12px","color":"#a89c8e"}}>
                {"Comprobante "}
                {v.ceHasImg && (<>
                  <div style={{"display":"flex","alignItems":"center","gap":"10px","color":"#9fdcbc","fontSize":"13px"}}>
                    {`✓ ${s(v.ce?.imgName)} `}
                    <button type="button" onClick={v.ceClearImg} style={{"height":"30px","padding":"0 10px","borderRadius":"8px","border":"1px solid #45382c","background":"transparent","color":"#a89c8e","fontSize":"12px","cursor":"pointer"}}>
                      {"Quitar"}
                    </button>
                  </div>
                </>)}
                {v.ceNoImg && (<>
                  <label style={{"position":"relative","display":"flex","alignItems":"center","justifyContent":"center","minHeight":"48px","border":"1px dashed #4a3a30","borderRadius":"10px","color":"#d9cfc1","fontSize":"13px","cursor":"pointer"}}>
                    {"Adjuntar foto o PDF"}
                    <input type="file" accept="image/*,application/pdf" onChange={v.ceFile} style={{"position":"absolute","width":"1px","height":"1px","opacity":"0","overflow":"hidden"}} />
                  </label>
                </>)}
              </div>
              {v.cedErr && (<>
                <div style={css(v.cedErrStyle)}>
                  {s(v.cedErr)}
                </div>
              </>)}
              <div style={{"display":"flex","justifyContent":"flex-end","gap":"10px","marginTop":"6px","flexWrap":"wrap"}}>
                {v.reportes && (<>
                  <button type="button" onClick={v.pedirBorrarCierre} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #6b2f3a","background":"transparent","color":"#f2a3b1","cursor":"pointer","marginRight":"auto"}}>
                    {"Eliminar cierre"}
                  </button>
                </>)}
                <button type="button" onClick={v.cancelCierreEdit} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"Cancelar"}
                </button>
                <button type="submit" style={{"height":"44px","padding":"0 22px","borderRadius":"10px","border":"none","background":"#a14482","color":"#f3ece1","fontWeight":"600","cursor":"pointer"}}>
                  {"Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </>)}
        {v.borrarCierreOpen && (<>
          <div role="dialog" aria-label="Eliminar cierre" style={{"position":"fixed","inset":"0","zIndex":"55","background":"rgba(10,8,7,0.85)","display":"flex","alignItems":"center","justifyContent":"center","padding":"24px"}}>
            <div style={{"background":"#1e1814","border":"1px solid #45382c","borderRadius":"14px","padding":"22px","maxWidth":"440px","width":"100%","display":"flex","flexDirection":"column","gap":"14px","boxSizing":"border-box"}}>
              <div style={{"fontFamily":"'Playfair Display', Georgia, serif","fontSize":"18px","fontWeight":"600"}}>
                {"¿Eliminar este cierre?"}
              </div>
              <div style={{"color":"#a89c8e","fontSize":"13px"}}>
                {s(v.borrarCierreTxt)}
              </div>
              <div style={{"display":"flex","justifyContent":"flex-end","gap":"10px"}}>
                <button type="button" onClick={v.cancelDelCierre} style={{"height":"44px","padding":"0 18px","borderRadius":"10px","border":"1px solid #45382c","background":"transparent","color":"#f3ece1","cursor":"pointer"}}>
                  {"Cancelar"}
                </button>
                <button type="button" onClick={v.confirmDelCierre} style={{"height":"44px","padding":"0 22px","borderRadius":"10px","border":"none","background":"#6b2f3a","color":"#f3ece1","fontWeight":"600","cursor":"pointer"}}>
                  {"Eliminar"}
                </button>
              </div>
            </div>
          </div>
        </>)}
      </div>
    </div>
    </>
  );
}
