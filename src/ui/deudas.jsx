import { useMemo } from "preact/hooks";
import { usar, hoy } from "../lib/tienda.js";
import { saldoDeuda, avanceDeuda, simular, esDeuda, periodo } from "../lib/cuentas.js";
import { anterior, nombrePeriodo, FRECUENCIAS } from "../lib/periodos.js";
import { mesAnio, relativa } from "../lib/fechas.js";
import { suma, cerrado } from "../lib/dinero.js";
import { Lienzo } from "./lienzo.jsx";
import { Dinero, Barra } from "./piezas.jsx";
import { Carrusel } from "./metas.jsx";
import { Plus, Pencil } from "./iconos.jsx";

// Lo que de verdad ha abonado por periodo, en los últimos tres completos que tengan algún abono libre.
export function pasoReal(e, h) {
  let p = periodo(e, h); const l = []; for (let i = 0; i < 6 && l.length < 3; i++) { p = anterior(e.ajustes.pago, p, e.recibidos); if (p.fin <= e.creado) break; const s = suma(e.movimientos.filter((m) => esDeuda(m) && !m.origen.clave && m.fecha >= p.inicio && m.fecha < p.fin), (m) => m.monto); l.push(s); }
  while (l.length && !l.at(-1)) l.pop(); // no promedia el tiempo de antes de su primer abono
  return l.some(Boolean) ? cerrado(Math.floor(suma(l) / l.length)) : 0;
}
export function Deudas({ abre, foco, setFoco }) {
  const e = usar(), h = hoy(), l = e.deudas, i = Math.max(0, l.findIndex((d) => d.id === foco)), d = l[i], va = (k) => l[k] && setFoco(l[k].id), mx = Math.max(1, ...l.map((x) => x.inicial)), cada = nombrePeriodo(e.ajustes.pago);
  const lista = l.length ? l.map((x) => ({ id: x.id, avance: avanceDeuda(e, x), tam: .62 + .38 * Math.cbrt(x.inicial / mx) })) : [{ id: "nada", avance: 1, tam: 1 }];
  const debe = suma(l, (x) => saldoDeuda(e, x)), s = d && saldoDeuda(e, d), hist = d ? e.movimientos.filter((m) => esDeuda(m, d.id)).slice(-6).reverse() : [];
  const plan = useMemo(() => (debe && e.plan.activo ? simular(e, h, e.plan) : null), [e, h]), paso = useMemo(() => (debe && !e.plan.activo ? pasoReal(e, h) : 0), [e, h]), aPaso = useMemo(() => (debe && !e.plan.activo && (paso || l.some((x) => x.modo === "fija")) ? simular(e, h, { extra: paso }) : null), [e, h, paso]);
  return <main class="pantalla"><section class="portada baja"><header class="barra-alta"><h1>Deudas</h1>{l.length > 0 && <button class="redondo" aria-label="Agregar deuda" onClick={() => abre("deuda", {})}><Plus size={22} aria-hidden="true" /></button>}</header>
    {l.length > 0 && <p class="bajada">{debe ? <>En total faltan <b><Dinero c={debe} /></b></> : "Ya no debes nada. Todo el hielo se derritió."}</p>}
    <Lienzo acto="hielo" clase="mesa3d" datos={{ lista, sel: d?.id }} alDeslizar={(k) => va(i + k)} /></section>
    <div class="mesa">{!d ? <div class="vacio grande"><h2>Aquí se derriten las deudas</h2><p>Cada una es un bloque de hielo con una flor adentro. Con cada abono se hace más chico, y al terminar la flor queda libre.</p><button class="boton" onClick={() => abre("deuda", {})}>Agregar una deuda</button></div> : <>
      <Carrusel n={l.length} i={i} va={va} que="Deuda" />
      <section class="ficha"><header class="tit"><h2>{d.nombre}</h2><button class="redondo" aria-label={`Editar ${d.nombre}`} onClick={() => abre("deuda", d)}><Pencil size={19} aria-hidden="true" /></button></header>
        {s ? <><p class="fuerte"><Dinero c={s} /> <span>por pagar</span></p><Barra v={avanceDeuda(e, d)} tope={1} clase="deuda" /><p class="nota">{avanceDeuda(e, d) > 0 ? `Ya pagaste ${Math.max(1, Math.floor(avanceDeuda(e, d) * 100))} de cada 100 pesos.` : "Cualquier abono cuenta, aunque sea chico."}{d.modo === "fija" && d.pago ? <> Pago de <Dinero c={d.pago} />, {FRECUENCIAS[d.frecuencia].toLowerCase()}.</> : null}</p>
          <div class="botones"><button class="boton" onClick={() => abre("abonar", { id: d.id })}>Abonar</button><button class="boton suave" onClick={() => abre("saldo", d)}>Corregir saldo</button></div></> : <p class="fuerte">Pagada. La flor quedó libre.</p>}
      </section>
      {debe > 0 && <section class="plan">{plan ? <><header class="tit"><h2>Tu plan</h2><button class="liga" onClick={() => abre("plan")}>Cambiar</button></header>{plan.fin ? <><p class="fuerte">Terminas en {mesAnio(plan.fin)}</p><Bajada serie={plan.serie} /><p class="nota"><Dinero c={e.plan.extra} /> de abono cada {cada}{plan.interes ? <>, con unos <Dinero c={cerrado(plan.interes)} /> de intereses en el camino</> : null}. Ahora va primero <b>{l.find((x) => x.id === plan.primera)?.nombre}</b>.</p></> : <p class="nota">Con este abono la deuda no termina de bajar. Prueba con una cantidad mayor.</p>}</>
        : <><h2>Cuando quieras, arma un plan</h2><p class="nota">{aPaso?.fin && paso ? <>Has abonado cerca de <Dinero c={paso} /> por {cada}. A ese paso terminarías en {mesAnio(aPaso.fin)}.</> : aPaso?.fin ? <>Con tus pagos fijos terminarías en {mesAnio(aPaso.fin)}.</> : `Elige cuánto puedes abonar cada ${cada} y mira en qué fecha terminas. Mientras tanto, abona lo que puedas.`}</p><button class="boton suave" onClick={() => abre("plan")}>Probar un plan</button></>}</section>}
      {hist.length > 0 && <section><h2>Tus abonos</h2><ul class="simple">{hist.map((m) => <li key={m.id}><button onClick={() => abre("movimiento", { id: m.id })}><span>{relativa(m.fecha, h)}</span><Dinero c={m.monto} /></button></li>)}</ul></section>}</>}</div></main>;
}
export function Bajada({ serie }) { // cómo baja lo que se debe
  const n = serie.length - 1, mx = serie[0] || 1, X = (i) => 2 + (i / Math.max(1, n)) * 316, Y = (v) => 6 + (1 - v / Math.max(mx, ...serie)) * 78, pts = serie.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`);
  return <svg class="bajada-g" viewBox="0 0 320 90" role="img" aria-label="Gráfica de cómo baja lo que debes hasta llegar a cero"><path d={`M${pts.join("L")}L${X(n)} 84L2 84Z`} class="area" /><path d={`M${pts.join("L")}`} class="linea" /><circle cx={X(n)} cy={Y(0)} r="4.5" class="punto" /></svg>;
}
