import { useEffect, useRef, useState } from "preact/hooks";
import { aCentavos, pesos, MAX } from "../lib/dinero.js";
import { Delete, X, ChevronRight } from "./iconos.jsx";
import { usar } from "../lib/tienda.js";
import { CAT_ESPECIAL } from "../lib/modelo.js";

export const catDe = (e, id) => e.categorias.find((c) => c.id === id) || CAT_ESPECIAL[id] || { id, nombre: "Sin categoría", icono: "etiqueta" };
export const Dinero = ({ c, ...x }) => { const e = usar(); return e.ajustes.oculto ? <span aria-label="Cantidad oculta">$•••</span> : <span class="num">{pesos(c, x)}</span>; };

// Hoja que sube desde abajo. <dialog> nativo: el foco, Escape y el fondo inerte los pone el navegador.
export function Hoja({ titulo, cerrar, children, clase = "", accion }) {
  const d = useRef(), va = useRef(false), y = useRef(null);
  const fuera = () => { if (va.current) return; va.current = true; const el = d.current; el.classList.add("sale"); const fin = () => { el.close(); cerrar(); }; const a = el.getAnimations(); a.length ? Promise.allSettled(a.map((q) => q.finished)).then(fin) : fin(); };
  useEffect(() => { const el = d.current; el.showModal(); el.cerrarHoja = fuera; return () => el.open && el.close(); }, []);
  const mueve = (e) => { if (y.current == null) return; const k = Math.max(0, e.clientY - y.current); d.current.style.translate = `0 ${k}px`; };
  const suelta = (e) => { if (y.current == null) return; const k = e.clientY - y.current; y.current = null; if (k > 110) fuera(); else d.current.style.translate = ""; };
  let dentro = true;
  return <dialog ref={d} class={"hoja " + clase} aria-label={titulo} onCancel={(e) => { e.preventDefault(); fuera(); }} onPointerDown={(e) => { dentro = e.target !== d.current; }} onClick={(e) => { if (!dentro && e.target === d.current) fuera(); }}>
    <div class="hoja-in"><header class="hoja-top" onPointerDown={(e) => { if (e.target.closest("button")) return; y.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={suelta}>
      <i class="asa" /><h2>{titulo}</h2>{accion}<button type="button" class="redondo" aria-label="Cerrar" onClick={fuera}><X size={20} aria-hidden="true" /></button></header>
      <div class="hoja-cuerpo">{typeof children === "function" ? children(fuera) : children}</div></div></dialog>;
}

// Número grande que gira dígito por dígito, como marcador de báscula.
export function Rueda({ c, oculto }) {
  if (oculto) return <span class="rueda" aria-label="Cantidad oculta">$•••</span>;
  const s = pesos(c); let k = s.replace(/\D/g, "").length;
  return <span class="rueda" role="text" aria-label={s}><span aria-hidden="true">{[...s].map((x) => (/\d/.test(x) ? <span class="dig" key={"d" + --k}><span style={{ transform: `translateY(${-Number(x) * 10}%)` }}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <i>{n}</i>)}</span></span> : <span class="sig" key={"s" + k + x}>{x}</span>))}</span></span>;
}

export function tecla(t, k) { // devuelve el texto nuevo del monto
  if (k === "borra") return t.slice(0, -1);
  if (k === ".") return t.includes(".") ? t : (t || "0") + ".";
  const n = t === "0" ? k : t + k; if (/\.\d{3,}$/.test(n)) return t; const c = aCentavos(n); return c == null || c > MAX ? t : n;
}
export function Teclado({ alTocar }) {
  const T = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "borra"];
  useEffect(() => { const f = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key === "Backspace" ? "borra" : e.key === "," ? "." : e.key; if (T.includes(k)) { e.preventDefault(); alTocar(k); } }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); });
  return <div class="teclado">{T.map((k) => <button type="button" key={k} aria-label={k === "borra" ? "Borrar" : k === "." ? "Punto" : k} onClick={() => alTocar(k)}>{k === "borra" ? <Delete size={24} aria-hidden="true" /> : k}</button>)}</div>;
}
export const enMonto = (t) => { if (!t) return "0"; const [a, b] = t.split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b != null ? "." + b : ""); };

// Campo de dinero para formularios largos
export function CampoMonto({ id, etiqueta, valor, pon, ayuda, error, falta = "0" }) {
  const [t, setT] = useState(valor ? enMonto(pesos(valor).replace(/[$,]/g, "")) : "");
  useEffect(() => { if (aCentavos(t) !== valor && !(t === "" && !valor)) setT(valor ? enMonto(pesos(valor).replace(/[$,]/g, "")) : ""); }, [valor]);
  return <div class="campo"><label for={id}>{etiqueta}</label><div class={"con-signo" + (error ? " mal" : "")}><span aria-hidden="true">$</span><input id={id} inputMode="decimal" autocomplete="off" placeholder={falta} value={t} aria-invalid={!!error} aria-describedby={error || ayuda ? id + "-a" : undefined}
    onInput={(e) => { const l = e.target.value.replace(/[^\d.]/g, ""), c = aCentavos(l); if (l && c == null) { e.target.value = t; return; } const v = enMonto(l.replace(/(\.\d\d)\d+/, "$1")) ; setT(l ? v : ""); e.target.value = l ? v : ""; pon(c || 0); }} /></div>{(error || ayuda) && <p id={id + "-a"} class={error ? "error" : "ayuda"}>{error || ayuda}</p>}</div>;
}
export const Campo = ({ id, etiqueta, ayuda, error, ...x }) => <div class="campo"><label for={id}>{etiqueta}</label><input id={id} autocomplete="off" aria-invalid={!!error} aria-describedby={error || ayuda ? id + "-a" : undefined} {...x} />{(error || ayuda) && <p id={id + "-a"} class={error ? "error" : "ayuda"}>{error || ayuda}</p>}</div>;
export const Elige = ({ id, etiqueta, valor, pon, opciones, ayuda }) => <div class="campo"><label for={id}>{etiqueta}</label><select id={id} value={valor} onChange={(e) => pon(e.target.value)}>{opciones.map(([v, n]) => <option value={v} selected={String(v) === String(valor)}>{n}</option>)}</select>{ayuda && <p class="ayuda">{ayuda}</p>}</div>;
export const Partes = ({ nombre, valor, pon, opciones }) => <div class="partes" role="group" aria-label={nombre}>{opciones.map(([v, n]) => <button type="button" aria-pressed={v === valor} onClick={() => pon(v)}>{n}</button>)}</div>;
export const Interruptor = ({ id, etiqueta, ayuda, valor, pon }) => <div class="interruptor"><label for={id}>{etiqueta}{ayuda && <small>{ayuda}</small>}</label><input id={id} type="checkbox" role="switch" checked={valor} onChange={(e) => pon(e.target.checked)} /></div>;
export const Fila = ({ icono, titulo, sub, der, sub2, alTocar, clase = "", etiqueta }) => { const C = alTocar ? "button" : "div"; return <C class={"fila " + clase} type={alTocar ? "button" : undefined} onClick={alTocar} aria-label={etiqueta}><span class="fila-ic">{icono}</span><span class="fila-t"><b>{titulo}</b>{sub && <small>{sub}</small>}</span><span class="fila-d">{der}{sub2 && <small>{sub2}</small>}</span>{alTocar && !der && <ChevronRight size={18} aria-hidden="true" />}</C>; };
export const Barra = ({ v, tope, clase = "" }) => <div class={"barra " + clase}><i style={{ width: `${Math.min(100, Math.max(0, tope ? (v / tope) * 100 : 0))}%` }} /></div>;
