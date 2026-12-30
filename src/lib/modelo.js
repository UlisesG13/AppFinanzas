// Forma de los datos, revisión de respaldos y datos de ejemplo.
import { MAX, entero } from "./dinero.js";
import { esFecha, hoyISO, mas } from "./fechas.js";
import { PAGO_BASE, periodoDe, FRECUENCIAS } from "./periodos.js";

export const VERSION = 1, APP = "alcanza";
let cuenta = 0;
export const nuevoId = () => Date.now().toString(36) + (cuenta++).toString(36) + Math.random().toString(36).slice(2, 7);

export const CATEGORIAS = [
  ["super", "Súper", "carrito"], ["comida", "Comida fuera", "cubiertos"], ["antojos", "Antojos", "cafe"], ["transporte", "Transporte", "camion"],
  ["casa", "Casa", "casa"], ["servicios", "Luz, agua, internet", "foco"], ["celular", "Celular", "celular"], ["salud", "Salud", "corazon"],
  ["diversion", "Diversión", "boleto"], ["ropa", "Ropa", "ropa"], ["escuela", "Escuela", "libro"], ["familia", "Familia", "personas"],
  ["mascotas", "Mascotas", "huella"], ["regalos", "Regalos", "regalo"], ["otros", "Otros", "etiqueta"],
].map(([id, nombre, icono]) => ({ id, nombre, icono }));
export const CAT_ESPECIAL = { deudas: { id: "deudas", nombre: "Deudas", icono: "hielo" }, metas: { id: "metas", nombre: "Metas", icono: "vaso" }, ajuste: { id: "ajuste", nombre: "Ajuste de saldo", icono: "balanza" }, sueldo: { id: "sueldo", nombre: "Sueldo", icono: "billete" }, extra: { id: "extra", nombre: "Ingreso extra", icono: "monedas" } };
export const SABORES = [["maracuya", "Maracuyá", "#f2b01e"], ["limon", "Limón", "#9cc13c"], ["sandia", "Sandía", "#ef5a5a"], ["horchata", "Horchata", "#e9d9bd"], ["tamarindo", "Tamarindo", "#a85a24"], ["uva", "Uva", "#6d3f9c"]].map(([id, nombre, color]) => ({ id, nombre, color }));

export function nuevo(hoy = hoyISO()) {
  return {
    v: VERSION, rev: 0, creado: hoy, listo: false, ejemplo: false,
    ajustes: { pago: { ...PAGO_BASE }, sueldo: 0, hormiga: 10000, oculto: false, tema: "auto", inclinar: false },
    cuentas: [], movimientos: [], fijos: [], categorias: CATEGORIAS.map((c) => ({ ...c })), limites: {},
    metas: [], apartados: [], deudas: [], plan: { activo: false, extra: 0, orden: "chica", arrastre: false },
    recibidos: {}, saltados: [], respaldo: null,
  };
}

// --- Respaldo: se revisa pieza por pieza y nunca se carga a medias -----------
const falla = (t) => { throw new Error(t); };
const txt = (s, n = 80) => (typeof s === "string" ? s.slice(0, n) : "");
const monto = (n, min = 0) => (entero(n) && n >= min && Math.abs(n) <= MAX ? n : falla("El respaldo trae una cantidad que no se entiende."));
const fecha = (f) => (esFecha(f) ? f : falla("El respaldo trae una fecha que no se entiende."));
const idv = (s) => (typeof s === "string" && s && s.length < 60 ? s : falla("El respaldo está incompleto."));
const lista = (x) => (Array.isArray(x) ? x : falla("El respaldo está incompleto."));
const dia = (n, b) => (Number.isInteger(n) && n >= 1 && n <= 31 ? n : b);
const frec = (f) => (Object.hasOwn(FRECUENCIAS, f) ? f : "mes");

export function validar(o) {
  if (!o || typeof o !== "object") falla("Ese archivo no es un respaldo de esta app.");
  const e = o.app === APP && o.datos ? o.datos : o;
  if (typeof e.v !== "number" || !Array.isArray(e.movimientos) || !Array.isArray(e.cuentas) || !e.ajustes) falla("Ese archivo no es un respaldo de esta app.");
  if (e.v > VERSION) falla("El respaldo viene de una versión más nueva de la app.");
  const b = nuevo(esFecha(e.creado) ? e.creado : undefined), a = e.ajustes, p = a.pago || {};
  const s = { ...b, rev: entero(e.rev) ? e.rev : 0, listo: !!e.listo, ejemplo: !!e.ejemplo, respaldo: esFecha(e.respaldo) ? e.respaldo : null };
  s.ajustes = {
    pago: { tipo: ["quincena", "mes", "semana", "variable"].includes(p.tipo) ? p.tipo : "quincena", d1: dia(p.d1, 15), d2: dia(p.d2, 31), dia: dia(p.dia, 31), diaSemana: Number.isInteger(p.diaSemana) && p.diaSemana >= 0 && p.diaSemana < 7 ? p.diaSemana : 5, antes: p.antes !== false },
    sueldo: monto(a.sueldo || 0), hormiga: monto(a.hormiga ?? 10000), oculto: !!a.oculto, tema: ["auto", "claro", "oscuro"].includes(a.tema) ? a.tema : "auto", inclinar: !!a.inclinar,
  };
  s.cuentas = lista(e.cuentas).map((c) => ({ id: idv(c.id), nombre: txt(c.nombre, 30) || "Cuenta", tipo: ["debito", "efectivo", "credito"].includes(c.tipo) ? c.tipo : "debito", inicial: monto(c.inicial, -MAX) }));
  const cta = new Set(s.cuentas.map((c) => c.id)), ctaDe = (id) => (cta.has(id) ? id : s.cuentas[0]?.id ?? falla("El respaldo no trae cuentas."));
  s.categorias = (Array.isArray(e.categorias) && e.categorias.length ? e.categorias : b.categorias).map((c) => ({ id: idv(c.id), nombre: txt(c.nombre, 30) || "Categoría", icono: txt(c.icono, 20) }));
  s.movimientos = lista(e.movimientos).map((m) => {
    if (!["gasto", "ingreso", "traspaso"].includes(m.tipo)) falla("El respaldo trae un movimiento que no se entiende.");
    const r = { id: idv(m.id), tipo: m.tipo, monto: monto(m.monto, 1), fecha: fecha(m.fecha), cat: txt(m.cat, 60) || "otros", cuenta: ctaDe(m.cuenta), nota: txt(m.nota, 120) };
    if (m.tipo === "traspaso") r.destino = ctaDe(m.destino);
    if (m.origen && ["fijo", "deuda", "meta", "sueldo"].includes(m.origen.tipo)) { r.origen = { tipo: m.origen.tipo, id: txt(m.origen.id, 60) }; if (typeof m.origen.clave === "string") r.origen.clave = txt(m.origen.clave, 90); }
    return r;
  });
  s.fijos = lista(e.fijos || []).map((f) => ({ id: idv(f.id), tipo: f.tipo === "ingreso" ? "ingreso" : "gasto", nombre: txt(f.nombre, 40) || "Pago", monto: monto(f.monto, 1), cat: txt(f.cat, 60) || "otros", cuenta: ctaDe(f.cuenta), frecuencia: frec(f.frecuencia), fecha: fecha(f.fecha), pausado: !!f.pausado }));
  s.metas = lista(e.metas || []).map((m) => ({ id: idv(m.id), nombre: txt(m.nombre, 40) || "Meta", objetivo: monto(m.objetivo, 1), aporte: monto(m.aporte || 0), para: esFecha(m.para) ? m.para : null, sabor: SABORES.some((x) => x.id === m.sabor) ? m.sabor : "maracuya", lista: !!m.lista }));
  const mt = new Set(s.metas.map((m) => m.id));
  s.apartados = lista(e.apartados || []).filter((x) => mt.has(x.meta)).map((x) => ({ id: idv(x.id), meta: x.meta, monto: monto(x.monto, -MAX), fecha: fecha(x.fecha) }));
  s.deudas = lista(e.deudas || []).map((d) => ({ id: idv(d.id), nombre: txt(d.nombre, 40) || "Deuda", inicial: monto(d.inicial, 1), tasa: entero(d.tasa) && d.tasa >= 0 && d.tasa <= 100000 ? d.tasa : 0, modo: d.modo === "fija" ? "fija" : "libre", pago: monto(d.pago || 0), frecuencia: frec(d.frecuencia), fecha: fecha(d.fecha), cuenta: ctaDe(d.cuenta), ajustes: (Array.isArray(d.ajustes) ? d.ajustes : []).map((x) => ({ id: idv(x.id), monto: monto(x.monto, -MAX), fecha: fecha(x.fecha) })) }));
  const pl = e.plan || {}; s.plan = { activo: !!pl.activo, extra: monto(pl.extra || 0), orden: pl.orden === "cara" ? "cara" : "chica", arrastre: !!pl.arrastre };
  for (const [k, v] of Object.entries(e.limites || {})) if (v) s.limites[txt(k, 60)] = monto(v);
  for (const [k, v] of Object.entries(e.recibidos || {})) if (esFecha(k) && esFecha(v)) s.recibidos[k] = v;
  s.saltados = (Array.isArray(e.saltados) ? e.saltados : []).filter((x) => typeof x === "string").map((x) => x.slice(0, 90));
  return s;
}
export const exportar = (e) => JSON.stringify({ app: APP, exportado: new Date().toISOString(), datos: e }, null, 1);
const cel = (s) => { s = String(s ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function aCSV(e, nombreCat) {
  const c = Object.fromEntries(e.cuentas.map((x) => [x.id, x.nombre])), n = (m) => `${m.tipo === "gasto" ? "-" : ""}${Math.floor(m.monto / 100)}.${String(m.monto % 100).padStart(2, "0")}`;
  return "\ufeff" + [["Fecha", "Tipo", "Categoría", "Nota", "Cuenta", "Destino", "Monto"].join(","), ...[...e.movimientos].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).map((m) => [m.fecha, m.tipo, cel(m.tipo === "traspaso" ? "" : nombreCat(m.cat)), cel(m.nota), cel(c[m.cuenta]), cel(m.destino ? c[m.destino] : ""), n(m)].join(","))].join("\r\n");
}

// --- Datos inventados para conocer la app. Siempre marcados y fáciles de borrar.
export function ejemplo(hoy = hoyISO()) {
  const e = nuevo(mas(hoy, -40)); e.listo = true; e.ejemplo = true; e.ajustes.sueldo = 800000;
  const d1 = Number(mas(hoy, -5).slice(8)); e.ajustes.pago = { ...PAGO_BASE, d1: Math.min(d1, 30), d2: ((d1 + 14) % 30) + 1, antes: false }; // el ejemplo siempre cae a media quincena
  const p = periodoDe(e.ajustes.pago, hoy), q = periodoDe(e.ajustes.pago, mas(p.inicio, -1));
  e.cuentas = [{ id: "ej-deb", nombre: "Débito", tipo: "debito", inicial: 80000 }, { id: "ej-efe", nombre: "Efectivo", tipo: "efectivo", inicial: 45000 }];
  const m = (tipo, monto, f, cat, nota = "", x = {}) => { if (f <= hoy) e.movimientos.push({ id: nuevoId(), tipo, monto, fecha: f, cat, cuenta: "ej-deb", nota, ...x }); };
  for (const [z, cl] of [[q, q.clave], [p, p.clave]]) { m("ingreso", 800000, z.inicio, "sueldo", "Quincena de ejemplo", { origen: { tipo: "sueldo", id: "sueldo", clave: "sueldo@" + cl } }); e.recibidos[cl] = z.inicio; }
  const g = [[0, 64250, "super", "Despensa"], [1, 4500, "antojos", "Café"], [1, 18000, "comida", "Tacos"], [2, 5000, "transporte", ""], [3, 4500, "antojos", "Café"], [4, 32990, "ropa", "Playera"], [5, 21000, "diversion", "Cine"], [6, 5000, "transporte", ""], [7, 38975, "super", "Mandado"], [8, 4500, "antojos", "Café"], [9, 26000, "comida", "Cena"], [11, 15000, "salud", "Farmacia"], [12, 7000, "antojos", "Pan"], [13, 5000, "transporte", ""]];
  for (const [d, c, cat, nota] of g) { m("gasto", c, mas(q.inicio, d), cat, nota); if (d < p.dias) m("gasto", Math.round(c * 0.8 / 50) * 50, mas(p.inicio, d), cat, nota); }
  e.fijos = [{ id: "ej-int", tipo: "gasto", nombre: "Internet", monto: 48900, cat: "servicios", cuenta: "ej-deb", frecuencia: "mes", fecha: mas(hoy, 2), pausado: false }, { id: "ej-luz", tipo: "gasto", nombre: "Luz", monto: 36000, cat: "servicios", cuenta: "ej-deb", frecuencia: "bimestre", fecha: mas(hoy, 5), pausado: false }, { id: "ej-cel", tipo: "gasto", nombre: "Celular", monto: 20000, cat: "celular", cuenta: "ej-deb", frecuencia: "mes", fecha: mas(hoy, 12), pausado: false }];
  e.metas = [{ id: "ej-m1", nombre: "Viaje a la playa", objetivo: 600000, aporte: 60000, para: null, sabor: "maracuya", lista: false }, { id: "ej-m2", nombre: "Colchón para imprevistos", objetivo: 1000000, aporte: 0, para: null, sabor: "limon", lista: false }];
  e.apartados = [{ id: nuevoId(), meta: "ej-m1", monto: 210000, fecha: q.inicio }, { id: nuevoId(), meta: "ej-m1", monto: 60000, fecha: p.inicio }, { id: nuevoId(), meta: "ej-m2", monto: 150000, fecha: q.inicio }];
  e.deudas = [{ id: "ej-d1", nombre: "Refri a pagos", inicial: 540000, tasa: 0, modo: "libre", pago: 0, frecuencia: "mes", fecha: hoy, cuenta: "ej-deb", ajustes: [] }];
  m("gasto", 90000, mas(q.inicio, 1), "deudas", "", { origen: { tipo: "deuda", id: "ej-d1" } }); m("gasto", 70000, p.inicio, "deudas", "", { origen: { tipo: "deuda", id: "ej-d1" } });
  e.limites = { antojos: 40000, comida: 90000 };
  return e;
}
