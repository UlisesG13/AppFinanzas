// Fechas como texto AAAA-MM-DD. Las cuentas se hacen en UTC para que el horario de verano no mueva días.
const DIA = 86400000;
const ut = (iso) => { const [a, m, d] = iso.split("-").map(Number); return Date.UTC(a, m - 1, d); };
const de = (t) => new Date(t).toISOString().slice(0, 10);
export const esFecha = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ut(s)) && de(ut(s)) === s;
export const hoyISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const mas = (iso, n) => de(ut(iso) + n * DIA);
export const entre = (a, b) => Math.round((ut(b) - ut(a)) / DIA);
export const semanaDe = (iso) => new Date(ut(iso)).getUTCDay(); // 0 domingo
export const largoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate(); // m: 1 a 12
export const arma = (a, m, d) => `${a}-${String(m).padStart(2, "0")}-${String(Math.min(d, largoMes(a, m))).padStart(2, "0")}`;
// Suma meses conservando el día original: 31 ene + 1 = 28 feb, + 2 = 31 mar.
export function masMeses(iso, n) {
  const [a, m, d] = iso.split("-").map(Number), t = a * 12 + (m - 1) + n;
  return arma(Math.floor(t / 12), (t % 12) + 1, d);
}
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const SEM = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const DIAS_SEMANA = SEM;
export const corta = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MES[m - 1].slice(0, 3)}`; };
export const larga = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${SEM[semanaDe(iso)]} ${d} de ${MES[m - 1]}`; };
export const mesAnio = (iso) => { const [a, m] = iso.split("-").map(Number); return `${MES[m - 1]} de ${a}`; };
export const conAnio = (iso) => { const [a, m, d] = iso.split("-").map(Number); return `${d} de ${MES[m - 1]} de ${a}`; };
export function relativa(iso, hoy) {
  const n = entre(hoy, iso);
  if (n === 0) return "Hoy"; if (n === -1) return "Ayer"; if (n === 1) return "Mañana";
  if (n > 1 && n < 7) return SEM[semanaDe(iso)][0].toUpperCase() + SEM[semanaDe(iso)].slice(1);
  return corta(iso) + (iso.slice(0, 4) !== hoy.slice(0, 4) ? ` ${iso.slice(0, 4)}` : "");
}
