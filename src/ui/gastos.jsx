import { useState } from "preact/hooks";
import { usar, hoy } from "../lib/tienda.js";
import { periodo, porCategoria, porDia, hormiga } from "../lib/cuentas.js";
import { anterior, siguiente, articulo } from "../lib/periodos.js";
import { corta, larga, relativa, mas } from "../lib/fechas.js";
import { suma, pesos, cerrado } from "../lib/dinero.js";
import { Dinero, catDe, Partes, Barra } from "./piezas.jsx";
import { Icono, ChevronLeft, ChevronRight, Search, ArrowLeftRight } from "./iconos.jsx";

export function FilaMov({ m, e, abre, conFecha }) {
  const c = catDe(e, m.cat), cta = e.cuentas.find((x) => x.id === m.cuenta)?.nombre || "Cuenta borrada", tr = m.tipo === "traspaso", h = hoy();
  const sub = [m.nota && !tr ? c.nombre : null, tr ? `${cta} a ${e.cuentas.find((x) => x.id === m.destino)?.nombre || "cuenta borrada"}` : e.cuentas.length > 1 ? cta : null].filter(Boolean).join(", ");
  return <li><button class="fila" onClick={() => abre("movimiento", { id: m.id })}><span class="fila-ic">{tr ? <ArrowLeftRight size={20} aria-hidden="true" /> : <Icono de={c.icono} />}</span><span class="fila-t"><b>{tr ? "Dinero movido" : m.nota || c.nombre}</b><small>{sub}</small></span><span class={"fila-d" + (m.tipo === "ingreso" ? " entra" : "")}><Dinero c={m.tipo === "gasto" ? -m.monto : m.monto} signo={m.tipo === "ingreso"} />{conFecha && <small>{relativa(m.fecha, h)}</small>}</span></button></li>;
}

export function Gastos({ abre }) {
  const e = usar(), h = hoy(), cfg = e.ajustes.pago, act = periodo(e, h), [p, setP] = useState(act), [vista, setV] = useState("va"), [q, setQ] = useState(""), [dia, setDia] = useState(null);
  const prev = anterior(cfg, p, e.recibidos), cats = porCategoria(e, p), total = suma(cats, (c) => c.monto), antes = suma(porCategoria(e, prev), (c) => c.monto), dias = porDia(e, p), mx = Math.max(1, ...dias.map((d) => d.monto)), esHoy = p.clave === act.clave;
  const hay = e.movimientos.some((m) => m.fecha < p.inicio), hr = hormiga(e, p), oc = e.ajustes.oculto, din = (c) => (oc ? "$•••" : pesos(c));
  const datos = []; const mayor = cats[0];
  if (total && mayor) datos.push(`De cada $100 que gastaste, $${Math.round((mayor.monto / total) * 100)} fueron a ${catDe(e, mayor.cat).nombre.toLowerCase()}.`);
  if (hr.veces >= 3) datos.push(`${hr.veces} gastos de ${din(e.ajustes.hormiga)} o menos ya suman ${din(hr.monto)}.`);
  if (!esHoy && antes && total) datos.push(total <= antes ? `Gastaste ${din(antes - total)} menos que en el periodo anterior.` : `Gastaste ${din(total - antes)} más que en el periodo anterior.`);
  if (esHoy && antes) { const ph = mas(prev.inicio, p.dias - p.restan), mismo = suma(porDia(e, prev).filter((d) => d.fecha <= ph), (d) => d.monto); if (mismo) datos.push(total <= mismo ? `A estas alturas del periodo anterior llevabas ${din(mismo - total)} más gastados.` : `A estas alturas del periodo anterior llevabas ${din(total - mismo)} menos gastados.`); }
  const t = q.trim().toLowerCase(), ms = e.movimientos.filter((m) => (t ? `${m.nota} ${m.tipo === "traspaso" ? "traspaso movido" : catDe(e, m.cat).nombre} ${m.monto / 100}`.toLowerCase().includes(t) : m.fecha >= p.inicio && m.fecha < p.fin)).map((m, i) => [m, i]).sort((a, b) => (a[0].fecha < b[0].fecha ? 1 : a[0].fecha > b[0].fecha ? -1 : b[1] - a[1])).map((x) => x[0]).slice(0, 300);
  const grupos = []; for (const m of ms) { const g = grupos.at(-1); if (g?.f === m.fecha) g.l.push(m); else grupos.push({ f: m.fecha, l: [m] }); }
  const sel = dia != null ? dias[dia] : null;
  return <main class="pantalla lisa"><header class="cabeza"><h1>Gastos</h1>
    <div class="periodo"><button class="redondo" aria-label="Periodo anterior" disabled={!hay} onClick={() => { setP(prev); setDia(null); }}><ChevronLeft size={22} aria-hidden="true" /></button><p aria-live="polite">{esHoy ? articulo(cfg)[0].toUpperCase() + articulo(cfg).slice(1) : `${corta(p.inicio)} al ${corta(mas(p.fin, -1))}`}</p><button class="redondo" aria-label="Periodo siguiente" disabled={esHoy} onClick={() => { setP(siguiente(cfg, p, e.recibidos)); setDia(null); }}><ChevronRight size={22} aria-hidden="true" /></button></div></header>
    <Partes nombre="Vista" valor={vista} pon={setV} opciones={[["va", "En qué se va"], ["lista", "Movimientos"]]} />
    {vista === "va" ? <>
      <section class="resumen"><p>{sel ? <>{larga(sel.fecha)[0].toUpperCase() + larga(sel.fecha).slice(1)}<button class="liga" onClick={() => setDia(null)}>Ver total</button></> : "Gastaste"}</p><strong class="cifra"><Dinero c={sel ? sel.monto : total} /></strong>
        <div class="dias"><div class={"dias-b" + (sel ? " con" : "")} aria-hidden="true">{dias.map((d, i) => <span key={d.fecha} class={(d.fecha > h ? "futuro " : "") + (dia === i ? "sel" : "")}><i style={{ height: d.monto ? `max(4px, ${(d.monto / mx) * 100}%)` : "2px" }} /></span>)}</div>
          <input type="range" aria-label="Ver el gasto de un día" min="0" max={dias.length - 1} step="1" value={dia ?? Math.min(dias.length - 1, Math.max(0, p.dias - p.restan))} aria-valuetext={sel ? `${larga(sel.fecha)}: ${din(sel.monto)}` : "Todo el periodo"} onInput={(x) => { const k = Number(x.target.value); if (dias[k].fecha <= h) setDia(k); }} onPointerDown={(x) => { const r = x.currentTarget.getBoundingClientRect(), k = Math.min(dias.length - 1, Math.max(0, Math.floor(((x.clientX - r.left) / r.width) * dias.length))); if (dias[k].fecha <= h) setDia(k); }} /></div>
        <div class="eje"><span>{corta(p.inicio)}</span><span>{corta(mas(p.fin, -1))}</span></div></section>
      {cats.length ? <section><h2>Por categoría</h2><ul class="cats">{cats.map((c) => { const k = catDe(e, c.cat), l = e.limites[c.cat], pasa = l && c.monto > l; return <li key={c.cat}><button onClick={() => abre("categoria", { cat: c.cat, p })}><span class="fila-ic"><Icono de={k.icono} /></span><span class="cat-n"><b>{k.nombre}</b><small class={pasa ? "ojo" : ""}>{l ? (pasa ? <>Se pasó <Dinero c={c.monto - l} /> del tope</> : <>Quedan <Dinero c={l - c.monto} /> de tu tope</>) : `${c.veces} ${c.veces === 1 ? "vez" : "veces"}`}</small></span><span class="fila-d"><Dinero c={c.monto} /></span><Barra v={c.monto} tope={l || cats[0].monto} clase={pasa ? "pasada" : l ? "con-tope" : ""} /></button></li>; })}</ul><button class="liga centro" onClick={() => abre("topes")}>Poner topes por categoría</button></section>
        : <div class="vacio grande"><p>No hay gastos anotados en estas fechas.</p>{esHoy && <button class="boton" onClick={() => abre("anotar", {})}>Anotar un gasto</button>}</div>}
      {datos.length > 0 && <section class="datos"><h2>Para que lo notes</h2><ul>{datos.map((d) => <li>{d}</li>)}</ul></section>}
    </> : <>
      <div class="busca"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Buscar en todos los movimientos" placeholder="Buscar en todo" value={q} onInput={(x) => setQ(x.target.value)} /></div>
      {grupos.length ? grupos.map((g) => <section class="dia" key={g.f}><h2>{relativa(g.f, h)}<span><Dinero c={suma(g.l.filter((m) => m.tipo === "gasto" && m.cat !== "ajuste"), (m) => m.monto)} /></span></h2><ul class="filas">{g.l.map((m) => <FilaMov m={m} e={e} abre={abre} key={m.id} />)}</ul></section>) : <div class="vacio grande"><p>{t ? "Nada coincide con esa búsqueda." : "Aún no hay movimientos en estas fechas."}</p></div>}
    </>}
  </main>;
}
