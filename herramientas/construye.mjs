// Arma docs/ (la app instalable) y dist-pagina/index.html (todo en un archivo, para la vista privada de prueba).
import { build } from "esbuild"; import { cp, mkdir, readFile, writeFile, rm, readdir } from "node:fs/promises"; import { createHash } from "node:crypto"; import path from "node:path"; import { fileURLToPath } from "node:url";
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const base = { bundle: true, minify: true, target: ["safari16.4", "chrome111"], jsx: "automatic", jsxImportSource: "preact", legalComments: "none", define: { "process.env.NODE_ENV": '"production"' } };
await rm("docs", { recursive: true, force: true }); await rm("dist-pagina", { recursive: true, force: true }); await cp("publico", "docs", { recursive: true });
await build({ ...base, entryPoints: { app: "src/app.jsx" }, outdir: "docs", format: "esm", splitting: true, chunkNames: "[name]-[hash]" });
await build({ ...base, entryPoints: { app: "src/estilo.css" }, outdir: "docs", loader: { ".woff2": "file" }, assetNames: "letras/[name]" });
const lista = async (d) => (await Promise.all((await readdir(d, { withFileTypes: true })).map((f) => (f.isDirectory() ? lista(`${d}/${f.name}`) : [`${d}/${f.name}`.slice(5)])))).flat();
const archivos = (await lista("docs")).filter((f) => !/\.map$|^\./.test(f)).sort(), h = createHash("sha256"); for (const f of archivos) h.update(f).update(await readFile("docs/" + f)); const v = h.digest("hex").slice(0, 10);
const sw = (await readFile("src/sw.js", "utf8")).replace("__VERSION__", v).replace("__ARCHIVOS__", JSON.stringify(["./", ...archivos])); await writeFile("docs/sw.js", sw); await writeFile("docs/.nojekyll", "");
const js = (await build({ ...base, entryPoints: ["src/app.jsx"], format: "iife", write: false })).outputFiles[0].text.replace(/<\/script/gi, "<\\/script"), css = (await build({ ...base, entryPoints: ["src/estilo.css"], write: false, loader: { ".woff2": "dataurl" } })).outputFiles[0].text;
let html = await readFile("publico/index.html", "utf8");
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "").replace(/<link rel="(manifest|apple-touch-icon|icon|stylesheet)"[^>]*>\n/g, "").replace("<title>Alcanza</title>", '<title>Alcanza</title>\n<meta name="claude:search" content="App de finanzas personales para el teléfono, en español. Muestra cuánto queda para gastar en la quincena con un vitrolero de agua de jamaica en 3D que sube y baja. Anota gastos e ingresos, pagos fijos, metas de ahorro que llenan vasos y deudas que se derriten como hielo. Pared verde menta y acentos rojo jamaica.">')
  .replace("</head>", () => `<style>${css}</style>\n</head>`).replace(/<script type="module" src="app\.js"><\/script>/, () => `<script>${js}</script>`);
await mkdir("dist-pagina"); await writeFile("dist-pagina/index.html", html);
console.log("docs", v, archivos.length, "archivos;", "página", Math.round(html.length / 1024), "KB");
