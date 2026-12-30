// Une la escena 3D con las pantallas. Hay un solo lienzo que se muda de pantalla. Sin WebGL se dibuja la misma idea en plano.
import { useEffect, useRef, useState } from "preact/hooks";
let lienzo, escena = null, falla = false, carga = null; const oyen = new Set();
export const estado3D = () => (falla ? "plano" : escena ? "listo" : "cargando");
export const pide = (que, x) => (escena ? escena.hace(que, x) : Promise.resolve());
export const reserva = (acto, id) => escena?.reserva(acto, id);
export const inclina = (x, z) => escena?.inclina(x, z);
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
function trae() {
  return (carga ||= import("../tres/escena.js").then(({ Escena }) => {
    lienzo = document.createElement("canvas"); lienzo.setAttribute("aria-hidden", "true");
    escena = new Escena(lienzo, { quieto: quieto.matches }); quieto.addEventListener("change", () => { escena.quieto = quieto.matches; });
    lienzo.addEventListener("webglcontextlost", (e) => { e.preventDefault(); escena.pausa(true); }); lienzo.addEventListener("webglcontextrestored", () => escena.pausa(false));
    document.addEventListener("visibilitychange", () => escena.pausa(document.hidden)); window.__escena = escena;
  }).catch((e) => { console.info("Sin 3D en este navegador:", e?.message); falla = true; }).finally(() => oyen.forEach((f) => f())));
}
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function pintaTema() { if (escena) escena.tema(css("--pared"), css("--mesa"), Number(css("--luz")) || 1); }

export function Lienzo({ acto, datos, lado = 0, alDeslizar, alMedir, children, clase = "" }) {
  const caja = useRef(), [, f] = useState(0), mide = useRef(alMedir); mide.current = alMedir;
  useEffect(() => { const g = () => f((n) => n + 1); oyen.add(g); trae(); return () => oyen.delete(g); }, []);
  useEffect(() => { if (escena && !falla) { pintaTema(); escena.pon(acto, datos, lado); escena.alDeslizar = alDeslizar; } });
  useEffect(() => {
    if (!escena || falla) return; caja.current.prepend(lienzo);
    const m = () => { const r = caja.current?.getBoundingClientRect(); if (r?.width) { escena.medida(r.width, r.height); mide.current?.(escena); } };
    const o = new ResizeObserver(m); o.observe(caja.current); m(); return () => { o.disconnect(); };
  }, [!!escena, falla]);
  return <div class={"lienzo " + clase} ref={caja}>{falla && <Plano acto={acto} datos={datos} lado={lado} />}{children}</div>;
}

const VIT = "M28 8 H92 L88 24 Q86 34 98 44 Q112 58 112 82 V112 Q112 140 104 156 H16 Q8 140 8 112 V82 Q8 58 22 44 Q34 34 32 24 Z";
function Plano({ acto, datos, lado }) {
  if (acto === "vitrolero") { const y = 154 - datos.nivel * 116, m = 154 - (datos.ritmo ?? 0) * 116; return (
    <svg class="plano" viewBox="0 0 120 206" style={{ left: `${50 + lado * 50}%` }} aria-hidden="true">
      <defs><clipPath id="vit"><path d={VIT} /></clipPath></defs><path d="M20 160 H100 L92 172 Q84 180 92 190 L98 200 H22 L28 190 Q36 180 28 172 Z" fill="#a8622c" />
      <g clip-path="url(#vit)"><g class="agua" style={{ transform: `translateY(${y}px)` }}><path class="ola" d="M-60 4 Q-45 -2 -30 4 T0 4 T30 4 T60 4 T90 4 T120 4 T150 4 T180 4 V200 H-60 Z" fill="#b8123f" /></g></g>
      <path d={VIT} fill="#fff" fill-opacity=".16" stroke="#fff" stroke-width="2.4" />{datos.ritmo != null && <path d={`M6 ${m} H114`} stroke="#fff" stroke-width="2" />}<path d="M34 54 Q22 66 22 92" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7" fill="none" />
      <path d="M50 134 h20 v5 h-6 v18 h-8 v-18 h-6 Z" fill="#f4f7f5" stroke="#b8c9c4" /></svg>); }
  const m = datos.lista.find((x) => x.id === datos.sel) || datos.lista[0]; if (!m) return null;
  if (acto === "vasos") { const y = 150 - m.avance * 118; return <svg class="plano uno" viewBox="0 0 120 170" aria-hidden="true"><defs><clipPath id="vas"><path d="M22 20 H98 L88 152 H32 Z" /></clipPath></defs><g clip-path="url(#vas)"><g class="agua" style={{ transform: `translateY(${y}px)` }}><path class="ola" d="M-60 4 Q-45 -2 -30 4 T0 4 T30 4 T60 4 T90 4 T120 4 T150 4 T180 4 V200 H-60 Z" fill={m.color} /></g></g><path d="M20 16 H100 L89 160 H31 Z" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-width="3" stroke-linejoin="round" /></svg>; }
  const s = Math.cbrt(Math.max(0, 1 - m.avance)); return <svg class="plano uno" viewBox="0 0 120 170" aria-hidden="true"><ellipse cx="60" cy="154" rx={30 + 22 * Math.sqrt(m.avance)} ry="7" fill="#fff" opacity=".55" />{[0, 72, 144, 216, 288].map((a) => <ellipse cx="60" cy={106 - 13} rx="9" ry="16" fill="#d3204f" transform={`rotate(${a} 60 112)`} />)}<circle cx="60" cy="112" r="5" fill="#f7c531" /><rect class="cubo" x="14" y="44" width="92" height="110" rx="16" fill="#eafaff" fill-opacity=".62" stroke="#fff" stroke-width="3" style={{ transform: `scale(${s})`, transformOrigin: "60px 154px" }} /></svg>;
}
