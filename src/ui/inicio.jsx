import { useState } from "preact/hooks";
import { usar, hoy, acc } from "../lib/tienda.js";
import { resumen, cobroPorConfirmar } from "../lib/cuentas.js";
import { corta, relativa, mas } from "../lib/fechas.js";
import { articulo, nombrePeriodo } from "../lib/periodos.js";
import { cerrado } from "../lib/dinero.js";
import { Lienzo } from "./lienzo.jsx";
import { Dinero, Rueda, Fila, catDe } from "./piezas.jsx";
import { Icono, Eye, EyeOff, Settings, Check, ChevronRight } from "./iconos.jsx";
import { FilaMov } from "./gastos.jsx";

export function Inicio({ abre, va }) {
  const e = usar(), h = hoy(), r = resumen(e, h), p = r.p, [m, setM] = useState(null), cobro = cobroPorConfirmar(e, h), oc = e.ajustes.oculto;
  const esperado = Math.round(r.disponible * r.ritmo), dif = r.libre - esperado, falta = r.libre < 0;
  const lista = r.pend.slice(0, 4), movs = e.movimientos.filter((x) => x.fecha <= h).slice(-60).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)).slice(0, 4);
  const cada = nombrePeriodo(e.ajustes.pago);
  return <main class="pantalla inicio">
    <section class="portada">
      <header class="barra-alta"><p>{cada === "mes" ? "Mes" : cada[0].toUpperCase() + cada.slice(1)} del {corta(p.inicio)} al {corta(mas(p.fin, -1))}</p>
        <button class="redondo" aria-label={oc ? "Mostrar cantidades" : "Ocultar cantidades"} onClick={() => acc.ajustes({ oculto: !oc })}>{oc ? <EyeOff size={21} aria-hidden="true" /> : <Eye size={21} aria-hidden="true" />}</button>
        <button class="redondo" aria-label="Ajustes" onClick={() => abre("ajustes")}><Settings size={21} aria-hidden="true" /></button></header>
      <h1><span class="chico">{falta ? "Te faltan" : "Te quedan"}</span><Rueda c={Math.abs(r.libre)} oculto={oc} /></h1>
      <p class="bajada">{falta ? `para cubrir lo que viene antes del ${corta(p.fin)}` : <>para {p.restan === 1 ? "hoy" : `${p.restan} días`}{p.restan > 1 && r.porDia > 0 && <>, son <Dinero c={r.porDia} /> al día</>}</>}</p>
      <Lienzo acto="vitrolero" clase="vitrina" lado={.36} datos={{ nivel: r.nivel, ritmo: r.disponible > 0 ? r.ritmo : null }} alMedir={(s) => { const v = s.actos.vitrolero; if (v) setM(v.puntoMarca()); }}>
        {m && r.disponible > 0 && r.ritmo < .97 && <Marca r={r.ritmo} />}
      </Lienzo>
      <div class="costado">
        <button onClick={() => abre("desglose")}><span>En tus cuentas</span><b><Dinero c={cerrado(r.total)} /></b></button>
        {(r.comprometido > 0 || r.apartado > 0) && <button onClick={() => abre("desglose")}><span>Ya tiene destino</span><b><Dinero c={cerrado(r.comprometido + r.apartado)} /></b></button>}
        <button class="liga" onClick={() => abre("desglose")}>Ver la cuenta<ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </section>
    <div class="mesa">
      {cobro && <section class="cobro"><div><h2>{cobro.toca ? `¿Ya te cayó tu ${cada === "mes" ? "pago del mes" : cada}?` : `¿Te pagaron antes?`}</h2><p>{cobro.toca ? `Tocaba el ${corta(cobro.fecha)}.` : `Tu pago toca el ${corta(cobro.fecha)}.`}</p></div><button class="boton" onClick={() => abre("cobro", cobro)}>Ya me cayó</button></section>}
      {r.disponible > 0 && !falta && r.variable > 0 && <p class={"ritmo " + (dif >= 0 ? "bien" : "ojo")}><b>{dif >= 0 ? <>Vas con <Dinero c={cerrado(dif)} /> de sobra.</> : <>Vas <Dinero c={cerrado(-dif) + 100} /> arriba de tu ritmo.</>}</b> {dif >= 0 ? "La línea blanca marca dónde iría el agua si gastaras parejo." : <>Con <Dinero c={r.porDia} /> al día llegas bien al {corta(p.fin)}.</>}</p>}
      {falta && <p class="ritmo ojo"><b>Lo que viene suma más de lo que hay.</b> Revisa si algún pago puede esperar o si falta anotar un ingreso.</p>}
      <section><header class="tit"><h2>Lo que viene</h2><button class="liga" onClick={() => abre("fijos")}>Pagos fijos</button></header>
        {lista.length ? <ul class="filas">{lista.map((x) => <Pendiente x={x} e={e} h={h} abre={abre} key={x.k} />)}</ul> : <div class="vacio"><p>{e.fijos.length ? `Ya no queda nada por pagar ${articulo(e.ajustes.pago)}.` : "Anota tu renta, la luz o el internet una vez y la app los aparta sola."}</p>{!e.fijos.length && <button class="boton suave" onClick={() => abre("fijo", {})}>Agregar pago fijo</button>}</div>}
        {r.pend.length > 4 && <button class="liga centro" onClick={() => abre("fijos")}>Ver {r.pend.length - 4} más</button>}
      </section>
      <section><header class="tit"><h2>Lo último</h2>{movs.length > 0 && <button class="liga" onClick={() => va("gastos")}>Ver todo</button>}</header>
        {movs.length ? <ul class="filas">{movs.map((x) => <FilaMov m={x} e={e} abre={abre} key={x.id} conFecha />)}</ul> : <div class="vacio"><p>Anota tu primer gasto con el botón de abajo. El agua del vitrolero baja con cada uno.</p></div>}
      </section>
    </div>
  </main>;
}
function Marca({ r }) { // la etiqueta sigue a la línea blanca del vidrio
  const v = window.__escena?.actos?.vitrolero; if (!v || window.__escena.acto !== "vitrolero") return null; const q = v.puntoMarca(r);
  return <span class="marca" style={{ left: q.x + "px", top: q.y + "px" }}>hoy</span>;
}
export function Pendiente({ x, e, h, abre }) {
  const entra = x.tipo === "ingreso";
  return <li class="pend"><button class="fila" onClick={() => abre("pagar", x)}><span class="fila-ic"><Icono de={catDe(e, x.cat).icono} /></span><span class="fila-t"><b>{x.nombre}</b><small class={x.atrasado ? "ojo" : ""}>{x.atrasado ? `Tocaba el ${corta(x.fecha)}` : relativa(x.fecha, h)}</small></span><span class={"fila-d" + (entra ? " entra" : "")}><Dinero c={x.monto} signo={entra} /></span></button>
    <button class="palomea" aria-label={`Marcar ${x.nombre} como ${entra ? "recibido" : "pagado"}`} onClick={() => acc.pagar(x)}><Check size={20} aria-hidden="true" /></button></li>;
}
