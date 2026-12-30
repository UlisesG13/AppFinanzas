// Las cuentas de la app. Funciones puras: reciben el estado y el día, y devuelven números en centavos.
import { suma, interes, cerrado } from "./dinero.js";
import { mas, entre } from "./fechas.js";
import { periodoDe, siguiente, fechasDe, diasDePago } from "./periodos.js";

const cache = (f) => { let e, d, r; return (est, dia) => (est === e && dia === d ? r : ((e = est), (d = dia), (r = f(est, dia)))); };
export const periodo = (e, dia) => periodoDe(e.ajustes.pago, dia, e.recibidos);

// --- Cuánto hay --------------------------------------------------------------
export function saldoCuenta(e, id) {
  const c = e.cuentas.find((x) => x.id === id); let t = c ? c.inicial : 0;
  for (const m of e.movimientos) {
    if (m.tipo === "traspaso") { if (m.cuenta === id) t -= m.monto; if (m.destino === id) t += m.monto; }
    else if (m.cuenta === id) t += m.tipo === "ingreso" ? m.monto : -m.monto;
  }
  return t;
}
export const totalCuentas = (e) => suma(e.cuentas, (c) => saldoCuenta(e, c.id));
export const saldoMeta = (e, id) => suma(e.apartados.filter((a) => a.meta === id), (a) => a.monto);
export const totalApartado = (e) => suma(e.apartados, (a) => a.monto);
export const esDeuda = (m, id) => m.origen?.tipo === "deuda" && (!id || m.origen.id === id);
export const pagadoDeuda = (e, id) => suma(e.movimientos.filter((m) => esDeuda(m, id)), (m) => m.monto);
export const cargosDeuda = (d) => suma(d.ajustes || [], (a) => a.monto);
export const saldoDeuda = (e, d) => Math.max(0, d.inicial + cargosDeuda(d) - pagadoDeuda(e, d.id));
export const avanceDeuda = (e, d) => { const t = d.inicial + Math.max(0, cargosDeuda(d)), s = saldoDeuda(e, d); return t > 0 ? Math.min(1, Math.max(0, 1 - s / t)) : 1; };

// --- Lo que falta pagar ------------------------------------------------------
export const llave = (id, clave) => `${id}@${clave}`;
const resueltos = (e) => new Set([...e.movimientos.map((m) => m.origen?.clave).filter(Boolean), ...e.saltados]);

// Pagos con fecha que aún no se marcan, hasta el día indicado (incluido). Lleva también los atrasados.
export function pendientes(e, dia, hasta) {
  const ya = resueltos(e), r = [];
  for (const f of e.fijos) {
    if (f.pausado) continue;
    for (const o of fechasDe(f, f.fecha, hasta, e.ajustes.pago, e.recibidos)) {
      const k = llave(f.id, o.clave);
      if (!ya.has(k)) r.push({ k, tipo: f.tipo === "ingreso" ? "ingreso" : "fijo", id: f.id, nombre: f.nombre, monto: f.monto, cat: f.cat, cuenta: f.cuenta, fecha: o.fecha, atrasado: o.fecha < dia });
    }
  }
  for (const d of e.deudas) {
    if (d.modo !== "fija" || !d.pago) continue;
    let resta = saldoDeuda(e, d);
    for (const o of fechasDe(d, d.fecha, hasta, e.ajustes.pago, e.recibidos)) {
      if (resta <= 0) break;
      const k = llave(d.id, o.clave); if (ya.has(k)) continue;
      const monto = Math.min(d.pago, resta); resta -= monto;
      r.push({ k, tipo: "deuda", id: d.id, nombre: d.nombre, monto, cat: "deudas", cuenta: d.cuenta, fecha: o.fecha, atrasado: o.fecha < dia });
    }
  }
  return r.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.nombre.localeCompare(b.nombre)));
}

const dentro = (x, p) => x.fecha >= p.inicio && x.fecha < p.fin;

// --- El número principal -----------------------------------------------------
// libre = lo que hay − lo apartado en metas − lo que toca pagar antes del siguiente día de pago − lo que falta apartar
export const resumen = cache((e, dia) => {
  const p = periodo(e, dia), hasta = mas(p.fin, -1);
  const pend = pendientes(e, dia, hasta), porPagar = pend.filter((x) => x.tipo !== "ingreso");
  const total = totalCuentas(e), apartado = totalApartado(e);
  const movs = e.movimientos.filter((m) => dentro(m, p));
  const variable = suma(movs.filter((m) => m.tipo === "gasto" && !m.origen), (m) => m.monto);

  const debe = suma(e.deudas, (d) => saldoDeuda(e, d));
  const debeFijo = suma(porPagar.filter((x) => x.tipo === "deuda"), (x) => x.monto);
  const abonado = suma(movs.filter((m) => esDeuda(m) && !m.origen.clave), (m) => m.monto);
  const plan = e.plan?.activo ? e.plan.extra : 0;
  const faltaPlan = Math.max(0, Math.min(plan - abonado, debe - debeFijo));
  let faltaMetas = 0, deMas = 0;
  for (const m of e.metas) {
    if (m.lista) continue;
    const puesto = suma(e.apartados.filter((a) => a.meta === m.id && dentro(a, p)), (a) => a.monto);
    if (m.aporte) faltaMetas += Math.max(0, Math.min(m.aporte - puesto, m.objetivo - saldoMeta(e, m.id)));
    deMas += Math.max(0, puesto - (m.aporte || 0));
  }
  const fijo = suma(porPagar.filter((x) => x.tipo === "fijo"), (x) => x.monto);
  const libre = total - apartado - fijo - debeFijo - faltaPlan - faltaMetas;
  const salidas = variable + Math.max(0, abonado - plan) + deMas; // decisiones de este periodo, además de lo planeado
  const disponible = libre + salidas;
  return {
    p, total, apartado, pend, porPagar, fijo, debeFijo, faltaPlan, faltaMetas, libre, disponible, variable, debe,
    comprometido: fijo + debeFijo + faltaPlan + faltaMetas,
    nivel: disponible > 0 ? Math.min(1, Math.max(0, libre / disponible)) : 0,
    ritmo: p.restan / p.dias,
    porDia: libre > 0 ? cerrado(Math.floor(libre / p.restan)) : 0,
    ingresos: suma(movs.filter((m) => m.tipo === "ingreso" && m.cat !== "ajuste"), (m) => m.monto),
    gastado: suma(movs.filter((m) => m.tipo === "gasto" && m.cat !== "ajuste"), (m) => m.monto),
  };
});

// Día de pago por confirmar: el actual si no se registró, o el siguiente cuando faltan 5 días o menos.
export function cobroPorConfirmar(e, dia) {
  const { pago, sueldo } = e.ajustes; if (pago.tipo === "variable" || !sueldo) return null;
  const p = periodo(e, dia);
  if (!e.recibidos[p.clave] && p.inicio > e.creado) return { clave: p.clave, fecha: p.inicio, toca: true };
  if (p.restan <= 5 && !e.recibidos[p.claveFin]) return { clave: p.claveFin, fecha: p.fin, toca: false };
  return null;
}

// --- En qué se va ------------------------------------------------------------
export function porCategoria(e, p) {
  const t = new Map(), n = new Map();
  for (const m of e.movimientos) if (m.tipo === "gasto" && m.cat !== "ajuste" && dentro(m, p)) { t.set(m.cat, (t.get(m.cat) || 0) + m.monto); n.set(m.cat, (n.get(m.cat) || 0) + 1); }
  return [...t].map(([cat, monto]) => ({ cat, monto, veces: n.get(cat) })).sort((a, b) => b.monto - a.monto);
}
export function porDia(e, p) {
  const t = {}; for (const m of e.movimientos) if (m.tipo === "gasto" && m.cat !== "ajuste" && dentro(m, p)) t[m.fecha] = (t[m.fecha] || 0) + m.monto;
  return Array.from({ length: p.dias }, (_, i) => { const f = mas(p.inicio, i); return { fecha: f, monto: t[f] || 0 }; });
}
export function hormiga(e, p) {
  const l = e.movimientos.filter((m) => m.tipo === "gasto" && !m.origen && m.cat !== "ajuste" && m.monto <= e.ajustes.hormiga && dentro(m, p));
  return { veces: l.length, monto: suma(l, (m) => m.monto) };
}
export const frecuentes = cache((e) => {
  const t = new Map();
  for (const m of e.movimientos.slice(-240)) if (m.tipo === "gasto" && !m.origen && m.cat !== "ajuste") {
    const k = `${m.cat}|${m.monto}|${(m.nota || "").toLowerCase()}`, x = t.get(k) || { cat: m.cat, monto: m.monto, nota: m.nota, cuenta: m.cuenta, n: 0 }; x.n++; t.set(k, x);
  }
  return [...t.values()].filter((x) => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5);
});

// --- Metas -------------------------------------------------------------------
export function calculoMeta(e, m, dia) {
  const p = periodo(e, dia), saldo = saldoMeta(e, m.id), falta = Math.max(0, m.objetivo - saldo);
  const puesto = suma(e.apartados.filter((a) => a.meta === m.id && dentro(a, p)), (a) => a.monto);
  const r = { saldo, falta, avance: m.objetivo ? Math.min(1, Math.max(0, saldo / m.objetivo)) : 0, llega: null, necesita: null };
  if (falta && m.aporte) {
    const hoy = Math.max(0, m.aporte - puesto), n = falta <= hoy ? 0 : Math.ceil((falta - hoy) / m.aporte);
    r.llega = n === 0 ? dia : n > 1300 ? null : avanzar(e, p, n);
  }
  if (falta && m.para && m.para > dia) {
    const n = diasDePago(e.ajustes.pago, p.fin, m.para, e.recibidos).length + (puesto > 0 ? 0 : 1);
    r.necesita = Math.ceil(falta / Math.max(1, n) / 100) * 100;
  }
  return r;
}
function avanzar(e, p, n) { // fecha del día de pago número n después del periodo p
  const largo = { semana: 7, mes: 31 }[e.ajustes.pago.tipo] || 16;
  return diasDePago(e.ajustes.pago, p.fin, mas(p.fin, n * largo + 40), e.recibidos)[n - 1]?.fecha ?? null;
}

// --- Plan de deudas ----------------------------------------------------------
// Simula periodo por periodo: primero intereses, luego pagos con fecha y al final el abono libre a la deuda que va primero.
export const enOrden = (lista, orden) => [...lista].sort((a, b) => (orden === "cara" ? (b.tasa || 0) - (a.tasa || 0) || a.saldo - b.saldo : a.saldo - b.saldo || (b.tasa || 0) - (a.tasa || 0)) || (a.id < b.id ? -1 : 1));
export function simular(e, dia, { extra = 0, orden = "chica", arrastre = false } = {}, tope = 800) {
  const cfg = e.ajustes.pago, p0 = periodo(e, dia), ya = resueltos(e);
  const ds = e.deudas.map((d) => ({ id: d.id, saldo: saldoDeuda(e, d), tasa: d.tasa || 0, d })).filter((d) => d.saldo > 0);
  const r = { fin: null, interes: 0, deudas: {}, serie: [suma(ds, (d) => d.saldo)], periodos: 0, primera: ds.length ? enOrden(ds, orden)[0].id : null };
  if (!ds.length) return { ...r, fin: dia };
  const largo = { semana: 7, mes: 31 }[cfg.tipo] || 16;
  let cortes = null, listas = null, hay = 0;
  const prepara = (n) => { // calcula fechas de un jalón para no repetir trabajo
    hay = n; const lim = mas(p0.fin, n * largo);
    cortes = [p0.inicio, ...diasDePago(cfg, p0.fin, lim, e.recibidos).map((x) => x.fecha)];
    listas = ds.map((x) => (x.d.modo === "fija" && x.d.pago ? fechasDe(x.d, x.d.fecha, lim, cfg, e.recibidos).filter((o) => !ya.has(llave(x.id, o.clave))) : []));
  };
  prepara(80);
  const idx = ds.map(() => 0), abonado = suma(e.movimientos.filter((m) => esDeuda(m) && !m.origen.clave && dentro(m, p0)), (m) => m.monto);
  for (let i = 0; i < tope; i++) {
    if (i + 2 >= cortes.length) { if (hay >= tope) break; prepara(Math.min(tope + 2, hay * 4)); }
    const ini = cortes[i], fin = cortes[i + 1]; if (!fin) break;
    if (i > 0) for (const x of ds) if (x.saldo > 0) { const n = interes(x.saldo, x.tasa, entre(cortes[i - 1], ini)); x.saldo += n; r.interes += n; }
    let bolsa = i ? extra : Math.max(0, extra - abonado); const cuando = i ? ini : dia;
    ds.forEach((x, j) => {
      const l = listas[j];
      for (; idx[j] < l.length && l[idx[j]].fecha < fin; idx[j]++) {
        const pago = Math.min(x.d.pago, x.saldo); x.saldo -= pago; if (arrastre) bolsa += x.d.pago - pago;
        if (pago && !x.saldo) r.deudas[x.id] = l[idx[j]].fecha > dia ? l[idx[j]].fecha : dia;
      }
    });
    for (const x of enOrden(ds.filter((y) => y.saldo > 0), orden)) { if (!bolsa) break; const a = Math.min(bolsa, x.saldo); x.saldo -= a; bolsa -= a; if (!x.saldo) r.deudas[x.id] = cuando; }
    const queda = suma(ds, (x) => x.saldo); r.serie.push(queda); r.periodos = i + 1;
    if (!queda) { r.fin = Object.values(r.deudas).sort().at(-1); break; }
    if (queda > 5e11) break; // crece sin control: con este abono no se termina
  }
  return r;
}
