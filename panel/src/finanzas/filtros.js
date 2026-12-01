import { norm, faltan, pendiente } from './calc';

// ver: '' = gastos, 'ingresos' = cierres de caja.
export const filtrosVacios = () => ({ ver: '', mes: '', rubro: '', tipo: '', prov: '', pago: '', txt: '', estado: '', por: '' });

export function filtrarCierres(cierres, F) {
  const tq = norm(F.txt);
  return cierres.filter((c) =>
    (!F.mes || c.fecha.slice(0, 7) === F.mes)
    && (!F.por || (c.por || '') === F.por)
    && (!tq || norm(c.obs).includes(tq)));
}

/** Filtros de Movimientos. `sinMes` ignora el mes (para la evolución). */
export function filtrar(gastos, F, idx, { sinMes = false } = {}) {
  const tq = norm(F.txt);
  return gastos.filter((g) =>
    (sinMes || !F.mes || g.fecha.slice(0, 7) === F.mes)
    && (!F.rubro || idx.rubroOf(g) === F.rubro)
    && (!F.tipo || g.tipo === F.tipo)
    && (!F.prov || g.proveedor === F.prov)
    && (!F.pago || g.pago === F.pago)
    && (!F.por || (g.por || '') === F.por)
    && (!F.estado
      || (F.estado === 'inc' && faltan(g).length > 0)
      || (F.estado === 'pend' && pendiente(g))
      || (F.estado === 'sincomp' && !g.comprobante))
    && (!tq || norm(`${g.desc} ${g.proveedor}`).includes(tq)));
}
