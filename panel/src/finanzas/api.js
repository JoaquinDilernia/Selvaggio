import { authFetch, BASE_URL } from '../lib/api';

async function pedir(path, opts = {}) {
  let res;
  try {
    res = await authFetch(`${BASE_URL}/api/finanzas${path}`, opts);
  } catch {
    throw new Error('No hay conexión con el servidor. Probá de nuevo.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Algo salió mal. Probá de nuevo.');
  return data;
}

// Gasto → FormData (va con el comprobante si hay archivo).
function form(gasto, archivo, quitarComprobante) {
  const fd = new FormData();
  ['fecha', 'monto', 'proveedor', 'tipo', 'pago', 'desc', 'vence'].forEach((k) => fd.append(k, gasto[k] ?? ''));
  if (archivo) fd.append('comprobante', archivo);
  if (quitarComprobante) fd.append('quitarComprobante', '1');
  return fd;
}

// Cierre del día → FormData. El id es la fecha: guardar otra vez lo edita.
function formCierre(c, archivo, quitarComprobante) {
  const fd = new FormData();
  ['efectivo', 'tarjeta', 'qr', 'transferencia', 'cubiertos', 'obs'].forEach((k) => fd.append(k, c[k] ?? ''));
  if (archivo) fd.append('comprobante', archivo);
  if (quitarComprobante) fd.append('quitarComprobante', '1');
  return fd;
}

export const finanzasApi = {
  cierres: () => pedir('/cierres'),
  guardarCierre: (fecha, c, archivo, quitar) => pedir(`/cierres/${encodeURIComponent(fecha)}`, { method: 'PUT', body: formCierre(c, archivo, quitar) }),
  borrarCierre: (fecha) => pedir(`/cierres/${encodeURIComponent(fecha)}`, { method: 'DELETE' }),
  catalogo: () => pedir('/catalogo'),
  gastos: () => pedir('/gastos'),
  crear: (gasto, archivo) => pedir('/gastos', { method: 'POST', body: form(gasto, archivo) }),
  editar: (id, gasto, archivo, quitar) => pedir(`/gastos/${encodeURIComponent(id)}`, { method: 'PATCH', body: form(gasto, archivo, quitar) }),
  borrar: (id) => pedir(`/gastos/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  pagar: (ids, fecha, forma) => pedir('/gastos/pagar', { method: 'POST', body: { ids, fecha, forma } }),
  nuevoProveedor: (nombre, tipo) => pedir('/proveedores', { method: 'POST', body: { nombre, tipo } }),
  editarProveedor: (nombre, cambios) => pedir('/proveedores', { method: 'PATCH', body: { nombre, ...cambios } }),
  borrarProveedor: (nombre) => pedir(`/proveedores?nombre=${encodeURIComponent(nombre)}`, { method: 'DELETE' }),
  // Base de datos: rubros y tipos de gasto (devuelven el catálogo actualizado)
  nuevoRubro: (nombre) => pedir('/rubros', { method: 'POST', body: { nombre } }),
  renombrarRubro: (nombre, nuevoNombre) => pedir('/rubros', { method: 'PATCH', body: { nombre, nuevoNombre } }),
  borrarRubro: (nombre) => pedir(`/rubros?nombre=${encodeURIComponent(nombre)}`, { method: 'DELETE' }),
  nuevoTipo: (nombre, rubro) => pedir('/tipos', { method: 'POST', body: { nombre, rubro } }),
  editarTipo: (nombre, cambios) => pedir('/tipos', { method: 'PATCH', body: { nombre, ...cambios } }),
  borrarTipo: (nombre) => pedir(`/tipos?nombre=${encodeURIComponent(nombre)}`, { method: 'DELETE' }),
  nuevoPago: (nombre) => pedir('/pagos', { method: 'POST', body: { nombre } }),
  borrarPago: (nombre) => pedir(`/pagos?nombre=${encodeURIComponent(nombre)}`, { method: 'DELETE' }),
};
