import chromium from "@sparticuz/chromium"; import { chromium as pw } from "playwright-core";
export async function abre({ ancho = 390, alto = 844, escala = 2, quieto = false, oscuro = false, sin3d = false, url } = {}) {
  const b = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ["--no-sandbox", ...(sin3d ? ["--disable-gpu", "--disable-3d-apis"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])] });
  const ctx = await b.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: escala, hasTouch: true, isMobile: true, locale: "es-MX", timezoneId: "America/Mexico_City", reducedMotion: quieto ? "reduce" : "no-preference", colorScheme: oscuro ? "dark" : "light", acceptDownloads: true });
  const p = await ctx.newPage(); p.errores = []; p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GPU stall|swiftshader|WebGL/i.test(m.text())) { p.errores.push(m.text()); console.log("[consola]", m.text().slice(0, 1500)); } }); p.on("pageerror", (e) => { p.errores.push(String(e)); console.log("[error]", e.stack?.slice(0, 900)); });
  if (url) await p.goto(url); return { b, ctx, p };
}
