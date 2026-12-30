import { useState, useEffect } from "preact/hooks";
import { usar, hoy } from "../lib/tienda.js";
import { calculoMeta, saldoMeta, resumen } from "../lib/cuentas.js";
import { SABORES } from "../lib/modelo.js";
import { corta, conAnio, relativa } from "../lib/fechas.js";
import { nombrePeriodo } from "../lib/periodos.js";
import { Lienzo } from "./lienzo.jsx";
import { Dinero, Barra } from "./piezas.jsx";
import { Plus, Pencil, ChevronLeft, ChevronRight } from "./iconos.jsx";

export const sabor = (id) => SABORES.find((s) => s.id === id) || SABORES[0];
export function Carrusel({ n, i, va, que }) { return n > 1 ? <div class="carrusel"><button class="redondo" aria-label={`${que} anterior`} disabled={i === 0} onClick={() => va(i - 1)}><ChevronLeft size={22} aria-hidden="true" /></button><span>{i + 1} de {n}</span><button class="redondo" aria-label={`${que} siguiente`} disabled={i === n - 1} onClick={() => va(i + 1)}><ChevronRight size={22} aria-hidden="true" /></button></div> : null; }

export function Metas({ abre, foco, setFoco }) {
  const e = usar(), h = hoy(), l = e.metas, i = Math.max(0, l.findIndex((m) => m.id === foco)), m = l[i], va = (k) => l[k] && setFoco(l[k].id), cada = nombrePeriodo(e.ajustes.pago);
  const lista = l.length ? l.map((x) => ({ id: x.id, color: sabor(x.sabor).color, avance: x.lista ? 1 : Math.min(1, Math.max(0, saldoMeta(e, x.id) / x.objetivo)) })) : [{ id: "nada", color: "#f2b01e", avance: 0 }];
  const c = m && calculoMeta(e, m, h), total = l.reduce((t, x) => t + saldoMeta(e, x.id), 0), hist = m ? e.apartados.filter((a) => a.meta === m.id).slice(-6).reverse() : [];
  return <main class="pantalla"><section class="portada baja"><header class="barra-alta"><h1>Metas</h1>{l.length > 0 && <button class="redondo" aria-label="Nueva meta" onClick={() => abre("meta", {})}><Plus size={22} aria-hidden="true" /></button>}</header>
    {l.length > 0 && <p class="bajada">Llevas apartados <b><Dinero c={total} /></b></p>}
    <Lienzo acto="vasos" clase="mesa3d" datos={{ lista, sel: m?.id }} alDeslizar={(d) => va(i + d)} /></section>
    <div class="mesa">{!m ? <div class="vacio grande"><h2>¿Para qué quieres juntar?</h2><p>Ponle nombre y cantidad. Cada vez que apartas dinero, el vaso se llena.</p><button class="boton" onClick={() => abre("meta", {})}>Crear mi primera meta</button></div> : <>
      <Carrusel n={l.length} i={i} va={va} que="Meta" />
      <section class="ficha"><header class="tit"><h2>{m.nombre}</h2><button class="redondo" aria-label={`Editar ${m.nombre}`} onClick={() => abre("meta", m)}><Pencil size={19} aria-hidden="true" /></button></header>
        {m.lista ? <p class="fuerte">Cumplida. Ya la disfrutaste.</p> : <><p class="fuerte"><Dinero c={c.saldo} /> <span>de <Dinero c={m.objetivo} /></span></p><Barra v={c.saldo} tope={m.objetivo} clase="meta" />
          <p class="nota">{c.falta === 0 ? "Ya juntaste todo. Cuando la compres, anótalo aquí." : c.llega ? <>Apartando <Dinero c={m.aporte} /> cada {cada} la completas el {conAnio(c.llega)}.</> : <>Te faltan <Dinero c={c.falta} />. Aparta cuando puedas, o fija una cantidad por {cada} para ver la fecha.</>}{c.necesita && c.falta > 0 && c.necesita > (m.aporte || 0) ? <> Para llegar al {corta(m.para)} harían falta <Dinero c={c.necesita} /> por {cada}.</> : null}</p>
          <div class="botones">{c.falta === 0 ? <button class="boton" onClick={() => abre("comprar", m)}>Ya la compré</button> : <button class="boton" onClick={() => abre("apartar", { id: m.id })}>Apartar dinero</button>}{c.saldo > 0 && <button class="boton suave" onClick={() => abre("apartar", { id: m.id, saca: true })}>Sacar</button>}</div></>}
      </section>
      {hist.length > 0 && !m.lista && <section><h2>Lo que has apartado</h2><ul class="simple">{hist.map((a) => <li key={a.id}><span>{relativa(a.fecha, h)}</span><Dinero c={a.monto} signo /></li>)}</ul></section>}</>}</div></main>;
}
