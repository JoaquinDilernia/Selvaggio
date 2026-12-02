// Finanzas (control de gastos). Pedido de Agus sobre el prototipo "Control de
// gastos" (27/11): carga de gastos por proveedor, cuenta corriente con
// vencimientos y pagos, resumen, comparativos y proveedores.
//
// Colecciones:
//  - selvaggio_finanzas_gastos: un doc por gasto (ver normalizarGasto).
//  - selvaggio_finanzas_config/catalogo: { rubros: [{ nombre, tipos: [] }],
//    proveedores: [{ nombre, tipo }] } — editable desde el panel.

export const CC = 'Cuenta corriente';
export const FREE = 'Sin cargo (muestra)';
export const PAGOS = ['Efectivo', 'Transferencia', 'QR / Mercado Pago', 'Tarjeta', CC, FREE];
export const FORMAS_DE_PAGO_CC = ['Transferencia', 'Efectivo', 'QR / Mercado Pago', 'Tarjeta'];

export const RUBROS_DEFAULT = [
  { nombre: 'Mercadería', tipos: ['Quesos', 'Fiambres', 'Verdulería', 'Pescados y mariscos', 'Panificados', 'Conservas / Disecados', 'Helados y café', 'Supermercado'] },
  { nombre: 'Bebidas', tipos: ['Vinos', 'Cervezas y gaseosas'] },
  { nombre: 'Gastos fijos', tipos: ['Sueldos', 'Alquiler', 'Servicios', 'Impuestos'] },
  { nombre: 'Operativos', tipos: ['Limpieza y descartables', 'Insumos operativos', 'Mantenimiento y equipamiento', 'Marketing y publicidad', 'Gastos varios'] },
];

const PROVS_DEFAULT = [
  ['Quesos', ['Wapi', 'Piedras Blancas', 'San Nicolás', 'Fermier', 'La Quesera', 'La Mesón', 'Mailu', 'Produlac', 'Inza']],
  ['Fiambres', ['Las Dinas', 'Silos']],
  ['Verdulería', ['Verdulería', 'Caléndula']],
  ['Pescados y mariscos', ['Pesce']],
  ['Panificados', ['Pan Fresh', 'Sapore', 'La Fortaleza', 'Choolf', 'Despensa Celíaco', 'Panadería (otra)', 'Entrebollos', 'Focaccita', 'Sam Canillas']],
  ['Conservas / Disecados', ['Jumbalay', 'Tigre Mix', 'New Garden', 'Rumaroli']],
  ['Helados y café', ['Rapanui']],
  ['Supermercado', ['Carrefour', 'Disco', 'Yaguar', 'Supermercado / Almacén (otro)']],
  ['Vinos', ['Cabeza', 'Grazie Mille', 'Catena Zapata', 'Anaia', 'DBA', 'LDP', 'Puna', 'Gastón Blondel', 'Pao Vukojicik', 'El Enemigo', 'Familia Cassone', 'Umami Vinos', 'Bodegas Esmeralda', 'Bodega Almic', 'Alimentos de Mendoza', 'Compañía Arg. de Bebidas', 'SED', 'Vinos de Gallo']],
  ['Cervezas y gaseosas', ['Femsa (Coca-Cola)', 'Quilmes (Pepsi)', 'Aguanort']],
  ['Limpieza y descartables', ['MT Insumos de Limpieza', 'Bazar y Co']],
  ['Mantenimiento y equipamiento', ['Ferretería', 'Easy', 'Bardo Herrería']],
  ['Marketing y publicidad', ['Printe Art', 'Cielo MKT', 'DJ Vinilos']],
  ['Servicios', ['Edenor', 'AySA', 'Naturgy', 'Municipalidad San Isidro', 'Verisure', 'TechDI']],
  ['Impuestos', ['ARCA']],
  ['Alquiler', ['Propietario']],
  ['Sueldos', ['Personal']],
  ['Gastos varios', ['Cadete', 'Uber', 'Mercado Libre', 'AQA', 'Eurocrem', 'Prestigio', 'Tobías', 'Maní Japo', 'Los Picapiedras', 'Maniton', 'Otro (sin proveedor fijo)']],
];

export const PROVEEDORES_DEFAULT = PROVS_DEFAULT.flatMap(([tipo, nombres]) => nombres.map(nombre => ({ nombre, tipo })));

export const catalogoDefault = () => ({
  rubros: RUBROS_DEFAULT.map(r => ({ ...r, tipos: [...r.tipos] })),
  proveedores: PROVEEDORES_DEFAULT.map(p => ({ ...p })),
  pagos: [...PAGOS],
});

/** Formas de pago del catálogo (editables en Configuración); CC y Sin cargo siempre están, al final. */
export function pagosDe(catalogo) {
  const base = (catalogo?.pagos?.length ? catalogo.pagos : PAGOS).filter(p => p !== CC && p !== FREE);
  return [...base, CC, FREE];
}
/** Con qué se puede saldar una compra en cuenta corriente. */
export const formasDePagoCC = (catalogo) => pagosDe(catalogo).filter(p => p !== CC && p !== FREE);

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v, max = 200) => String(v ?? '').trim().slice(0, max);

export function tiposDe(catalogo) {
  return (catalogo?.rubros ?? []).flatMap(r => r.tipos);
}

// Lo que falta para que el gasto cuente bien en reportes (el prototipo lo
// guarda igual y lo marca INCOMPLETO).
export function faltan(g) {
  const o = [];
  if (!g.monto && g.pago !== FREE) o.push('monto');
  if (!g.proveedor) o.push('proveedor');
  if (!g.tipo) o.push('tipo de gasto');
  if (!g.pago) o.push('forma de pago');
  if (g.pago === CC && !g.pagado && !g.vence) o.push('vencimiento');
  return o;
}

export function sumarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Valida y limpia lo que manda el panel. Solo la fecha es obligatoria.
 * Proveedor/tipo/pago desconocidos se rechazan (el proveedor nuevo se da de
 * alta antes en el catálogo). Devuelve { gasto } o { error }.
 */
export function normalizarGasto(input, catalogo) {
  const fecha = texto(input.fecha, 10);
  if (!ISO.test(fecha)) return { error: 'Ingresá la fecha del gasto.' };
  const pago = texto(input.pago, 40);
  if (pago && !pagosDe(catalogo).includes(pago)) return { error: 'Forma de pago desconocida.' };
  const proveedor = texto(input.proveedor, 80);
  if (proveedor && !(catalogo.proveedores ?? []).some(p => p.nombre === proveedor)) {
    return { error: `"${proveedor}" no está en la lista de proveedores.` };
  }
  const tipo = texto(input.tipo, 60);
  if (tipo && !tiposDe(catalogo).includes(tipo)) return { error: `"${tipo}" no es un tipo de gasto.` };
  let monto = Number(input.monto);
  if (!Number.isFinite(monto) || monto < 0) monto = 0;
  monto = Math.round(monto * 100) / 100;
  if (pago === FREE) monto = 0;
  if (monto > 1e10) return { error: 'El monto es demasiado grande.' };
  let vence = texto(input.vence, 10);
  if (pago !== CC) vence = '';
  else if (vence && !ISO.test(vence)) return { error: 'Fecha de vencimiento inválida.' };
  return { gasto: { fecha, monto, proveedor, tipo, pago, desc: texto(input.desc, 500), vence } };
}

/** Pago de compras en cuenta corriente. */
export function normalizarPago(input, catalogo) {
  const ids = Array.isArray(input.ids) ? [...new Set(input.ids.map(String))].slice(0, 200) : [];
  if (!ids.length) return { error: 'Elegí al menos una compra.' };
  const fecha = texto(input.fecha, 10);
  if (!ISO.test(fecha)) return { error: 'Fecha de pago inválida.' };
  const forma = texto(input.forma, 40);
  if (!(catalogo ? formasDePagoCC(catalogo) : FORMAS_DE_PAGO_CC).includes(forma)) return { error: 'Forma de pago inválida.' };
  return { pago: { ids, fecha, forma } };
}

/** Alta de proveedor. */
export function normalizarProveedor(input, catalogo) {
  const nombre = texto(input.nombre, 80).replace(/\s+/g, ' ');
  if (nombre.length < 2) return { error: 'Escribí el nombre del proveedor.' };
  const tipo = texto(input.tipo, 60);
  if (!tiposDe(catalogo).includes(tipo)) return { error: 'Elegí el tipo de gasto del proveedor.' };
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if ((catalogo.proveedores ?? []).some(p => norm(p.nombre) === norm(nombre))) {
    return { error: `Ya existe un proveedor "${nombre}".` };
  }
  return { proveedor: { nombre, tipo } };
}

/** Lo que se le devuelve al panel de cada gasto. */
export function gastoPublico(id, d) {
  return {
    id,
    fecha: d.fecha,
    monto: d.monto ?? 0,
    proveedor: d.proveedor ?? '',
    tipo: d.tipo ?? '',
    pago: d.pago ?? '',
    desc: d.desc ?? '',
    vence: d.vence ?? '',
    pagado: !!d.pagado,
    fechaPago: d.fechaPago ?? '',
    pagoForma: d.pagoForma ?? '',
    pagoPor: d.pagoPor ?? '',
    pagoEn: ts(d.pagoEn),
    comprobante: d.comprobante ? { url: d.comprobante.url, nombre: d.comprobante.nombre, tipo: d.comprobante.tipo } : null,
    por: d.por ?? '',
    porId: d.porId ?? '',
    importado: !!d.importado,
    creadoEn: ts(d.creadoEn),
    editPor: d.editPor ?? '',
    editEn: ts(d.editEn),
    // Valores tal cual venían en la planilla original (solo la base histórica).
    original: d.original ?? null,
  };
}

/* ---------- Ingresos: un cierre de caja por día ---------- */
// selvaggio_finanzas_cierres/{YYYY-MM-DD}: el id es la fecha, así no puede
// haber dos cierres del mismo día (guardar otra vez lo edita).

export const MEDIOS_COBRO = [
  ['efectivo', 'Efectivo'],
  ['tarjeta', 'Tarjeta'],
  ['qr', 'QR / Mercado Pago'],
  ['transferencia', 'Transferencia'],
];

const montoValido = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

/** Valida el cierre del día. Devuelve { cierre } o { error }. */
export function normalizarCierre(input) {
  const fecha = texto(input.fecha, 10);
  if (!ISO.test(fecha)) return { error: 'Ingresá la fecha del cierre.' };
  const ventas = {};
  for (const [k] of MEDIOS_COBRO) ventas[k] = montoValido(input[k]);
  if (Object.values(ventas).some((v) => v > 1e10)) return { error: 'Un monto es demasiado grande.' };
  const total = Math.round(Object.values(ventas).reduce((a, b) => a + b, 0) * 100) / 100;
  let cubiertos = input.cubiertos === '' || input.cubiertos == null ? null : Math.trunc(Number(input.cubiertos));
  if (cubiertos !== null && (!Number.isFinite(cubiertos) || cubiertos < 0)) cubiertos = null;
  return { cierre: { fecha, ...ventas, total, cubiertos, obs: texto(input.obs, 500) } };
}

const ts = (v) => (v?.toDate ? v.toDate().toISOString() : v ?? null);

export function cierrePublico(id, d) {
  return {
    id,
    fecha: d.fecha ?? id,
    ...Object.fromEntries(MEDIOS_COBRO.map(([k]) => [k, d[k] ?? 0])),
    total: d.total ?? 0,
    cubiertos: d.cubiertos ?? null,
    obs: d.obs ?? '',
    comprobante: d.comprobante ? { url: d.comprobante.url, nombre: d.comprobante.nombre, tipo: d.comprobante.tipo } : null,
    por: d.por ?? '',
    porId: d.porId ?? '',
    importado: !!d.importado,
    creadoEn: ts(d.creadoEn),
    editPor: d.editPor ?? '',
    editEn: ts(d.editEn),
  };
}
