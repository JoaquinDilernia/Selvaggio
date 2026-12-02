import { Router } from 'express';
import multer from 'multer';
import admin from 'firebase-admin';
import { getDb } from '../services/firebase.service.js';
import { subirArchivo, borrarArchivo } from '../services/storage.service.js';
import {
  catalogoDefault, normalizarGasto, normalizarPago, normalizarProveedor, gastoPublico, tiposDe, pagosDe, CC, FREE,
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
  return { rubros: d.rubros ?? catalogoDefault().rubros, proveedores: d.proveedores ?? [], pagos: pagosDe(d) };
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

/* ---------- Base de datos: rubros, tipos de gasto y proveedores ---------- */
// Lo edita administración desde la solapa "Base de datos". Renombrar arrastra
// los gastos ya cargados; borrar solo se puede si nada lo usa.

const limpio = (v, max = 60) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const igual = (a, b) => a.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() === b.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const soloReportes = (req, res) => {
  if (esReportes(req.agent)) return true;
  res.status(403).json({ error: 'Solo administración puede editar la base de datos.' });
  return false;
};
async function guardarCatalogo(cat) {
  await catalogoRef().set({ rubros: cat.rubros, proveedores: cat.proveedores, pagos: pagosDe(cat), updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
}
async function renombrarEnGastos(campo, de, a) {
  const snap = await getDb().collection(GASTOS).where(campo, '==', de).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = getDb().batch();
    snap.docs.slice(i, i + 400).forEach(d => batch.update(d.ref, { [campo]: a }));
    await batch.commit();
  }
  return snap.size;
}
async function usosEnGastos(campo, valor) {
  const snap = await getDb().collection(GASTOS).where(campo, '==', valor).get();
  return snap.docs.filter(d => !d.data().borrado).length;
}

router.post('/rubros', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.body?.nombre);
    if (nombre.length < 2) return res.status(400).json({ error: 'Escribí el nombre del rubro.' });
    const cat = await leerCatalogo();
    if (cat.rubros.some(r => igual(r.nombre, nombre))) return res.status(400).json({ error: `Ya existe el rubro "${nombre}".` });
    cat.rubros = [...cat.rubros, { nombre, tipos: [] }];
    await guardarCatalogo(cat);
    res.status(201).json(cat);
  } catch (err) {
    console.error('[finanzas/rubros post]', err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/rubros', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.body?.nombre), nuevo = limpio(req.body?.nuevoNombre);
    const cat = await leerCatalogo();
    const r = cat.rubros.find(x => x.nombre === nombre);
    if (!r) return res.status(404).json({ error: 'Rubro no encontrado.' });
    if (nuevo.length < 2) return res.status(400).json({ error: 'El nombre es muy corto.' });
    if (nuevo !== nombre && cat.rubros.some(x => igual(x.nombre, nuevo))) return res.status(400).json({ error: `Ya existe el rubro "${nuevo}".` });
    cat.rubros = cat.rubros.map(x => (x.nombre === nombre ? { ...x, nombre: nuevo } : x));
    await guardarCatalogo(cat);
    res.json(cat);
  } catch (err) {
    console.error('[finanzas/rubros patch]', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/rubros', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.query.nombre);
    const cat = await leerCatalogo();
    const r = cat.rubros.find(x => x.nombre === nombre);
    if (!r) return res.status(404).json({ error: 'Rubro no encontrado.' });
    if (r.tipos.length) return res.status(400).json({ error: 'El rubro todavía tiene tipos de gasto: movelos o borralos primero.' });
    cat.rubros = cat.rubros.filter(x => x.nombre !== nombre);
    await guardarCatalogo(cat);
    res.json(cat);
  } catch (err) {
    console.error('[finanzas/rubros delete]', err);
    res.status(500).json({ error: err.message });
  }
});

// Tipo de gasto (categoría): pertenece a un rubro.
router.post('/tipos', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.body?.nombre), rubro = limpio(req.body?.rubro);
    if (nombre.length < 2) return res.status(400).json({ error: 'Escribí el nombre del tipo de gasto.' });
    const cat = await leerCatalogo();
    if (!cat.rubros.some(r => r.nombre === rubro)) return res.status(400).json({ error: 'Elegí el rubro.' });
    if (tiposDe(cat).some(t => igual(t, nombre))) return res.status(400).json({ error: `Ya existe el tipo de gasto "${nombre}".` });
    cat.rubros = cat.rubros.map(r => (r.nombre === rubro ? { ...r, tipos: [...r.tipos, nombre] } : r));
    await guardarCatalogo(cat);
    res.status(201).json(cat);
  } catch (err) {
    console.error('[finanzas/tipos post]', err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/tipos', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.body?.nombre);
    const cat = await leerCatalogo();
    const origen = cat.rubros.find(r => r.tipos.includes(nombre));
    if (!origen) return res.status(404).json({ error: 'Tipo de gasto no encontrado.' });
    const nuevo = req.body?.nuevoNombre != null ? limpio(req.body.nuevoNombre) : nombre;
    const rubro = req.body?.rubro != null ? limpio(req.body.rubro) : origen.nombre;
    if (nuevo.length < 2) return res.status(400).json({ error: 'El nombre es muy corto.' });
    if (!cat.rubros.some(r => r.nombre === rubro)) return res.status(400).json({ error: 'Rubro inválido.' });
    // Si ya existe otro con ese nombre, se unifican: gastos y proveedores pasan a ese.
    const existente = tiposDe(cat).find(t => t !== nombre && igual(t, nuevo));
    if (existente) {
      cat.rubros = cat.rubros.map(r => ({ ...r, tipos: r.tipos.filter(t => t !== nombre) }));
      cat.proveedores = cat.proveedores.map(p => (p.tipo === nombre ? { ...p, tipo: existente } : p));
      await guardarCatalogo(cat);
      const renombrados = await renombrarEnGastos('tipo', nombre, existente);
      return res.json({ ...cat, renombrados, unificado: existente });
    }
    cat.rubros = cat.rubros.map(r => {
      const sin = r.tipos.filter(t => t !== nombre);
      if (r.nombre === rubro) {
        const i = r.nombre === origen.nombre ? r.tipos.indexOf(nombre) : sin.length;
        sin.splice(i, 0, nuevo);
      }
      return { ...r, tipos: sin };
    });
    cat.proveedores = cat.proveedores.map(p => (p.tipo === nombre ? { ...p, tipo: nuevo } : p));
    await guardarCatalogo(cat);
    const renombrados = nuevo !== nombre ? await renombrarEnGastos('tipo', nombre, nuevo) : 0;
    res.json({ ...cat, renombrados });
  } catch (err) {
    console.error('[finanzas/tipos patch]', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/tipos', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.query.nombre);
    const cat = await leerCatalogo();
    if (!tiposDe(cat).includes(nombre)) return res.status(404).json({ error: 'Tipo de gasto no encontrado.' });
    const provs = cat.proveedores.filter(p => p.tipo === nombre).length;
    if (provs) return res.status(400).json({ error: `Hay ${provs} proveedor(es) con este tipo: cambiales el tipo primero.` });
    const usos = await usosEnGastos('tipo', nombre);
    if (usos) return res.status(400).json({ error: `Hay ${usos} gasto(s) con este tipo: no se puede borrar (podés renombrarlo).` });
    cat.rubros = cat.rubros.map(r => ({ ...r, tipos: r.tipos.filter(t => t !== nombre) }));
    await guardarCatalogo(cat);
    res.json(cat);
  } catch (err) {
    console.error('[finanzas/tipos delete]', err);
    res.status(500).json({ error: err.message });
  }
});

// Formas de pago: Cuenta corriente y Sin cargo son fijas (el sistema las usa).
router.post('/pagos', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.body?.nombre, 40);
    if (nombre.length < 2) return res.status(400).json({ error: 'Escribí la forma de pago.' });
    const cat = await leerCatalogo();
    const ex = cat.pagos.find(p => igual(p, nombre));
    if (ex) return res.status(400).json({ error: `«${ex}» ya existe.` });
    cat.pagos = [...cat.pagos.filter(p => p !== CC && p !== FREE), nombre, CC, FREE];
    await guardarCatalogo(cat);
    res.status(201).json(cat);
  } catch (err) {
    console.error('[finanzas/pagos post]', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/pagos', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.query.nombre, 40);
    if (nombre === CC || nombre === FREE) return res.status(400).json({ error: 'Esa forma de pago es fija.' });
    const cat = await leerCatalogo();
    if (!cat.pagos.includes(nombre)) return res.status(404).json({ error: 'Forma de pago no encontrada.' });
    const usos = (await usosEnGastos('pago', nombre)) + (await usosEnGastos('pagoForma', nombre));
    if (usos) return res.status(400).json({ error: `«${nombre}» tiene ${usos} movimientos: no se puede borrar.` });
    cat.pagos = cat.pagos.filter(p => p !== nombre);
    await guardarCatalogo(cat);
    res.json(cat);
  } catch (err) {
    console.error('[finanzas/pagos delete]', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/proveedores', async (req, res) => {
  try {
    if (!soloReportes(req, res)) return;
    const nombre = limpio(req.query.nombre, 80);
    const cat = await leerCatalogo();
    if (!cat.proveedores.some(p => p.nombre === nombre)) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    const usos = await usosEnGastos('proveedor', nombre);
    if (usos) return res.status(400).json({ error: `Hay ${usos} gasto(s) de este proveedor: no se puede borrar (podés renombrarlo).` });
    cat.proveedores = cat.proveedores.filter(p => p.nombre !== nombre);
    await guardarCatalogo(cat);
    res.json(cat);
  } catch (err) {
    console.error('[finanzas/proveedores delete]', err);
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
    // Si ya existe otro con ese nombre, se unifican: sus gastos pasan a ese.
    const existente = cat.proveedores.find((p, i) => i !== idx && igual(p.nombre, destino));
    if (existente) {
      const proveedores = cat.proveedores.filter((_, i) => i !== idx);
      await catalogoRef().set({ rubros: cat.rubros, proveedores, pagos: pagosDe(cat), updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      const renombrados = await renombrarEnGastos('proveedor', actual.nombre, existente.nombre);
      return res.json({ proveedores, renombrados, unificado: existente.nombre });
    }
    const proveedores = cat.proveedores.map((p, i) => (i === idx ? { nombre: destino, tipo: nuevoTipo } : p));
    await catalogoRef().set({ rubros: cat.rubros, proveedores, pagos: pagosDe(cat), updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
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
    const { pago, error } = normalizarPago(req.body ?? {}, await leerCatalogo());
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
