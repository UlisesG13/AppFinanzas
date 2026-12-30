import test from "node:test"; import assert from "node:assert/strict";
import { aCentavos, pesos, interes, aTexto, MAX } from "../src/lib/dinero.js";
import { mas, masMeses, entre, esFecha, semanaDe } from "../src/lib/fechas.js";
import { diasDePago, periodoDe, fechasDe, PAGO_BASE } from "../src/lib/periodos.js";
import * as C from "../src/lib/cuentas.js";
import { nuevo, ejemplo, validar, exportar, aCSV } from "../src/lib/modelo.js";

const Q = { ...PAGO_BASE }, QS = { ...PAGO_BASE, antes: false };
let n = 0; const id = () => "x" + n++;
const est = (f = {}) => { const e = nuevo("2026-01-01"); e.listo = true; e.ajustes.pago = { ...QS }; e.cuentas = [{ id: "deb", nombre: "Débito", tipo: "debito", inicial: 0 }]; return Object.assign(e, f); };
const mov = (tipo, monto, fecha, x = {}) => ({ id: id(), tipo, monto, fecha, cat: "comida", cuenta: "deb", ...x });

test("centavos: leer y escribir sin perder nada", () => {
  for (const [t, c] of [["0.1", 10], ["0.07", 7], [".5", 50], ["1,234.56", 123456], ["$ 19.99", 1999], ["100", 10000], ["5.", 500], ["1.999", 199]]) assert.equal(aCentavos(t), c, t);
  for (const t of ["", ".", "abc", "-5", "1.2.3", "99999999999999"]) assert.equal(aCentavos(t), null, t);
  assert.equal(aCentavos("999999999.99"), MAX);
  assert.equal(pesos(123456789), "$1,234,567.89"); assert.equal(pesos(-500), "−$5"); assert.equal(pesos(5), "$0.05"); assert.equal(pesos(100000, { signo: true }), "+$1,000");
  for (let i = 0; i < 3000; i += 7) assert.equal(aCentavos(aTexto(i)), i);
});
test("sumar mil veces diez centavos da cien pesos exactos", () => { const e = est(); for (let i = 0; i < 1000; i++) e.movimientos.push(mov("ingreso", aCentavos("0.10"), "2026-01-02")); assert.equal(C.totalCuentas(e), 10000); });

test("meses: el día 31 se conserva al pasar por meses cortos", () => {
  assert.equal(masMeses("2026-01-31", 1), "2026-02-28"); assert.equal(masMeses("2028-01-31", 1), "2028-02-29"); assert.equal(masMeses("2026-01-31", 2), "2026-03-31"); assert.equal(masMeses("2026-11-30", 3), "2027-02-28"); assert.equal(masMeses("2026-12-15", 1), "2027-01-15");
  assert.ok(esFecha("2028-02-29")); assert.ok(!esFecha("2026-02-29")); assert.ok(!esFecha("2026-13-01")); assert.equal(entre("2026-03-28", "2026-04-10"), 13);
});

test("quincena: 15 y último, en todos los meses, sin huecos ni encimes", () => {
  const l = diasDePago(QS, "2028-01-01", "2028-03-31").map((x) => x.fecha);
  assert.deepEqual(l, ["2028-01-15", "2028-01-31", "2028-02-15", "2028-02-29", "2028-03-15", "2028-03-31"]);
  for (const cfg of [Q, QS, { ...Q, d1: 1, d2: 16 }, { ...Q, d1: 10, d2: 25 }, { ...Q, tipo: "mes", dia: 31 }, { ...Q, tipo: "mes", dia: 1 }, { ...Q, tipo: "semana", diaSemana: 5 }, { ...Q, tipo: "variable" }]) {
    let d = "2026-01-01", p = periodoDe(cfg, d);
    for (let i = 0; i < 1100; i++, d = mas(d, 1)) {
      const q = periodoDe(cfg, d); assert.ok(q.inicio <= d && d < q.fin, `${JSON.stringify(cfg)} ${d}`); assert.ok(q.restan >= 1 && q.restan <= q.dias);
      if (q.clave !== p.clave) { assert.equal(q.inicio, p.fin); assert.equal(q.inicio, d); } p = q;
    }
  }
});
test("día de pago en fin de semana se adelanta al viernes", () => {
  for (const x of diasDePago(Q, "2026-01-01", "2027-12-31")) assert.ok(![0, 6].includes(semanaDe(x.fecha)));
  assert.equal(diasDePago(Q, "2026-08-10", "2026-08-20")[0].fecha, "2026-08-14"); // el 15 es sábado
  assert.equal(diasDePago(Q, "2026-05-20", "2026-05-31")[0].fecha, "2026-05-29"); // el 31 es domingo
});
test("si el pago cae antes, el periodo empieza ese día; si cae después, no se mueve", () => {
  let p = periodoDe(QS, "2026-01-14", { "2026-01-15": "2026-01-13" }); assert.equal(p.inicio, "2026-01-13"); assert.equal(p.clave, "2026-01-15"); assert.equal(p.fin, "2026-01-31");
  p = periodoDe(QS, "2026-01-12", { "2026-01-15": "2026-01-13" }); assert.equal(p.fin, "2026-01-13");
  p = periodoDe(QS, "2026-01-16", { "2026-01-15": "2026-01-18" }); assert.equal(p.inicio, "2026-01-15");
});

test("pagos que se repiten: mes, bimestre, semana, año y cada quincena", () => {
  const f = (frecuencia, fecha, a, b) => fechasDe({ frecuencia, fecha }, a, b, QS).map((x) => x.fecha);
  assert.deepEqual(f("mes", "2026-01-31", "2026-01-01", "2026-05-31"), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
  assert.deepEqual(f("bimestre", "2025-12-31", "2026-01-01", "2026-07-01"), ["2026-02-28", "2026-04-30", "2026-06-30"]);
  assert.deepEqual(f("semana", "2026-01-02", "2026-01-10", "2026-01-23"), ["2026-01-16", "2026-01-23"]);
  assert.deepEqual(f("catorcena", "2026-01-02", "2026-01-02", "2026-01-31"), ["2026-01-02", "2026-01-16", "2026-01-30"]);
  assert.deepEqual(f("anio", "2024-02-29", "2026-01-01", "2028-12-31"), ["2026-02-28", "2027-02-28", "2028-02-29"]);
  assert.deepEqual(f("periodo", "2026-01-15", "2026-01-01", "2026-02-20"), ["2026-01-15", "2026-01-31", "2026-02-15"]);
  assert.deepEqual(f("mes", "2026-06-10", "2026-01-01", "2026-05-31"), []);
});

test("libre: lo que hay menos apartado, pagos por venir y metas", () => {
  const e = est();
  e.cuentas[0].inicial = 1_000_000;
  e.fijos = [{ id: "luz", tipo: "gasto", nombre: "Luz", monto: 45050, cat: "casa", cuenta: "deb", frecuencia: "bimestre", fecha: "2026-01-20" }, { id: "renta", tipo: "gasto", nombre: "Renta", monto: 300000, cat: "casa", cuenta: "deb", frecuencia: "mes", fecha: "2026-01-31" }];
  e.metas = [{ id: "m", nombre: "Viaje", objetivo: 500000, aporte: 50000 }];
  let r = C.resumen(e, "2026-01-16");
  assert.equal(r.fijo, 45050); // la renta cae el 31, ya es del siguiente periodo
  assert.equal(r.libre, 1_000_000 - 45050 - 50000); assert.equal(r.nivel, 1); assert.equal(r.p.restan, 15);
  const antes = r.libre;
  e.movimientos = [mov("gasto", 45050, "2026-01-19", { origen: { tipo: "fijo", id: "luz", clave: "luz@2026-01-20" } })]; r = C.resumen({ ...e }, "2026-01-19");
  assert.equal(r.libre, antes); assert.equal(r.nivel, 1); // pagar lo planeado no mueve lo libre
  e.apartados = [{ id: "a", meta: "m", monto: 50000, fecha: "2026-01-19" }]; r = C.resumen({ ...e }, "2026-01-19"); assert.equal(r.libre, antes);
  e.movimientos = [...e.movimientos, mov("gasto", 10001, "2026-01-19")]; r = C.resumen({ ...e }, "2026-01-19");
  assert.equal(r.libre, antes - 10001); assert.equal(r.disponible, antes); assert.ok(Math.abs(r.nivel - (antes - 10001) / antes) < 1e-12);
  assert.equal(r.porDia, Math.floor(r.libre / 12 / 100) * 100);
  r = C.resumen({ ...e }, "2026-01-31"); assert.equal(r.fijo, 300000); assert.equal(r.variable, 0); // nuevo periodo
});
test("lo atrasado sigue contando hasta pagarse o saltarse", () => {
  const e = est(); e.cuentas[0].inicial = 100000; e.fijos = [{ id: "i", tipo: "gasto", nombre: "Internet", monto: 40000, cat: "casa", cuenta: "deb", frecuencia: "mes", fecha: "2026-01-10" }];
  let r = C.resumen(e, "2026-02-16"); assert.equal(r.fijo, 80000); assert.equal(r.porPagar.filter((x) => x.atrasado).length, 2);
  r = C.resumen({ ...e, saltados: ["i@2026-01-10"] }, "2026-02-16"); assert.equal(r.fijo, 40000);
});
test("traspasos y ajustes no cambian el total ni cuentan como gasto", () => {
  const e = est(); e.cuentas = [{ id: "deb", inicial: 100000 }, { id: "efe", inicial: 5000 }]; e.movimientos = [{ id: "t", tipo: "traspaso", monto: 33333, cuenta: "deb", destino: "efe", fecha: "2026-01-02" }];
  assert.equal(C.totalCuentas(e), 105000); assert.equal(C.saldoCuenta(e, "efe"), 38333); assert.equal(C.resumen(e, "2026-01-02").gastado, 0); assert.equal(C.resumen(e, "2026-01-02").nivel, 1);
});
test("libre negativo no rompe el nivel ni el día", () => { const e = est(); e.fijos = [{ id: "r", tipo: "gasto", nombre: "Renta", monto: 500, cat: "casa", cuenta: "deb", frecuencia: "mes", fecha: "2026-01-10" }]; const r = C.resumen(e, "2026-01-05"); assert.equal(r.libre, -500); assert.equal(r.nivel, 0); assert.equal(r.porDia, 0); });

const deuda = (x) => ({ id: id(), nombre: "Prueba", inicial: 100000, tasa: 0, modo: "libre", pago: 0, frecuencia: "mes", fecha: "2026-01-20", cuenta: "deb", ajustes: [], ...x });
test("deuda libre: abonar baja el saldo y también lo libre; sin plan no reserva nada", () => {
  const e = est(); e.cuentas[0].inicial = 200000; const d = deuda({ id: "d" }); e.deudas = [d];
  assert.equal(C.resumen(e, "2026-01-16").libre, 200000);
  e.movimientos = [mov("gasto", 30000, "2026-01-16", { cat: "deudas", origen: { tipo: "deuda", id: "d" } })];
  const r = C.resumen({ ...e }, "2026-01-16"); assert.equal(C.saldoDeuda(e, d), 70000); assert.equal(r.libre, 170000); assert.equal(r.disponible, 200000); assert.ok(Math.abs(C.avanceDeuda(e, d) - 0.3) < 1e-9);
});
test("plan activo reserva el abono y al hacerlo no cambia lo libre", () => {
  const e = est(); e.cuentas[0].inicial = 200000; e.deudas = [deuda({ id: "d" })]; e.plan = { activo: true, extra: 25000, orden: "chica", arrastre: false };
  const a = C.resumen(e, "2026-01-16"); assert.equal(a.libre, 175000);
  e.movimientos = [mov("gasto", 25000, "2026-01-16", { cat: "deudas", origen: { tipo: "deuda", id: "d" } })]; const b = C.resumen({ ...e }, "2026-01-16"); assert.equal(b.libre, 175000); assert.equal(b.nivel, 1);
});
test("deuda con pago fijo: el último pago es solo lo que falta", () => {
  const e = est(); e.deudas = [deuda({ id: "d", inicial: 25000, modo: "fija", pago: 10000 })];
  assert.deepEqual(C.pendientes(e, "2026-01-01", "2026-12-31").map((x) => [x.fecha, x.monto]), [["2026-01-20", 10000], ["2026-02-20", 10000], ["2026-03-20", 5000]]);
  assert.equal(C.simular(e, "2026-01-01").fin, "2026-03-20");
});
test("plan: fechas, orden, intereses y arrastre", () => {
  const e = est(); e.deudas = [deuda({ id: "g", inicial: 100000, tasa: 6000 }), deuda({ id: "c", inicial: 20000 })];
  let s = C.simular(e, "2026-01-16", { extra: 20000, orden: "chica" }); assert.equal(s.primera, "c"); assert.equal(s.deudas.c, "2026-01-16"); assert.ok(s.interes > 0 && s.fin > "2026-03-01");
  const k = C.simular(e, "2026-01-16", { extra: 20000, orden: "cara" }); assert.equal(k.primera, "g"); assert.ok(k.interes < s.interes);
  s = C.simular(e, "2026-01-16", { extra: 0 }); assert.equal(s.fin, null);
  s = C.simular(e, "2026-01-16", { extra: 100 }); assert.equal(s.fin, null); // el interés le gana al abono
  const f = est(); f.deudas = [deuda({ id: "a", inicial: 20000, modo: "fija", pago: 10000 }), deuda({ id: "b", inicial: 100000, modo: "fija", pago: 10000 })];
  const sin = C.simular(f, "2026-01-01"), con = C.simular(f, "2026-01-01", { arrastre: true }); assert.equal(sin.fin, "2026-10-20"); assert.ok(con.fin < sin.fin); assert.equal(con.serie.at(-1), 0);
});
test("plan: lo pagado es la deuda más los intereses, al centavo", () => {
  for (let k = 0; k < 60; k++) {
    const e = est(); e.deudas = [deuda({ id: "a", inicial: 12345 + k * 977, tasa: 100 * k }), deuda({ id: "b", inicial: 777 + k * 1313, tasa: 4200 })];
    const s = C.simular(e, "2026-01-16", { extra: 5000 + k }); if (!s.fin) continue;
    let pagado = 0; for (let i = 1; i < s.serie.length; i++) pagado = i; // periodos usados
    const debe = 12345 + k * 977 + 777 + k * 1313 + s.interes; assert.ok(debe <= pagado * (5000 + k) && debe > (pagado - 1) * (5000 + k), `caso ${k}`);
  }
  assert.equal(interes(100000, 3650, 10), 1000); assert.equal(interes(99_999_999_999, 9999, 31), Number((99999999999n * 9999n * 31n * 2n + 3650000n) / 7300000n));
});
test("metas: cuándo llega y cuánto se necesita", () => {
  const e = est(); const m = { id: "m", nombre: "Meta", objetivo: 100000, aporte: 25000, para: "2026-03-31" }; e.metas = [m];
  let r = C.calculoMeta(e, m, "2026-01-16"); assert.equal(r.llega, "2026-02-28"); // hoy, 31 ene, 15 feb, 28 feb
  assert.equal(r.necesita, 16700); // seis apartados: este periodo y cinco días de pago
  e.apartados = [{ id: "a", meta: "m", monto: 100000, fecha: "2026-01-16" }]; r = C.calculoMeta(e, m, "2026-01-16"); assert.equal(r.falta, 0); assert.equal(r.avance, 1);
});
test("aviso de día de pago: solo cuando toca", () => {
  const e = est(); e.ajustes.sueldo = 500000; e.creado = "2026-01-05";
  assert.equal(C.cobroPorConfirmar(e, "2026-01-06"), null); assert.equal(C.cobroPorConfirmar(e, "2026-01-11").toca, false); assert.equal(C.cobroPorConfirmar(e, "2026-01-15").toca, true);
  e.recibidos = { "2026-01-15": "2026-01-15" }; assert.equal(C.cobroPorConfirmar(e, "2026-01-16"), null); assert.equal(C.cobroPorConfirmar(e, "2026-01-27").clave, "2026-01-31");
});

test("respaldo: ida y vuelta idéntica, y nada a medias", () => {
  for (const d of ["2026-12-30", "2027-02-28", "2028-02-29", "2027-01-05"]) { const e = ejemplo(d); assert.deepEqual(validar(JSON.parse(exportar(e))), e); const r = C.resumen(e, d); assert.ok(r.libre > 0 && r.nivel > .4 && r.nivel < .95 && r.p.restan > 7, `${d} ${r.nivel} ${r.p.restan}`); }
  const malo = (f) => { const o = JSON.parse(exportar(ejemplo("2027-01-05"))); f(o.datos); assert.throws(() => validar(o)); };
  malo((d) => (d.movimientos[0].monto = 10.5)); malo((d) => (d.movimientos[0].monto = -5)); malo((d) => (d.movimientos[0].fecha = "2027-02-30")); malo((d) => (d.v = 99)); malo((d) => delete d.movimientos); malo((d) => (d.movimientos[0].monto = "100")); assert.throws(() => validar(null)); assert.throws(() => validar({ app: "otra" }));
});
test("la lista para Excel no deja pasar fórmulas", () => { const e = est(); e.movimientos = [mov("gasto", 12345, "2026-01-02", { nota: '=HYPERLINK("x"),1' })]; const l = aCSV(e, () => "Comida").split("\r\n")[1]; assert.equal(l, `2026-01-02,gasto,Comida,"'=HYPERLINK(""x""),1",Débito,,-123.45`); });
test("cuadre: total = inicial + ingresos − gastos, con miles de movimientos al azar", () => {
  let s = 7; const az = (n) => (s = (s * 48271) % 2147483647) % n; const e = est(); e.cuentas = [{ id: "a", inicial: 100000 }, { id: "b", inicial: -2500 }]; let t = 97500;
  for (let i = 0; i < 4000; i++) { const m = 1 + az(999999), k = az(3), c = "ab"[az(2)]; e.movimientos.push({ id: id(), tipo: ["gasto", "ingreso", "traspaso"][k], monto: m, cuenta: c, destino: c === "a" ? "b" : "a", cat: "comida", fecha: mas("2026-01-01", az(300)) }); t += k === 1 ? m : k === 0 ? -m : 0; }
  assert.equal(C.totalCuentas(e), t); assert.equal(C.saldoCuenta(e, "a") + C.saldoCuenta(e, "b"), t);
  let g = 0; for (let p = periodoDe(QS, "2026-01-01"); p.inicio < "2026-12-01"; p = periodoDe(QS, p.fin)) { const c = C.porCategoria(e, p).reduce((x, y) => x + y.monto, 0); assert.equal(c, C.porDia(e, p).reduce((x, y) => x + y.monto, 0)); g += c; } assert.equal(g, e.movimientos.filter((m) => m.tipo === "gasto").reduce((x, m) => x + m.monto, 0));
});
test("el plan se calcula rápido aunque sea muy largo", () => { const e = est(); e.deudas = Array.from({ length: 8 }, (_, i) => deuda({ id: "z" + i, inicial: 50_000_000, tasa: 100, modo: i % 2 ? "fija" : "libre", pago: 20000 })); const t = performance.now(); C.simular(e, "2026-01-16", { extra: 100000 }); assert.ok(performance.now() - t < 400); });
