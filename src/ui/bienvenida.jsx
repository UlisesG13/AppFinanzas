import { useEffect, useRef, useState } from "preact/hooks";
import { acc, hoy } from "../lib/tienda.js";
import { PAGO_BASE, periodoDe } from "../lib/periodos.js";
import { mas, arma } from "../lib/fechas.js";
import { CampoMonto, Dinero } from "./piezas.jsx";
import { Lienzo, pide } from "./lienzo.jsx";
import { FormaPago, leerRespaldo } from "./ajustes.jsx";
import { enClaude } from "../lib/disco.js";
import { Icono, ChevronLeft } from "./iconos.jsx";

const COMUNES = [["Renta", "casa", "casa", "mes"], ["Luz", "servicios", "foco", "bimestre"], ["Agua", "servicios", "foco", "mes"], ["Internet", "servicios", "foco", "mes"], ["Celular", "celular", "celular", "mes"], ["Gas", "servicios", "foco", "mes"], ["Escuela", "escuela", "libro", "mes"], ["Gimnasio", "salud", "pesas", "mes"]];
const NIVEL = [.08, .3, .55, .78, .9];
export function Bienvenida({ abre }) {
  const [paso, setP] = useState(0), [d, setD] = useState({ pago: { ...PAGO_BASE }, sueldo: 0, debito: 0, efectivo: 0 }), [fijos, setF] = useState({}), [err, setE] = useState(""), arch = useRef(), tit = useRef(), h = hoy(), pon = (x) => setD((v) => ({ ...v, ...x }));
  useEffect(() => { if (paso) tit.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [paso]);
  const fin = () => { const l = Object.entries(fijos).filter(([, f]) => f.monto).map(([nombre, f]) => ({ nombre, monto: f.monto, cat: f.cat, frecuencia: f.frec, fecha: proxima(f.dia, h) })); acc.empezar({ ...d, sueldo: d.pago.tipo === "variable" ? 0 : d.sueldo, fijos: l }); };
  const pasos = [null,
    { t: "¿Cada cuándo te pagan?", c: <FormaPago v={d.pago} pon={(pago) => pon({ pago })} />, b: "Seguir" },
    { t: "¿Cuánto tienes hoy?", s: "Con un aproximado basta. Lo corriges cuando quieras.", c: <><CampoMonto id="bi-d" etiqueta="En tu cuenta o tarjeta de débito" valor={d.debito} pon={(debito) => pon({ debito })} /><CampoMonto id="bi-e" etiqueta="En efectivo" valor={d.efectivo} pon={(efectivo) => pon({ efectivo })} />{d.pago.tipo !== "variable" && <CampoMonto id="bi-s" etiqueta="¿Cuánto te llega cada vez que te pagan? (opcional)" valor={d.sueldo} pon={(sueldo) => pon({ sueldo })} ayuda="Sirve para preguntarte el día de pago si ya cayó. No se suma a lo que tienes hoy." />}</>, b: "Seguir" },
    { t: "¿Qué pagos se repiten?", s: "Elige los tuyos y la app los aparta. Puedes saltarte esto.", c: <><div class="cuadricula" role="group" aria-label="Pagos comunes">{COMUNES.map(([n, cat, ic, frec]) => <button type="button" aria-pressed={!!fijos[n]} onClick={() => setF((v) => { const x = { ...v }; if (x[n]) delete x[n]; else x[n] = { cat, frec, monto: 0, dia: 1 }; return x; })}><Icono de={ic} /><span>{n}</span></button>)}</div>
      {Object.entries(fijos).map(([n, f]) => <div class="dos" key={n}><CampoMonto id={"bf-" + n} etiqueta={n + (f.frec === "bimestre" ? ", cada 2 meses" : ", al mes")} valor={f.monto} pon={(monto) => setF((v) => ({ ...v, [n]: { ...v[n], monto } }))} /><div class="campo"><label for={"bd-" + n}>Se paga el día</label><select id={"bd-" + n} onChange={(x) => setF((v) => ({ ...v, [n]: { ...v[n], dia: +x.target.value } }))}>{Array.from({ length: 31 }, (_, i) => <option value={i + 1} selected={f.dia === i + 1}>{i + 1}</option>)}</select></div></div>)}</>, b: Object.values(fijos).some((f) => f.monto) ? "Terminar" : "Terminar sin pagos fijos" }];
  const p = pasos[paso];
  return <main class={"pantalla bienvenida p" + paso}><section class="portada">{paso > 0 && <header class="barra-alta"><button class="redondo" aria-label="Regresar" onClick={() => setP(paso - 1)}><ChevronLeft size={22} aria-hidden="true" /></button><p>Paso {paso} de 3</p></header>}
    {paso === 0 && <><h1 class="lema">Tu dinero, tan claro como el agua</h1><p class="bajada">Mira cuánto te queda para la quincena. Cada gasto baja el nivel y cada pago lo sube.</p></>}
    <Lienzo acto="vitrolero" clase="vitrina" datos={{ nivel: NIVEL[paso] + (paso === 0 ? .58 : 0), ritmo: null }} /></section>
    <div class="mesa">{!p ? <><button class="boton ancho" onClick={() => setP(1)}>Empezar con lo mío</button><button class="boton suave ancho" onClick={() => acc.verEjemplo()}>Ver un ejemplo primero</button><button class="liga centro" onClick={() => arch.current.click()}>Ya tengo un respaldo</button><input ref={arch} type="file" accept=".json,application/json" hidden onChange={async (x) => { const f = x.target.files[0]; x.target.value = ""; if (!f) return; setE(""); try { abre("restaurar", { datos: await leerRespaldo(f) }); } catch (q) { setE(q.message); } }} />{err && <p class="error" role="alert">{err}</p>}<p class="ayuda centro">{enClaude() ? "Esta es la versión de prueba. Conócela aquí y deja tus números reales para la versión instalada." : "Lo que anotes se queda guardado en este teléfono."}</p></>
      : <form onSubmit={(x) => { x.preventDefault(); if (paso === 3) fin(); else { setP(paso + 1); pide("ingreso", { nivel: NIVEL[paso + 1] }); } }}><h1 ref={tit} tabIndex={-1}>{p.t}</h1>{p.s && <p class="nota">{p.s}</p>}{p.c}<button class="boton ancho">{p.b}</button></form>}</div></main>;
}
const proxima = (dia, h) => { const [a, m] = h.split("-").map(Number), f = arma(a, m, dia); return f >= h ? f : m === 12 ? arma(a + 1, 1, dia) : arma(a, m + 1, dia); };
