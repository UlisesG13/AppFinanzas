// Todas las hojas que suben desde abajo.
import { useState, useMemo } from "preact/hooks";
import { usar, hoy, acc } from "../lib/tienda.js";
import * as C from "../lib/cuentas.js";
import { aCentavos, aTexto, pesos, cerrado, suma } from "../lib/dinero.js";
import { corta, larga, mas, relativa, mesAnio, conAnio, entre } from "../lib/fechas.js";
import { FRECUENCIAS, nombrePeriodo, articulo, proximo, fechasDe } from "../lib/periodos.js";
import { SABORES } from "../lib/modelo.js";
import { Hoja, Teclado, tecla, enMonto, CampoMonto, Campo, Elige, Partes, Interruptor, Dinero, catDe, Fila, Barra } from "./piezas.jsx";
import { Icono, ELEGIBLES, ArrowLeftRight, Trash2, Plus, Snowflake, GlassWater, SkipForward, StickyNote, CalendarDays, Wallet } from "./iconos.jsx";
import { Pendiente } from "./inicio.jsx";
import { FilaMov } from "./gastos.jsx";

const ICTA = { efectivo: "monedas", debito: "billete", credito: "etiqueta" };
const cuentasOp = (e) => e.cuentas.map((c) => [c.id, c.nombre]);
const principal = (e) => { const n = {}; for (const m of e.movimientos.slice(-40)) if (m.tipo === "gasto" && !m.origen) n[m.cuenta] = (n[m.cuenta] || 0) + 1; return e.cuentas.map((c) => c.id).sort((a, b) => (n[b] || 0) - (n[a] || 0))[0]; };
const Monto = ({ t, etiqueta }) => <output class={"monto" + (t.length > 7 ? " largo" : "")} aria-label={etiqueta} aria-live="polite"><small>$</small>{enMonto(t)}</output>;
const frecs = (e) => Object.entries(FRECUENCIAS).map(([k, v]) => [k, k === "periodo" ? `Cada ${nombrePeriodo(e.ajustes.pago) === "quincena" ? "quincena" : "día de pago"}` : v]);

// --- Anotar ------------------------------------------------------------------
function Anotar({ d, cerrar, abre, alAnotar }) {
  const e = usar(), h = hoy(), [tipo, setTipo] = useState(d.tipo || "gasto"), [t, setT] = useState(""), [cat, setCat] = useState(d.cat || null), [cta, setCta] = useState(principal(e)), [des, setDes] = useState(e.cuentas.find((c) => c.id !== principal(e))?.id), [fecha, setF] = useState(h), [nota, setN] = useState(""), [mas_, setMas] = useState(false), [err, setErr] = useState("");
  const uso = {}; for (const m of e.movimientos.slice(-150)) if (m.tipo === "gasto") uso[m.cat] = (uso[m.cat] || 0) + 1; const [orden] = useState(() => [...e.categorias].sort((a, b) => (uso[b.id] || 0) - (uso[a.id] || 0)));
  const monto = aCentavos(t) || 0, r = C.resumen(e, h), fre = C.frecuentes(e), cats = tipo === "gasto" ? orden : [{ id: "extra", nombre: "Ingreso extra", icono: "monedas" }, { id: "sueldo", nombre: "Sueldo", icono: "billete" }];
  const queda = r.libre - (tipo === "gasto" ? monto : 0) + (tipo === "ingreso" ? monto : 0);
  const guarda = (fuera) => {
    if (!monto) return setErr("Escribe cuánto fue."); if (tipo === "gasto" && !cat) return setErr("Elige en qué fue."); if (tipo === "ingreso" && !cat) return setErr("Elige si es tu sueldo o un extra."); if (tipo === "traspaso" && (!des || des === cta)) return setErr("Elige dos cuentas distintas.");
    const antes = C.resumen(e, h), cb = tipo === "ingreso" && cat === "sueldo" ? C.cobroPorConfirmar(e, h) : null;
    if (cb) acc.cobrar(cb.clave, monto, fecha, cta); // así no se vuelve a preguntar por ese pago
    else acc.movimiento({ tipo, monto, fecha, cuenta: cta, nota: nota.trim(), cat: tipo === "traspaso" ? "traspaso" : tipo === "ingreso" ? (cat === "sueldo" ? "sueldo" : "extra") : cat, ...(tipo === "traspaso" ? { destino: des } : {}) });
    const n = C.resumen(leer(), h); if (tipo !== "traspaso") alAnotar(tipo, { nivel: n.nivel, parte: antes.disponible > 0 ? monto / antes.disponible : .3 }); fuera();
  };
  return <Hoja titulo="Anotar" cerrar={cerrar} clase="alta">{(fuera) => <div class="anotar">
    <Partes nombre="Tipo de movimiento" valor={tipo} pon={(v) => { setTipo(v); setCat(null); setErr(""); }} opciones={[["gasto", "Gasto"], ["ingreso", "Ingreso"], ...(e.cuentas.length > 1 ? [["traspaso", "Mover"]] : [])]} />
    <Monto t={t} etiqueta="Cantidad" />
    <p class={"queda" + (err ? " error" : tipo !== "traspaso" && queda < 0 ? " ojo" : "")} aria-live="polite">{err || (tipo === "traspaso" ? "Pasar dinero de una cuenta a otra no cuenta como gasto." : monto ? <>Te {queda < 0 ? "faltarían" : "quedan"} <Dinero c={Math.abs(queda)} /> para {articulo(e.ajustes.pago)}</> : <>Tienes libres <Dinero c={Math.max(0, r.libre)} /></>)}</p>
    {tipo === "traspaso" ? <div class="dos"><Elige id="an-de" etiqueta="De" valor={cta} pon={setCta} opciones={cuentasOp(e)} /><Elige id="an-a" etiqueta="A" valor={des} pon={setDes} opciones={cuentasOp(e)} /></div> : <>
      {tipo === "gasto" && fre.length > 0 && <div class="fichas" role="group" aria-label="Repetir un gasto frecuente">{fre.map((f) => <button type="button" onClick={() => { setT(aTexto(f.monto)); setCat(f.cat); setN(f.nota || ""); setErr(""); }}><Icono de={catDe(e, f.cat).icono} t={17} />{f.nota || catDe(e, f.cat).nombre} <Dinero c={f.monto} /></button>)}</div>}
      <div class={"cuadricula" + (tipo === "ingreso" ? " par" : "")} role="group" aria-label="Categoría">{cats.map((c) => <button type="button" key={c.id} aria-pressed={cat === c.id} onClick={() => { setCat(c.id); setErr(""); }}><Icono de={c.icono} /><span>{c.nombre}</span></button>)}
        {tipo === "gasto" && e.deudas.some((x) => C.saldoDeuda(e, x)) && <button type="button" class="otro" onClick={() => { cerrar(); abre("abonar", { t }); }}><Snowflake size={22} aria-hidden="true" /><span>Abono a deuda</span></button>}
        {tipo === "gasto" && e.metas.some((x) => !x.lista) && <button type="button" class="otro" onClick={() => { cerrar(); abre("apartar", { t }); }}><GlassWater size={22} aria-hidden="true" /><span>Para una meta</span></button>}
        {tipo === "gasto" && <button type="button" class="otro" onClick={() => { cerrar(); abre("cat", {}); }}><Plus size={22} aria-hidden="true" /><span>Nueva</span></button>}</div></>}
    <div class="detalles">{tipo !== "traspaso" && <label class="ficha-campo"><Wallet size={17} aria-hidden="true" /><select aria-label="Cuenta" value={cta} onChange={(x) => setCta(x.target.value)}>{cuentasOp(e).map(([v, n]) => <option value={v} selected={v === cta}>{n}</option>)}</select></label>}
      <label class="ficha-campo"><CalendarDays size={17} aria-hidden="true" /><span>{relativa(fecha, h)}</span><input type="date" aria-label="Fecha" max={h} value={fecha} onChange={(x) => x.target.value && setF(x.target.value > h ? h : x.target.value)} /></label>
      <button type="button" class={"ficha-campo" + (nota ? " con" : "")} aria-expanded={mas_} onClick={() => setMas(!mas_)}><StickyNote size={17} aria-hidden="true" />{nota || "Nota"}</button></div>
    {mas_ && <Campo id="an-nota" etiqueta="Nota" maxLength={120} value={nota} onInput={(x) => setN(x.target.value)} />}
    <div class="pie-fijo"><Teclado alTocar={(k) => { setErr(""); setT((v) => tecla(v, k)); }} /><button type="button" class="boton ancho" onClick={() => guarda(fuera)}>{tipo === "gasto" ? "Guardar gasto" : tipo === "ingreso" ? "Guardar ingreso" : "Mover dinero"}</button></div></div>}</Hoja>;
}
import * as tienda from "../lib/tienda.js";
const leer = () => tienda.E;

function Movimiento({ d, cerrar }) {
  const e = usar(), m = e.movimientos.find((x) => x.id === d.id), [monto, setM] = useState(m?.monto), [cat, setC] = useState(m?.cat), [cta, setCta] = useState(m?.cuenta), [des, setD] = useState(m?.destino), [f, setF] = useState(m?.fecha), [nota, setN] = useState(m?.nota || ""), [err, setE] = useState("");
  if (!m) return null; const libre = !m.origen && m.tipo === "gasto", o = m.origen?.tipo;
  return <Hoja titulo={m.tipo === "gasto" ? "Gasto" : m.tipo === "ingreso" ? "Ingreso" : "Dinero movido"} cerrar={cerrar}>{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!monto) return setE("Escribe una cantidad mayor a cero."); if (o === "deuda") { const deu = e.deudas.find((q) => q.id === m.origen.id), tope = deu ? C.saldoDeuda(e, deu) + m.monto : monto; if (monto > tope) return setE(`De esta deuda faltaban ${pesos(tope)}.`); } acc.editar(m.id, { monto, cat, cuenta: cta, fecha: f, nota: nota.trim(), ...(m.tipo === "traspaso" ? { destino: des } : {}) }); fuera(); }}>
    {o && <p class="ayuda suelta">{{ fijo: m.cat === "ajuste" ? "Se creó al corregir el saldo de una cuenta." : "Viene de un pago fijo.", deuda: "Es un abono a una deuda.", meta: "Es la compra de una meta.", sueldo: "Es tu pago del periodo." }[o]}</p>}
    <CampoMonto id="mv-m" etiqueta="Cantidad" valor={monto} pon={(v) => { setM(v); setE(""); }} error={err} />
    {libre && <Elige id="mv-c" etiqueta="Categoría" valor={cat} pon={setC} opciones={e.categorias.map((c) => [c.id, c.nombre])} />}
    <Elige id="mv-q" etiqueta={m.tipo === "traspaso" ? "De" : "Cuenta"} valor={cta} pon={setCta} opciones={cuentasOp(e)} />{m.tipo === "traspaso" && <Elige id="mv-d" etiqueta="A" valor={des} pon={setD} opciones={cuentasOp(e)} />}
    <Campo id="mv-f" etiqueta="Fecha" type="date" max={hoy()} value={f} onChange={(x) => x.target.value && setF(x.target.value)} /><Campo id="mv-n" etiqueta="Nota" maxLength={120} value={nota} onInput={(x) => setN(x.target.value)} />
    <button class="boton ancho">Guardar cambios</button><button type="button" class="boton borra ancho" onClick={() => { acc.borrar(m.id); fuera(); }}><Trash2 size={18} aria-hidden="true" />Borrar</button></form>}</Hoja>;
}

// --- Pagos y cobros ----------------------------------------------------------
function Pagar({ d, cerrar, abre }) {
  const e = usar(), entra = d.tipo === "ingreso", [monto, setM] = useState(d.monto), [cta, setC] = useState(e.cuentas.some((c) => c.id === d.cuenta) ? d.cuenta : e.cuentas[0].id), [f, setF] = useState(hoy()), [err, setE] = useState("");
  return <Hoja titulo={d.nombre} cerrar={cerrar}>{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!monto) return setE("Escribe cuánto fue."); if (d.tipo === "deuda") { const s = C.saldoDeuda(e, e.deudas.find((q) => q.id === d.id)); if (monto > s) return setE(`De esta deuda faltan ${pesos(s)}.`); } acc.pagar(d, monto, f, cta); fuera(); }}>
    <p class="ayuda suelta">{d.atrasado ? "Tocaba" : "Toca"} el {larga(d.fecha)}.</p><CampoMonto id="pg-m" etiqueta={entra ? "Cuánto llegó" : "Cuánto pagaste"} valor={monto} pon={(v) => { setM(v); setE(""); }} error={err} ayuda="Si esta vez fue distinto, cámbialo aquí." />
    <Elige id="pg-c" etiqueta={entra ? "A qué cuenta" : "De qué cuenta"} valor={cta} pon={setC} opciones={cuentasOp(e)} /><Campo id="pg-f" etiqueta="Fecha" type="date" max={hoy()} value={f} onChange={(x) => x.target.value && setF(x.target.value)} />
    <button class="boton ancho">{entra ? "Ya lo recibí" : "Ya lo pagué"}</button><button type="button" class="boton suave ancho" onClick={() => { acc.saltar(d); fuera(); }}><SkipForward size={18} aria-hidden="true" />Esta vez no toca</button>
    <button type="button" class="liga centro" onClick={() => { cerrar(); d.tipo === "deuda" ? abre("deuda", e.deudas.find((q) => q.id === d.id)) : abre("fijo", e.fijos.find((q) => q.id === d.id)); }}>Editar para todas las veces</button></form>}</Hoja>;
}
function Cobro({ d, cerrar, alAnotar }) {
  const e = usar(), h = hoy(), [monto, setM] = useState(e.ajustes.sueldo), [cta, setC] = useState(e.cuentas[0].id), [f, setF] = useState(d.toca && d.fecha <= h ? d.fecha : h), [err, setE] = useState("");
  return <Hoja titulo="Cayó tu pago" cerrar={cerrar}>{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!monto) return setE("Escribe cuánto llegó."); acc.cobrar(d.clave, monto, f, cta); alAnotar("ingreso", { nivel: C.resumen(leer(), h).nivel }); fuera(); }}>
    <CampoMonto id="co-m" etiqueta="Cuánto llegó" valor={monto} pon={(v) => { setM(v); setE(""); }} error={err} /><Elige id="co-c" etiqueta="A qué cuenta" valor={cta} pon={setC} opciones={cuentasOp(e)} /><Campo id="co-f" etiqueta="Qué día" type="date" max={h} value={f} onChange={(x) => x.target.value && setF(x.target.value)} />
    <button class="boton ancho">Llenar el vitrolero</button></form>}</Hoja>;
}
function Fijos({ cerrar, abre }) {
  const e = usar(), h = hoy(), r = C.resumen(e, h), prox = (f) => fechasDe(f, h, mas(h, 400), e.ajustes.pago, e.recibidos).find((o) => !e.movimientos.some((m) => m.origen?.clave === `${f.id}@${o.clave}`) && !e.saltados.includes(`${f.id}@${o.clave}`))?.fecha;
  return <Hoja titulo="Pagos fijos" cerrar={cerrar} clase="alta">{() => <>
    {r.pend.length > 0 && <section><h3>{articulo(e.ajustes.pago)[0].toUpperCase() + articulo(e.ajustes.pago).slice(1)}</h3><ul class="filas">{r.pend.map((x) => <Pendiente x={x} e={e} h={h} abre={abre} key={x.k} />)}</ul></section>}
    <section><h3>Todos</h3>{e.fijos.length ? <ul class="filas">{e.fijos.map((f) => <li><Fila icono={<Icono de={catDe(e, f.cat).icono} />} titulo={f.nombre} sub={f.pausado ? "En pausa" : `${frecs(e).find((x) => x[0] === f.frecuencia)[1]}${prox(f) ? `, sigue el ${corta(prox(f))}` : ""}`} der={<Dinero c={f.monto} />} alTocar={() => abre("fijo", f)} /></li>)}</ul> : <p class="ayuda suelta">Renta, luz, internet, celular, escuela. Lo que se repite va aquí y la app lo aparta antes de decirte cuánto te queda.</p>}
      <button class="boton ancho" onClick={() => abre("fijo", {})}>Agregar pago fijo</button></section></>}</Hoja>;
}
function Fijo({ d, cerrar }) {
  const e = usar(), h = hoy(), p = C.periodo(e, h), [f, setF] = useState({ tipo: "gasto", nombre: "", monto: 0, cat: "servicios", cuenta: e.cuentas[0].id, frecuencia: "mes", fecha: h, pausado: false, ...d }), [er, setE] = useState({}), pon = (x) => { setF((v) => ({ ...v, ...x })); setE({}); };
  return <Hoja titulo={d.id ? "Editar pago fijo" : "Nuevo pago fijo"} cerrar={cerrar} clase="alta">{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!f.nombre.trim()) return setE({ n: "Ponle un nombre." }); if (!f.monto) return setE({ m: "Escribe cuánto es." }); const cambio = d.id && (d.frecuencia !== f.frecuencia || d.fecha !== f.fecha); acc.fijo({ ...f, nombre: f.nombre.trim(), cat: f.tipo === "ingreso" ? "extra" : f.cat === "extra" ? "otros" : f.cat, fecha: cambio && f.fecha < h && f.frecuencia !== "periodo" ? siguienteDesde(f, h, e) : f.fecha }); fuera(); }}>
    <Partes nombre="Tipo" valor={f.tipo} pon={(tipo) => pon({ tipo })} opciones={[["gasto", "Lo pago"], ["ingreso", "Lo recibo"]]} />
    <Campo id="fi-n" etiqueta="Nombre" maxLength={40} placeholder={f.tipo === "gasto" ? "Internet" : "Renta de un cuarto"} value={f.nombre} error={er.n} onInput={(x) => pon({ nombre: x.target.value })} /><CampoMonto id="fi-m" etiqueta="Cantidad" valor={f.monto} pon={(monto) => pon({ monto })} error={er.m} ayuda="Si cambia cada vez, pon lo más común. Lo ajustas al pagar." />
    <div class="dos"><Elige id="fi-r" etiqueta="Se repite" valor={f.frecuencia} pon={(frecuencia) => pon({ frecuencia, fecha: frecuencia === "periodo" ? p.inicio : f.fecha < h && !d.id ? h : f.fecha })} opciones={frecs(e)} />
      {f.frecuencia === "periodo" ? <Elige id="fi-e" etiqueta="Empieza" valor={f.fecha >= p.fin ? "sig" : "esta"} pon={(v) => pon({ fecha: v === "sig" ? p.fin : p.inicio })} opciones={[["esta", articulo(e.ajustes.pago)], ["sig", proximo(e.ajustes.pago)]]} /> : <Campo id="fi-f" etiqueta={d.id ? "Cuenta desde" : "La próxima vez"} type="date" value={f.fecha} onChange={(x) => x.target.value && pon({ fecha: x.target.value })} />}</div>
    {f.tipo === "gasto" && <Elige id="fi-c" etiqueta="Categoría" valor={f.cat} pon={(cat) => pon({ cat })} opciones={e.categorias.map((c) => [c.id, c.nombre])} />}<Elige id="fi-q" etiqueta="Cuenta" valor={f.cuenta} pon={(cuenta) => pon({ cuenta })} opciones={cuentasOp(e)} />
    {d.id && <Interruptor id="fi-p" etiqueta="En pausa" ayuda="Deja de apartarse hasta que lo reactives." valor={f.pausado} pon={(pausado) => pon({ pausado, ...(pausado ? {} : { fecha: siguienteDesde(f, h, e) }) })} />}
    <button class="boton ancho">Guardar</button>{d.id && <button type="button" class="boton borra ancho" onClick={() => { acc.borrarFijo(d.id); fuera(); }}><Trash2 size={18} aria-hidden="true" />Borrar</button>}</form>}</Hoja>;
}
const siguienteDesde = (f, h, e) => (f.frecuencia === "periodo" ? h : fechasDe(f, h, mas(h, 400), e.ajustes.pago, e.recibidos)[0]?.fecha || f.fecha); // al reactivar no se cobran las veces en pausa

// --- Metas -------------------------------------------------------------------
function Meta({ d, cerrar, alGuardar }) {
  const e = usar(), cada = nombrePeriodo(e.ajustes.pago), [m, setM] = useState({ nombre: "", objetivo: 0, aporte: 0, para: null, sabor: SABORES[e.metas.length % SABORES.length].id, ...d }), [er, setE] = useState({}), pon = (x) => { setM((v) => ({ ...v, ...x })); setE({}); };
  const mensual = suma(e.fijos.filter((f) => f.tipo === "gasto" && !f.pausado), (f) => ({ periodo: { quincena: 2, semana: 4, mes: 1 }[cada], semana: 4, catorcena: 2, mes: 1, bimestre: .5, trimestre: 1 / 3, anio: 1 / 12 })[f.frecuencia] * f.monto), colchon = Math.ceil((mensual * 3) / 10000) * 10000;
  return <Hoja titulo={d.id ? "Editar meta" : "Nueva meta"} cerrar={cerrar} clase="alta">{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!m.nombre.trim()) return setE({ n: "Ponle un nombre." }); if (!m.objetivo) return setE({ o: "Escribe cuánto quieres juntar." }); alGuardar(acc.meta({ ...m, nombre: m.nombre.trim() })); fuera(); }}>
    {!d.id && !m.nombre && colchon > 0 && !e.metas.some((x) => /colch/i.test(x.nombre)) && <button type="button" class="sugiere" onClick={() => pon({ nombre: "Colchón para imprevistos", objetivo: colchon })}><b>Colchón para imprevistos</b><span>Tres meses de tus pagos fijos serían <Dinero c={colchon} /></span></button>}
    <Campo id="me-n" etiqueta="¿Para qué es?" maxLength={40} placeholder="Viaje, moto, colchón" value={m.nombre} error={er.n} onInput={(x) => pon({ nombre: x.target.value })} /><CampoMonto id="me-o" etiqueta="¿Cuánto necesitas?" valor={m.objetivo} pon={(objetivo) => pon({ objetivo })} error={er.o} />
    <CampoMonto id="me-a" etiqueta={`Apartar cada ${cada} (opcional)`} valor={m.aporte} pon={(aporte) => pon({ aporte })} ayuda="La app lo guarda antes de decirte cuánto te queda." /><Campo id="me-p" etiqueta="Fecha límite (opcional)" type="date" min={hoy()} value={m.para || ""} onChange={(x) => pon({ para: x.target.value || null })} />
    <fieldset class="sabores"><legend>Sabor</legend>{SABORES.map((s) => <label><input type="radio" name="sabor" checked={m.sabor === s.id} onChange={() => pon({ sabor: s.id })} /><i style={{ background: s.color }} /><span>{s.nombre}</span></label>)}</fieldset>
    <button class="boton ancho">Guardar meta</button>{d.id && <button type="button" class="boton borra ancho" onClick={() => { acc.borrarMeta(d.id); fuera(); }}><Trash2 size={18} aria-hidden="true" />Borrar</button>}</form>}</Hoja>;
}
function Apartar({ d, cerrar, alMeta }) {
  const e = usar(), h = hoy(), vivas = e.metas.filter((m) => !m.lista), [i, setI] = useState(d.id || vivas[0].id), m = e.metas.find((x) => x.id === i), c = C.calculoMeta(e, m, h), [t, setT] = useState(d.t || ""), [err, setE] = useState(""), r = C.resumen(e, h), monto = aCentavos(t) || 0;
  const tope = d.saca ? c.saldo : c.falta, dado = suma(e.apartados.filter((a) => a.meta === i && a.fecha >= r.p.inicio && a.fecha < r.p.fin), (a) => a.monto), plan = m.aporte && !m.lista ? Math.max(0, Math.min(m.aporte - dado, c.falta)) : 0, tras = r.libre - (d.saca ? -monto : Math.max(0, monto - plan));
  return <Hoja titulo={d.saca ? "Sacar de la meta" : "Apartar"} cerrar={cerrar} clase="alta">{(fuera) => <div class="anotar">
    {!d.id && vivas.length > 1 && <Elige id="ap-m" etiqueta="Meta" valor={i} pon={(v) => { setI(v); setE(""); }} opciones={vivas.map((x) => [x.id, x.nombre])} />}{(d.id || vivas.length === 1) && <p class="cual">{m.nombre}</p>}<Monto t={t} etiqueta="Cantidad" />
    <p class={"queda" + (err ? " error" : !d.saca && tras < 0 ? " ojo" : "")} aria-live="polite">{err || (monto ? <>{tras < 0 ? "Te faltarían" : "Te quedan"} <Dinero c={Math.abs(tras)} /> para {articulo(e.ajustes.pago)}</> : d.saca ? <>Tienes <Dinero c={c.saldo} /> en esta meta</> : <>Le faltan <Dinero c={c.falta} /></>)}</p>
    <div class="fichas" role="group" aria-label="Cantidades rápidas">{[...new Set([plan, m.aporte, 10000, 20000, 50000, tope])].filter((x) => x > 0 && x <= tope).slice(0, 5).map((x) => <button type="button" onClick={() => { setT(aTexto(x)); setE(""); }}>{x === tope ? "Todo, " : ""}<Dinero c={x} /></button>)}</div>
    <div class="pie-fijo"><Teclado alTocar={(k) => { setE(""); setT((v) => tecla(v, k)); }} /><button class="boton ancho" type="button" onClick={() => { if (!monto) return setE("Escribe una cantidad."); if (monto > tope) return setE(d.saca ? `Solo hay ${pesos(tope)} apartados.` : `A esta meta le faltan ${pesos(tope)}.`); acc.apartar(i, d.saca ? -monto : monto); alMeta(i, Math.min(1, C.saldoMeta(leer(), i) / m.objetivo)); fuera(); }}>{d.saca ? "Regresar a lo libre" : "Apartar"}</button></div></div>}</Hoja>;
}
function Comprar({ d, cerrar }) {
  const e = usar(), [monto, setM] = useState(C.saldoMeta(e, d.id)), [cta, setC] = useState(e.cuentas[0].id), [err, setE] = useState("");
  return <Hoja titulo={d.nombre} cerrar={cerrar}>{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!monto) return setE("Escribe cuánto costó."); acc.comprarMeta(d.id, monto, cta); fuera(); }}><p class="ayuda suelta">Se anota la compra y lo que sobre regresa a tu dinero libre.</p><CampoMonto id="cp-m" etiqueta="Cuánto costó" valor={monto} pon={(v) => { setM(v); setE(""); }} error={err} /><Elige id="cp-c" etiqueta="Con qué cuenta" valor={cta} pon={setC} opciones={cuentasOp(e)} /><button class="boton ancho">Anotar compra</button></form>}</Hoja>;
}

// --- Deudas ------------------------------------------------------------------
function Deuda({ d, cerrar, alGuardar }) {
  const e = usar(), h = hoy(), [x, setX] = useState({ nombre: "", inicial: 0, tasa: 0, modo: "libre", pago: 0, frecuencia: "mes", fecha: h, cuenta: e.cuentas[0].id, ...d }), [er, setE] = useState({}), [ta, setTa] = useState(d.tasa ? String(d.tasa / 100) : ""), pon = (v) => { setX((q) => ({ ...q, ...v })); setE({}); };
  return <Hoja titulo={d.id ? "Editar deuda" : "Agregar deuda"} cerrar={cerrar} clase="alta">{(fuera) => <form onSubmit={(q) => { q.preventDefault(); if (!x.nombre.trim()) return setE({ n: "Ponle un nombre." }); if (!d.id && !x.inicial) return setE({ i: "Escribe cuánto falta por pagar." }); if (x.modo === "fija" && !x.pago) return setE({ p: "Escribe de cuánto es cada pago." }); const cambio = d.id && (d.frecuencia !== x.frecuencia || d.fecha !== x.fecha || d.modo !== x.modo); alGuardar(acc.deuda({ ...x, nombre: x.nombre.trim(), fecha: cambio && x.fecha < h && x.frecuencia !== "periodo" ? siguienteDesde(x, h, e) : x.fecha, tasa: Math.min(100000, aCentavos(ta) || 0) })); fuera(); }}>
    <Campo id="de-n" etiqueta="¿De qué es o a quién?" maxLength={40} value={x.nombre} error={er.n} onInput={(q) => pon({ nombre: q.target.value })} />{!d.id && <CampoMonto id="de-i" etiqueta="¿Cuánto falta por pagar?" valor={x.inicial} pon={(inicial) => pon({ inicial })} error={er.i} ayuda="Un aproximado sirve. Lo corriges cuando quieras." />}
    <p class="etq" id="de-modo">¿Cómo la pagas?</p><Partes nombre="Cómo la pagas" valor={x.modo} pon={(modo) => pon({ modo })} opciones={[["libre", "Abono lo que puedo"], ["fija", "Pagos fijos"]]} />
    {x.modo === "fija" && <><CampoMonto id="de-p" etiqueta="Cada pago es de" valor={x.pago} pon={(pago) => pon({ pago })} error={er.p} /><div class="dos"><Elige id="de-f" etiqueta="Se repite" valor={x.frecuencia} pon={(frecuencia) => pon({ frecuencia, ...(frecuencia === "periodo" ? { fecha: C.periodo(e, h).inicio } : {}) })} opciones={frecs(e)} />{x.frecuencia !== "periodo" && <Campo id="de-d" etiqueta={d.id ? "Cuenta desde" : "Próximo pago"} type="date" value={x.fecha} onChange={(q) => q.target.value && pon({ fecha: q.target.value })} />}</div></>}
    <details open={!!d.tasa}><summary>Cobra intereses</summary><Campo id="de-t" etiqueta="Tasa anual, en %" inputMode="decimal" placeholder="0" value={ta} onInput={(q) => setTa(q.target.value.replace(/[^\d.]/g, ""))} ayuda="Solo se usa para calcular fechas. El saldo cambia cuando tú lo corriges." /></details>
    <button class="boton ancho">Guardar</button>{d.id && <button type="button" class="boton borra ancho" onClick={() => { acc.borrarDeuda(d.id); fuera(); }}><Trash2 size={18} aria-hidden="true" />Borrar</button>}</form>}</Hoja>;
}
function Abonar({ d, cerrar, alDeuda }) {
  const e = usar(), h = hoy(), vivas = e.deudas.filter((x) => C.saldoDeuda(e, x)), [i, setI] = useState(d.id || vivas[0].id), x = e.deudas.find((q) => q.id === i), s = C.saldoDeuda(e, x), [t, setT] = useState(d.t || ""), [cta, setC] = useState(e.cuentas[0].id), [err, setE] = useState(""), r = C.resumen(e, h), monto = aCentavos(t) || 0, tras = r.libre - Math.max(0, monto - r.faltaPlan);
  return <Hoja titulo="Abonar" cerrar={cerrar} clase="alta">{(fuera) => <div class="anotar">
    {!d.id && vivas.length > 1 ? <Elige id="ab-d" etiqueta="Deuda" valor={i} pon={(v) => { setI(v); setE(""); }} opciones={vivas.map((q) => [q.id, q.nombre])} /> : <p class="cual">{x.nombre}</p>}<Monto t={t} etiqueta="Cantidad" />
    <p class={"queda" + (err ? " error" : tras < 0 ? " ojo" : "")} aria-live="polite">{err || (monto ? <>{tras < 0 ? "Te faltarían" : "Te quedan"} <Dinero c={Math.abs(tras)} /> para {articulo(e.ajustes.pago)}</> : <>Faltan <Dinero c={s} />. Abona lo que puedas.</>)}</p>
    <div class="fichas" role="group" aria-label="Cantidades rápidas">{[...new Set([r.faltaPlan, 10000, 20000, 50000, 100000, s])].filter((q) => q > 0 && q <= s).slice(0, 5).map((q) => <button type="button" onClick={() => { setT(aTexto(q)); setE(""); }}>{q === s ? "Todo, " : ""}<Dinero c={q} /></button>)}</div>
    {e.cuentas.length > 1 && <Elige id="ab-c" etiqueta="De qué cuenta" valor={cta} pon={setC} opciones={cuentasOp(e)} />}
    <div class="pie-fijo"><Teclado alTocar={(k) => { setE(""); setT((v) => tecla(v, k)); }} /><button class="boton ancho" type="button" onClick={() => { if (!monto) return setE("Escribe una cantidad."); if (monto > s) return setE(`De esta deuda faltan ${pesos(s)}.`); acc.abonar(i, monto, cta); const n = leer(); alDeuda(i, C.avanceDeuda(n, n.deudas.find((q) => q.id === i))); fuera(); }}>Abonar</button></div></div>}</Hoja>;
}
function Saldo({ d, cerrar }) { const e = usar(), [m, setM] = useState(C.saldoDeuda(e, d)); return <Hoja titulo="Corregir saldo" cerrar={cerrar}>{(fuera) => <form onSubmit={(x) => { x.preventDefault(); acc.saldoDeuda(d.id, m); fuera(); }}><CampoMonto id="sa-m" etiqueta={`Cuánto debes hoy de ${d.nombre}`} valor={m} pon={setM} ayuda="Úsalo si te cobraron intereses, te hicieron un descuento o la cantidad no coincide." /><button class="boton ancho">Guardar saldo</button></form>}</Hoja>; }

function Plan({ cerrar }) {
  const e = usar(), h = hoy(), r = C.resumen(e, h), cada = nombrePeriodo(e.ajustes.pago), max = Math.max(50000, Math.min(r.debe, Math.max(r.disponible + r.faltaPlan, e.plan.extra * 2, 200000))), tope = Math.ceil(max / 5000) * 5000;
  const [x, setX] = useState({ extra: e.plan.extra || Math.max(5000, Math.min(tope, Math.round((Math.max(0, r.libre) * .2) / 5000) * 5000)), orden: e.plan.orden, arrastre: e.plan.arrastre }), pon = (v) => setX((q) => ({ ...q, ...v })), varias = e.deudas.filter((d) => C.saldoDeuda(e, d)).length > 1, fijas = e.deudas.some((d) => d.modo === "fija" && d.pago);
  const s = useMemo(() => C.simular(e, h, x), [e, x]), otro = useMemo(() => (varias ? C.simular(e, h, { ...x, orden: x.orden === "chica" ? "cara" : "chica" }) : null), [e, x]), chica = x.orden === "chica" ? s : otro, cara = x.orden === "cara" ? s : otro, tras = r.libre + r.faltaPlan - x.extra;
  const prim = e.deudas.find((d) => d.id === s.primera)?.nombre;
  return <Hoja titulo="Plan para terminar" cerrar={cerrar} clase="alta">{(fuera) => <div class="planea">
    <CampoMonto id="pl-m" etiqueta={`Puedo abonar cada ${cada}`} valor={x.extra} pon={(extra) => pon({ extra })} /><input type="range" aria-label={`Abono por ${cada}`} min="0" max={tope} step="5000" value={Math.min(tope, x.extra)} aria-valuetext={pesos(x.extra)} onInput={(q) => pon({ extra: Number(q.target.value) })} />
    <div class="resultado" aria-live="polite">{s.fin ? <><p>Terminas en</p><strong>{mesAnio(s.fin)}</strong><p>{s.interes ? <>y pagarías unos <Dinero c={cerrado(s.interes)} /> de intereses.</> : "sin intereses de por medio."}</p></> : <><p>Con esta cantidad</p><strong>no se termina</strong><p>Sube un poco el abono y mira cómo cambia.</p></>}</div>
    <p class={"nota" + (tras < 0 ? " ojo" : "")}>{tras < 0 ? <>Hoy eso es <Dinero c={-tras} /> más de lo que tienes libre {articulo(e.ajustes.pago)}. Un abono más chico que sí se cumpla sirve más.</> : <>Te quedarían libres <Dinero c={tras} /> {articulo(e.ajustes.pago)}.</>}</p>
    {varias && <fieldset class="opciones"><legend>¿Cuál va primero?</legend>{[["chica", "La más chica", "Terminas una pronto y agarras impulso.", chica], ["cara", "La que cobra más interés", "Pagas menos en total.", cara]].map(([v, n, q, k]) => <label><input type="radio" name="orden" checked={x.orden === v} onChange={() => pon({ orden: v })} /><span><b>{n}</b><small>{q}{k?.fin ? ` Terminas en ${mesAnio(k.fin)}${k.interes ? `, con ${pesos(cerrado(k.interes))} de intereses` : ""}.` : ""}</small></span></label>)}</fieldset>}
    {varias && fijas && <Interruptor id="pl-a" etiqueta="Sumar lo que se libera" ayuda="Al terminar una deuda de pagos fijos, ese pago se va a la siguiente." valor={x.arrastre} pon={(arrastre) => pon({ arrastre })} />}
    {prim && x.extra > 0 && <p class="nota">Este abono iría primero a <b>{prim}</b>. La app aparta la cantidad cada {cada}, y tú decides cuándo pagarla.</p>}
    <button type="button" class="boton ancho" disabled={!x.extra} onClick={() => { acc.plan({ activo: true, ...x }); fuera(); }}>{e.plan.activo ? "Guardar plan" : "Usar este plan"}</button>{e.plan.activo && <button type="button" class="boton suave ancho" onClick={() => { acc.plan({ activo: false }); fuera(); }}>Dejar de usar el plan</button>}</div>}</Hoja>;
}

// --- La cuenta y las cuentas -------------------------------------------------
function Desglose({ cerrar, abre }) {
  const e = usar(), h = hoy(), r = C.resumen(e, h), L = ({ n, c, s = "−", sub }) => (c ? <li><span>{n}{sub && <small>{sub}</small>}</span><b>{s} <Dinero c={c} /></b></li> : null);
  return <Hoja titulo="De dónde sale" cerrar={cerrar}>{() => <><ul class="cuenta">{e.cuentas.map((c) => { const s = C.saldoCuenta(e, c.id); return <li key={c.id}><button onClick={() => abre("cuenta", c)}><span>{c.nombre}<small>Toca para corregir</small></span><b><Dinero c={s} /></b></button></li>; })}
    <L n="Pagos fijos que vienen" sub={`antes del ${corta(r.p.fin)}`} c={r.fijo} /><L n="Pagos de deudas con fecha" c={r.debeFijo} /><L n="Abono de tu plan" c={r.faltaPlan} /><L n="Guardado en metas" c={r.apartado} /><L n="Por apartar en metas" sub={articulo(e.ajustes.pago)} c={r.faltaMetas} />
    <li class="total"><span>{r.libre < 0 ? "Te faltan" : "Te quedan"}</span><b><Dinero c={Math.abs(r.libre)} /></b></li></ul>
    <p class="ayuda suelta">{r.libre > 0 ? <>Entre {r.p.restan} {r.p.restan === 1 ? "día" : "días"}, son <Dinero c={r.porDia} /> al día.</> : null}</p><button class="boton suave ancho" onClick={() => abre("cuenta", {})}>Agregar otra cuenta</button></>}</Hoja>;
}
function Cuenta({ d, cerrar }) {
  const e = usar(), s0 = d.id ? C.saldoCuenta(e, d.id) : 0, [c, setC] = useState({ nombre: "", tipo: "debito", ...d }), [neg, setNeg] = useState(s0 < 0), [m, setM] = useState(Math.abs(s0)), [er, setE] = useState(""), usos = d.id && (e.movimientos.some((x) => x.cuenta === d.id || x.destino === d.id) || e.fijos.some((x) => x.cuenta === d.id) || e.deudas.some((x) => x.cuenta === d.id));
  return <Hoja titulo={d.id ? d.nombre : "Nueva cuenta"} cerrar={cerrar}>{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!c.nombre.trim()) return setE("Ponle un nombre."); acc.cuenta({ id: c.id, nombre: c.nombre.trim(), tipo: c.tipo }, neg ? -m : m); fuera(); }}>
    <Campo id="cu-n" etiqueta="Nombre" maxLength={30} value={c.nombre} error={er} onInput={(x) => { setC({ ...c, nombre: x.target.value }); setE(""); }} /><Elige id="cu-t" etiqueta="Tipo" valor={c.tipo} pon={(tipo) => { setC({ ...c, tipo }); setNeg(tipo === "credito"); }} opciones={[["debito", "Débito o banco"], ["efectivo", "Efectivo"], ["credito", "Tarjeta de crédito"]]} />
    <CampoMonto id="cu-s" etiqueta={neg ? "Cuánto debes hoy" : "Cuánto hay hoy"} valor={m} pon={setM} ayuda={c.tipo === "credito" ? "Lo que compres con ella se descuenta de lo libre desde ese día." : d.id ? "Si no coincide con la realidad, corrígelo y la app anota la diferencia." : null} />{s0 < 0 && c.tipo !== "credito" && <Interruptor id="cu-g" etiqueta="Está en negativo" valor={neg} pon={setNeg} />}
    <button class="boton ancho">Guardar</button>{d.id && e.cuentas.length > 1 && (usos ? <p class="ayuda suelta">No se puede borrar porque tiene movimientos.</p> : <button type="button" class="boton borra ancho" onClick={() => { acc.borrarCuenta(d.id); fuera(); }}><Trash2 size={18} aria-hidden="true" />Borrar</button>)}</form>}</Hoja>;
}
function Categoria({ d, cerrar, abre }) {
  const e = usar(), k = catDe(e, d.cat), l = e.movimientos.filter((m) => m.tipo === "gasto" && m.cat === d.cat && m.fecha >= d.p.inicio && m.fecha < d.p.fin).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return <Hoja titulo={k.nombre} cerrar={cerrar} clase="alta">{() => <><p class="fuerte"><Dinero c={suma(l, (m) => m.monto)} /> <span>del {corta(d.p.inicio)} al {corta(mas(d.p.fin, -1))}</span></p><ul class="filas">{l.map((m) => <FilaMov m={m} e={e} abre={abre} conFecha key={m.id} />)}</ul>{e.categorias.some((c) => c.id === d.cat) && <><Tope e={e} c={k} /><button class="boton suave ancho" onClick={() => abre("cat", k)}>Editar categoría</button></>}</>}</Hoja>;
}
const Tope = ({ e, c }) => { const [m, setM] = useState(e.limites[c.id] || 0); return <form class="tope" onSubmit={(x) => { x.preventDefault(); acc.limite(c.id, m); }}><CampoMonto id={"to-" + c.id} etiqueta={c.nombre === undefined ? "Tope" : `Tope de ${c.nombre.toLowerCase()} por ${nombrePeriodo(e.ajustes.pago)}`} valor={m} pon={setM} falta="Sin tope" />{m !== (e.limites[c.id] || 0) && <button class="boton chico">Guardar</button>}</form>; };
function Topes({ cerrar }) { const e = usar(); return <Hoja titulo="Topes por categoría" cerrar={cerrar} clase="alta">{() => <><p class="ayuda suelta">Pon tope solo donde se te va la mano. Lo demás puede quedarse sin tope.</p>{e.categorias.map((c) => <Tope e={e} c={c} key={c.id + (e.limites[c.id] || 0)} />)}</>}</Hoja>; }
function Cat({ d, cerrar }) { const [c, setC] = useState({ nombre: "", icono: "etiqueta", ...d }), [er, setE] = useState(""); return <Hoja titulo={d.id ? "Editar categoría" : "Nueva categoría"} cerrar={cerrar} clase="alta">{(fuera) => <form onSubmit={(x) => { x.preventDefault(); if (!c.nombre.trim()) return setE("Ponle un nombre."); acc.categoria({ ...c, nombre: c.nombre.trim() }); fuera(); }}><Campo id="ca-n" etiqueta="Nombre" maxLength={30} value={c.nombre} error={er} onInput={(x) => { setC({ ...c, nombre: x.target.value }); setE(""); }} /><div class="cuadricula iconos" role="group" aria-label="Icono">{ELEGIBLES.map((i) => <button type="button" aria-label={i} aria-pressed={c.icono === i} onClick={() => setC({ ...c, icono: i })}><Icono de={i} /></button>)}</div><button class="boton ancho">Guardar</button></form>}</Hoja>; }

export const HOJAS = { anotar: Anotar, movimiento: Movimiento, pagar: Pagar, cobro: Cobro, fijos: Fijos, fijo: Fijo, meta: Meta, apartar: Apartar, comprar: Comprar, deuda: Deuda, abonar: Abonar, saldo: Saldo, plan: Plan, desglose: Desglose, cuenta: Cuenta, categoria: Categoria, topes: Topes, cat: Cat };
