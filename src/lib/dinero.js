// Dinero exacto: todo se guarda y se suma en centavos enteros. Nunca se opera con decimales.
export const MAX = 99_999_999_999; // $999,999,999.99

export const entero = (n) => Number.isSafeInteger(n);

// "1,234.5" -> 123450. Devuelve null si no se entiende o si se pasa del máximo.
export function aCentavos(texto) {
  const t = String(texto ?? "").replace(/[\s,$]/g, "");
  const m = /^(\d*)(?:\.(\d{0,2})\d*)?$/.exec(t);
  if (!m || (!m[1] && !m[2])) return null;
  const n = Number(m[1] || 0) * 100 + Number((m[2] || "").padEnd(2, "0"));
  return entero(n) && n <= MAX ? n : null;
}

const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

// Texto para mostrar. Los centavos aparecen solo si los hay, o siempre con {fijo: true}.
export function pesos(c, { fijo = false, signo = false } = {}) {
  const neg = c < 0, a = Math.abs(c), ent = Math.floor(a / 100), cen = a % 100;
  const s = `$${miles(ent)}${cen || fijo ? "." + String(cen).padStart(2, "0") : ""}`;
  return (neg ? "−" : signo && c > 0 ? "+" : "") + s;
}
// Para cantidades aproximadas (por día, sugerencias): pesos cerrados hacia abajo.
export const cerrado = (c) => Math.floor(c / 100) * 100;
export const suma = (lista, f = (x) => x) => lista.reduce((t, x) => t + f(x), 0);
// Centavos -> texto editable en el teclado ("1234.5")
export const aTexto = (c) => (c == null ? "" : c % 100 === 0 ? String(c / 100) : `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`);
// saldo * tasa anual (en centésimas de punto) * días / 365, redondeado al centavo. BigInt para no perder precisión.
export function interes(saldo, tasaPB, dias) {
  if (saldo <= 0 || !tasaPB || dias <= 0) return 0;
  const num = BigInt(saldo) * BigInt(tasaPB) * BigInt(dias), den = 3_650_000n;
  return Number((num * 2n + den) / (den * 2n));
}
