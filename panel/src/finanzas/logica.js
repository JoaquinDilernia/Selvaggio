// Lógica del tablero de Finanzas = la clase Component del prototipo de Agus
// (Selvaggio_Tablero_Gastos_Prototipo.html, versión 28/11/2026), casi línea por
// línea. Cambios respecto del prototipo:
//  - Las fechas fijas (hoy = 27/11, meses ago–nov) pasan a ser las de hoy y los
//    meses con datos.
//  - Los datos vienen del servidor y cada carga / edición / pago / borrado se
//    guarda ahí (el usuario es el del login, no el selector de prueba).
//  - Lo 🆕 del pedido del 1/12: cierre del día (ingresos), ventas y resultado en
//    Resumen y Comparativos, alerta de días sin cierre, Gastos / Ingresos en
//    Movimientos y Exportar Excel.
import {
  hoyAR, sumarDias, sumarMeses, diasDelMes, nombreMes, fmtMonto, parseMonto, norm, buscar, indices,
  MEDIOS, totalCierre, diasSinCierre, resultadoMes, compararVentas,
} from './calc';

/* ---------- Listas fijas del prototipo ---------- */
const RCOL = { 'Mercadería': '#a14482', 'Bebidas': '#d9a45b', 'Gastos fijos': '#8aa0b8', 'Operativos': '#9aa86a', 'Sin clasificar': '#8a8178' };
const RCOL_EXTRA = ['#c0705a', '#6fa3a0', '#b08cc9', '#c9b36a', '#7f93d6', '#d68aa8'];
const CC = 'Cuenta corriente', FREE = 'Sin cargo (muestra)';
const PAGOS = ['Efectivo', 'Transferencia', 'QR / Mercado Pago', 'Tarjeta', CC, FREE];
const FIJOS = ['Sueldos', 'Alquiler', 'Impuestos'];
const OTRO = 'Otro (sin proveedor fijo)';
const SC = 'Sin clasificar';
const MLBL = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const ACC = '#a14482', MUTED = '#4a3a30', AMB = '#d9a45b', GOOD = '#7fc4a0', VENTA = '#4f9a74';
const TABS = [['carga', 'Carga'], ['resumen', 'Resumen'], ['comp', 'Comparativos'], ['prov', 'Proveedores'], ['mov', 'Movimientos'], ['cfg', 'Configuración']];
const ACCESO_REPORTES = ['carga', 'resumen', 'comp', 'prov', 'mov', 'cfg'];
const ACCESO_EMPLEADOS = ['carga', 'mov'];
const IMPORTADO = 'Importado (base histórica)';
const TAB_KEY = 'selvaggio_finanzas_tab';

const pad = (n) => String(n).padStart(2, '0');
const sumBy = (list, fn) => { const acc = {}; list.forEach((x) => { const k = fn(x); acc[k] = (acc[k] || 0) + x.monto; }); return acc; };
const upTo = (list, d) => list.filter((x) => Number(x.fecha.slice(8, 10)) <= d);
const sum = (list) => list.reduce((a, x) => a + (x.monto || 0), 0);
const faltan = (m) => { const o = []; if (!m.monto && m.pago !== FREE) o.push('monto'); if (!m.proveedor) o.push('proveedor'); if (!m.tipo) o.push('tipo de gasto'); if (!m.pago) o.push('forma de pago'); if (m.pago === CC && !m.pagado && !m.vence) o.push('vencimiento'); return o; };
const clean = (t) => String(t || '').trim().replace(/s+/g, ' ');
const lev = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
/** Nombre parecido a uno que ya existe (para avisar antes de duplicar). */
const similar = (list, name, skip) => { const n = norm(name); return list.find((x) => { if (x === skip) return false; const a = norm(x); if (a === n) return false; if (n.length >= 4 && a.length >= 4 && (a.startsWith(n) || n.startsWith(a))) return true; return n.length >= 4 && lev(a, n) <= (n.length > 7 ? 2 : 1); }); };
const noCf = () => ({ provN: '', provT: '', catN: '', catR: 'Mercadería', rubN: '', pagoN: '', q: '', edit: '', edVal: '', edT: '', msg: '', at: '', err: false, force: '' });
const tipoArchivo = (f) => (f.type === 'application/pdf' ? 'pdf' : 'img');
/** ISO del servidor → "dd/mm hh:mm" en hora argentina. */
const tsTxt = (iso) => {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() - 3 * 3600000);
  return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
};
const montoTxt = (n) => (n ? fmtMonto(n.toLocaleString('es-AR', { maximumFractionDigits: 2 })) : '');

/** Gasto del servidor → movimiento del prototipo. */
export const aMov = (g) => ({
  ...g,
  img: g.comprobante?.url || '', imgName: g.comprobante?.nombre || '', imgType: g.comprobante?.tipo || '',
  cargadoEn: g.importado ? '' : tsTxt(g.creadoEn), editEn: tsTxt(g.editEn),
});

const blank = (fecha, hoy) => ({ fecha: fecha || hoy, monto: '', proveedor: '', tipo: '', pago: 'Efectivo', desc: '', vence: sumarDias(fecha || hoy, 15), img: '', imgName: '', imgType: '', file: null });
const noF = () => ({ mes: '', rubro: '', tipo: '', prov: '', pago: '', txt: '', estado: '', por: '' });
const blankCierre = (fecha) => ({ fecha, efectivo: '', tarjeta: '', qr: '', transferencia: '', cubiertos: '', obs: '', img: '', imgName: '', imgType: '', file: null, quitar: false });
const cierreAForm = (c) => ({
  fecha: c.fecha, ...Object.fromEntries(MEDIOS.map(([k]) => [k, montoTxt(c[k])])), cubiertos: c.cubiertos ?? '', obs: c.obs || '',
  img: c.comprobante?.url || '', imgName: c.comprobante?.nombre || '', imgType: c.comprobante?.tipo || '', file: null, quitar: false,
});

export class Logica {
  /**
   * @param {{ gastos, cierres, catalogo, agent, api, navigate, exportar, onChange }} o
   */
  constructor(o) {
    this.api = o.api;
    this.navigate = o.navigate;
    this.exportarExcel = o.exportar;
    this.onChange = o.onChange;
    this.agent = o.agent;
    const hoy = hoyAR();
    const tabGuardada = localStorage.getItem(TAB_KEY);
    this.state = {
      tab: TABS.some(([id]) => id === tabGuardada) ? tabGuardada : 'carga',
      provCat: 'Quesos', cmpA: hoy.slice(0, 7), cmpB: sumarMeses(hoy.slice(0, 7), -1), cmpRange: 'same', provMes: hoy.slice(0, 7), vista: 'gasto', resMes: hoy.slice(0, 7), payDlg: null, paySel: {},
      catalogo: o.catalogo,
      mov: o.gastos.map(aMov), cierres: o.cierres,
      form: blank('', hoy), msg: '', err: false, guardando: false, q: { prov: '', tipo: '' }, open: null, f: noF(), view: null, edit: null, edErr: '', borrar: null,
      // 🆕 ingresos
      cierre: this.cierreDe(hoy, o.cierres), cMsg: '', cErr: false, cGuardando: false, movVista: 'gastos', cedit: null, cedErr: '', borrarCierre: null,
      aviso: '', exportando: false,
      cf: noCf(), cfOcupado: false,
    };
  }

  setState(p) {
    const n = typeof p === 'function' ? p(this.state) : p;
    this.state = { ...this.state, ...n };
    this.onChange();
  }

  /* ---------- Catálogo ---------- */
  listas() {
    const cat = this.state.catalogo;
    const RUBROS = (cat.rubros || []).map((r) => [r.nombre, r.tipos]);
    const RUBRO_OF = {};
    RUBROS.forEach((r) => r[1].forEach((c) => { RUBRO_OF[c] = r[0]; }));
    const CATS = RUBROS.reduce((a, r) => a.concat(r[1]), []);
    const MAP = {};
    (cat.proveedores || []).forEach((p) => { MAP[p.nombre] = p.tipo; });
    const PROV = Object.keys(MAP);
    const PROVS = CATS.map((c) => [c, PROV.filter((p) => MAP[p] === c)]).filter((g) => g[1].length);
    const sinTipo = PROV.filter((p) => !CATS.includes(MAP[p]));
    if (sinTipo.length) PROVS.push(['Otros', sinTipo]);
    const col = (r) => RCOL[r] || RCOL_EXTRA[Math.max(0, RUBROS.findIndex((x) => x[0] === r)) % RCOL_EXTRA.length];
    const base = (cat.pagos && cat.pagos.length ? cat.pagos : PAGOS).filter((p) => p !== CC && p !== FREE);
    const PAGOS_L = [...base, CC, FREE];
    return { RUBROS, RUBRO_OF, CATS, MAP, PROV, PROVS, col, PAGOS: PAGOS_L };
  }

  get reportes() { return !!this.state.catalogo?.reportes; }
  puedeEditar(m) { return this.reportes || (!!m.porId && m.porId === this.agent?.id); }
  avisar(t) {
    this.setState({ aviso: t });
    clearTimeout(this._av);
    this._av = setTimeout(() => this.setState({ aviso: '' }), 4000);
  }

  /* ---------- Carga de gastos ---------- */
  setField(k, v) {
    const f = { ...this.state.form, [k]: k === 'monto' ? fmtMonto(v) : v };
    if (k === 'pago' && v === FREE) f.monto = '0';
    if (k === 'fecha') f.vence = sumarDias(v || hoyAR(), 15);
    this.setState({ form: f, msg: '' });
  }
  pickProv(p) { const { MAP } = this.listas(); this.setState({ form: { ...this.state.form, proveedor: p, tipo: MAP[p] }, q: { prov: p, tipo: MAP[p] }, open: null, msg: '' }); }
  pickTipo(t) { this.setState({ form: { ...this.state.form, tipo: t }, q: { ...this.state.q, tipo: t }, open: null, msg: '' }); }
  typeQ(key, v) {
    const { PROV, CATS, MAP } = this.listas();
    const list = key === 'prov' ? PROV : CATS;
    const exact = list.find((x) => norm(x) === norm(v));
    const f = { ...this.state.form }, q = { ...this.state.q, [key]: v };
    if (key === 'prov') { f.proveedor = exact || ''; if (exact) { f.tipo = MAP[exact]; q.tipo = MAP[exact]; } } else f.tipo = exact || '';
    this.setState({ q, form: f, open: key, msg: '' });
  }
  async add(e) {
    if (e && e.preventDefault) e.preventDefault();
    const f = this.state.form, monto = parseMonto(f.monto), free = f.pago === FREE;
    if (!f.fecha) {
      this.setState({ msg: 'Ingresá la fecha del gasto.', err: true });
      return;
    }
    if (this.state.guardando) return;
    const gasto = { fecha: f.fecha, proveedor: f.proveedor, tipo: f.tipo, monto: free ? 0 : monto, pago: f.pago, desc: f.desc || '', vence: f.pago === CC ? f.vence : '' };
    this.setState({ guardando: true, msg: 'Guardando…', err: false });
    try {
      const r = await this.api.crear(gasto, f.file);
      const item = aMov(r.gasto);
      const falta = faltan(item);
      this.setState({ mov: [...this.state.mov, item], form: blank(f.fecha, hoyAR()), q: { prov: '', tipo: '' }, guardando: false, err: false,
        msg: falta.length ? 'Guardado como INCOMPLETO · falta ' + falta.join(', ') + '. Completalo después en Movimientos.' : (f.pago === CC ? 'Gasto guardado · queda pendiente en cuenta corriente.' : 'Gasto guardado.') });
    } catch (err) {
      this.setState({ guardando: false, msg: err.message, err: true });
    }
  }
  setFile(e) {
    const file = e && e.target && e.target.files && e.target.files[0];
    if (!file) return;
    this.setState({ form: { ...this.state.form, file, img: URL.createObjectURL(file), imgName: file.name, imgType: tipoArchivo(file) } });
  }

  /* ---------- Editar / borrar / pagar ---------- */
  startEdit(m) {
    this.setState({ edErr: '', edit: { id: m.id, fecha: m.fecha, monto: montoTxt(m.monto), proveedor: m.proveedor || '', tipo: m.tipo || '', pago: m.pago || '', vence: m.vence || '', desc: m.desc || '', img: m.img || '', imgName: m.imgName || '', imgType: m.imgType || '', file: null, quitar: false, pagado: m.pagado } });
  }
  setEd(k, v) {
    const { MAP } = this.listas();
    const e = { ...this.state.edit, [k]: k === 'monto' ? fmtMonto(v) : v };
    if (k === 'proveedor' && MAP[v]) e.tipo = MAP[v];
    if (k === 'pago' && v === CC && !e.vence) e.vence = sumarDias(e.fecha, 15);
    this.setState({ edit: e });
  }
  async saveEdit(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const e = this.state.edit;
    if (!e.fecha) { this.setState({ edErr: 'Ingresá la fecha del gasto.' }); return; }
    const gasto = { fecha: e.fecha, monto: e.pago === FREE ? 0 : parseMonto(e.monto), proveedor: e.proveedor, tipo: e.tipo, pago: e.pago, vence: e.pago === CC ? e.vence : '', desc: e.desc };
    this.setState({ edErr: 'Guardando…' });
    try {
      const r = await this.api.editar(e.id, gasto, e.file, e.quitar && !e.file);
      const g = aMov(r.gasto);
      this.setState({ mov: this.state.mov.map((x) => (x.id === g.id ? g : x)), edit: null, edErr: '' });
      this.avisar('Cambios guardados.');
    } catch (err) {
      this.setState({ edErr: err.message });
    }
  }
  edFile(ev) {
    const file = ev && ev.target && ev.target.files && ev.target.files[0];
    if (!file) return;
    this.setState({ edit: { ...this.state.edit, file, img: URL.createObjectURL(file), imgName: file.name, imgType: tipoArchivo(file) } });
  }
  openView(url, type, title) { this.setState({ view: { url, type, title } }); }
  pay(id) { this.setState({ payDlg: { ids: [id], fecha: hoyAR(), forma: 'Transferencia', err: '' } }); }
  payMany() { const ids = Object.keys(this.state.paySel || {}).filter((k) => this.state.paySel[k]); if (ids.length) this.setState({ payDlg: { ids, fecha: hoyAR(), forma: 'Transferencia', err: '' } }); }
  async confirmPay(e) {
    if (e && e.preventDefault) e.preventDefault();
    const d = this.state.payDlg;
    this.setState({ payDlg: { ...d, err: 'Guardando…' } });
    try {
      const r = await this.api.pagar(d.ids, d.fecha, d.forma);
      const m = new Map(r.gastos.map((g) => [g.id, aMov(g)]));
      this.setState({ mov: this.state.mov.map((x) => m.get(x.id) || x), payDlg: null, paySel: {} });
      this.avisar(r.gastos.length === 1 ? 'Pago registrado.' : r.gastos.length + ' pagos registrados.');
    } catch (err) {
      this.setState({ payDlg: { ...d, err: err.message } });
    }
  }
  async del() {
    const m = this.state.borrar;
    try {
      await this.api.borrar(m.id);
      this.setState({ mov: this.state.mov.filter((x) => x.id !== m.id), borrar: null });
      this.avisar('Gasto eliminado.');
    } catch (err) {
      this.setState({ borrar: null });
      this.avisar('No se pudo eliminar: ' + err.message);
    }
  }

  /* ---------- 🆕 Cierre del día ---------- */
  cierreDe(fecha, cierres = this.state.cierres) {
    const c = cierres.find((x) => x.fecha === fecha);
    return c ? cierreAForm(c) : blankCierre(fecha);
  }
  setCierre(k, v) {
    if (k === 'fecha') { this.setState({ cierre: this.cierreDe(v), cMsg: '' }); return; }
    const c = { ...this.state.cierre, [k]: MEDIOS.some(([m]) => m === k) ? fmtMonto(v) : k === 'cubiertos' ? v.replace(/\D/g, '') : v };
    this.setState({ cierre: c, cMsg: '' });
  }
  setCierreFile(e, campo = 'cierre') {
    const file = e && e.target && e.target.files && e.target.files[0];
    if (!file) return;
    this.setState({ [campo]: { ...this.state[campo], file, img: URL.createObjectURL(file), imgName: file.name, imgType: tipoArchivo(file), quitar: false } });
  }
  datosCierre(c) {
    return { ...Object.fromEntries(MEDIOS.map(([k]) => [k, parseMonto(c[k])])), cubiertos: c.cubiertos === '' ? '' : Number(c.cubiertos), obs: c.obs || '' };
  }
  guardarCierreLocal(c) { this.setState({ cierres: [...this.state.cierres.filter((x) => x.fecha !== c.fecha), c] }); }
  async guardarCierre(e) {
    if (e && e.preventDefault) e.preventDefault();
    const c = this.state.cierre;
    if (!c.fecha) { this.setState({ cMsg: 'Ingresá la fecha del cierre.', cErr: true }); return; }
    if (this.state.cGuardando) return;
    this.setState({ cGuardando: true, cMsg: 'Guardando…', cErr: false });
    try {
      const r = await this.api.guardarCierre(c.fecha, this.datosCierre(c), c.file, c.quitar && !c.file);
      this.guardarCierreLocal(r.cierre);
      this.setState({ cGuardando: false, cierre: cierreAForm(r.cierre), cErr: false, cMsg: r.editado ? 'Cierre actualizado.' : 'Cierre guardado.' });
    } catch (err) {
      this.setState({ cGuardando: false, cMsg: err.message, cErr: true });
    }
  }
  startCierreEdit(c) { this.setState({ cedit: cierreAForm(c), cedErr: '' }); }
  setCed(k, v) {
    const c = { ...this.state.cedit, [k]: MEDIOS.some(([m]) => m === k) ? fmtMonto(v) : k === 'cubiertos' ? v.replace(/\D/g, '') : v };
    this.setState({ cedit: c });
  }
  async saveCierreEdit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const c = this.state.cedit;
    this.setState({ cedErr: 'Guardando…' });
    try {
      const r = await this.api.guardarCierre(c.fecha, this.datosCierre(c), c.file, c.quitar && !c.file);
      this.guardarCierreLocal(r.cierre);
      if (this.state.cierre.fecha === r.cierre.fecha) this.setState({ cierre: cierreAForm(r.cierre) });
      this.setState({ cedit: null, cedErr: '' });
      this.avisar('Cierre actualizado.');
    } catch (err) {
      this.setState({ cedErr: err.message });
    }
  }
  async delCierre() {
    const c = this.state.borrarCierre;
    try {
      await this.api.borrarCierre(c.fecha);
      this.setState({ cierres: this.state.cierres.filter((x) => x.fecha !== c.fecha), borrarCierre: null, cedit: null });
      if (this.state.cierre.fecha === c.fecha) this.setState({ cierre: blankCierre(c.fecha) });
      this.avisar('Cierre eliminado.');
    } catch (err) {
      this.setState({ borrarCierre: null });
      this.avisar('No se pudo eliminar: ' + err.message);
    }
  }

  /* ---------- Configuración (listas editables, solo Administrativo) ---------- */
  cfMsg(at, msg, err, extra) { this.setState({ cf: { ...this.state.cf, ...(extra || {}), at, msg, err: !!err } }); }
  cfDone(at, msg, cat, extra, mov) {
    const catalogo = { ...this.state.catalogo, ...(cat.rubros ? { rubros: cat.rubros } : {}), ...(cat.proveedores ? { proveedores: cat.proveedores } : {}), ...(cat.pagos ? { pagos: cat.pagos } : {}) };
    const st = { catalogo, cfOcupado: false, cf: { ...this.state.cf, edit: '', edVal: '', edT: '', force: '', ...(extra || {}), at, msg, err: false } };
    if (mov) st.mov = mov;
    this.setState(st);
  }
  /** Llama al servidor; si falla deja el error en el bloque correspondiente. */
  async cfApi(at, fn) {
    if (this.state.cfOcupado) return null;
    this.setState({ cfOcupado: true });
    try { return await fn(); } catch (err) { this.setState({ cfOcupado: false }); this.cfMsg(at, err.message, true); return null; }
  }
  async addProv(e) {
    if (e && e.preventDefault) e.preventDefault();
    const { PROV, MAP } = this.listas();
    const c = this.state.cf, n = clean(c.provN);
    if (!n) return this.cfMsg('prov', 'Escribí el nombre del proveedor.', true);
    if (!c.provT) return this.cfMsg('prov', 'Elegí el tipo de gasto que se le asigna por defecto.', true);
    const ex = PROV.find((x) => norm(x) === norm(n));
    if (ex) return this.cfMsg('prov', '«' + ex + '» ya existe (en ' + MAP[ex] + ').', true);
    const sim = similar(PROV, n);
    if (sim && c.force !== 'prov:' + n) return this.cfMsg('prov', 'Se parece a «' + sim + '», que ya existe. Si es otro proveedor, tocá Agregar de nuevo.', true, { force: 'prov:' + n });
    const r = await this.cfApi('prov', () => this.api.nuevoProveedor(n, c.provT));
    if (r) this.cfDone('prov', '«' + n + '» agregado en ' + c.provT + '. Ya aparece en la carga.', { proveedores: r.proveedores }, { provN: '' });
  }
  async saveProv(old) {
    const { PROV, MAP } = this.listas();
    const c = this.state.cf, n = clean(c.edVal), t = c.edT || MAP[old];
    if (!n) return this.cfMsg('prov', 'El nombre no puede quedar vacío.', true);
    const ex = PROV.find((x) => x !== old && norm(x) === norm(n));
    const cnt = this.state.mov.filter((m) => m.proveedor === old).length;
    const msg = ex ? '«' + old + '» se unificó con «' + ex + '»' + (cnt ? ' · ' + cnt + ' movimientos pasaron a ' + ex + '.' : '.')
      : n !== old ? 'Renombrado a «' + n + '»' + (cnt ? ' · ' + cnt + ' movimientos actualizados.' : '.') : '«' + n + '» ahora sugiere ' + t + ' (los movimientos ya cargados no cambian).';
    const r = await this.cfApi('prov', () => this.api.editarProveedor(old, { nuevoNombre: ex || n, tipo: t }));
    if (!r) return;
    const to = ex || n;
    this.cfDone('prov', msg, { proveedores: r.proveedores }, null, to !== old ? this.state.mov.map((m) => (m.proveedor === old ? { ...m, proveedor: to } : m)) : null);
  }
  async delProv(n) {
    const cnt = this.state.mov.filter((m) => m.proveedor === n).length;
    if (cnt) return this.cfMsg('prov', '«' + n + '» tiene ' + cnt + ' movimientos: no se puede borrar. Si está repetido, editalo y ponele el nombre del otro para unificarlos.', true);
    const r = await this.cfApi('prov', () => this.api.borrarProveedor(n));
    if (r) this.cfDone('prov', '«' + n + '» eliminado.', r);
  }
  async addCat(e) {
    if (e && e.preventDefault) e.preventDefault();
    const { RUBROS, RUBRO_OF, CATS } = this.listas();
    const c = this.state.cf, n = clean(c.catN), r = c.catR || (RUBROS[0] || [''])[0];
    if (!n) return this.cfMsg('cat', 'Escribí el nombre del tipo de gasto.', true);
    if (!RUBROS.some((x) => x[0] === r)) return this.cfMsg('cat', 'Elegí un rubro.', true);
    const ex = CATS.find((x) => norm(x) === norm(n));
    if (ex) return this.cfMsg('cat', '«' + ex + '» ya existe (en ' + RUBRO_OF[ex] + ').', true);
    const sim = similar(CATS, n);
    if (sim && c.force !== 'cat:' + n) return this.cfMsg('cat', 'Se parece a «' + sim + '», que ya existe. Si es otro tipo de gasto, tocá Agregar de nuevo.', true, { force: 'cat:' + n });
    const res = await this.cfApi('cat', () => this.api.nuevoTipo(n, r));
    if (res) this.cfDone('cat', '«' + n + '» agregado en ' + r + '.', res, { catN: '' });
  }
  async saveCat(old) {
    const { RUBRO_OF, CATS } = this.listas();
    const c = this.state.cf, n = clean(c.edVal), r = c.edT || RUBRO_OF[old];
    if (!n) return this.cfMsg('cat', 'El nombre no puede quedar vacío.', true);
    const ex = CATS.find((x) => x !== old && norm(x) === norm(n));
    const to = ex || n, cnt = this.state.mov.filter((m) => m.tipo === old).length;
    const msg = ex ? '«' + old + '» se unificó con «' + ex + '»' + (cnt ? ' · ' + cnt + ' movimientos pasaron a ' + ex + '.' : '.') : (n !== old ? 'Renombrado a «' + n + '»' + (cnt ? ' · ' + cnt + ' movimientos actualizados.' : '.') : '«' + n + '» ahora está en ' + r + '.');
    const res = await this.cfApi('cat', () => this.api.editarTipo(old, { nuevoNombre: to, rubro: r }));
    if (!res) return;
    this.cfDone('cat', msg, res, null, to !== old ? this.state.mov.map((m) => (m.tipo === old ? { ...m, tipo: to } : m)) : null);
  }
  async delCat(n) {
    const cnt = this.state.mov.filter((m) => m.tipo === n).length, np = (this.state.catalogo.proveedores || []).filter((p) => p.tipo === n).length;
    if (cnt || np) return this.cfMsg('cat', '«' + n + '» está en uso (' + [cnt ? cnt + ' movimientos' : '', np ? np + ' proveedores' : ''].filter(Boolean).join(' y ') + '): no se puede borrar. Si está repetido, editalo y ponele el nombre del otro para unificarlos.', true);
    const r = await this.cfApi('cat', () => this.api.borrarTipo(n));
    if (r) this.cfDone('cat', '«' + n + '» eliminado.', r);
  }
  async addRub(e) {
    if (e && e.preventDefault) e.preventDefault();
    const { RUBROS } = this.listas();
    const n = clean(this.state.cf.rubN);
    if (!n) return this.cfMsg('cat', 'Escribí el nombre del rubro.', true);
    const ex = RUBROS.find((x) => norm(x[0]) === norm(n));
    if (ex) return this.cfMsg('cat', 'El rubro «' + ex[0] + '» ya existe.', true);
    const r = await this.cfApi('cat', () => this.api.nuevoRubro(n));
    if (r) this.cfDone('cat', 'Rubro «' + n + '» creado. Ahora agregale tipos de gasto.', r, { rubN: '', catR: n });
  }
  async delRub(n) {
    const { RUBROS } = this.listas();
    const rb = RUBROS.find((x) => x[0] === n);
    if (rb && rb[1].length) return this.cfMsg('cat', 'El rubro «' + n + '» tiene tipos de gasto: movelos o borralos primero.', true);
    const r = await this.cfApi('cat', () => this.api.borrarRubro(n));
    if (r) this.cfDone('cat', 'Rubro «' + n + '» eliminado.', r, this.state.cf.catR === n ? { catR: (r.rubros[0] || {}).nombre || '' } : null);
  }
  async addPago(e) {
    if (e && e.preventDefault) e.preventDefault();
    const { PAGOS: P } = this.listas();
    const n = clean(this.state.cf.pagoN);
    if (!n) return this.cfMsg('pago', 'Escribí la forma de pago.', true);
    const ex = P.find((x) => norm(x) === norm(n));
    if (ex) return this.cfMsg('pago', '«' + ex + '» ya existe.', true);
    const r = await this.cfApi('pago', () => this.api.nuevoPago(n));
    if (r) this.cfDone('pago', '«' + n + '» agregada.', r, { pagoN: '' });
  }
  async delPago(n) {
    const cnt = this.state.mov.filter((m) => m.pago === n || m.pagoForma === n).length;
    if (cnt) return this.cfMsg('pago', '«' + n + '» tiene ' + cnt + ' movimientos: no se puede borrar.', true);
    const r = await this.cfApi('pago', () => this.api.borrarPago(n));
    if (r) this.cfDone('pago', '«' + n + '» eliminada.', r);
  }

  /* ---------- Exportar ---------- */
  async exportar(filtrados, cierresFiltrados) {
    if (this.state.exportando) return;
    const enMov = this.state.tab === 'mov';
    const porFecha = (a, b) => a.fecha.localeCompare(b.fecha);
    this.setState({ exportando: true });
    try {
      await this.exportarExcel({
        gastos: [...(enMov ? filtrados : this.state.mov)].sort(porFecha),
        cierres: [...(enMov ? cierresFiltrados : this.state.cierres)].sort(porFecha),
        idx: indices(this.state.catalogo),
        nombre: 'selvaggio-finanzas-' + hoyAR() + '.xlsx',
      });
    } catch (err) {
      this.avisar('No se pudo exportar: ' + err.message);
    } finally {
      this.setState({ exportando: false });
    }
  }

  renderVals() {
    const s = this.state;
    const { RUBROS, RUBRO_OF, CATS, MAP, PROV, PROVS, col, PAGOS } = this.listas();
    const rubOf = (m) => RUBRO_OF[m.tipo] || SC;
    const RC = (r) => (r === SC ? RCOL[SC] : col(r));
    const TODAY = hoyAR(), CUR = TODAY.slice(0, 7), DAY = Number(TODAY.slice(8, 10));
    // Meses con datos, del primero al actual.
    let primero = CUR;
    [...s.mov, ...s.cierres].forEach((m) => { const ym = m.fecha && m.fecha.slice(0, 7); if (ym && ym < primero) primero = ym; });
    const MESES = [];
    for (let ym = primero; ym <= CUR; ym = sumarMeses(ym, 1)) MESES.push([ym, nombreMes(ym, { anio: true })]);
    const corto = (ym) => MLBL[Number(ym.slice(5, 7)) - 1].toLowerCase();
    const rangoMeses = MESES.length > 1 ? corto(MESES[0][0]) + '–' + corto(CUR) : corto(CUR);
    const alHoy = ' (al ' + DAY + ')';

    const fmt = (n) => '$ ' + Math.round(n).toLocaleString('es-AR');
    const fmt2 = (n) => '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fmtK = (n) => Math.abs(n) >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace('.', ',') + 'M' : '$' + Math.round(n / 1000) + 'k';
    const pctTxt = (v) => (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '%';
    const dFmt = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
    const bar = (v, max, color) => 'height: 100%; border-radius: 4px; background: ' + color + '; width: ' + Math.max(2, v / (max || 1) * 100) + '%';
    const chip = (bg, fg) => 'display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: ' + bg + '; color: ' + fg;
    const varSt = (v) => v > 15 ? chip('#3a1d22', '#f2a3b1') : v < -5 ? chip('#1d3328', '#9fdcbc') : chip('#33291f', '#d9cfc1');
    const reportes = this.reportes;
    const idx = indices(s.catalogo);

    const allG = s.mov.filter((m) => m.monto > 0);
    const caja = s.vista === 'caja';
    const cashDate = (m) => m.pago === CC ? (m.pagado ? (m.fechaPago || m.fecha) : null) : m.fecha;
    const all = caja ? allG.map((m) => ({ ...m, fecha: cashDate(m) })).filter((m) => m.fecha) : allG;
    const gBy = (ym) => allG.filter((m) => m.fecha.slice(0, 7) === ym);
    const byYm = (ym) => all.filter((m) => m.fecha.slice(0, 7) === ym);
    const pend = s.mov.filter((m) => m.pago === CC && !m.pagado);
    const deuda = sum(pend);
    const vencidos = pend.filter((m) => m.vence && m.vence < TODAY);
    const semana = pend.filter((m) => m.vence && m.vence >= TODAY && m.vence <= sumarDias(TODAY, 7));
    const sub = 'color: #a89c8e; font-size: 12px; margin-top: 6px';

    /* Resumen */
    const rm = s.resMes, pm = MESES.some((x) => x[0] === sumarMeses(rm, -1)) ? sumarMeses(rm, -1) : null, isCur = rm === CUR;
    const rmList = isCur ? upTo(byYm(rm), DAY) : byYm(rm), pmList = pm ? (isCur ? upTo(byYm(pm), DAY) : byYm(pm)) : [];
    const rmT = sum(rmList), pmT = sum(pmList), vsP = pmT ? (rmT - pmT) / pmT * 100 : null;
    const mN = (ym) => nombreMes(ym);
    const bigS = "font-family: 'Playfair Display', Georgia, serif; font-size: 28px; font-weight: 600; margin-top: 8px";
    const kpis = [
      { label: (caja ? 'Salida de caja · ' : 'Gasto · ') + mN(rm), value: fmt(sum(byYm(rm))), sub: isCur ? 'En curso, al ' + DAY + '/' + CUR.slice(5, 7) : 'Mes completo', subStyle: sub, valStyle: bigS },
      { label: pm ? 'Vs. ' + mN(pm) : 'Vs. mes anterior', value: vsP === null ? '—' : pctTxt(vsP), sub: pm ? (isCur ? 'Del 1 al ' + DAY + ': ' : '') + fmt(rmT) + ' contra ' + fmt(pmT) : 'No hay datos del mes anterior', subStyle: sub, valStyle: bigS + '; color: ' + (vsP === null ? '#a89c8e' : vsP > 0 ? '#f2a3b1' : GOOD) },
      { label: 'Deuda a pagar', value: fmt(deuda), sub: vencidos.length + ' vencidas · ' + semana.length + ' vencen esta semana', subStyle: 'color: ' + AMB + '; font-size: 12px; margin-top: 6px', valStyle: bigS + '; color: ' + (deuda ? AMB : '#f3ece1') }
    ];
    // 🆕 Ventas, resultado y costo de mercadería + bebidas del mes elegido.
    const res = resultadoMes(s.mov, s.cierres, { mes: rm, hoy: TODAY, idx });
    const ventasKpis = res ? [
      { label: 'Ventas · ' + mN(rm), value: fmt(res.ventas), sub: res.dias + (res.dias === 1 ? ' día con cierre' : ' días con cierre') + (res.vsAnt === null ? '' : ' · ' + pctTxt(res.vsAnt) + ' vs. ' + mN(sumarMeses(rm, -1))) + (res.ticket ? ' · ticket ' + fmt(res.ticket) : ''), subStyle: sub, valStyle: bigS + '; color: ' + GOOD },
      { label: 'Resultado · ventas − gastos', value: (res.resultado < 0 ? '− ' : '') + fmt(Math.abs(res.resultado)), sub: fmt(res.ventas) + ' − ' + fmt(res.gastos), subStyle: sub, valStyle: bigS + '; color: ' + (res.resultado < 0 ? '#f2a3b1' : GOOD) },
      { label: 'Costo mercadería + bebidas', value: res.cmvPct === null ? '—' : res.cmvPct.toFixed(1).replace('.', ',') + '%', sub: fmt(res.cmv) + ' sobre la venta del mes', subStyle: sub, valStyle: bigS },
    ] : [];

    // Alertas: los 3 meses anteriores y el mes anterior, cortados al mismo día.
    const prev3 = [1, 2, 3].map((n) => sumarMeses(CUR, -n)), prev1 = prev3[0];
    const last3 = prev3.map((ym) => sumBy(upTo(gBy(ym), DAY), (m) => m.tipo));
    const catCur = sumBy(upTo(gBy(CUR), DAY), (m) => m.tipo);
    const catCmpRaw = CATS.map((c) => {
      const avg = (last3[0][c] || 0) / 3 + (last3[1][c] || 0) / 3 + (last3[2][c] || 0) / 3;
      const n = catCur[c] || 0;
      return { c, avg, n, vA: avg ? (n - avg) / avg * 100 : 0 };
    }).sort((a, b) => b.vA - a.vA);
    const alertas = [];
    catCmpRaw.filter((x) => x.vA > 25 && x.n > 50000).slice(0, 3).forEach((x) => alertas.push({
      tag: 'Suba por categoría', title: x.c + ' subió ' + pctTxt(x.vA) + ' vs. su promedio', detail: fmt(x.n) + ' en ' + mN(CUR).toLowerCase() + ' contra ' + fmt(x.avg) + ' de promedio (1 al ' + DAY + ', ' + corto(prev3[2]) + '–' + corto(prev1) + ')', lvl: 'red'
    }));
    const avgProv = {};
    const provHist = sumBy(gBy(prev1), (m) => m.proveedor), provHistN = {};
    gBy(prev1).forEach((m) => { provHistN[m.proveedor] = (provHistN[m.proveedor] || 0) + 1; });
    Object.keys(provHist).forEach((p) => { avgProv[p] = provHist[p] / provHistN[p]; });
    const seenP = {};
    gBy(CUR).filter((m) => m.proveedor && m.proveedor !== OTRO && avgProv[m.proveedor] && m.monto > 2 * avgProv[m.proveedor] && m.monto > 80000 && !seenP[m.proveedor] && (seenP[m.proveedor] = true)).slice(0, 2).forEach((m) => alertas.push({
      tag: 'Monto fuera de lo normal', title: m.proveedor + ': ' + fmt(m.monto) + ' el ' + dFmt(m.fecha), detail: 'Es ' + (m.monto / avgProv[m.proveedor]).toFixed(1).replace('.', ',') + ' veces su compra habitual (' + fmt(avgProv[m.proveedor]) + '). Revisá si es un error de carga o un aumento.', lvl: 'amb'
    }));
    const incCount = s.mov.filter((m) => faltan(m).length > 0).length;
    if (incCount) alertas.push({ tag: 'Datos incompletos', title: incCount + (incCount === 1 ? ' gasto' : ' gastos') + ' con datos sin completar', detail: 'Completalos desde Movimientos (filtro Estado: Incompletos) para que los gráficos y comparativos sean exactos.', lvl: 'amb' });
    if (vencidos.length) alertas.push({ tag: 'Pagos vencidos', title: vencidos.length + ' compras a cuenta vencidas', detail: 'Total ' + fmt(sum(vencidos)) + ' · ' + Array.from(new Set(vencidos.map((m) => m.proveedor))).join(', '), lvl: 'red' });
    const sinCierre = diasSinCierre(s.cierres, CUR, TODAY);
    if (sinCierre && sinCierre.length) alertas.push({ tag: 'Cierres de caja', title: sinCierre.length + (sinCierre.length === 1 ? ' día' : ' días') + ' sin cierre de caja cargado', detail: sinCierre.slice(0, 10).map(dFmt).join(', ') + (sinCierre.length > 10 ? '…' : '') + ' · cargalos en Carga → Cierre del día.', lvl: 'amb' });
    alertas.forEach((a) => {
      const red = a.lvl === 'red';
      a.box = 'background: ' + (red ? '#2a1a1d' : '#2a2318') + '; border: 1px solid ' + (red ? '#6b2f3a' : '#6b5530') + '; border-radius: 12px; padding: 14px 16px';
      a.tagStyle = 'font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; color: ' + (red ? '#f2a3b1' : AMB);
    });

    // Gasto por mes (los últimos 6), con ventas al lado cuando hay cierres.
    const barMeses = MESES.slice(-6).map((x) => x[0]);
    const ventasMes = (ym) => { const l = s.cierres.filter((c) => c.fecha.slice(0, 7) === ym); return l.length ? l.reduce((a, c) => a + (c.total || 0), 0) : null; };
    const data = barMeses.map((ym) => [MLBL[Number(ym.slice(5, 7)) - 1] + (ym === CUR ? alHoy : ''), sum(byYm(ym)), ym, ventasMes(ym)]);
    const hayVentas = data.some((d) => d[3] !== null);
    const maxB = Math.max(1, ...data.map((d) => Math.max(d[1], d[3] || 0)));
    const bars = data.map((d) => { const on = d[2] === s.resMes;
      return { label: d[0], val: fmtK(d[1]), ventasVal: d[3] === null ? '' : fmtK(d[3]), hayV: d[3] !== null, pick: () => this.setState({ resMes: d[2] }),
        colStyle: 'flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 8px; background: transparent; border: none; padding: 0; font-family: inherit; cursor: pointer',
        style: 'width: 100%; max-width: 88px; border-radius: 8px 8px 0 0; background: ' + (on ? ACC : MUTED) + '; height: ' + Math.max(2, d[1] / maxB * 82) + '%',
        gastoStyle: 'flex: 1; max-width: 44px; border-radius: 8px 8px 0 0; background: ' + (on ? ACC : MUTED) + '; height: ' + Math.max(2, d[1] / maxB * 100) + '%',
        ventaStyle: 'flex: 1; max-width: 44px; border-radius: 8px 8px 0 0; background: ' + VENTA + '; opacity: ' + (on ? 1 : 0.55) + '; height: ' + Math.max(d[3] ? 2 : 0, (d[3] || 0) / maxB * 100) + '%' }; });
    const sinFijosBar = barMeses.filter((ym) => !(sumBy(gBy(ym), rubOf)['Gastos fijos'] > 0)).map(corto);
    const barsSub = 'Tocá una barra para ver ese mes' + (sinFijosBar.length ? ' · ' + sinFijosBar.join(sinFijosBar.length > 1 ? ', ' : '').replace(/, ([^,]*)$/, ' y $1') + ' sin gastos fijos cargados' : '');
    const resList = byYm(s.resMes), resTot = sum(resList), pctR = (v) => (resTot ? Math.round(v / resTot * 100) : 0) + '%';
    const byRubSel = sumBy(resList, rubOf);
    const compoList = RUBROS.concat(byRubSel[SC] ? [[SC, []]] : []).map(([r]) => ({ r, v: byRubSel[r] || 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const compo = compoList.map(({ r, v }) => {
      const cats = Object.entries(sumBy(resList.filter((m) => rubOf(m) === r), (m) => m.tipo || 'Sin tipo')).sort((a, b) => b[1] - a[1]);
      return { name: r, val: fmt(v), pct: pctR(v), pctStyle: 'display: inline-block; min-width: 44px; text-align: right; font-weight: 600; color: ' + RC(r),
        dot: 'width: 10px; height: 10px; border-radius: 3px; background: ' + RC(r), bar: 'height: 100%; border-radius: 4px; background: ' + RC(r) + '; width: ' + (resTot ? v / resTot * 100 : 0) + '%',
        cats: cats.map(([n, cv]) => ({ name: n, val: fmt(cv), pct: resTot ? (cv / resTot * 100).toFixed(1).replace('.', ',') + '%' : '0%' })) };
    });
    const btn = (on) => 'height: 36px; padding: 0 16px; border: none; border-radius: 7px; cursor: pointer; font-weight: 500; font-size: 13px; background: ' + (on ? '#f3ece1' : 'transparent') + '; color: ' + (on ? '#151110' : '#a89c8e');

    /* Comparativos: Período A vs Período B */
    const lastDay = (ym) => ym === CUR ? DAY : diasDelMes(ym);
    const mName = (ym) => nombreMes(ym, { anio: true });
    const A = s.cmpA, B = s.cmpB, same = s.cmpRange === 'same';
    const N = same ? Math.min(lastDay(A), lastDay(B)) : 31;
    const LA = upTo(gBy(A), N), LB = upTo(gBy(B), N), tA = sum(LA), tB = sum(LB), dif = tA - tB, difP = tB ? dif / tB * 100 : 0;
    const rangoTxt = same ? 'Del 1 al ' + N + ' de cada mes' : 'Mes completo' + ((A === CUR || B === CUR) ? ' · ' + mN(CUR).toLowerCase() + ' en curso' + alHoy : '');
    const big = "font-family: 'Playfair Display', Georgia, serif; font-size: 26px; font-weight: 600; margin-top: 8px";
    const cmpKpis = [
      { label: 'Período A · ' + mName(A), value: fmt(tA), sub: rangoTxt, valStyle: big + '; color: ' + ACC },
      { label: 'Período B · ' + mName(B), value: fmt(tB), sub: rangoTxt, valStyle: big },
      { label: 'Diferencia A vs. B', value: (dif >= 0 ? '+ ' : '− ') + fmt(Math.abs(dif)), sub: pctTxt(difP) + (dif > 0 ? ' (A gastó más)' : dif < 0 ? ' (A gastó menos)' : ''), valStyle: big + '; color: ' + (dif > 0 ? '#f2a3b1' : GOOD) }
    ];
    // 🆕 Ventas y resultado A vs. B (mismo corte de días).
    const cv = compararVentas(s.cierres, { A, B, N, tA, tB });
    const sgn = (n) => (n < 0 ? '− ' : '') + fmt(Math.abs(n));
    const cmpVentasKpis = cv ? [
      { label: 'Ventas A · ' + mName(A), value: cv.hayA ? fmt(cv.vA) : 'Sin cierres', sub: 'Ventas B · ' + mName(B) + ': ' + (cv.hayB ? fmt(cv.vB) : 'sin cierres') + (cv.difPct === null || !cv.hayA ? '' : ' · ' + pctTxt(cv.difPct)), valStyle: big + '; color: ' + GOOD },
      { label: 'Resultado A · ventas − gastos', value: cv.hayA ? sgn(cv.rA) : '—', sub: rangoTxt, valStyle: big + '; color: ' + (cv.hayA && cv.rA < 0 ? '#f2a3b1' : GOOD) },
      { label: 'Resultado B · ventas − gastos', value: cv.hayB ? sgn(cv.rB) : '—', sub: rangoTxt, valStyle: big + '; color: ' + (cv.hayB && cv.rB < 0 ? '#f2a3b1' : '#f3ece1') },
    ] : [];
    const sinFijos = [A, B].filter((ym, k, arr) => arr.indexOf(ym) === k && !(sumBy(gBy(ym), rubOf)['Gastos fijos'] > 0)).map(mName);
    const cAc = sumBy(LA, (m) => m.tipo || SC), cBc = sumBy(LB, (m) => m.tipo || SC);
    const catRaw = CATS.concat([SC]).map((c) => ({ c, a: cAc[c] || 0, b: cBc[c] || 0 })).filter((x) => x.a || x.b).map((x) => ({ ...x, d: x.a - x.b }));
    const maxD = Math.max(1, ...catRaw.map((x) => Math.abs(x.d)));
    const mv = (x, color) => { const v = x.b ? x.d / x.b * 100 : 100; return { name: x.c, rubro: RUBRO_OF[x.c] || '—', dif: (x.d >= 0 ? '+' : '−') + fmt(Math.abs(x.d)), v: x.b ? pctTxt(v) : 'nuevo', vStyle: varSt(x.b ? v : 100), ab: 'A ' + fmt(x.a) + ' · B ' + fmt(x.b), bar: 'height: 100%; border-radius: 3px; background: ' + color + '; width: ' + Math.max(2, Math.abs(x.d) / maxD * 100) + '%' }; };
    const subas = catRaw.filter((x) => x.d > 0).sort((p, q) => q.d - p.d).slice(0, 5).map((x) => mv(x, '#a14482'));
    const bajas = catRaw.filter((x) => x.d < 0).sort((p, q) => p.d - q.d).slice(0, 5).map((x) => mv(x, '#7fc4a0'));
    const pv = {};
    const addPv = (list, k) => list.forEach((m) => { if (!m.proveedor || m.proveedor === OTRO) return; const o = pv[m.proveedor] = pv[m.proveedor] || { a: 0, b: 0, nA: 0, nB: 0 }; o[k] += m.monto; o['n' + k.toUpperCase()] += 1; });
    addPv(LA, 'a'); addPv(LB, 'b');
    const chipL = (bg, fg) => 'display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: ' + bg + '; color: ' + fg;
    const provVar = Object.keys(pv).map((n) => ({ n, ...pv[n], d: pv[n].a - pv[n].b })).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 10).map((x) => {
      const tkA = x.nA ? x.a / x.nA : 0, tkB = x.nB ? x.b / x.nB : 0, tv = tkB ? (tkA - tkB) / tkB * 100 : 0;
      let lec, st;
      if (!x.nB) { lec = 'Nuevo en A'; st = chipL('#33291f', '#d9cfc1'); }
      else if (!x.nA) { lec = 'Sin compras en A'; st = chipL('#33291f', '#d9cfc1'); }
      else if (Math.abs(tv) >= 15 && Math.abs(x.nA - x.nB) <= 1) { lec = tv > 0 ? 'Ticket más alto (' + pctTxt(tv) + ') · ¿aumento?' : 'Ticket más bajo (' + pctTxt(tv) + ')'; st = tv > 0 ? chipL('#3a1d22', '#f2a3b1') : chipL('#1d3328', '#9fdcbc'); }
      else if (x.nA > x.nB) { lec = 'Más compras (+' + (x.nA - x.nB) + ')'; st = chipL('#3a2e1a', '#d9a45b'); }
      else if (x.nA < x.nB) { lec = 'Menos compras (' + (x.nA - x.nB) + ')'; st = chipL('#1d3328', '#9fdcbc'); }
      else { lec = 'Similar'; st = chipL('#33291f', '#d9cfc1'); }
      const v = x.b ? x.d / x.b * 100 : 100;
      return { name: x.n, cat: MAP[x.n] || '', a: fmt(x.a), b: fmt(x.b), dif: (x.d >= 0 ? '+' : '−') + fmt(Math.abs(x.d)), vStyle: varSt(v), n: x.nA + ' / ' + x.nB, tk: (x.nA ? fmtK(tkA) : '—') + ' / ' + (x.nB ? fmtK(tkB) : '—'), lec, lecStyle: st };
    });
    const segBtn = (on) => 'height: 36px; padding: 0 14px; border: none; border-radius: 7px; cursor: pointer; font-weight: 500; font-size: 13px; background: ' + (on ? '#f3ece1' : 'transparent') + '; color: ' + (on ? '#151110' : '#a89c8e');

    /* Proveedores */
    const venc = [...pend].sort((a, b) => (a.vence || '9').localeCompare(b.vence || '9')).map((m) => {
      const days = m.vence ? Math.round((new Date(m.vence + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5) : null;
      const tag = days === null ? 'Sin vencimiento' : days < 0 ? 'Vencida hace ' + (-days) + ' d' : days === 0 ? 'Vence hoy' : 'Vence en ' + days + ' d';
      return { ...m, fechaC: dFmt(m.fecha), venceC: m.vence ? dFmt(m.vence) : '—', montoF: fmt2(m.monto), tag, tagStyle: days !== null && days < 0 ? chip('#3a1d22', '#f2a3b1') : days !== null && days <= 7 ? chip('#3a2e1a', AMB) : chip('#33291f', '#d9cfc1'), pagar: () => this.pay(m.id), sel: !!(s.paySel || {})[m.id], toggle: () => this.setState({ paySel: { ...(this.state.paySel || {}), [m.id]: !(this.state.paySel || {})[m.id] } }) };
    });
    const deudaG = Object.entries(sumBy(pend, (m) => m.proveedor || 'Sin proveedor')).sort((a, b) => b[1] - a[1]);
    const PM = s.provMes, inPM = (m) => !PM || m.fecha.slice(0, 7) === PM;
    const provSel = allG.filter(inPM).filter((m) => FIJOS.indexOf(m.tipo) < 0 && m.proveedor && m.proveedor !== OTRO);
    const top = Object.entries(sumBy(provSel, (m) => m.proveedor)).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const top10 = top.map(([n, v], i) => ({ pos: i + 1, name: n, cat: MAP[n] || '', val: fmt(v), style: bar(v, top[0][1], ACC), go: () => this.irTab('mov', { f: { ...noF(), prov: n }, movVista: 'gastos' }) }));

    /* Movimientos */
    const td = (empty, color) => 'padding: 10px 12px; border-bottom: 1px solid #2a221c; ' + (empty ? 'background: #3a1d22; color: #f2a3b1; font-weight: 600; font-style: italic; box-shadow: inset 0 0 0 1px #6b2f3a' : 'color: ' + color);
    const F = s.f, tq = norm(F.txt);
    const filtered = s.mov.filter((m) => (!F.mes || m.fecha.slice(0, 7) === F.mes) && (!F.rubro || rubOf(m) === F.rubro) && (!F.por || (m.por || '') === F.por) && (!F.estado || (F.estado === 'inc' ? faltan(m).length > 0 : F.estado === 'pend' ? (m.pago === CC && !m.pagado) : !m.img)) && (!F.tipo || m.tipo === F.tipo) && (!F.prov || m.proveedor === F.prov) && (!F.pago || m.pago === F.pago) && (!tq || norm(m.desc + ' ' + m.proveedor).includes(tq)));
    const evoOpen = !!(F.prov || F.tipo || F.rubro);
    const noMes = s.mov.filter((m) => (!F.rubro || rubOf(m) === F.rubro) && (!F.tipo || m.tipo === F.tipo) && (!F.prov || m.proveedor === F.prov) && (!F.pago || m.pago === F.pago) && (!F.por || (m.por || '') === F.por) && (!tq || norm(m.desc + ' ' + m.proveedor).includes(tq)));
    let evoPrev = null;
    const evo = MESES.map(([ym, l]) => {
      const lm = noMes.filter((m) => m.fecha.slice(0, 7) === ym), conM = lm.filter((m) => m.monto > 0), v = sum(conM);
      const vv = evoPrev && v ? (v - evoPrev) / evoPrev * 100 : null; if (v) evoPrev = v;
      const on = F.mes === ym;
      return { mes: l.split(' ')[0] + (ym === CUR ? alHoy : ''), val: v ? fmt(v) : '$ 0', n: lm.length + (lm.length === 1 ? ' compra' : ' compras') + (conM.length ? ' · ticket ' + fmtK(v / conM.length) : ''),
        v: vv === null ? (v ? 'primer mes' : 'sin compras') : pctTxt(vv) + ' vs. mes ant.', vStyle: vv === null ? 'color: #7a6e62; font-size: 12px' : varSt(vv),
        box: 'text-align: left; padding: 12px; border-radius: 10px; cursor: pointer; font-family: inherit; color: #f3ece1; background: ' + (on ? '#2b211b' : 'transparent') + '; border: 1px solid ' + (on ? ACC : '#33291f'),
        pick: () => this.setState({ f: { ...this.state.f, mes: this.state.f.mes === ym ? '' : ym } }) };
    });
    const evoSin = noMes.filter((m) => !m.monto && m.pago !== FREE).length;
    const orden = (m) => m.fecha + (m.creadoEn || '') + m.id;
    const rows = [...filtered].sort((a, b) => orden(b).localeCompare(orden(a))).map((m) => {
      const puede = this.puedeEditar(m);
      return {
        ...m, fechaF: m.fecha.slice(8, 10) + '/' + m.fecha.slice(5, 7) + '/' + m.fecha.slice(0, 4), montoF: m.monto ? fmt2(m.monto) : m.pago === FREE ? 'Sin cargo' : 'Sin completar',
        pend: m.pago === CC && !m.pagado, pendPagar: reportes && m.pago === CC && !m.pagado, pendNo: !reportes && m.pago === CC && !m.pagado, ok: m.pago === CC && m.pagado, okTxt: m.fechaPago ? 'Pagado ' + dFmt(m.fechaPago) + (m.pagoForma ? ' · ' + m.pagoForma : '') : 'Pagado (histórico)', na: m.pago !== CC, pagar: () => this.pay(m.id), del: () => this.setState({ borrar: m }), por: m.por || '—', porStyle: m.por && m.por.indexOf('Importado') === 0 ? 'color: #7a6e62; font-size: 12px' : 'font-weight: 500; font-size: 13px', porSub: [m.cargadoEn, m.editPor ? 'editó ' + m.editPor + (m.editEn ? ' ' + m.editEn : '') : '', m.pagoPor ? 'pagó ' + m.pagoPor : ''].filter(Boolean).join(' · '), hasImg: !!m.img, noImg: !m.img, ver: () => this.openView(m.img, m.imgType, (m.proveedor || 'Gasto') + ' · ' + dFmt(m.fecha) + ' · ' + (m.imgName || '')), edit: () => this.startEdit(m), puede, inc: faltan(m).length > 0, faltaTxt: faltan(m).join(', '), proveedor: m.proveedor || 'Sin completar', tipo: m.tipo || 'Sin completar', pago: m.pago || 'Sin completar', desc: m.desc || '—', provTd: td(!m.proveedor, '#f3ece1'), montoTd: td(!m.monto && m.pago !== FREE, '#f3ece1') + '; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums' + (m.monto ? '; font-weight: 600' : ''), tipoTd: td(!m.tipo, '#f3ece1'), pagoTd: td(!m.pago, '#a89c8e'), tipoChip: m.tipo ? 'display: inline-block; padding: 3px 10px; border-radius: 999px; background: #33291f; font-size: 12px' : 'font-size: 12px; font-weight: 600; font-style: italic', editStyle: 'width: 34px; height: 34px; border-radius: 8px; cursor: pointer; background: transparent; border: 1px solid ' + (faltan(m).length ? '#f2a3b1' : '#33291f') + '; color: ' + (faltan(m).length ? '#f2a3b1' : '#a89c8e')
      };
    });
    const fOn = {};
    ['mes', 'rubro', 'tipo', 'prov', 'pago', 'txt', 'estado', 'por'].forEach((k) => { fOn[k] = (e) => this.setState({ f: { ...this.state.f, [k]: e.target.value } }); });
    // 🆕 Ingresos (cierres) en Movimientos: filtros de mes, cargado por y texto.
    const movGastos = s.movVista === 'gastos';
    const cierresF = s.cierres.filter((c) => (!F.mes || c.fecha.slice(0, 7) === F.mes) && (!F.por || (c.por || '') === F.por) && (!tq || norm(c.obs || '').includes(tq)));
    const totalIng = cierresF.reduce((a, c) => a + (c.total || 0), 0);
    const ingRows = [...cierresF].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((c) => {
      const puede = reportes || (!!c.porId && c.porId === this.agent?.id);
      return { ...c, fechaF: c.fecha.slice(8, 10) + '/' + c.fecha.slice(5, 7) + '/' + c.fecha.slice(0, 4), ...Object.fromEntries(MEDIOS.map(([k]) => [k + 'F', c[k] ? fmt2(c[k]) : '—'])), totalF: fmt2(c.total || 0), cub: c.cubiertos ?? '—', obsF: c.obs || '—',
        hasImg: !!c.comprobante, noImg: !c.comprobante, ver: () => this.openView(c.comprobante.url, c.comprobante.tipo, 'Cierre ' + dFmt(c.fecha) + ' · ' + (c.comprobante.nombre || '')),
        por: c.por || '—', porStyle: c.importado ? 'color: #7a6e62; font-size: 12px' : 'font-weight: 500; font-size: 13px', porSub: [tsTxt(c.creadoEn), c.editPor ? 'editó ' + c.editPor + (c.editEn ? ' ' + tsTxt(c.editEn) : '') : ''].filter(Boolean).join(' · '),
        puede, edit: () => this.startCierreEdit(c) };
    });

    /* Carga */
    const ordenCarga = (m) => (m.creadoEn || '') + m.id;
    const ultimos = [...s.mov].sort((a, b) => ordenCarga(b).localeCompare(ordenCarga(a))).slice(0, 8).map((m) => ({ ...m, fechaC: dFmt(m.fecha), montoF: m.monto ? fmt2(m.monto) : m.pago === FREE ? 'Sin cargo' : 'Sin monto', del: () => this.setState({ borrar: m }), puede: this.puedeEditar(m), hasImg: !!m.img, ver: () => this.openView(m.img, m.imgType, (m.proveedor || 'Gasto') + ' · ' + dFmt(m.fecha) + ' · ' + (m.imgName || '')), proveedor: m.proveedor || 'Proveedor sin completar', sub: (m.tipo || '—') + ' · ' + (m.pago || '—') + (m.por && m.por !== IMPORTADO ? ' · cargó ' + m.por : ''), inc: faltan(m).length > 0, edit: () => { this.irTab('mov'); this.startEdit(m); } }));
    const on = {};
    ['fecha', 'monto', 'pago', 'desc', 'vence'].forEach((k) => { on[k] = (e) => this.setField(k, e.target.value); });
    const sProv = buscar(PROV, s.q.prov), sTipo = buscar(CATS, s.q.tipo);
    const inSt = (ok, typed) => 'height: 44px; padding: 0 12px; border-radius: 8px; background: #151110; color: #f3ece1; font-size: 14px; box-sizing: border-box; width: 100%; border: 1px solid ' + (ok ? '#4f9a74' : typed ? AMB : '#45382c');
    const keyH = (list, pick) => (e) => { if (e.key === 'Enter') { e.preventDefault(); if (list[0]) pick(list[0]); } if (e.key === 'Escape') this.setState({ open: null }); };
    // 🆕 Cierre del día
    const C = s.cierre, cExiste = s.cierres.find((x) => x.fecha === C.fecha);
    const cOn = {};
    ['fecha', 'efectivo', 'tarjeta', 'qr', 'transferencia', 'cubiertos', 'obs'].forEach((k) => { cOn[k] = (e) => this.setCierre(k, e.target.value); });
    const cTotal = totalCierre(Object.fromEntries(MEDIOS.map(([k]) => [k, parseMonto(C[k])])));
    const CE = s.cedit;
    const ceOn = {};
    ['efectivo', 'tarjeta', 'qr', 'transferencia', 'cubiertos', 'obs'].forEach((k) => { ceOn[k] = (e) => this.setCed(k, e.target.value); });
    const msgSt = (err) => 'font-size: 13px; padding: 10px 12px; border-radius: 8px; background: ' + (err ? '#3a1d22' : '#1d3328') + '; color: ' + (err ? '#f2a3b1' : '#9fdcbc');

    /* Configuración */
    const cf = s.cf, usoP = {}, usoT = {}, usoPg = {}, provT = {};
    s.mov.forEach((m) => { if (m.proveedor) usoP[m.proveedor] = (usoP[m.proveedor] || 0) + 1; if (m.tipo) usoT[m.tipo] = (usoT[m.tipo] || 0) + 1; if (m.pago) usoPg[m.pago] = (usoPg[m.pago] || 0) + 1; });
    (s.catalogo.proveedores || []).forEach((p) => { provT[p.tipo] = (provT[p.tipo] || 0) + 1; });
    const cq = norm(cf.q || ''), catGroups = RUBROS.map((r) => ({ label: r[0], items: r[1] })), rubroNames = RUBROS.map((r) => r[0]);
    const cfEd = (key, val, t) => ({ editing: cf.edit === key, notEditing: cf.edit !== key, edVal: cf.edVal, edT: cf.edT,
      onEdVal: (e) => this.setState({ cf: { ...this.state.cf, edVal: e.target.value } }), onEdT: (e) => this.setState({ cf: { ...this.state.cf, edT: e.target.value } }),
      startEd: () => this.setState({ cf: { ...this.state.cf, edit: key, edVal: val, edT: t, msg: '' } }), cancel: () => this.setState({ cf: { ...this.state.cf, edit: '' } }) });
    const cfProvGroups = PROVS.map(([t, items]) => ({ label: t, rubro: RUBRO_OF[t] || '', dot: 'width: 10px; height: 10px; border-radius: 3px; background: ' + (RUBRO_OF[t] ? col(RUBRO_OF[t]) : '#8a8178'),
      items: items.filter((p) => !cq || norm(p).includes(cq) || norm(t).includes(cq)).map((p) => ({ name: p, uso: usoP[p] ? usoP[p] + ' mov.' : 'sin uso', catGroups,
        ...cfEd('prov:' + p, p, MAP[p]), save: (e) => { if (e && e.preventDefault) e.preventDefault(); this.saveProv(p); }, del: () => this.delProv(p) })) })).filter((g) => g.items.length);
    const cfRubros = RUBROS.map(([r, cats]) => ({ name: r, dot: 'width: 10px; height: 10px; border-radius: 3px; background: ' + col(r), vacio: cats.length === 0, sinCats: cats.length === 0, del: () => this.delRub(r),
      cats: cats.map((c) => ({ name: c, uso: [usoT[c] ? usoT[c] + ' mov.' : '', provT[c] ? provT[c] + ' prov.' : ''].filter(Boolean).join(' · ') || 'sin uso', rubros: rubroNames,
        ...cfEd('cat:' + c, c, r), save: (e) => { if (e && e.preventDefault) e.preventDefault(); this.saveCat(c); }, del: () => this.delCat(c) })) }));
    const cfOn = {};
    ['provN', 'provT', 'catN', 'catR', 'rubN', 'pagoN', 'q'].forEach((k) => { cfOn[k] = (e) => this.setState({ cf: { ...this.state.cf, [k]: e.target.value, force: '' } }); });

    const acceso = reportes ? ACCESO_REPORTES : ACCESO_EMPLEADOS;
    const ok = (id) => acceso.indexOf(id) >= 0;
    const tab = ok(s.tab) ? s.tab : 'carga';
    const porOpts = Array.from(new Set([...s.mov.map((m) => m.por), ...(movGastos ? [] : s.cierres.map((c) => c.por))].filter(Boolean)));
    return {
      // Encabezado
      subTitle: 'Panel de gastos · datos ' + rangoMeses + ' ' + CUR.slice(0, 4) + ' · ' + mN(CUR).toLowerCase() + ' al ' + DAY + '/' + CUR.slice(5, 7),
      userName: this.agent?.name || this.agent?.email || '', reportes, volver: () => this.navigate('/hub'),
      exportar: () => this.exportar(filtered, cierresF), exportTxt: s.exportando ? 'Exportando…' : 'Exportar Excel',
      aviso: s.aviso, hayAviso: !!s.aviso,
      tabs: TABS.filter(([id]) => ok(id)).map(([id, label]) => ({ label, pick: () => this.irTab(id),
        style: 'height: 44px; padding: 0 18px; border: none; border-bottom: 2px solid ' + (tab === id ? ACC : 'transparent') + '; background: transparent; color: ' + (tab === id ? '#f3ece1' : '#a89c8e') + '; font-weight: ' + (tab === id ? 600 : 500) + '; font-size: 14px; cursor: pointer; margin-bottom: -1px' })),
      tabCarga: tab === 'carga', tabResumen: tab === 'resumen', tabComp: tab === 'comp', tabProv: tab === 'prov', tabMov: tab === 'mov', tabCfg: tab === 'cfg',
      // Configuración
      cf, cfOn, cfProvGroups, cfRubros, cfProvEmpty: cfProvGroups.length === 0, cfProvCount: PROV.length + ' proveedores', cfCatCount: RUBROS.length + ' rubros · ' + CATS.length + ' tipos',
      cfPagos: PAGOS.map((p) => { const fija = p === CC || p === FREE; return { name: p, uso: usoPg[p] ? usoPg[p] + ' mov.' : '', fija, borrable: !fija, del: () => this.delPago(p) }; }),
      cfMsgAt: { prov: !!cf.msg && cf.at === 'prov', cat: !!cf.msg && cf.at === 'cat', pago: !!cf.msg && cf.at === 'pago' },
      cfMsgStyle: msgSt(cf.err),
      cfAddProv: (e) => this.addProv(e), cfAddCat: (e) => this.addCat(e), cfAddRub: (e) => this.addRub(e), cfAddPago: (e) => this.addPago(e),
      isAdmin: ok('cfg'), notAdmin: !ok('cfg'),
      altaProv: (e) => { if (e && e.preventDefault) e.preventDefault(); this.irTab('cfg', { open: null, cf: { ...noCf(), provN: clean(this.state.q.prov) } }); },
      altaTipo: (e) => { if (e && e.preventDefault) e.preventDefault(); this.irTab('cfg', { open: null, cf: { ...noCf(), catN: clean(this.state.q.tipo) } }); },
      kpis, alertas, ventasKpis, hayVentasKpis: ventasKpis.length > 0, alertTitle: 'Alertas de ' + mN(CUR).toLowerCase(),
      bars, barsSub, hayVentas,
      cmpKpis, cmpVentasKpis, hayCmpVentas: cmpVentasKpis.length > 0, subas, bajas, subasEmpty: subas.length === 0, bajasEmpty: bajas.length === 0, provVar, cmpA: A, cmpB: B, labA: mName(A), labB: mName(B), monthOpts: MESES.map(([v, l]) => ({ v, l })), monthOptsDesc: [...MESES].reverse().map(([v, l]) => ({ v, l })), rangoTxt,
      setA: (e) => this.setState({ cmpA: e.target.value }), setB: (e) => this.setState({ cmpB: e.target.value }),
      swapAB: () => this.setState({ cmpA: this.state.cmpB, cmpB: this.state.cmpA }),
      setSame: () => this.setState({ cmpRange: 'same' }), setFull: () => this.setState({ cmpRange: 'full' }), sameBtn: segBtn(same), fullBtn: segBtn(!same),
      hayAviso2: sinFijos.length > 0, avisoTxt: sinFijos.join(' y ') + (sinFijos.length > 1 ? ' no tienen' : ' no tiene') + ' gastos fijos cargados (sueldos, alquiler, servicios, impuestos). El total no es comparable: mirá las subas y bajas por categoría.',
      venc, sinVenc: venc.length === 0, deudaRows: deudaG.map(([n, v]) => ({ name: n, val: fmt(v), style: bar(v, deudaG[0][1], AMB) })),
      porOpts,
      resLbl: nombreMes(s.resMes, { anio: true }) + (s.resMes === CUR ? alHoy : ''), resTotF: fmt(resTot),
      monthChips: MESES.slice(-6).map(([ym, l]) => ({ label: l.split(' ')[0] + (ym === CUR ? ' (en curso)' : ''), pick: () => this.setState({ resMes: ym }), style: 'height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer; font-size: 13px; font-weight: 500; border: 1px solid ' + (s.resMes === ym ? ACC : '#45382c') + '; background: ' + (s.resMes === ym ? ACC : 'transparent') + '; color: ' + (s.resMes === ym ? '#f3ece1' : '#d9cfc1') })),
      hayPend: pend.length > 0, compo, hayAlertas: alertas.length > 0,
      ccDeuda: fmt(deuda), ccVencido: fmt(sum(vencidos)), ccSemana: fmt(sum(semana)), ccVencStyle: 'font-weight: 700; color: ' + (vencidos.length ? '#f2a3b1' : GOOD),
      gastoBtn: btn(!caja), cajaBtn: btn(caja), setGasto: () => this.setState({ vista: 'gasto' }), setCaja: () => this.setState({ vista: 'caja' }),
      vistaTxt: caja ? 'CAJA: cuenta cada gasto en la fecha en que salió la plata. Las compras a cuenta suman cuando se pagan (las del histórico, en su fecha de compra porque no se sabe cuándo se pagaron).' : 'GASTO: cuenta cada compra en la fecha en que se hizo, aunque se pague después (cuenta corriente).',
      paySelTxt: (() => { const ids = Object.keys(s.paySel || {}).filter((k) => s.paySel[k]); const t = sum(s.mov.filter((m) => ids.indexOf(m.id) >= 0)); return ids.length ? 'Pagar seleccionadas (' + ids.length + ' · ' + fmt(t) + ')' : 'Seleccioná compras para pagarlas juntas'; })(),
      hayPaySel: Object.keys(s.paySel || {}).some((k) => s.paySel[k]), payMany: () => this.payMany(),
      payOpen: !!s.payDlg, pd: s.payDlg || {}, pdErr: s.payDlg && s.payDlg.err, pdErrStyle: msgSt(s.payDlg && s.payDlg.err && s.payDlg.err !== 'Guardando…'), pdOn: { fecha: (e) => this.setState({ payDlg: { ...this.state.payDlg, fecha: e.target.value } }), forma: (e) => this.setState({ payDlg: { ...this.state.payDlg, forma: e.target.value } }) },
      pdTxt: (() => { if (!s.payDlg) return ''; const l = s.mov.filter((m) => s.payDlg.ids.indexOf(m.id) >= 0); return l.length + (l.length === 1 ? ' compra' : ' compras') + ' · ' + Array.from(new Set(l.map((m) => m.proveedor || 'Sin proveedor'))).join(', ') + ' · total ' + fmt2(sum(l)); })(),
      pdFormas: PAGOS.filter((x) => x !== CC && x !== FREE), confirmPay: (e) => this.confirmPay(e), cancelPay: () => this.setState({ payDlg: null }),
      top10, provMes: PM, provMesLbl: PM ? mName(PM) : 'Todos los meses (' + rangoMeses + ')', todosMesesLbl: 'Todos los meses (' + rangoMeses + ')', setProvMes: (e) => this.setState({ provMes: e.target.value }),
      provPrev: () => { const ks = MESES.map((x) => x[0]), ix = ks.indexOf(this.state.provMes); this.setState({ provMes: ix < 0 ? ks[ks.length - 1] : ks[Math.max(0, ix - 1)] }); },
      provNext: () => { const ks = MESES.map((x) => x[0]), ix = ks.indexOf(this.state.provMes); this.setState({ provMes: ix < 0 ? ks[ks.length - 1] : ks[Math.min(ks.length - 1, ix + 1)] }); },
      f: F, fOn, fClear: () => this.setState({ f: noF() }), rows,
      fCount: movGastos ? rows.length + ' registros' : ingRows.length + (ingRows.length === 1 ? ' cierre' : ' cierres'), fTotal: fmt2(movGastos ? sum(filtered) : totalIng),
      evoOpen: movGastos && evoOpen, evo, evoTitle: [F.prov, F.tipo, F.rubro].filter(Boolean).join(' · '), evoTotal: 'total ' + rangoMeses + ' ' + fmt(sum(noMes)),
      evoSinMonto: evoOpen && evoSin > 0, evoSinMontoTxt: '⚠ ' + evoSin + (evoSin === 1 ? ' compra sin monto cargado' : ' compras sin monto cargado') + ': no suman en los totales.',
      rubroNames,
      movGastos, movIngresos: !movGastos, ingRows, sinIng: !movGastos && ingRows.length === 0,
      verGastos: () => this.setState({ movVista: 'gastos' }), verIngresos: () => this.setState({ movVista: 'ingresos' }), movGBtn: btn(movGastos), movIBtn: btn(!movGastos),
      ultimos, cargadosHoy: s.mov.filter((m) => m.fecha === TODAY).length + ' movimientos',
      form: s.form, montoView: s.form.monto ? '$ ' + s.form.monto : '', formRubro: RUBRO_OF[s.form.tipo] || '—', esCC: s.form.pago === CC,
      on, add: (e) => this.add(e), guardarTxt: s.guardando ? 'Guardando…' : 'Guardar gasto',
      editOpen: !!s.edit, ed: s.edit || {}, edMonto: s.edit && s.edit.monto ? '$ ' + s.edit.monto : '', edCC: !!s.edit && s.edit.pago === CC,
      edInc: !!s.edit && faltan({ ...s.edit, monto: parseMonto(s.edit.monto) }).length > 0, edFalta: s.edit ? faltan({ ...s.edit, monto: parseMonto(s.edit.monto) }).join(', ') : '', edHasImg: !!(s.edit && s.edit.img), edNoImg: !(s.edit && s.edit.img),
      edErr: s.edErr, edErrStyle: msgSt(s.edErr && s.edErr !== 'Guardando…'),
      edOn: ['fecha', 'monto', 'proveedor', 'tipo', 'pago', 'vence', 'desc'].reduce((o, k) => { o[k] = (e) => this.setEd(k, e.target.value); return o; }, {}),
      edFile: (e) => this.edFile(e), edClearImg: () => this.setState({ edit: { ...this.state.edit, img: '', imgName: '', imgType: '', file: null, quitar: true } }),
      saveEdit: (e) => this.saveEdit(e), cancelEdit: () => this.setState({ edit: null, edErr: '' }),
      // Borrar (confirmación)
      borrarOpen: !!s.borrar, borrarTxt: s.borrar ? (s.borrar.proveedor || 'Gasto sin proveedor') + ' · ' + dFmt(s.borrar.fecha) + ' · ' + (s.borrar.monto ? fmt2(s.borrar.monto) : 'sin monto') : '',
      confirmDel: () => this.del(), cancelDel: () => this.setState({ borrar: null }),
      hayInc: movGastos && incCount > 0, incTxt: incCount + (incCount === 1 ? ' incompleto' : ' incompletos') + ' · ver', verInc: () => this.setState({ f: { ...noF(), estado: 'inc' } }),
      provGroups: PROVS.map((g) => ({ label: g[0], items: g[1] })),
      onFile: (e) => this.setFile(e), clearFile: () => this.setState({ form: { ...this.state.form, img: '', imgName: '', imgType: '', file: null } }),
      hasFile: !!s.form.img, noFile: !s.form.img, fileIsImg: s.form.imgType === 'img', fileIsPdf: s.form.imgType === 'pdf',
      viewOpen: !!s.view, viewUrl: s.view ? s.view.url : '', viewTitle: s.view ? s.view.title : '', viewIsImg: !!s.view && s.view.type === 'img', viewIsPdf: !!s.view && s.view.type === 'pdf', closeView: () => this.setState({ view: null }),
      msg: s.msg, msgStyle: msgSt(s.err),
      qOn: { prov: (e) => this.typeQ('prov', e.target.value), tipo: (e) => this.typeQ('tipo', e.target.value) },
      qOpen: { prov: () => this.setState({ open: 'prov' }), tipo: () => this.setState({ open: 'tipo' }) },
      qClose: () => setTimeout(() => this.setState({ open: null }), 150),
      qKey: { prov: keyH(sProv, (p) => this.pickProv(p)), tipo: keyH(sTipo, (t) => this.pickTipo(t)) },
      q: s.q, inStyle: { prov: inSt(!!s.form.proveedor, s.q.prov), tipo: inSt(!!s.form.tipo, s.q.tipo) },
      ok: { prov: !!s.form.proveedor }, okText: { prov: '✓ ' + s.form.proveedor + ' · categoría sugerida: ' + (MAP[s.form.proveedor] || '') },
      show: { prov: s.open === 'prov', tipo: s.open === 'tipo' },
      sug: {
        prov: sProv.map((p) => ({ label: p, hint: MAP[p], pick: (e) => { if (e && e.preventDefault) e.preventDefault(); this.pickProv(p); } })),
        tipo: sTipo.map((t) => ({ label: t, hint: RUBRO_OF[t], pick: (e) => { if (e && e.preventDefault) e.preventDefault(); this.pickTipo(t); } }))
      },
      none: { prov: sProv.length === 0, tipo: sTipo.length === 0 },
      cats: CATS, pagos: PAGOS, prov: PROV,
      catGroups,
      // 🆕 Cierre del día
      cierre: C, cOn, cTotal: fmt2(cTotal), cExiste: !!cExiste, cExisteTxt: cExiste ? 'Ya hay un cierre del ' + dFmt(C.fecha) + ' (cargó ' + (cExiste.por || '—') + '): al guardar se actualiza.' : '',
      guardarCierre: (e) => this.guardarCierre(e), cGuardarTxt: s.cGuardando ? 'Guardando…' : cExiste ? 'Actualizar cierre' : 'Guardar cierre',
      cMsg: s.cMsg, cMsgStyle: msgSt(s.cErr), cMontoView: Object.fromEntries(MEDIOS.map(([k]) => [k, C[k] ? '$ ' + C[k] : ''])),
      cHasFile: !!C.img, cNoFile: !C.img, cFileIsImg: C.imgType === 'img', cFileIsPdf: C.imgType === 'pdf',
      cOnFile: (e) => this.setCierreFile(e, 'cierre'), cClearFile: () => this.setState({ cierre: { ...this.state.cierre, img: '', imgName: '', imgType: '', file: null, quitar: true } }),
      ceOpen: !!CE, ce: CE || {}, ceOn, ceMontoView: CE ? Object.fromEntries(MEDIOS.map(([k]) => [k, CE[k] ? '$ ' + CE[k] : ''])) : {}, ceTitulo: CE ? 'Editar cierre · ' + dFmt(CE.fecha) + '/' + CE.fecha.slice(0, 4) : '',
      ceTotal: CE ? fmt2(totalCierre(Object.fromEntries(MEDIOS.map(([k]) => [k, parseMonto(CE[k])])))) : '',
      ceHasImg: !!(CE && CE.img), ceNoImg: !(CE && CE.img), ceFile: (e) => this.setCierreFile(e, 'cedit'), ceClearImg: () => this.setState({ cedit: { ...this.state.cedit, img: '', imgName: '', imgType: '', file: null, quitar: true } }),
      saveCierreEdit: (e) => this.saveCierreEdit(e), cancelCierreEdit: () => this.setState({ cedit: null, cedErr: '' }), cedErr: s.cedErr, cedErrStyle: msgSt(s.cedErr && s.cedErr !== 'Guardando…'),
      pedirBorrarCierre: () => this.setState({ borrarCierre: CE }), borrarCierreOpen: !!s.borrarCierre, borrarCierreTxt: s.borrarCierre ? 'Cierre del ' + dFmt(s.borrarCierre.fecha) + '/' + s.borrarCierre.fecha.slice(0, 4) : '',
      confirmDelCierre: () => this.delCierre(), cancelDelCierre: () => this.setState({ borrarCierre: null }),
    };
  }

  irTab(id, extra = {}) {
    localStorage.setItem(TAB_KEY, id);
    this.setState({ tab: id, ...extra });
    window.scrollTo({ top: 0 });
  }
}
