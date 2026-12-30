import { useEffect, useRef, useState } from "preact/hooks";
import { usar, hoy, acc, aviso } from "../lib/tienda.js";
import * as tienda from "../lib/tienda.js";
import { exportar, aCSV, validar } from "../lib/modelo.js";
import { salud, entregar, fotos, enClaude, pedirFijo } from "../lib/disco.js";
import { diasDePago } from "../lib/periodos.js";
import { DIAS_SEMANA, corta, larga, mas, conAnio, relativa } from "../lib/fechas.js";
import { Hoja, CampoMonto, Elige, Interruptor, Partes, Dinero, Fila, catDe } from "./piezas.jsx";
import { Icono, Download, Upload, Copy, Wallet, RotateCcw } from "./iconos.jsx";
import { saldoCuenta } from "../lib/cuentas.js";
import { estado3D, inclina } from "./lienzo.jsx";

export function FormaPago({ v, pon }) { // cómo te pagan: la usan el inicio y los ajustes
  const dias = [...Array.from({ length: 30 }, (_, i) => [i + 1, `Día ${i + 1}`]), [31, "Último día"]], sig = diasDePago(v, hoy(), mas(hoy(), 70)).filter((x) => x.fecha > hoy()).slice(0, 3);
  return <><Elige id="fp-t" etiqueta="Me pagan" valor={v.tipo} pon={(tipo) => pon({ ...v, tipo })} opciones={[["quincena", "Cada quincena"], ["mes", "Cada mes"], ["semana", "Cada semana"], ["variable", "Sin fecha fija"]]} />
    {v.tipo === "quincena" && <div class="dos"><Elige id="fp-1" etiqueta="Primer pago" valor={v.d1} pon={(x) => pon({ ...v, d1: +x })} opciones={dias} /><Elige id="fp-2" etiqueta="Segundo pago" valor={v.d2} pon={(x) => pon({ ...v, d2: +x })} opciones={dias} /></div>}
    {v.tipo === "mes" && <Elige id="fp-m" etiqueta="Qué día" valor={v.dia} pon={(x) => pon({ ...v, dia: +x })} opciones={dias} />}{v.tipo === "semana" && <Elige id="fp-s" etiqueta="Qué día" valor={v.diaSemana} pon={(x) => pon({ ...v, diaSemana: +x })} opciones={DIAS_SEMANA.map((d, i) => [i, d[0].toUpperCase() + d.slice(1)])} />}
    {["quincena", "mes"].includes(v.tipo) && <Interruptor id="fp-a" etiqueta="Si cae en fin de semana, me pagan el viernes" valor={v.antes} pon={(antes) => pon({ ...v, antes })} />}
    <p class="ayuda suelta">{v.tipo === "variable" ? "Verás tu dinero por quincenas de calendario. Anotas cada ingreso cuando llegue." : `Siguen: ${sig.map((x) => corta(x.fecha)).join(", ")}.`}</p></>;
}
export async function leerRespaldo(f) { if (f.size > 3e7) throw new Error("Ese archivo es demasiado grande para ser un respaldo."); let o; try { o = JSON.parse(await f.text()); } catch { throw new Error("Ese archivo no es un respaldo de esta app."); } return validar(o); }
const cuenta = (e) => `${e.movimientos.length} ${e.movimientos.length === 1 ? "movimiento" : "movimientos"}, ${e.metas.length} ${e.metas.length === 1 ? "meta" : "metas"} y ${e.deudas.length} ${e.deudas.length === 1 ? "deuda" : "deudas"}`;

export function Restaurar({ d, cerrar }) { const e = d.datos; return <Hoja titulo="Cargar este respaldo" cerrar={cerrar}>{(fuera) => <><p class="fuerte chica">{cuenta(e)}</p><p class="ayuda suelta">{tienda.E.listo ? `Va a reemplazar lo que tienes ahora: ${cuenta(tienda.E)}.` : "Se carga completo en este teléfono."}</p><button class="boton ancho" onClick={() => { try { acc.restaurar(e); } catch (x) { aviso(x.message, { malo: true }); } fuera(); d.alCargar?.(); }}>Cargar respaldo</button><button class="boton suave ancho" onClick={fuera}>Cancelar</button></>}</Hoja>; }

export function Ajustes({ cerrar, abre }) {
  const e = usar(), a = e.ajustes, [pago, setP] = useState(a.pago), [sueldo, setS] = useState(a.sueldo), arch = useRef(), [copias, setC] = useState(null), [err, setE] = useState(""), [borra, setB] = useState(false), [red, setR] = useState(null), cambio = JSON.stringify(pago) !== JSON.stringify(a.pago) || sueldo !== a.sueldo;
  useEffect(() => { fotos().then(setC); pedirFijo().then(() => setR((x) => x)); if (navigator.serviceWorker?.controller) setR(true); else setR(false); }, []);
  const guarda = async () => { const ok = await entregar(`alcanza-respaldo-${hoy()}.json`, exportar(e)); if (ok) { acc.respaldado(); aviso("Respaldo guardado"); } else if (ok === null) setE("Aquí no se puede guardar archivos. Usa Copiar respaldo y pégalo en tus notas."); };
  const copia = async () => { try { await navigator.clipboard.writeText(exportar(e)); acc.respaldado(); aviso("Respaldo copiado. Pégalo en un lugar seguro"); } catch { setE("Este navegador no dejó copiar. Usa Guardar respaldo."); } };
  return <Hoja titulo="Ajustes" cerrar={cerrar} clase="alta">{(fuera) => <div class="ajustes">
    <section><h3>Tu pago</h3><FormaPago v={pago} pon={setP} />{pago.tipo !== "variable" && <CampoMonto id="aj-s" etiqueta="Cuánto te llega cada vez" valor={sueldo} pon={setS} ayuda="La app te pregunta el día que toca. Nunca lo suma sola." />}{cambio && <button class="boton ancho" onClick={() => { acc.ajustes({ pago, sueldo: pago.tipo === "variable" ? 0 : sueldo }); aviso("Guardado"); }}>Guardar cambios</button>}</section>
    <section><h3>Tus cuentas</h3><ul class="filas">{e.cuentas.map((c) => <li><Fila icono={<Wallet size={20} aria-hidden="true" />} titulo={c.nombre} der={<Dinero c={saldoCuenta(e, c.id)} />} alTocar={() => abre("cuenta", c)} /></li>)}</ul><button class="liga" onClick={() => abre("cuenta", {})}>Agregar cuenta</button></section>
    <section><h3>Orden</h3><ul class="filas"><li><Fila icono={<Icono de="casa" t={20} />} titulo="Pagos fijos" sub={`${e.fijos.length} guardados`} alTocar={() => abre("fijos")} /></li><li><Fila icono={<Icono de="etiqueta" t={20} />} titulo="Categorías y topes" sub={`${Object.keys(e.limites).length} con tope`} alTocar={() => abre("topes")} /></li></ul></section>
    <section><h3>Respaldo</h3><p class="ayuda suelta">Tus números viven solo en este teléfono. Si borras la app o los datos de Safari, se van con ella. {e.respaldo ? `Último respaldo: ${relativa(e.respaldo, hoy()).toLowerCase()}.` : "Aún no guardas ningún respaldo."}</p>
      <button class="boton ancho" onClick={guarda}><Download size={18} aria-hidden="true" />Guardar respaldo</button><button class="boton suave ancho" onClick={copia}><Copy size={18} aria-hidden="true" />Copiar respaldo</button><button class="boton suave ancho" onClick={() => arch.current.click()}><Upload size={18} aria-hidden="true" />Cargar un respaldo</button>
      <input ref={arch} type="file" accept=".json,application/json" hidden onChange={async (x) => { const f = x.target.files[0]; x.target.value = ""; if (!f) return; setE(""); try { abre("restaurar", { datos: await leerRespaldo(f) }); } catch (q) { setE(q.message); } }} />{err && <p class="error" role="alert">{err}</p>}
      <button class="liga" onClick={() => entregar(`alcanza-movimientos-${hoy()}.csv`, aCSV(e, (c) => catDe(e, c).nombre), "text/csv").then((ok) => ok && aviso("Lista guardada"))}>Bajar movimientos para Excel</button>
      {copias?.length > 0 && <details><summary>Copias automáticas de estos días</summary><ul class="simple">{copias.map((f) => <li><button onClick={() => abre("restaurar", { datos: f.datos })}><span><RotateCcw size={16} aria-hidden="true" /> {conAnio(f.fecha)}</span><span>{f.datos.movimientos.length} movimientos</span></button></li>)}</ul></details>}</section>
    <section><h3>Cómo se ve</h3><Partes nombre="Tema" valor={a.tema} pon={(tema) => acc.ajustes({ tema })} opciones={[["auto", "Como el teléfono"], ["claro", "Claro"], ["oscuro", "Oscuro"]]} /><Interruptor id="aj-o" etiqueta="Ocultar cantidades" valor={a.oculto} pon={(oculto) => acc.ajustes({ oculto })} />
      {!enClaude() && "DeviceOrientationEvent" in window && matchMedia("(pointer: coarse)").matches && <Interruptor id="aj-i" etiqueta="Mover el agua al inclinar el teléfono" valor={a.inclinar} pon={async (v) => { if (v && !(await activaInclinar(true))) { aviso("Tu teléfono no dio permiso para el movimiento.", { malo: true }); acc.ajustes({ inclinar: false }); return; } if (!v) apagaInclinar(); acc.ajustes({ inclinar: v }); }} />}</section>
    <section><h3>Estado</h3><ul class="estado"><li class={salud.idb || salud.local ? "si" : "no"}>{salud.idb && salud.local ? "Guardado en dos lugares del teléfono" : salud.idb || salud.local ? "Guardado en este teléfono" : "Este navegador no está guardando"}</li><li class={red ? "si" : "no"}>{red ? "Abre sin internet" : enClaude() ? "Esta vista de prueba necesita internet" : "Se prepara para abrir sin internet"}</li><li class={estado3D() === "listo" ? "si" : "no"}>{estado3D() === "listo" ? "Animaciones 3D activas" : "Sin 3D aquí, se usa la versión plana"}</li></ul></section>
    <section><h3>Empezar de cero</h3>{borra ? <div class="confirma"><p>Se borra todo lo de este teléfono, con sus copias automáticas. No se puede deshacer.</p><button class="boton suave" onClick={() => setB(false)}>Mejor no</button><button class="boton borra" onClick={() => { acc.borrarTodo(); fuera(); }}>Sí, borrar todo</button></div> : <button class="boton borra ancho" onClick={() => setB(true)}>Borrar todo</button>}</section></div>}</Hoja>;
}

let oyendo = false, base = null;
const gira = (o) => { if (o.gamma == null) return; base ??= o.beta; const g = Math.max(-35, Math.min(35, o.gamma)), b = Math.max(-25, Math.min(25, o.beta - base)); base += (o.beta - base) * .01; const x = -g / 110, z = -b / 130; if (Math.abs(x - gira.x) + Math.abs(z - gira.z) < .006) return; gira.x = x; gira.z = z; inclina(x, z); }; gira.x = gira.z = 0;
export async function activaInclinar(pide) { try { if (pide && DeviceOrientationEvent.requestPermission && (await DeviceOrientationEvent.requestPermission()) !== "granted") return false; } catch { return false; } if (!oyendo) { addEventListener("deviceorientation", gira); oyendo = true; } return true; }
export function apagaInclinar() { removeEventListener("deviceorientation", gira); oyendo = false; inclina(0, 0); }
