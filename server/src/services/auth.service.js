import jwt from 'jsonwebtoken';
import { createHash } from 'crypto';
import bcrypt from 'bcryptjs';
import { getDb } from './firebase.service.js';
import { esStaffEmail, verificarStaff, staffDesdeId } from './techdiStaff.js';

const COLLECTION = 'bot-selvaggio_agents';
const BCRYPT_ROUNDS = 12;

// Roles: los tres del bot (BOT-BASE) + los del local. caja/cocina NO entran
// al bot; solo a sus pantallas (ver requireBotAccess y el token de Firebase).
export const BOT_ROLES = ['admin', 'atencion_cliente', 'operador'];
export const VALID_ROLES = [...BOT_ROLES, 'caja', 'cocina'];

// Sectores del panel a los que entra cada usuario (se eligen varios). El rol
// queda para el nivel DENTRO del bot (operador / atención / admin). Admin
// entra a todo. Usuarios viejos sin sectores guardados: se deducen del rol.
export const SECTORES = ['bot', 'gestion', 'contenido', 'caja', 'cocina', 'finanzas', 'finanzas_reportes'];
const SECTORES_POR_ROL = {
  admin: SECTORES,
  atencion_cliente: ['bot', 'gestion'],
  operador: ['bot'],
  caja: ['caja'],
  cocina: ['cocina'],
};

export function sectoresDe(data = {}) {
  if (data.role === 'admin') return [...SECTORES];
  if (Array.isArray(data.sectores)) return SECTORES.filter(x => data.sectores.includes(x));
  return [...(SECTORES_POR_ROL[data.role] ?? ['bot'])];
}

function limpiarSectores(sectores) {
  if (!Array.isArray(sectores)) return undefined;
  return SECTORES.filter(x => sectores.includes(x));
}

// Hashes nuevos: bcrypt (con salt). Los que ya existan en SHA-256 sin salt
// (esquema de BOT-BASE) se migran solos al bcrypt en el próximo login
// exitoso — mismo esquema que BOT-PMCSALUD.
function legacySha256(password) {
  return createHash('sha256').update(password).digest('hex');
}

function isBcryptHash(hash) {
  return typeof hash === 'string' && /^\$2[aby]\$/.test(hash);
}

function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function verifyPassword(password, storedHash) {
  if (isBcryptHash(storedHash)) return bcrypt.compare(password, storedHash);
  return storedHash === legacySha256(password);
}

function docId(email) {
  return email.toLowerCase().trim();
}

function toPublic(data) {
  return {
    id: data.id,
    email: data.email,
    name: data.name,
    role: data.role ?? 'operador',
    areaIds: data.areaIds ?? [],
    sectores: sectoresDe({ ...data, role: data.role ?? 'operador' }),
    // Admin de soporte (el seed de ADMIN_EMAIL): no aparece para derivarle chats.
    interno: ADMIN_EMAILS.has(data.email),
  };
}

// Usuario TechDI (acceso unificado): admin con acceso total, armado igual que un admin local.
function staffPublic(st) {
  return { ...toPublic({ ...st, role: 'admin', areaIds: [] }), staff: true, interno: true };
}

const ADMIN_SEEDS = [
  { email: process.env.ADMIN_EMAIL || 'admin@empresa.com', name: process.env.ADMIN_NAME || 'Admin', password: process.env.ADMIN_PASSWORD },
];

export async function seedAgentsIfNeeded() {
  const db = getDb();
  for (const admin of ADMIN_SEEDS) {
    const id = docId(admin.email);
    const doc = await db.collection(COLLECTION).doc(id).get();
    if (!doc.exists) {
      await db.collection(COLLECTION).doc(id).set({
        id,
        email: admin.email,
        name: admin.name,
        role: 'admin',
        passwordHash: await hashPassword(admin.password),
        createdAt: new Date(),
      });
      console.log('[auth] Admin seedeado:', admin.email);
    } else {
      const data = doc.data();
      const updates = {};
      if (data.role !== 'admin') updates.role = 'admin';
      if (Object.keys(updates).length > 0) {
        await db.collection(COLLECTION).doc(id).update(updates);
        console.log('[auth] Admin actualizado:', admin.email, updates);
      }
    }
  }
}

const ADMIN_EMAILS = new Set(ADMIN_SEEDS.map(a => a.email));

export async function validateCredentials(email, password) {
  if (esStaffEmail(email)) {
    const st = await verificarStaff(email, password);
    if (st) return staffPublic(st);
  }
  const db = getDb();
  const id = docId(email);
  const doc = await db.collection(COLLECTION).doc(id).get();
  if (!doc.exists) return null;
  const data = doc.data();
  if (!(await verifyPassword(password ?? '', data.passwordHash))) return null;
  if (!isBcryptHash(data.passwordHash)) {
    data.passwordHash = await hashPassword(password);
    await db.collection(COLLECTION).doc(id).update({ passwordHash: data.passwordHash });
  }
  // guarantee admin role for seeded admins regardless of Firestore state
  if (ADMIN_EMAILS.has(id) && data.role !== 'admin') {
    await db.collection(COLLECTION).doc(id).update({ role: 'admin' });
    data.role = 'admin';
  }
  return toPublic(data);
}

export async function createUser({ email, name, password, role = 'operador', areaIds = [], sectores }) {
  const db = getDb();
  const id = docId(email);
  const existing = await db.collection(COLLECTION).doc(id).get();
  if (existing.exists) throw new Error('El email ya está registrado');
  if (!VALID_ROLES.includes(role)) throw new Error(`Rol inválido. Válidos: ${VALID_ROLES.join(', ')}`);
  const user = {
    id, email: email.toLowerCase().trim(), name, role, areaIds,
    ...(limpiarSectores(sectores) && { sectores: limpiarSectores(sectores) }),
    passwordHash: await hashPassword(password), createdAt: new Date(),
  };
  await db.collection(COLLECTION).doc(id).set(user);
  return toPublic(user);
}

export async function listUsers() {
  const db = getDb();
  const snap = await db.collection(COLLECTION).orderBy('createdAt').get();
  return snap.docs.map(d => toPublic(d.data()));
}

export async function deleteUser(id) {
  const db = getDb();
  await db.collection(COLLECTION).doc(docId(id)).delete();
}

export async function updateUser(id, { name, role, areaIds, sectores, password } = {}) {
  const db = getDb();
  const update = { updatedAt: new Date() };
  if (name) update.name = name;
  if (role) update.role = role;
  // Reseteo de contraseña por un admin (sin pedir la actual).
  if (password) update.passwordHash = await hashPassword(password);
  if (areaIds !== undefined) update.areaIds = areaIds;
  if (limpiarSectores(sectores)) update.sectores = limpiarSectores(sectores);
  await db.collection(COLLECTION).doc(docId(id)).update(update);
  const doc = await db.collection(COLLECTION).doc(docId(id)).get();
  return toPublic(doc.data());
}

export async function getAgentById(id) {
  const st = staffDesdeId(id);
  if (st) return staffPublic(st);
  const db = getDb();
  const doc = await db.collection(COLLECTION).doc(docId(id)).get();
  if (!doc.exists) return null;
  return toPublic(doc.data());
}

export async function updateProfile(agentId, { name, password } = {}) {
  const db = getDb();
  const update = { updatedAt: new Date() };
  if (name) update.name = name;
  if (password) update.passwordHash = await hashPassword(password);
  await db.collection(COLLECTION).doc(agentId).update(update);
  const doc = await db.collection(COLLECTION).doc(agentId).get();
  return toPublic(doc.data());
}

export function generateToken(agent) {
  return jwt.sign(
    { id: agent.id, email: agent.email, name: agent.name, role: agent.role, areaIds: agent.areaIds ?? [] },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}
