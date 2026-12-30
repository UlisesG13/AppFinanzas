// Estado de la app y todas las acciones que lo cambian. Cada acción guarda y se puede deshacer.
import { useState, useEffect } from "preact/hooks";
import { nuevo, nuevoId, ejemplo, validar } from "./modelo.js";
import * as disco from "./disco.js";
import { hoyISO } from "./fechas.js";
import { saldoCuenta, saldoMeta, saldoDeuda, llave } from "./cuentas.js";

export let E = nuevo();
let previo = null; const oyen = new Set(), avisos = new Set();
export const hoy = () => window.__HOY || hoyISO();
export const usar = () => { const [, f] = useState(0); useEffect(() => { const g = () => f((n) => n + 1); oyen.add(g); return () => oyen.delete(g); }, []); return E; };
const avisa = () => oyen.forEach((f) => f());
export const alAvisar = (f) => { avisos.add(f); return () => avisos.delete(f); };
export const aviso = (texto, x = {}) => avisos.forEach((f) => f({ texto, ...x }));

function pon(e, guarda = true) { E = e; avisa(); if (guarda) disco.guardar(E).then((ok) => { if (!ok) aviso("No se pudo guardar en este teléfono. Haz un respaldo desde Ajustes.", { malo: true }); }); }
function cambia(f, texto, x = {}) { const n = structuredClone(E); f(n); n.rev = E.rev + 1; const antes = E; pon(n); if (texto) { previo = antes; aviso(texto, { deshacer: true, ...x }); } }
export function deshacer() { if (!previo) return; const p = { ...previo, rev: E.rev + 1 }; previo = null; pon(p); aviso("Listo, quedó como estaba"); }

export async function iniciar() {
  const g = await disco.cargar(); if (g) { E = g; avisa(); }
  disco.alCambiarFuera((e) => { if (e.rev > E.rev) pon(e, false); });
}
const id = nuevoId, busca = (l, i) => l.find((x) => x.id === i), quita = (l, i) => { const k = l.findIndex((x) => x.id === i); if (k >= 0) l.splice(k, 1); };

export const acc = {
  empezar(d) { // cierra las preguntas del inicio
    const e = nuevo(hoy()); e.rev = E.rev + 1; e.listo = true; e.ajustes = { ...e.ajustes, pago: d.pago, sueldo: d.sueldo };
    e.cuentas = [{ id: id(), nombre: "Débito", tipo: "debito", inicial: d.debito }, { id: id(), nombre: "Efectivo", tipo: "efectivo", inicial: d.efectivo }];
    e.fijos = d.fijos.map((f) => ({ id: id(), tipo: "gasto", cuenta: e.cuentas[0].id, pausado: false, ...f })); pon(e); disco.pedirFijo();
  },
  verEjemplo() { const e = ejemplo(hoy()); e.rev = E.rev + 1; pon(e); },
  salirEjemplo() { const e = nuevo(hoy()); e.rev = E.rev + 1; previo = null; pon(e); },
  ajustes(x) { cambia((e) => Object.assign(e.ajustes, x)); },
  movimiento(m) { const i = id(); cambia((e) => e.movimientos.push({ id: i, nota: "", ...m }), m.tipo === "gasto" ? "Gasto anotado" : m.tipo === "ingreso" ? "Ingreso anotado" : "Dinero movido"); return i; },
  editar(i, x) { cambia((e) => { const m = busca(e.movimientos, i); Object.assign(m, x); const c = m.origen?.tipo === "sueldo" && m.origen.clave.split("@")[1]; if (c) e.recibidos[c] = m.fecha; }, "Cambio guardado"); },
  borrar(i) { cambia((e) => { const m = busca(e.movimientos, i); if (m?.origen?.tipo === "sueldo") delete e.recibidos[m.origen.clave.split("@")[1]]; quita(e.movimientos, i); }, "Movimiento borrado"); },
  cobrar(clave, monto, fecha, cuenta) { cambia((e) => { e.movimientos.push({ id: id(), tipo: "ingreso", monto, fecha, cat: "sueldo", cuenta, nota: "", origen: { tipo: "sueldo", id: "sueldo", clave: "sueldo@" + clave } }); e.recibidos[clave] = fecha; }, "Ingreso anotado"); },
  pagar(p, monto = p.monto, fecha = hoy(), cuenta = p.cuenta) { cambia((e) => e.movimientos.push({ id: id(), tipo: p.tipo === "ingreso" ? "ingreso" : "gasto", monto, fecha, cat: p.cat, cuenta, nota: p.nombre, origen: { tipo: p.tipo === "deuda" ? "deuda" : "fijo", id: p.id, clave: p.k } }), p.tipo === "ingreso" ? "Ingreso anotado" : `${p.nombre}: pagado`); },
  saltar(p) { cambia((e) => e.saltados.push(p.k), `${p.nombre}: esta vez no cuenta`); },
  fijo(f) { cambia((e) => { const v = f.id && busca(e.fijos, f.id); if (v) Object.assign(v, f); else e.fijos.push({ pausado: false, ...f, id: id() }); }, "Pago fijo guardado"); },
  borrarFijo(i) { cambia((e) => quita(e.fijos, i), "Pago fijo borrado"); },
  cuenta(c, saldo) { cambia((e) => { let v = c.id && busca(e.cuentas, c.id); if (v) Object.assign(v, c); else { v = { inicial: 0, ...c, id: id() }; e.cuentas.push(v); } if (saldo != null) { const d = saldo - saldoCuenta(e, v.id); if (c.id && d) e.movimientos.push({ id: id(), tipo: d > 0 ? "ingreso" : "gasto", monto: Math.abs(d), fecha: hoy(), cat: "ajuste", cuenta: v.id, nota: "Ajuste de saldo", origen: { tipo: "fijo", id: "ajuste" } }); else if (!c.id) v.inicial = saldo; } }, "Cuenta guardada"); },
  borrarCuenta(i) { cambia((e) => quita(e.cuentas, i), "Cuenta borrada"); },
  meta(m) { let i = m.id; cambia((e) => { const v = m.id && busca(e.metas, m.id); if (v) Object.assign(v, m); else e.metas.push({ lista: false, para: null, aporte: 0, ...m, id: (i = id()) }); }, "Meta guardada"); return i; },
  apartar(i, monto) { cambia((e) => e.apartados.push({ id: id(), meta: i, monto, fecha: hoy() }), monto > 0 ? "Apartado en tu meta" : "Regresó a tu dinero libre"); },
  comprarMeta(i, monto, cuenta) { cambia((e) => { const m = busca(e.metas, i), s = saldoMeta(e, i); if (s) e.apartados.push({ id: id(), meta: i, monto: -s, fecha: hoy() }); e.movimientos.push({ id: id(), tipo: "gasto", monto, fecha: hoy(), cat: "metas", cuenta, nota: m.nombre, origen: { tipo: "meta", id: i } }); m.lista = true; }, "Meta cumplida"); },
  borrarMeta(i) { cambia((e) => { quita(e.metas, i); e.apartados = e.apartados.filter((a) => a.meta !== i); }, "Meta borrada. Lo apartado regresó a tu dinero libre"); },
  deuda(d) { let i = d.id; cambia((e) => { const v = d.id && busca(e.deudas, d.id); if (v) Object.assign(v, d); else e.deudas.push({ ajustes: [], tasa: 0, pago: 0, frecuencia: "mes", ...d, id: (i = id()) }); }, "Deuda guardada"); return i; },
  abonar(i, monto, cuenta, fecha = hoy()) { cambia((e) => e.movimientos.push({ id: id(), tipo: "gasto", monto, fecha, cat: "deudas", cuenta, nota: busca(e.deudas, i).nombre, origen: { tipo: "deuda", id: i } }), "Abono anotado"); },
  saldoDeuda(i, saldo) { cambia((e) => { const d = busca(e.deudas, i), x = saldo - saldoDeuda(e, d); if (x) d.ajustes.push({ id: id(), monto: x, fecha: hoy() }); }, "Saldo actualizado"); },
  borrarDeuda(i) { cambia((e) => quita(e.deudas, i), "Deuda borrada"); },
  plan(x) { cambia((e) => Object.assign(e.plan, x), x.activo === false ? "Plan apagado" : "Plan guardado"); },
  limite(cat, monto) { cambia((e) => { if (monto) e.limites[cat] = monto; else delete e.limites[cat]; }, monto ? "Tope guardado" : "Tope quitado"); },
  categoria(c) { let i = c.id; cambia((e) => { const v = c.id && busca(e.categorias, c.id); if (v) Object.assign(v, c); else e.categorias.push({ ...c, id: (i = id()) }); }, "Categoría guardada"); return i; },
  respaldado() { cambia((e) => { e.respaldo = hoy(); }); },
  restaurar(o) { const e = validar(o); e.rev = Math.max(E.rev, e.rev) + 1; previo = E.listo ? E : null; pon(e); aviso("Respaldo cargado", { deshacer: !!previo }); },
  async borrarTodo() { await disco.borrarTodo(); previo = null; E = nuevo(hoy()); avisa(); },
};
export { llave };
