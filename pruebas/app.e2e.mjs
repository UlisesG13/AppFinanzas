// Recorre la app de verdad en un navegador. node --test pruebas/app.e2e.mjs (antes: npm run build)
import test, { describe, before, after } from "node:test"; import assert from "node:assert/strict"; import { readFile, writeFile } from "node:fs/promises"; import { createRequire } from "node:module";
import { sirve } from "../herramientas/servidor.mjs"; import { abre } from "../herramientas/navegador.mjs";
let s; const PTO = 4710, URL_ = `http://localhost:${PTO}/`; before(async () => { s = await sirve("docs", PTO); }); const nav = new Set(); after(async () => { for (const b of nav) await b.close().catch(() => {}); s.closeAllConnections(); s.close(); });
const HOY = (p, d) => p.addInitScript((d) => { window.__HOY = d; }, d), boton = (p, n, exact = true) => p.getByRole("button", { name: n, exact }), tab = (p, n) => p.locator(".tabs").getByRole("button", { name: n }).click();
const teclea = async (p, t) => { for (const k of t) await boton(p, k === "." ? "Punto" : k).click(); }, libre = (p) => p.locator(".inicio h1 .rueda").getAttribute("aria-label");
const abreHoy = async (x = {}) => { const o = await abre({ sin3d: true, quieto: true, ...x }); nav.add(o.b); o.p.setDefaultTimeout(8000); await HOY(o.p, x.dia || "2027-01-18"); await o.p.goto(URL_); return o; };
async function alta(p, { deb = "5000", efe = "300.50", sueldo = "8000", renta } = {}) {
  await boton(p, "Empezar con lo mío").click(); await boton(p, "Seguir").click(); await p.getByLabel("En tu cuenta o tarjeta").fill(deb); await p.getByLabel("En efectivo").fill(efe); await p.getByLabel(/Cuánto te llega/).fill(sueldo); await boton(p, "Seguir").click();
  if (renta) { await boton(p, "Renta").click(); await p.getByLabel("Renta, al mes").fill(renta[0]); await p.getByLabel("Se paga el día").selectOption(renta[1]); } await p.locator("form .boton.ancho").click(); await p.locator(".inicio h1").waitFor();
}
const gasto = async (p, t, cat) => { await boton(p, "Anotar").click(); await teclea(p, t); await p.locator(".cuadricula").getByRole("button", { name: cat, exact: true }).click(); await boton(p, "Guardar gasto").click(); await p.locator("dialog").waitFor({ state: "detached" }); };

describe("app", { concurrency: 3, timeout: 70000 }, () => {
test("alta, gasto, cierre y vuelta: nada se pierde", async () => {
  const { b, ctx, p } = await abreHoy(); assert.equal(await p.locator(".cargando").count(), 0); await alta(p, { renta: ["1500", "20"] }); assert.equal(await libre(p), "$3,800.50"); // 5000 + 300.50 − 1500
  await gasto(p, "85.75", "Súper"); assert.equal(await libre(p), "$3,714.75"); await p.waitForTimeout(400); await p.reload(); assert.equal(await libre(p), "$3,714.75");
  await p.evaluate(() => localStorage.clear()); await p.reload(); assert.equal(await libre(p), "$3,714.75", "con IndexedDB basta");
  await p.waitForTimeout(300); await p.evaluate(() => new Promise((r) => { const q = indexedDB.open("alcanza"); q.onsuccess = () => { const t = q.result.transaction("kv", "readwrite"); t.objectStore("kv").clear(); t.oncomplete = () => { q.result.close(); r(); }; }; })); await gasto(p, "14.75", "Súper"); await p.waitForTimeout(400);
  await p.evaluate(() => new Promise((r) => { const q = indexedDB.open("alcanza"); q.onsuccess = () => { const t = q.result.transaction("kv", "readwrite"); t.objectStore("kv").clear(); t.oncomplete = () => { q.result.close(); r(); }; }; })); await p.reload(); assert.equal(await libre(p), "$3,700", "con localStorage basta");
  await p.getByRole("button", { name: "Marcar Renta como pagado" }).click(); assert.equal(await libre(p), "$3,700"); await boton(p, "Deshacer").click(); assert.equal(await p.getByRole("button", { name: "Marcar Renta como pagado" }).count(), 1);
  assert.deepEqual(p.errores, []); await b.close();
});
test("respaldo: guardar, borrar todo, cargar y rechazar archivos malos", async () => {
  const { b, p } = await abreHoy(); await p.addInitScript(() => { delete Navigator.prototype.canShare; }); await p.reload(); await alta(p); await gasto(p, "100", "Ropa"); await boton(p, "Ajustes").click();
  const [d] = await Promise.all([p.waitForEvent("download"), boton(p, "Guardar respaldo").click()]); const f = "/tmp/respaldo-prueba.json"; await d.saveAs(f); assert.match(d.suggestedFilename(), /^alcanza-respaldo-2027-01-18\.json$/);
  const [c] = await Promise.all([p.waitForEvent("download"), boton(p, "Bajar movimientos para Excel").click()]); await c.saveAs("/tmp/m.csv"); assert.match(await readFile("/tmp/m.csv", "utf8"), /2027-01-18,gasto,Ropa,,Débito,,-100\.00/);
  await boton(p, "Borrar todo").click(); await boton(p, "Sí, borrar todo").click(); await boton(p, "Empezar con lo mío").waitFor(); await p.reload(); await boton(p, "Empezar con lo mío").waitFor();
  await writeFile("/tmp/malo.json", '{"app":"alcanza","datos":{"v":1,"ajustes":{},"cuentas":[{"id":"a","inicial":1.5}],"movimientos":[]}}'); const arch = p.locator('input[type="file"]'); await arch.setInputFiles("/tmp/malo.json"); await p.getByText("cantidad que no se entiende").waitFor(); await writeFile("/tmp/malo.json", "hola"); await arch.setInputFiles("/tmp/malo.json"); await p.getByText("no es un respaldo de esta app").waitFor();
  await arch.setInputFiles(f); await boton(p, "Cargar respaldo").click(); await p.locator(".inicio h1").waitFor(); assert.equal(await libre(p), "$5,200.50"); await b.close();
});
test("día de pago: se confirma, llena el periodo nuevo y no se duplica", async () => {
  const { b, p } = await abreHoy({ dia: "2027-01-25" }); await alta(p, { deb: "1000", efe: "0", sueldo: "8000" }); assert.equal(await libre(p), "$1,000"); assert.match(await p.locator(".barra-alta").innerText(), /15 ene al 28 ene/); // el 31 cae domingo: pagan el viernes 29
  await boton(p, "Ya me cayó").click(); await boton(p, "Llenar el vitrolero").click(); await p.locator("dialog").waitFor({ state: "detached" }); assert.equal(await libre(p), "$9,000"); assert.match(await p.locator(".barra-alta").innerText(), /25 ene al 14 feb/); assert.equal(await boton(p, "Ya me cayó").count(), 0);
  await p.waitForTimeout(400); await p.reload(); assert.equal(await libre(p), "$9,000"); assert.equal(await boton(p, "Ya me cayó").count(), 0);
  await p.getByRole("button", { name: /Sueldo/ }).click(); await boton(p, "Borrar").click(); await p.locator("dialog").waitFor({ state: "detached" }); assert.equal(await libre(p), "$1,000"); assert.equal(await boton(p, "Ya me cayó").count(), 1); assert.deepEqual(p.errores, []); await b.close();
});
test("metas y deudas: apartar, abonar de a poco, probar un plan", async () => {
  const { b, p } = await abreHoy(); await alta(p, { efe: "0" }); await tab(p, "Metas"); await boton(p, "Crear mi primera meta").click(); await p.getByLabel("¿Para qué es?").fill("Bici"); await p.getByLabel("¿Cuánto necesitas?").fill("1000"); await boton(p, "Guardar meta").click(); await boton(p, "Apartar dinero").click(); await teclea(p, "250.50"); await boton(p, "Apartar").click();
  await p.locator("dialog").waitFor({ state: "detached" }); assert.match(await p.locator(".ficha .fuerte").innerText(), /\$250\.50/); await boton(p, "Apartar dinero").click(); await teclea(p, "900"); await boton(p, "Apartar").click(); await p.getByText("A esta meta le faltan $749.50").waitFor(); await boton(p, "Cerrar").click(); await p.locator("dialog").waitFor({ state: "detached" });
  await tab(p, "Deudas"); await boton(p, "Agregar una deuda").click(); await p.getByLabel("¿De qué es o a quién?").fill("Prueba"); await p.getByLabel("¿Cuánto falta por pagar?").fill("2000"); await boton(p, "Guardar").click(); await p.locator("dialog").waitFor({ state: "detached" }); await boton(p, "Abonar").click(); await teclea(p, "500"); await p.locator("dialog").getByRole("button", { name: "Abonar" }).click(); await p.locator("dialog").waitFor({ state: "detached" });
  assert.match(await p.locator(".ficha .fuerte").innerText(), /\$1,500/); await boton(p, "Probar un plan").click(); await p.getByLabel("Puedo abonar cada quincena").first().fill("500"); await p.getByText("enero de 2027").first().waitFor({ timeout: 1500 }).catch(() => {}); assert.match(await p.locator(".resultado").innerText(), /febrero de 2027/); await boton(p, "Usar este plan").click(); await p.locator("dialog").waitFor({ state: "detached" });
  await tab(p, "Inicio"); assert.equal(await libre(p), "$4,249.50"); assert.deepEqual(p.errores, []); await b.close(); // 5000 − 250.50 − 500; el abono ya cubrió el plan
});
test("abre sin internet después de la primera visita", async () => {
  const { b, ctx, p } = await abreHoy(); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller); await ctx.setOffline(true); await p.reload(); await boton(p, "Empezar con lo mío").waitFor(); await alta(p); assert.equal(await libre(p), "$5,300.50"); await b.close();
});
test("accesible y sin desbordes en 320, 375 y 430 de ancho, claro y oscuro", async () => {
  const axe = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8"), mal = [];
  for (const [ancho, alto, oscuro] of [[320, 568, false], [375, 667, true], [430, 932, false]]) {
    const { b, p } = await abreHoy({ ancho, alto, oscuro, escala: 1 }); await p.evaluate(axe);
    const ve = async (n) => { const r = await p.evaluate(async () => ({ sobra: document.documentElement.scrollWidth - innerWidth, v: (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map((v) => v.id + ": " + v.nodes.slice(0, 2).map((x) => x.html.slice(0, 110) + " " + (x.any[0]?.message || "")).join(" | ")) })); if (r.sobra > 0) mal.push(`${ancho} ${n}: se desborda ${r.sobra}`); r.v.forEach((x) => mal.push(`${ancho} ${n}: ${x}`)); };
    await ve("inicio"); await boton(p, "Empezar con lo mío").click(); await ve("paso 1"); await boton(p, "Regresar").click(); await boton(p, "Ver un ejemplo primero").click(); await ve("portada");
    for (const t of ["Gastos", "Metas", "Deudas"]) { await tab(p, t); await ve(t); } await boton(p, "Probar un plan").click(); await ve("plan"); await boton(p, "Cerrar").click(); await p.locator("dialog").waitFor({ state: "detached" }); await tab(p, "Inicio");
    await boton(p, "Anotar").click(); await ve("anotar"); const v = await p.evaluate(() => { const g = document.querySelector(".pie-fijo .boton").getBoundingClientRect(), d = document.querySelector(".detalles").getBoundingClientRect(), t = document.querySelector(".teclado").getBoundingClientRect(); return { fuera: g.bottom > innerHeight, tapa: Math.round(d.bottom - t.top) }; }); if (v.fuera || (v.tapa > 2 && ancho > 320)) mal.push(`${ancho} anotar: ${JSON.stringify(v)}`);
    await boton(p, "Cerrar").click(); await p.locator("dialog").waitFor({ state: "detached" }); await boton(p, "Ajustes").click(); await ve("ajustes"); await boton(p, "Cerrar").click(); await p.locator("dialog").waitFor({ state: "detached" }); await boton(p, "Pagos fijos").click(); await ve("fijos"); await boton(p, "Agregar pago fijo").click(); await ve("fijo"); await b.close();
  }
  assert.deepEqual(mal, []);
});
});
