// Fotos de la escena 3D para revisarla: node herramientas/taller.mjs
import { build } from "esbuild"; import { abre } from "./navegador.mjs"; import { mkdir } from "node:fs/promises";
await mkdir("/tmp/fotos", { recursive: true });
const r = await build({ stdin: { contents: `import {Escena} from "./src/tres/escena.js"; window.Escena=Escena;`, resolveDir: process.cwd() }, bundle: true, write: false, format: "iife" });
const { b, p } = await abre({ ancho: 390, alto: 420 }); const osc = process.argv.includes("oscuro");
await p.setContent(`<meta name=viewport content="width=device-width"><style>body{margin:0;background:linear-gradient(${osc ? "#0f3a35 78%,#0b201e 78%" : "#a9dfcf 78%,#fbfdfb 78%"});height:420px}canvas{width:390px;height:420px;display:block}</style><canvas></canvas>`); await p.addScriptTag({ content: r.outputFiles[0].text });
const err = await p.evaluate((osc) => { const e = (window.e = new Escena(document.querySelector("canvas"))); osc ? e.tema("#0f3a35", "#0b201e", .45) : e.tema("#a9dfcf", "#fbfdfb"); e.pon("vitrolero", { nivel: .66, ritmo: .5 }, .35); e.medida(390, 420); return e.r.info.programs?.map((x) => x.diagnostics?.fragmentShader?.log).filter(Boolean); }, osc);
if (err?.length) console.log(err); const foto = (n) => p.screenshot({ path: `/tmp/fotos/${osc ? "o-" : ""}${n}.png` });
await p.waitForTimeout(4500); await foto("v1"); p.evaluate(() => { e.hace("gasto", { nivel: .5, parte: .3 }); }); 
const hasta = async (f, n) => { await p.waitForFunction(f, null, { timeout: 60000 }); await foto(n); };
await hasta(() => e.actos.vitrolero.vaso.nivel > .4, "v2"); await p.waitForFunction(() => !e.actos.vitrolero.ocupada, null, { timeout: 60000 }); p.evaluate(() => { e.hace("ingreso", { nivel: .95 }); }); await hasta(() => e.actos.vitrolero.v.nivel > .75, "v3");
await p.waitForFunction(() => !e.actos.vitrolero.ocupada, null, { timeout: 60000 });
await p.evaluate(() => e.pon("vasos", { sel: "a", lista: [{ id: "a", avance: .45, color: "#f2b01e" }, { id: "b", avance: 1, color: "#9cc13c" }, { id: "c", avance: .2, color: "#ef5a5a" }] })); await p.waitForTimeout(5000); await foto("m1");
await p.evaluate(() => e.pon("vasos", { sel: "b", lista: [{ id: "a", avance: .45, color: "#f2b01e" }, { id: "b", avance: 1, color: "#9cc13c" }, { id: "c", avance: .2, color: "#ef5a5a" }] })); await p.waitForTimeout(3500); await foto("m2");
await p.evaluate(() => e.pon("hielo", { sel: "a", lista: [{ id: "a", avance: .2, tam: 1 }, { id: "b", avance: .6, tam: .8 }, { id: "c", avance: 1, tam: .8 }] })); await p.waitForTimeout(3500); await foto("h1");
p.evaluate(() => { e.hace("abona", { id: "a", avance: .55 }); }); await hasta(() => e.actos.hielo.gotas.v.length > 3, "h2"); await p.waitForFunction(() => !e.an.length, null, { timeout: 60000 }); await p.evaluate(() => e.pon("hielo", { sel: "c", lista: [{ id: "a", avance: .55, tam: 1 }, { id: "b", avance: .6, tam: .8 }, { id: "c", avance: 1, tam: .8 }] })); await p.waitForTimeout(3500); await foto("h3");
await b.close();
