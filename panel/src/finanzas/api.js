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

export const finanzasApi = {
  catalogo: () => pedir('/catalogo'),
  gastos: () => pedir('/gastos'),
  crear: (gasto, archivo) => pedir('/gastos', { method: 'POST', body: form(gasto, archivo) }),
  editar: (id, gasto, archivo, quitar) => pedir(`/gastos/${encodeURIComponent(id)}`, { method: 'PATCH', body: form(gasto, archivo, quitar) }),
  borrar: (id) => pedir(`/gastos/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  pagar: (ids, fecha, forma) => pedir('/gastos/pagar', { method: 'POST', body: { ids, fecha, forma } }),
  nuevoProveedor: (nombre, tipo) => pedir('/proveedores', { method: 'POST', body: { nombre, tipo } }),
  editarProveedor: (nombre, cambios) => pedir('/proveedores', { method: 'PATCH', body: { nombre, ...cambios } }),
};
