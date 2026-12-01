import { Router } from 'express';
import multer from 'multer';
import admin from 'firebase-admin';
import { getDb } from '../services/firebase.service.js';
import { subirArchivo, borrarArchivo } from '../services/storage.service.js';
import {
  catalogoDefault, normalizarGasto, normalizarPago, normalizarProveedor, gastoPublico, tiposDe, CC,
  normalizarCierre, cierrePublico,
} from '../services/finanzas.js';

// Montado en app.js con requireAuth + sector finanzas o finanzas_reportes.
// "finanzas" carga gastos y ve Movimientos; "finanzas_reportes" (y admin) ve
// además Resumen, Comparativos y Proveedores, paga cuentas corrientes y
// edita lo que cargó cualquiera.
const router = Router();

const GASTOS = 'selvaggio_finanzas_gastos';
const CIERRES = 'selvaggio_finanzas_cierres';
const catalogoRef = () => getDb().collection('selvaggio_finanzas_config').doc('catalogo');

const esReportes = (agent) => agent?.role === 'admin' || (agent?.sectores ?? []).includes('finanzas_reportes');
const quien = (agent) => agent?.name || agent?.email || 'Usuario';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype) || file.mimetype === 'application/pdf'),
});

async function leerCatalogo() {
  const snap = await catalogoRef().get();
  if (!snap.exists) return catalogoDefault();
  const d = snap.data();
  return { rubros: d.rubros ?? catalogoDefault().rubros, proveedores: d.proveedores ?? [] };
}

async function guardarComprobante(file, carpeta = 'finanzas/comprobantes') {
  if (!file) return null;
  // multer deja originalname en latin1
  const nombre = Buffer.from(file.originalname, 'latin1').toString('utf8');
  const { path, url } = await subirArchivo(file.buffer, { carpeta, nombre, contentType: file.mimetype });
  return { path, url, nombre, tipo: file.mimetype === 'application/pdf' ? 'pdf' : 'img' };
}

router.get('/catalogo', async (req, res) => {
  try {
    res.json({ ...(await leerCatalogo()), reportes: esReportes(req.agent) });
  } catch (err) {
    console.error('[finanzas/catalogo]', err);
    res.status(500).json({ error: err.message });
  }
});

// Alta de proveedor: cualquiera que carga gastos (aparece uno nuevo en la caja).
router.post('/proveedores', async (req, res) => {
  try {
    const result = await getDb().runTransaction(async (tx) => {
      const snap = await tx.get(catalogoRef());
      const cat = snap.exists ? { ...catalogoDefault(), ...snap.data() } : catalogoDefault();
      const { proveedor, error } = normalizarProveedor(req.body ?? {}, cat);
      if (error) return { error };
      const proveedores = [...cat.proveedores, proveedor];
      tx.set(catalogoRef(), { rubros: cat.rubros, proveedores, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return { proveedor, proveedores };
    });
    if (result.error) return res.status(400).json({ error: result.error });
    res.status(201).json(result);
  } catch (err) {
    console.error('[finanzas/proveedores]', err);
    res.status(500).json({ error: err.message });
  }
});

// Cambiar nombre o tipo de un proveedor (solo reportes). Renombrar actualiza
// también los gastos ya cargados para que el historial siga junto.
router.patch('/proveedores', async (req, res) => {
  try {
    if (!esReportes(req.agent)) return res.status(403).json({ error: 'Solo administración puede editar proveedores.' });
    const { nombre, nuevoNombre, tipo } = req.body ?? {};
    const cat = await leerCatalogo();
    const idx = cat.proveedores.findIndex(p => p.nombre === nombre);
    if (idx < 0) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    const actual = cat.proveedores[idx];
    const destino = String(nuevoNombre ?? actual.nombre).trim().replace(/\s+/g, ' ');
    const nuevoTipo = tipo ?? actual.tipo;
    if (destino.length < 2) return res.status(400).json({ error: 'El nombre es muy corto.' });
    if (!tiposDe(cat).includes(nuevoTipo)) return res.status(400).json({ error: 'Tipo de gasto inválido.' });
    if (destino !== actual.nombre && cat.proveedores.some(p => p.nombre.toLowerCase() === destino.toLowerCase())) {
      return res.status(400).json({ error: `Ya existe un proveedor "${destino}".` });
    }
    const proveedores = cat.proveedores.map((p, i) => (i === idx ? { nombre: destino, tipo: nuevoTipo } : p));
    await catalogoRef().set({ rubros: cat.rubros, proveedores, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    let renombrados = 0;
    if (destino !== actual.nombre) {
      const snap = await getDb().collection(GASTOS).where('proveedor', '==', actual.nombre).get();
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = getDb().batch();
        snap.docs.slice(i, i + 400).forEach(d => batch.update(d.ref, { proveedor: destino }));
        await batch.commit();
      }
      renombrados = snap.size;
    }
    res.json({ proveedores, renombrados });
  } catch (err) {
    console.error('[finanzas/proveedores patch]', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/gastos', async (req, res) => {
  try {
    const snap = await getDb().collection(GASTOS).get();
    const gastos = snap.docs
      .filter(d => !d.data().borrado)
      .map(d => gastoPublico(d.id, d.data()));
    res.json({ gastos });
  } catch (err) {
    console.error('[finanzas/gastos]', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/gastos', upload.single('comprobante'), async (req, res) => {
  try {
    const { gasto, error } = normalizarGasto(req.body ?? {}, await leerCatalogo());
    if (error) return res.status(400).json({ error });
    const comprobante = await guardarComprobante(req.file);
    const doc = {
      ...gasto,
      pagado: false,
      comprobante,
      por: quien(req.agent),
      porId: req.agent.id,
      importado: false,
      creadoEn: admin.firestore.FieldValue.serverTimestamp(),
    };
    const ref = await getDb().collection(GASTOS).add(doc);
    const saved = await ref.get();
    res.status(201).json({ gasto: gastoPublico(ref.id, saved.data()) });
  } catch (err) {
    console.error('[finanzas/gastos post]', err);
    res.status(500).json({ error: err.message });
  }
});

async function gastoEditable(req, res) {
  const ref = getDb().collection(GASTOS).doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists || snap.data().borrado) { res.status(404).json({ error: 'El gasto no existe.' }); return null; }
  if (!esReportes(req.agent) && snap.data().porId !== req.agent.id) {
    res.status(403).json({ error: 'Solo podés cambiar los gastos que cargaste vos.' });
    return null;
  }
  return { ref, data: snap.data() };
}

router.patch('/gastos/:id', upload.single('comprobante'), async (req, res) => {
  try {
    const found = await gastoEditable(req, res);
    if (!found) return;
    const { gasto, error } = normalizarGasto(req.body ?? {}, await leerCatalogo());
    if (error) return res.status(400).json({ error });
    const update = { ...gasto, editPor: quien(req.agent), editEn: admin.firestore.FieldValue.serverTimestamp() };
    // Si deja de ser cuenta corriente, ya no hay deuda pendiente.
    if (gasto.pago !== CC) Object.assign(update, { pagado: false, fechaPago: '', pagoForma: '', pagoPor: '', pagoEn: null });
    const quitar = req.body?.quitarComprobante === '1' || req.body?.quitarComprobante === true;
    if (req.file || quitar) {
      update.comprobante = await guardarComprobante(req.file);
      if (found.data.comprobante?.path) await borrarArchivo(found.data.comprobante.path).catch(() => {});
    }
    await found.ref.update(update);
    const saved = await found.ref.get();
    res.json({ gasto: gastoPublico(found.ref.id, saved.data()) });
  } catch (err) {
    console.error('[finanzas/gastos patch]', err);
    res.status(500).json({ error: err.message });
  }
});

// Borrado lógico: queda en la base con quién y cuándo, por si fue un error.
router.delete('/gastos/:id', async (req, res) => {
  try {
    const found = await gastoEditable(req, res);
    if (!found) return;
    await found.ref.update({ borrado: true, borradoPor: quien(req.agent), borradoEn: admin.firestore.FieldValue.serverTimestamp() });
    res.json({ ok: true });
  } catch (err) {
    console.error('[finanzas/gastos delete]', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/gastos/pagar', async (req, res) => {
  try {
    if (!esReportes(req.agent)) return res.status(403).json({ error: 'Solo administración registra pagos.' });
    const { pago, error } = normalizarPago(req.body ?? {});
    if (error) return res.status(400).json({ error });
    const db = getDb();
    const refs = pago.ids.map(id => db.collection(GASTOS).doc(id));
    const snaps = await db.getAll(...refs);
    const validos = snaps.filter(s => s.exists && !s.data().borrado && s.data().pago === CC && !s.data().pagado);
    if (!validos.length) return res.status(400).json({ error: 'Esas compras ya estaban pagadas o no son de cuenta corriente.' });
    const batch = db.batch();
    validos.forEach(s => batch.update(s.ref, { pagado: true, fechaPago: pago.fecha, pagoForma: pago.forma, pagoPor: quien(req.agent), pagoEn: admin.firestore.FieldValue.serverTimestamp() }));
    await batch.commit();
    const fresh = await db.getAll(...validos.map(s => s.ref));
    res.json({ gastos: fresh.map(s => gastoPublico(s.id, s.data())) });
  } catch (err) {
    console.error('[finanzas/pagar]', err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------- Ingresos: cierre de caja del día ---------- */
// Uno por fecha (el id del doc es la fecha). Lo carga cualquiera con acceso a
// Finanzas; si ya existe, lo puede corregir quien lo cargó o administración.
// La auditoría (por / editPor) la pone el server con el usuario logueado.

router.get('/cierres', async (req, res) => {
  try {
    const snap = await getDb().collection(CIERRES).get();
    res.json({ cierres: snap.docs.filter(d => !d.data().borrado).map(d => cierrePublico(d.id, d.data())) });
  } catch (err) {
    console.error('[finanzas/cierres]', err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/cierres/:fecha', upload.single('comprobante'), async (req, res) => {
  try {
    const { cierre, error } = normalizarCierre({ ...(req.body ?? {}), fecha: req.params.fecha });
    if (error) return res.status(400).json({ error });
    const ref = getDb().collection(CIERRES).doc(cierre.fecha);
    const snap = await ref.get();
    const previo = snap.exists && !snap.data().borrado ? snap.data() : null;
    if (previo && !esReportes(req.agent) && previo.porId !== req.agent.id) {
      return res.status(403).json({ error: `El cierre de ese día ya lo cargó ${previo.por || 'otra persona'}. Pedile a administración que lo corrija.` });
    }
    const now = admin.firestore.FieldValue.serverTimestamp();
    const doc = { ...cierre };
    if (previo) Object.assign(doc, { editPor: quien(req.agent), editEn: now });
    else Object.assign(doc, { por: quien(req.agent), porId: req.agent.id, importado: false, creadoEn: now, editPor: '', editEn: null, borrado: false, comprobante: null });
    const quitar = req.body?.quitarComprobante === '1';
    if (req.file || quitar) {
      doc.comprobante = await guardarComprobante(req.file, 'finanzas/cierres');
      if (previo?.comprobante?.path) await borrarArchivo(previo.comprobante.path).catch(() => {});
    }
    await ref.set(doc, { merge: true });
    const saved = await ref.get();
    res.status(previo ? 200 : 201).json({ cierre: cierrePublico(ref.id, saved.data()), editado: !!previo });
  } catch (err) {
    console.error('[finanzas/cierres put]', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/cierres/:fecha', async (req, res) => {
  try {
    if (!esReportes(req.agent)) return res.status(403).json({ error: 'Solo administración puede borrar un cierre.' });
    const ref = getDb().collection(CIERRES).doc(String(req.params.fecha));
    const snap = await ref.get();
    if (!snap.exists || snap.data().borrado) return res.status(404).json({ error: 'Ese cierre no existe.' });
    await ref.update({ borrado: true, borradoPor: quien(req.agent), borradoEn: admin.firestore.FieldValue.serverTimestamp() });
    res.json({ ok: true });
  } catch (err) {
    console.error('[finanzas/cierres delete]', err);
    res.status(500).json({ error: err.message });
  }
});

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'El comprobante pesa más de 10 MB.' : 'No se pudo leer el comprobante.' });
  }
  next(err);
});

export default router;
