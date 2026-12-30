// Una sola escena para toda la app. Cambia de "acto" según la pantalla: vitrolero (inicio), vasos (metas) o hielo (deudas).
// Dibuja solo cuando algo se mueve: en reposo no gasta batería.
import * as T from "three";
import * as M from "./materiales.js";
import { Recipiente, VITROLERO, VASO, llave, banco, limon, plano, Chorro, Gotas, Marqueta, Flor } from "./piezas.js";
T.ColorManagement.enabled = false;
export const JAMAICA = "#b8123f";
const suave = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), sale = (t) => 1 - Math.pow(1 - t, 3), rebota = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2), mez = (a, b, t) => a + (b - a) * t;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export class Escena {
  constructor(lienzo, { quieto = false } = {}) {
    this.c = lienzo; this.quieto = quieto; this.acto = null; this.an = []; this.t = 0; this.despierta = 0; this.incl = { x: 0, z: 0 };
    this.r = new T.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "low-power" }); this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.setClearColor(0, 0);
    this.cam = new T.PerspectiveCamera(26, 1, .1, 60); this.raiz = new T.Scene(); this.actos = {}; this.cuadro = this.cuadro.bind(this); this.arrastre();
  }
  tema(pared, piso, luz = 1) { M.cuarto.uPared.value.set(pared); M.cuarto.uPiso.value.set(piso); M.cuarto.uLuz.value = luz; this.mueve(); }
  medida(w, h) { if (!w || !h) return; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(w, h, false); this.encuadra(); this.mueve(); }
  encuadra() {
    if (!this.w || !this.acto) return; const a = this.w / this.h; this.cam.aspect = a; const e = this.acto === "vitrolero" ? { alto: 3.95, y: 1.5, x: this.lado ?? 0, pica: .235 } : this.acto === "vasos" ? { alto: 2.35, y: .74, x: 0, pica: .2 } : { alto: 2.3, y: .68, x: 0, pica: .24 };
    const d = e.alto / 2 / Math.tan((this.cam.fov * Math.PI) / 360) / Math.min(1, a / (this.acto === "vitrolero" ? .8 : 1.05)); this.dist = d;
    const semi = d * Math.tan((this.cam.fov * Math.PI) / 360) * a; this.cx = -e.x * semi; this.cam.position.set(this.cx, e.y + Math.sin(e.pica) * d, Math.cos(e.pica) * d); this.cam.lookAt(this.cx, e.y, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  proyecta(x, y, z) { const v = new T.Vector3(x, y, z).project(this.cam); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h }; }

  // --- animación -----------------------------------------------------------
  anima(ms, f, curva = suave) { return new Promise((fin) => { if (this.quieto) { f(1); this.mueve(); return fin(); } this.an.push({ t: 0, ms, f, curva, fin }); this.mueve(); }); }
  mueve(ms = 900) { this.despierta = Math.max(this.despierta, ms); if (!this.corre && !this.dormida) { this.corre = true; this.ult = performance.now(); requestAnimationFrame(this.cuadro); } }
  pausa(si) { this.dormida = si; if (!si) this.mueve(); }
  cuadro(ahora) {
    if (this.dormida || this.muerta) { this.corre = false; return; }
    const ms = Math.min(50, Math.max(1, ahora - this.ult)), dt = ms / 1000; this.ult = ahora; this.t += dt; M.cuarto.uT.value = this.t; this.despierta -= ms;
    for (const a of [...this.an]) { a.t += ms; const k = Math.min(1, a.t / a.ms); a.f(a.curva(k), k); if (k >= 1) { this.an.splice(this.an.indexOf(a), 1); a.fin(); } }
    const vivo = this.actos[this.acto]?.paso(dt) || 0;
    if (this.w) this.r.render(this.raiz, this.cam); this.cuadros = (this.cuadros || 0) + 1;
    if (vivo > .012 || this.an.length || this.despierta > 0) requestAnimationFrame(this.cuadro); else this.corre = false;
  }
  arrastre() {
    let x0 = 0, y0 = 0, act = false, mov = 0; const c = this.c;
    c.addEventListener("pointerdown", (e) => { act = true; mov = 0; x0 = e.clientX; y0 = e.clientY; this.actos[this.acto]?.toca?.(e); });
    c.addEventListener("pointermove", (e) => { if (!act) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = e.clientX; y0 = e.clientY; mov += Math.abs(dx) + Math.abs(dy); this.actos[this.acto]?.arrastra?.(dx, dy); this.mueve(); });
    const fin = () => { const a = this.actos[this.acto]; if (act && mov < 8) a?.pulsa?.(); else if (act && Math.abs(a?.suma || 0) > 42) this.alDeslizar?.(a.suma < 0 ? 1 : -1); act = false; }; c.addEventListener("pointerup", fin); c.addEventListener("pointercancel", () => { act = false; });
  }
  inclina(x, z) { this.incl.x = x; this.incl.z = z; this.mueve(300); }

  // --- actos ---------------------------------------------------------------
  pon(acto, datos, lado) {
    if (lado != null) this.lado = lado;
    if (this.acto !== acto) { if (this.acto) this.actos[this.acto].g.visible = false; this.acto = acto; const a = (this.actos[acto] ||= new { vitrolero: Vitrolero, vasos: Vasos, hielo: Hielo }[acto](this)); a.g.visible = true; this.encuadra(); a.entra?.(); }
    this.actos[acto].datos(datos); this.mueve();
  }
  hace(que, x) { return this.actos[this.acto]?.[que]?.(x) ?? Promise.resolve(); }
  reserva(acto, id) { const a = this.actos[acto], o = id ? a?.p.get(id) : a; if (o) o.ocupada = true; } // la animación que viene mueve el nivel, no el cambio de datos
  cierra() { this.muerta = true; this.r.dispose(); }
}

class Vitrolero {
  constructor(e) {
    this.e = e; const g = (this.g = new T.Group()); e.raiz.add(g); this.v = new Recipiente({ puntos: VITROLERO, color: JAMAICA, estrias: 22, fondo: .12 }); this.alto = .72; this.v.g.position.y = this.alto; this.giro = 0; this.vg = 0; this.turno = Promise.resolve();
    this.sombra = plano(M.sombra("#e0305f"), 5.2); g.add(this.sombra, banco(), this.v.g); this.ll = llave(); this.ll.position.set(0, this.alto + .24, .9); g.add(this.ll);
    this.vaso = new Recipiente({ puntos: [[0, .23], [.05, .24], [.34, .27], [.62, .3]], color: JAMAICA, grosor: .03, fondo: .05, lados: 36 }); this.vaso.g.position.set(4, 0, 1.28); this.vaso.g.visible = false; g.add(this.vaso.g);
    this.sv = plano(M.sombra("#e0305f"), 1.5, .006); this.sv.visible = false; g.add(this.sv);
    this.chorro = new Chorro(JAMAICA); this.lluvia = new Chorro(JAMAICA, .1); g.add(this.chorro.m, this.lluvia.m); this.gotas = new Gotas(40, new T.SphereGeometry(.03, 10, 8), M.liquido(JAMAICA)); g.add(this.gotas.m);
    this.flota = [[.34, .3, .2], [-.4, -.1, 1.7], [.02, -.46, 3.1]].map(([x, z, a]) => { const m = limon(); this.v.g.add(m); m.renderOrder = 3; return { m, x, z, a, r: 0 }; });
    this.marca = new T.Mesh(new T.TorusGeometry(1, .0125, 8, 90), M.solido("#ffffff", .2)); this.marca.rotation.x = Math.PI / 2; this.marca.renderOrder = 7; this.v.g.add(this.marca); this.ritmo = 0;
  }
  datos({ nivel, ritmo }) {
    if (this.ini === undefined) { this.ini = true; this.v.nivel = 0; this.meta = nivel; if (this.ocupada) this.ocupada = false; this.v.actualiza(); this.llena(nivel, 1500); }
    else if (Math.abs(nivel - this.meta) > 1e-4 && !this.ocupada) this.llena(nivel, 900);
    this.meta = nivel; if (ritmo !== this.ritmo) { const a = this.ritmo; this.ritmo = ritmo; this.e.anima(900, (k) => this.ponMarca(mez(a || ritmo, ritmo ?? 0, k))); } this.marca.visible = ritmo != null; this.e.aviso?.();
  }
  ponMarca(k) { const y = this.v.y0 + (this.v.y1 - this.v.y0) * k, r = this.v.p.r(y) + .012; this.marca.position.y = y; this.marca.scale.set(r, r, 1); }
  puntoMarca(k = this.ritmo ?? 0) { const y = this.v.y0 + (this.v.y1 - this.v.y0) * k, r = this.v.p.r(y); return this.e.proyecta(-r, this.alto + y, 0); }
  llena(a, ms) { const d = this.v.nivel; this.v.empuja((a - d) * 1.6, .5); return this.e.anima(ms, (k) => { this.v.nivel = mez(d, a, k); }); }
  entra() { this.v.empuja(.7, .3); }
  gasto(x) { return (this.turno = this.turno.then(() => this._gasto(x)).catch(() => {})); }
  async _gasto({ nivel, parte = .3 }) { // se abre la llave, se sirve un vaso y el nivel baja
    const { e, v, vaso } = this; this.ocupada = true; this.meta = nivel; vaso.nivel = 0; vaso.g.visible = this.sv.visible = true; const X = .0, Z = 1.2;
    const lugar = (x) => { vaso.g.position.set(x, 0, Z); this.sv.position.set(x, .006, Z); };
    await e.anima(520, (k) => { lugar(mez(-3.2, X, k)); }, sale); vaso.empuja(1, 0);
    const perilla = this.ll.userData.perilla, yb = this.alto + .24 - .22, lleno = .25 + Math.min(1, parte * 2.2) * .6, de = v.nivel;
    e.anima(200, (k) => { perilla.rotation.y = k * Math.PI / 2; }, sale); await e.anima(130, (k) => this.chorro.pon(X, Z, yb, mez(yb, vaso.y0, k), e.t));
    let n = 0; await e.anima(1050, (k) => { vaso.nivel = k * lleno; v.nivel = mez(de, nivel, k); this.chorro.pon(X, Z, yb, vaso.y, e.t); if (++n % 9 === 0) { vaso.golpe(0, 0, .02); this.gotas.lanza(1, X, vaso.y + .02, Z, .35, .6); v.golpe(0, .5, .012); } }, (t) => t);
    e.anima(220, (k) => { perilla.rotation.y = (1 - k) * Math.PI / 2; }); await e.anima(170, (k) => this.chorro.pon(X, Z, mez(yb, vaso.y, k), vaso.y, e.t, 1 - k * .5)); this.chorro.m.visible = false;
    if (e.quieto) { vaso.g.visible = this.sv.visible = false; } else e.anima(620, (k) => { lugar(mez(X, 3.6, k)); vaso.ix = -.25 * Math.sin(k * 3); }, (t) => t * t).then(() => { vaso.g.visible = this.sv.visible = false; });
    this.ocupada = false; if (Math.abs(this.meta - v.nivel) > 1e-3) this.llena(this.meta, 500);
  }
  ingreso(x) { return (this.turno = this.turno.then(() => this._ingreso(x)).catch(() => {})); }
  async _ingreso({ nivel }) { // cae agua desde arriba y el vitrolero se llena
    const { e, v } = this; this.ocupada = true; this.meta = nivel; const de = v.nivel, x = .12, z = .05, A = this.alto, cima = 4.6;
    await e.anima(260, (k) => this.lluvia.pon(x, z, cima, mez(cima, A + v.y, k), e.t), (t) => t * t); v.empuja(1.6, -.9); let n = 0;
    await e.anima(1500, (k) => { v.nivel = mez(de, nivel, k); this.lluvia.pon(x, z, cima, A + v.y, e.t); if (++n % 4 === 0) { v.golpe(x + (Math.random() - .5) * .3, z + (Math.random() - .5) * .3, .06); this.gotas.lanza(2, x, A + v.y + .03, z, .62, 1.1, A + v.y - .1); } }, suave);
    await e.anima(260, (k) => this.lluvia.pon(x, z, mez(cima, A + v.y, k), A + v.y, e.t), (t) => t * t); this.lluvia.m.visible = false; this.ocupada = false;
  }
  arrastra(dx) { this.v.empuja(dx * .035, 0); this.vg += dx * .02; }
  pulsa() { this.v.golpe((Math.random() - .5) * .8, .3, .07); this.v.empuja((Math.random() - .5) * 1.2, .8); this.gotas.lanza(6, .1, this.alto + this.v.y, .2, .6, .9, this.alto + this.v.y - .1); this.e.mueve(); }
  paso(dt) {
    const { v, e } = this; let s = v.paso(dt, e.incl.x, e.incl.z); v.actualiza(); if (this.vaso.g.visible) { s += this.vaso.paso(dt); this.vaso.actualiza(); }
    this.giro += this.vg * dt; this.vg *= Math.exp(-dt * 2.2); this.sombra.material.uniforms.uTinte.value = .75 * Math.sqrt(v.nivel);
    for (const f of this.flota) { f.a += (v.ix * 2 + this.vg) * dt; const c = Math.cos(this.giro), q = Math.sin(this.giro), R = Math.min(1, (v.p.r(v.y) - .3) / .62), x = (f.x * c - f.z * q) * R, z = (f.x * q + f.z * c) * R, y = v.altura(x, z), E = .08; f.m.visible = v.nivel > .035; f.m.position.set(x, y + .004, z); f.m.rotation.set(Math.atan((v.altura(x, z + E) - v.altura(x, z - E)) / (2 * E)) + .07 * Math.sin(f.a * 3), f.a, -Math.atan((v.altura(x + E, z) - v.altura(x - E, z)) / (2 * E))); }
    return s + this.gotas.paso(dt) + Math.abs(this.vg);
  }
}

class Fila { // lo que comparten metas y deudas: varias piezas en la mesa, una al frente
  constructor(e) { this.e = e; this.g = new T.Group(); e.raiz.add(this.g); this.p = new Map(); this.pos = 0; this.sel = 0; this.vg = 0; this.giro = 0; }
  coloca() { let i = 0; for (const [, o] of this.p) { const d = i++ - this.pos, a = Math.abs(d); o.g.position.set(Math.sign(d) * (1 - Math.exp(-a * 1.1)) * this.paso_, 0, -a * .75); o.g.visible = a < 3.2; } }
  va(i) { this.sel = i; const a = this.pos; if (Math.abs(a - i) < 1e-3) { this.pos = i; this.coloca(); return; } this.e.anima(520, (k) => { this.pos = mez(a, i, k); this.coloca(); }, sale); }
  arrastra(dx) { this.vg += dx * .05; this.suma = (this.suma || 0) + dx; } toca() { this.suma = 0; }
}
class Vasos extends Fila {
  constructor(e) { super(e); this.paso_ = 1.75; this.chorro = new Chorro("#fff", .06); this.gotas = new Gotas(30, new T.SphereGeometry(.024, 10, 8), M.liquido("#fff")); this.g.add(this.chorro.m, this.gotas.m); }
  datos({ lista, sel }) {
    for (const [k, o] of this.p) if (!lista.some((m) => m.id === k)) { this.g.remove(o.g); this.p.delete(k); }
    const orden = new Map(); for (const m of lista) { let o = this.p.get(m.id); if (!o) { o = this.arma(m); this.g.add(o.g); o.v.nivel = 0; o.meta = -1; } orden.set(m.id, o); if (o.col !== m.color) { o.col = m.color; o.v.color(m.color); o.som.material.uniforms.uColor.value.set(m.color); } if (Math.abs(o.meta - m.avance) > 1e-4 && !o.ocupada) { o.meta = m.avance; const d = o.v.nivel; o.v.empuja(.8, .3); this.e.anima(1100, (k) => { o.v.nivel = mez(d, m.avance, k); }); } if (!o.ocupada) this.servido(o, m.avance >= 1); }
    this.p = orden; const i = Math.max(0, lista.findIndex((m) => m.id === sel)); if (this.listo) this.va(i); else { this.pos = this.sel = i; this.listo = true; } this.coloca();
  }
  arma(m) {
    const g = new T.Group(), v = new Recipiente({ puntos: VASO, color: m.color, grosor: .035, fondo: .1, lados: 44, tope: .9 }), som = plano(M.sombra(m.color), 2.2); g.add(som, v.g);
    const adorno = new T.Group(), pop = new T.Mesh(new T.CylinderGeometry(.034, .034, 1.75, 14), M.solido("#fdfdf8", .3)); pop.position.set(.13, .98, -.06); pop.rotation.z = -.19; const l = limon(); l.scale.setScalar(1.15); l.position.set(-.42, 1.26, .12); l.rotation.set(Math.PI / 2, 0, .35); adorno.add(pop, l); adorno.visible = false; g.add(adorno); return { g, v, som, adorno };
  }
  servido(o, si) { if (si && !o.adorno.visible) { o.adorno.visible = true; this.e.anima(700, (k) => { o.adorno.position.y = (1 - k) * 1.4; o.adorno.scale.setScalar(Math.max(.01, k)); }, rebota); } else if (!si) o.adorno.visible = false; }
  async aporta({ id, avance }) {
    const o = this.p.get(id); if (!o) return; const e = this.e; o.ocupada = true; o.meta = avance; const de = o.v.nivel, c = this.chorro, x = () => o.g.position.x + .02; c.m.material.uniforms.uColor.value.set(o.col); this.gotas.m.material.uniforms.uColor.value.set(o.col);
    if (avance > de) { await e.anima(220, (k) => c.pon(x(), 0, 2.9, mez(2.9, o.v.y, k), e.t), (t) => t * t); let n = 0; await e.anima(1150, (k) => { o.v.nivel = mez(de, avance, k); c.pon(x(), 0, 2.9, o.v.y, e.t); if (++n % 6 === 0) { o.v.golpe(.02, 0, .035); this.gotas.lanza(2, x(), o.v.y + .02, 0, .42, .8, o.v.y - .1); } }); await e.anima(220, (k) => c.pon(x(), 0, mez(2.9, o.v.y, k), o.v.y, e.t), (t) => t * t); c.m.visible = false; }
    else await e.anima(800, (k) => { o.v.nivel = mez(de, avance, k); });
    o.ocupada = false; this.servido(o, avance >= 1);
  }
  arrastra(dx) { super.arrastra(dx); for (const [, o] of this.p) o.v.empuja(dx * .03, 0); }
  paso(dt) { let s = 0; for (const [, o] of this.p) if (o.g.visible) { s += o.v.paso(dt, this.e.incl.x, this.e.incl.z); o.v.actualiza(); o.som.material.uniforms.uTinte.value = .55 * Math.sqrt(o.v.nivel); } return s + this.gotas.paso(dt); }
}
class Hielo extends Fila {
  constructor(e) { super(e); this.paso_ = 1.95; this.gotas = new Gotas(46, new T.IcosahedronGeometry(.05, 0), M.hielo(T.FrontSide)); this.g.add(this.gotas.m); }
  datos({ lista, sel }) {
    for (const [k, o] of this.p) if (!lista.some((m) => m.id === k)) { this.g.remove(o.g); this.p.delete(k); }
    const orden = new Map(); for (const m of lista) { let o = this.p.get(m.id); if (!o) { o = new Marqueta(); o.av = m.avance; o.pon(m.avance, m.tam); this.g.add(o.g); } orden.set(m.id, o); o.tam = m.tam; if (!o.ocupada && (Math.abs(o.av - m.avance) > 1e-4 || o.t0 !== m.tam)) { const d = o.av; o.av = m.avance; this.e.anima(900, (k) => o.pon(mez(d, m.avance, k), m.tam)); } o.t0 = m.tam; }
    this.p = orden; const i = Math.max(0, lista.findIndex((m) => m.id === sel)); if (this.listo) this.va(i); else { this.pos = this.sel = i; this.listo = true; } this.coloca();
  }
  async abona({ id, avance }) { // el bloque se quiebra, gotea y se encoge
    const o = this.p.get(id); if (!o) return; const e = this.e, de = o.av; o.ocupada = true; o.av = avance; const x = o.g.position.x, lib = avance >= 1;
    if (!e.quieto) { this.gotas.lanza(16, x, o.alto * .8, .3, .9, 1.1); this.vg += 1.6; e.anima(260, (k) => { o.g.scale.set(1 + .05 * Math.sin(k * Math.PI), 1 - .07 * Math.sin(k * Math.PI), 1 + .05 * Math.sin(k * Math.PI)); }); } let n = 0;
    await e.anima(lib ? 2000 : 1300, (k) => { o.pon(Math.min(mez(de, avance, k), lib ? .9995 : 1), o.tam); if (++n % 7 === 0 && !e.quieto) this.gotas.lanza(1, x + (Math.random() - .5) * .7, o.alto * .6, .3, .3, .5); });
    if (lib) { await e.anima(1500, (k) => { o.pon(1, o.tam); o.flor.abre(.65 + k * .35); o.flor.g.position.y = .2 + Math.sin(k * Math.PI) * .5; o.flor.g.rotation.y = k * Math.PI * 2; o.flor.g.scale.setScalar(o.tam * mez(.6, .98, k)); }); } o.ocupada = false;
  }
  pulsa() { this.vg += 2.2; this.e.mueve(); }
  paso(dt) { this.giro += this.vg * dt; this.vg *= Math.exp(-dt * 2.4); let i = 0; for (const [, o] of this.p) { const a = Math.abs(i++ - this.pos) < .6 ? this.giro + .55 : .4 + i; o.bloque.rotation.y = a; if (!o.ocupada) o.flor.g.rotation.y = a; } return Math.abs(this.vg) + this.gotas.paso(dt); }
}
export { Flor };
