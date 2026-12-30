import { render } from "preact"; import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { usar, iniciar, alAvisar, deshacer, acc, hoy, aviso } from "./lib/tienda.js";
import * as tienda from "./lib/tienda.js";
import { Inicio } from "./ui/inicio.jsx"; import { Gastos } from "./ui/gastos.jsx"; import { Metas } from "./ui/metas.jsx"; import { Deudas } from "./ui/deudas.jsx";
import { Ajustes, Restaurar, activaInclinar } from "./ui/ajustes.jsx"; import { Bienvenida } from "./ui/bienvenida.jsx"; import { HOJAS } from "./ui/hojas.jsx";
import { pintaTema, pide, reserva } from "./ui/lienzo.jsx"; import { House, ChartNoAxesColumn, GlassWater, Snowflake, Plus } from "./ui/iconos.jsx";
import { entre } from "./lib/fechas.js"; import { enClaude } from "./lib/disco.js";

const TODAS = { ...HOJAS, ajustes: Ajustes, restaurar: Restaurar }, TABS = [["inicio", "Inicio", House], ["gastos", "Gastos", ChartNoAxesColumn], null, ["metas", "Metas", GlassWater], ["deudas", "Deudas", Snowflake]];
function Avisos() {
  const [a, setA] = useState(null), r = useRef(); useEffect(() => alAvisar((x) => { setA({ ...x, n: Math.random() }); clearTimeout(r.current); r.current = setTimeout(() => setA(null), x.malo ? 9000 : 6000); }), []);
  return <div class="avisos" role="status">{a && <div class={"aviso" + (a.malo ? " malo" : "")} key={a.n}><span>{a.texto}</span>{a.deshacer && <button onClick={() => { setA(null); deshacer(); }}>Deshacer</button>}</div>}</div>;
}
function App() {
  const e = usar(), [tab, setTab] = useState("inicio"), [hojas, setH] = useState([]), [meta, setMeta] = useState(null), [deuda, setDeuda] = useState(null), n = useRef(0), [, dia] = useState(hoy());
  const abre = (que, d = {}) => setH((l) => [...l, { que, d, k: ++n.current }]), cierra = (k) => setH((l) => l.filter((x) => x.k !== k));
  const va = (t) => { setTab(t); scrollTo(0, 0); };
  useLayoutEffect(() => { const t = e.ajustes.tema, r = document.documentElement; t === "auto" ? delete r.dataset.tema : (r.dataset.tema = t); const c = getComputedStyle(r).getPropertyValue("--pared").trim(); document.querySelectorAll("meta[name=theme-color]").forEach((m) => { m.content = c; }); pintaTema(); }, [e.ajustes.tema]);
  useEffect(() => { const m = matchMedia("(prefers-color-scheme: dark)"), f = () => pintaTema(); m.addEventListener("change", f); const v = () => { if (!document.hidden) dia(hoy()); }; document.addEventListener("visibilitychange", v); const t = setInterval(() => dia(hoy()), 60000); if (tienda.E.ajustes.inclinar && !enClaude()) activaInclinar(false); return () => { m.removeEventListener("change", f); document.removeEventListener("visibilitychange", v); clearInterval(t); }; }, []);
  useLayoutEffect(() => { scrollTo(0, 0); }, [e.listo, e.ejemplo]);
  // Tras apartar o abonar: se va a la pantalla que lo muestra y ahí corre la animación
  const alMeta = (id, avance) => { reserva("vasos", id); setMeta(id); va("metas"); setTimeout(() => pide("aporta", { id, avance }), 60); }, alDeuda = (id, avance) => { reserva("hielo", id); setDeuda(id); va("deudas"); setTimeout(() => pide("abona", { id, avance }), 60); };
  const alAnotar = (que, x) => { reserva("vitrolero"); va("inicio"); setTimeout(() => pide(que, x), 60); };
  const extra = { anotar: { alAnotar }, cobro: { alAnotar }, meta: { alGuardar: setMeta }, apartar: { alMeta }, deuda: { alGuardar: setDeuda }, abonar: { alDeuda } };
  const pinta = hojas.map((h) => { const C = TODAS[h.que]; return <C key={h.k} d={h.d} cerrar={() => cierra(h.k)} abre={abre} {...extra[h.que]} />; });
  if (!e.listo) return <><Bienvenida abre={abre} />{pinta}<Avisos /></>;
  const viejo = !e.ejemplo && e.movimientos.length > 15 && (!e.respaldo || entre(e.respaldo, hoy()) > 21);
  return <>{e.ejemplo && <div class="ejemplo"><p><b>Datos de ejemplo.</b> Nada de esto es tuyo.</p><button onClick={() => { acc.salirEjemplo(); setTab("inicio"); }}>Borrar y empezar</button></div>}
    {viejo && tab === "inicio" && <div class="ejemplo respalda"><p>Guarda un respaldo para no perder tus números.</p><button onClick={() => abre("ajustes")}>Guardar</button></div>}
    {tab === "inicio" ? <Inicio abre={abre} va={va} /> : tab === "gastos" ? <Gastos abre={abre} /> : tab === "metas" ? <Metas abre={abre} foco={meta} setFoco={setMeta} /> : <Deudas abre={abre} foco={deuda} setFoco={setDeuda} />}
    <nav class="tabs" aria-label="Secciones">{TABS.map((t) => (t ? <button key={t[0]} aria-current={tab === t[0] ? "page" : undefined} onClick={() => va(t[0])}>{(() => { const I = t[2]; return <I size={23} strokeWidth={tab === t[0] ? 2.3 : 1.8} aria-hidden="true" />; })()}<span>{t[1]}</span></button> : <button key="mas" class="mas" aria-label="Anotar" onClick={() => abre("anotar")}><Plus size={30} strokeWidth={2.4} aria-hidden="true" /></button>))}</nav>{pinta}<Avisos /></>;
}
iniciar().finally(() => { const raiz = document.getElementById("app"); raiz.replaceChildren(); render(<App />, raiz); document.documentElement.classList.add("lista"); });
if ("serviceWorker" in navigator && document.querySelector("link[rel=manifest]") && !window.claude) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
