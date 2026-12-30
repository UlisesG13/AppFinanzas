// Guardado en el teléfono. Cada cambio se escribe en IndexedDB y en localStorage; al abrir gana la copia más reciente que sea válida.
import { validar, APP } from "./modelo.js";
import { hoyISO, mas } from "./fechas.js";
const LLAVE = APP + ":datos";
let con = null;
function abrir() {
  con ||= new Promise((ok, mal) => {
    const r = indexedDB.open(APP, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); con = null; }; r.result.onclose = () => { con = null; }; ok(r.result); };
    r.onerror = () => { con = null; mal(r.error); }; r.onblocked = () => { con = null; mal(new Error("bloqueado")); };
  });
  return con;
}
async function tx(modo, fn) { const db = await abrir(); return new Promise((ok, mal) => { const t = db.transaction("kv", modo), q = fn(t.objectStore("kv")); t.oncomplete = () => ok(q?.result); t.onabort = t.onerror = () => mal(t.error); }); }
const plazo = (p, ms) => Promise.race([p, new Promise((_, mal) => setTimeout(() => mal(new Error("tardó")), ms))]);
export const salud = { idb: false, local: false, fijo: null };

export async function cargar() {
  const copias = [], pon = (x) => { if (x) try { copias.push(validar(x)); } catch { /* copia dañada: se usa la otra */ } };
  try { pon(await plazo(tx("readonly", (s) => s.get("datos")), 4000)); salud.idb = true; } catch { salud.idb = false; }
  try { pon(JSON.parse(localStorage.getItem(LLAVE))); salud.local = true; } catch { /* puede no existir */ }
  return copias.sort((a, b) => b.rev - a.rev)[0] || null;
}
let cola = Promise.resolve();
export function guardar(e) {
  let local = false;
  try { localStorage.setItem(LLAVE, JSON.stringify(e)); local = true; } catch { /* sin espacio o bloqueado */ }
  salud.local = local;
  cola = cola.catch(() => {}).then(() => plazo(tx("readwrite", (s) => { s.put(e, "datos"); s.put({ fecha: hoyISO(), datos: e }, "foto:" + hoyISO()); return s.delete(IDBKeyRange.bound("foto:0", "foto:" + mas(hoyISO(), -10))); }), 6000)).then(() => { salud.idb = true; return true; }, () => { salud.idb = false; return local; });
  return cola;
}
export async function fotos() { // copias automáticas de los últimos días
  try { const l = await plazo(tx("readonly", (s) => s.getAll(IDBKeyRange.bound("foto:", "foto:\uffff"))), 4000); return l.flatMap((f) => { try { return [{ fecha: f.fecha, datos: validar(f.datos) }]; } catch { return []; } }).reverse(); } catch { return []; }
}
export async function borrarTodo() { try { localStorage.removeItem(LLAVE); } catch { /* nada */ } try { await tx("readwrite", (s) => s.clear()); } catch { /* nada */ } }
export async function pedirFijo() { try { salud.fijo = (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { salud.fijo = false; } return salud.fijo; }
export function alCambiarFuera(f) { addEventListener("storage", (e) => { if (e.key === LLAVE && e.newValue) try { f(validar(JSON.parse(e.newValue))); } catch { /* nada */ } }); }

// Entregar un archivo: hoja de compartir en el teléfono, descarga en lo demás. true: entregado · false: cancelado · null: aquí no se puede
const usa = async (n) => { try { return (await window.claude?.use?.(n)) || null; } catch { return null; } };
export const enClaude = () => !!window.claude;
export async function entregar(nombre, texto, tipo = "application/json") {
  if (enClaude()) { const d = await usa("downloads"); if (!d) return null; try { await d.save({ filename: nombre, data: new Blob([texto], { type: tipo }) }); return true; } catch { return false; } }
  const f = new File([texto], nombre, { type: tipo });
  try { if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return true; } } catch (e) { if (e?.name === "AbortError") return false; }
  try { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true; } catch { return null; }
}
