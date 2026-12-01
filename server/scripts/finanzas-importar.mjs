// Importa la base histórica de gastos (Selvaggio_Base_Gastos_Importar.xlsx) a Finanzas.
// Uso: node scripts/finanzas-importar.mjs <archivo.xlsx> [--escribir]
// Sin --escribir solo muestra qué haría (control: el total tiene que dar $ 102.292.173).
//
// - Hoja "Movimientos", columnas A–L → gastos (id fijo hist-0001… según la columna ID,
//   así que correrlo de nuevo no duplica). Columnas M–R → campo oculto `original`.
// - Hoja "Listas" → catálogo (rubro → tipos, proveedor → tipo sugerido). Los
//   proveedores que se dieron de alta desde el panel se conservan.
// - Un gasto que ya existe y fue editado desde el panel NO se pisa: solo se le
//   agrega `original`.
// - Cuenta corriente histórica: "Pagado (histórico)", sin fecha de pago (Caja usa
//   la fecha de compra). Cargado por: "Importado (base histórica)".
// Requiere el paquete xlsx (está en el node_modules de la raíz del repo).
import { createRequire } from 'module';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initFirebase, getDb } from '../src/services/firebase.service.js';
import { normalizarGasto, CC } from '../src/services/finanzas.js';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const [archivo] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const escribir = process.argv.includes('--escribir');
if (!archivo) { console.error('Falta el archivo .xlsx'); process.exit(1); }

const wb = XLSX.readFile(archivo);
const hoja = (n) => {
  if (!wb.Sheets[n]) { console.error(`Falta la hoja "${n}"`); process.exit(1); }
  return XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: null });
};

// Excel guarda las fechas como número de días desde 1899-12-30.
const isoDe = (v) => {
  if (v == null || v === '') return '';
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : String(v).slice(0, 10);
};
const txt = (v) => (v == null ? '' : String(v).trim());

/* ---------- Catálogo (hoja Listas) ---------- */
const listas = hoja('Listas').slice(1);
const rubros = [];
for (const [rubro, tipo] of listas) {
  if (!txt(rubro) || !txt(tipo)) continue;
  let r = rubros.find(x => x.nombre === txt(rubro));
  if (!r) rubros.push(r = { nombre: txt(rubro), tipos: [] });
  if (!r.tipos.includes(txt(tipo))) r.tipos.push(txt(tipo));
}
const proveedoresExcel = listas.filter(f => txt(f[3])).map(f => ({ nombre: txt(f[3]), tipo: txt(f[4]) }));
const catalogo = { rubros, proveedores: proveedoresExcel };

/* ---------- Gastos (hoja Movimientos) ---------- */
const filas = hoja('Movimientos').slice(1).filter(f => f[0] != null && f[0] !== '');
const docs = [];
for (const f of filas) {
  const [id, fecha, proveedor, tipo, , monto, pago, desc, vence, estadoPago] = f;
  const input = { fecha: isoDe(fecha), proveedor: txt(proveedor), tipo: txt(tipo), monto: monto ?? 0, pago: txt(pago), desc: txt(desc), vence: isoDe(vence) };
  const { gasto, error } = normalizarGasto(input, catalogo);
  if (error) { console.error(`ID ${id}: ${error}`); process.exit(1); }
  if (gasto.monto !== Number(monto ?? 0) && gasto.pago !== 'Sin cargo (muestra)') {
    console.error(`ID ${id}: el monto cambió al importarlo (${monto} → ${gasto.monto})`); process.exit(1);
  }
  docs.push([`hist-${String(id).padStart(4, '0')}`, {
    ...gasto,
    pagado: gasto.pago === CC && /pagado/i.test(txt(estadoPago)),
    fechaPago: '',
    comprobante: null,
    por: 'Importado (base histórica)',
    porId: '',
    importado: true,
    creadoEn: new Date(`${gasto.fecha}T12:00:00-03:00`),
    original: {
      proveedor: txt(f[12]), tipo: txt(f[13]), monto: f[14] ?? null, pago: txt(f[15]), hoja: txt(f[16]), fila: f[17] ?? null,
    },
  }]);
}

const total = docs.reduce((s, [, d]) => s + d.monto, 0);
const incompletos = filas.filter(f => /incompleto/i.test(txt(f[10]))).length;
console.log(`${docs.length} gastos · total $ ${total.toLocaleString('es-AR', { maximumFractionDigits: 2 })} · ${incompletos} incompletos según la planilla`);
console.log(`Catálogo: ${rubros.length} rubros, ${rubros.flatMap(r => r.tipos).length} tipos, ${proveedoresExcel.length} proveedores`);
if (Math.round(total) !== 102292173) console.warn('⚠ El total NO da $ 102.292.173: revisar antes de escribir.');

initFirebase();
const db = getDb();
const col = db.collection('selvaggio_finanzas_gastos');
const existentes = new Map();
const refs = docs.map(([id]) => col.doc(id));
for (let i = 0; i < refs.length; i += 300) {
  (await db.getAll(...refs.slice(i, i + 300))).forEach(s => { if (s.exists) existentes.set(s.id, s.data()); });
}

const nuevos = [], completos = [], soloOriginal = [], distintos = [];
for (const [id, d] of docs) {
  const e = existentes.get(id);
  if (!e) { nuevos.push([id, d]); continue; }
  if (e.fecha !== d.fecha || Math.abs((e.monto || 0) - d.monto) > 0.001 || (e.proveedor || '') !== d.proveedor) distintos.push(id);
  if (e.editPor || e.borrado) soloOriginal.push([id, d]);
  else completos.push([id, d]);
}
console.log(`Ya en la base: ${existentes.size} · nuevos: ${nuevos.length} · editados desde el panel (solo se agrega el original): ${soloOriginal.length}`);
if (distintos.length) console.log(`Con fecha/monto/proveedor distinto a la planilla (se reemplazan si no fueron editados): ${distintos.join(', ')}`);

const catRef = db.collection('selvaggio_finanzas_config').doc('catalogo');
const catActual = (await catRef.get()).data();
const agregadosPanel = (catActual?.proveedores ?? []).filter(p => !proveedoresExcel.some(x => x.nombre.toLowerCase() === p.nombre.toLowerCase()));
if (agregadosPanel.length) console.log(`Proveedores dados de alta en el panel (se conservan): ${agregadosPanel.map(p => p.nombre).join(', ')}`);

if (!escribir) { console.log('\nSolo control. Para escribir: agregar --escribir'); process.exit(0); }

await catRef.set({ rubros, proveedores: [...proveedoresExcel, ...agregadosPanel], updatedAt: new Date() }, { merge: true });
const ops = [
  ...nuevos.map(([id, d]) => (b) => b.set(col.doc(id), d)),
  ...completos.map(([id, d]) => (b) => b.set(col.doc(id), d)),
  ...soloOriginal.map(([id, d]) => (b) => b.update(col.doc(id), { original: d.original })),
];
for (let i = 0; i < ops.length; i += 400) {
  const batch = db.batch();
  ops.slice(i, i + 400).forEach(op => op(batch));
  await batch.commit();
}
console.log(`Listo: ${ops.length} gastos escritos, catálogo actualizado.`);
process.exit(0);
