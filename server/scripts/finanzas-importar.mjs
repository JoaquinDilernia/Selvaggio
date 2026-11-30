// Importa la base histórica de gastos (planilla de Agus) a Finanzas.
// Uso: node scripts/finanzas-importar.mjs <archivo.json> [--dry]
// El JSON es una lista de filas [fecha, proveedor, tipo, monto, pago, descripción].
// Los ids son fijos (hist-0001…), así que correrlo dos veces no duplica.
// Las compras históricas en cuenta corriente quedan como pagadas (no se sabe
// cuándo se pagaron). También crea el catálogo si todavía no existe.
import { readFileSync } from 'fs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initFirebase, getDb } from '../src/services/firebase.service.js';
import { catalogoDefault, normalizarGasto, CC } from '../src/services/finanzas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const [archivo] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const dry = process.argv.includes('--dry');
if (!archivo) { console.error('Falta el archivo JSON'); process.exit(1); }

const filas = JSON.parse(readFileSync(archivo, 'utf8'));
const catalogo = catalogoDefault();
const docs = [];
for (const [i, [fecha, proveedor, tipo, monto, pago, desc]] of filas.entries()) {
  const { gasto, error } = normalizarGasto({ fecha, proveedor, tipo, monto, pago, desc }, catalogo);
  if (error) { console.error(`Fila ${i + 1}: ${error}`); process.exit(1); }
  docs.push([`hist-${String(i + 1).padStart(4, '0')}`, {
    ...gasto,
    pagado: gasto.pago === CC,
    comprobante: null,
    por: 'Importado (base histórica)',
    porId: '',
    importado: true,
    creadoEn: new Date(`${gasto.fecha}T12:00:00-03:00`),
  }]);
}
console.log(`${docs.length} gastos listos · total $${docs.reduce((s, [, d]) => s + d.monto, 0).toLocaleString('es-AR')}`);
if (dry) process.exit(0);

initFirebase();
const db = getDb();
const catRef = db.collection('selvaggio_finanzas_config').doc('catalogo');
if (!(await catRef.get()).exists) {
  await catRef.set({ ...catalogo, updatedAt: new Date() });
  console.log('Catálogo creado');
}
for (let i = 0; i < docs.length; i += 400) {
  const batch = db.batch();
  docs.slice(i, i + 400).forEach(([id, d]) => batch.set(db.collection('selvaggio_finanzas_gastos').doc(id), d));
  await batch.commit();
}
console.log('Importados.');
process.exit(0);
