// Días de pago y periodos. Un periodo va de un día de pago hasta el día antes del siguiente.
import { arma, entre, mas, semanaDe, masMeses } from "./fechas.js";

export const PAGO_BASE = { tipo: "quincena", d1: 15, d2: 31, dia: 31, diaSemana: 5, antes: true };
export const NOMBRE = { quincena: "quincena", mes: "mes", semana: "semana", variable: "quincena" };
export const nombrePeriodo = (p) => NOMBRE[p.tipo];
export const articulo = (p) => (p.tipo === "mes" ? "este mes" : `esta ${NOMBRE[p.tipo]}`);
export const proximo = (p) => (p.tipo === "mes" ? "el próximo mes" : `la próxima ${NOMBRE[p.tipo]}`);

// Si el día cae en fin de semana y así lo pidió la persona, el pago llega el viernes anterior.
const habil = (iso, antes) => { const d = semanaDe(iso); return !antes ? iso : d === 6 ? mas(iso, -1) : d === 0 ? mas(iso, -2) : iso; };

// Días de pago entre dos fechas, ambas incluidas. clave: fecha nominal, que nunca cambia. fecha: cuándo cae de verdad.
export function diasDePago(cfg, desde, hasta, recibidos = {}) {
  const r = [], pon = (clave, antes) => {
    const normal = habil(clave, antes), rec = recibidos[clave];
    r.push({ clave, normal, fecha: rec && rec < normal ? rec : normal });
  };
  if (cfg.tipo === "semana") {
    let d = mas(desde, -14); d = mas(d, (cfg.diaSemana - semanaDe(d) + 7) % 7);
    for (; d <= mas(hasta, 14); d = mas(d, 7)) pon(d, false);
  } else {
    let [a, m] = mas(desde, -45).split("-").map(Number); const fin = mas(hasta, 45).slice(0, 7);
    for (;;) {
      const ym = `${a}-${String(m).padStart(2, "0")}`; if (ym > fin) break;
      if (cfg.tipo === "mes") pon(arma(a, m, cfg.dia), cfg.antes);
      else if (cfg.tipo === "variable") { pon(arma(a, m, 1), false); pon(arma(a, m, 16), false); }
      else { const x = arma(a, m, Math.min(cfg.d1, cfg.d2)), y = arma(a, m, Math.max(cfg.d1, cfg.d2)); pon(x, cfg.antes); if (y !== x) pon(y, cfg.antes); }
      if (++m > 12) { m = 1; a++; }
    }
  }
  r.sort((p, q) => (p.fecha < q.fecha ? -1 : p.fecha > q.fecha ? 1 : p.clave < q.clave ? -1 : 1));
  const unicos = r.filter((p, i) => !i || p.fecha !== r[i - 1].fecha); // dos pagos el mismo día cuentan como uno
  return unicos.filter((p) => p.fecha >= desde && p.fecha <= hasta);
}

export function periodoDe(cfg, dia, recibidos) {
  const l = diasDePago(cfg, mas(dia, -80), mas(dia, 80), recibidos);
  let i = l.length - 1; while (i >= 0 && l[i].fecha > dia) i--;
  const a = l[i], b = l[i + 1];
  return { clave: a.clave, inicio: a.fecha, fin: b.fecha, claveFin: b.clave, dias: entre(a.fecha, b.fecha), restan: entre(dia, b.fecha), dia };
}
export const anterior = (cfg, p, rec) => periodoDe(cfg, mas(p.inicio, -1), rec);
export const siguiente = (cfg, p, rec) => periodoDe(cfg, p.fin, rec);

// Fechas en que toca un pago que se repite. desde y hasta incluidas.
export const FRECUENCIAS = { periodo: "Cada quincena", semana: "Cada semana", catorcena: "Cada 14 días", mes: "Cada mes", bimestre: "Cada 2 meses", trimestre: "Cada 3 meses", anio: "Cada año" };
const MESES = { mes: 1, bimestre: 2, trimestre: 3, anio: 12 }, DIAS = { semana: 7, catorcena: 14 };
export function fechasDe(regla, desde, hasta, cfg, recibidos) {
  const ini = desde > regla.fecha ? desde : regla.fecha, r = [];
  if (ini > hasta) return r;
  if (regla.frecuencia === "periodo")
    return diasDePago(cfg, mas(desde, -10), mas(hasta, 10), recibidos).filter((p) => p.normal >= regla.fecha && p.fecha >= desde && p.fecha <= hasta).map((p) => ({ clave: p.clave, fecha: p.fecha }));
  if (DIAS[regla.frecuencia]) {
    const paso = DIAS[regla.frecuencia]; let n = Math.ceil(entre(regla.fecha, ini) / paso);
    for (let f = mas(regla.fecha, n * paso); f <= hasta; f = mas(regla.fecha, ++n * paso)) r.push({ clave: f, fecha: f });
    return r;
  }
  const paso = MESES[regla.frecuencia] || 1, [a, m] = regla.fecha.split("-").map(Number), [b, k] = ini.split("-").map(Number);
  let n = Math.max(0, Math.floor(((b - a) * 12 + k - m) / paso));
  for (let f = masMeses(regla.fecha, n * paso); f <= hasta; f = masMeses(regla.fecha, ++n * paso)) if (f >= ini) r.push({ clave: f, fecha: f });
  return r;
}
