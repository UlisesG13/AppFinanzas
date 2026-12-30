// Formas: vitrolero, vasos, bloque de hielo, flor de jamaica, llave y rebanadas de limón. Todas se generan aquí, sin modelos externos.
import * as T from "three";
import * as M from "./materiales.js";
const TAU = Math.PI * 2, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function perfil(puntos, n = 48) { // [altura, radio] -> radio suave en cualquier altura
  const c = new T.CatmullRomCurve3(puntos.map(([y, r]) => new T.Vector3(r, y, 0)), false, "centripetal").getPoints(n * 4), alto = puntos.at(-1)[0], base = puntos[0][0], t = [];
  for (let i = 0, k = 0; i <= n; i++) { const y = base + ((alto - base) * i) / n; while (k < c.length - 2 && c[k + 1].y < y) k++; const a = c[k], b = c[k + 1], f = lim((y - a.y) / (b.y - a.y || 1)); t.push(a.x + (b.x - a.x) * f); }
  const r = (y) => { const f = lim((y - base) / (alto - base)) * n, i = Math.min(n - 1, f | 0); return t[i] + (t[i + 1] - t[i]) * (f - i); };
  return { r, alto, base, d: (y) => (r(y + .02) - r(y - .02)) / .04 };
}

export class Recipiente { // vidrio + líquido con oleaje
  constructor({ puntos, grosor = .05, fondo = .1, color, tope = .84, lados = 64, estrias = 0 }) {
    this.g = new T.Group(); this.p = perfil(puntos); this.grosor = grosor; this.fondo = fondo; this.lados = lados;
    this.y0 = fondo; this.y1 = this.p.alto * tope; this.nivel = 0; this.ondas = []; this.ix = 0; this.iz = 0; this.vx = 0; this.vz = 0; this.fase = 0; this.amp = 0;
    const fuera = [], n = 40; fuera.push(new T.Vector2(.001, 0)); for (let i = 0; i <= n; i++) { const y = (this.p.alto * i) / n; fuera.push(new T.Vector2(this.p.r(y), y)); }
    const R = this.p.r(this.p.alto); fuera.push(new T.Vector2(R + .012, this.p.alto + .018), new T.Vector2(R - grosor * .5, this.p.alto + .036), new T.Vector2(R - grosor, this.p.alto + .012));
    for (let i = n; i >= 0; i--) { const y = Math.max(fondo, (this.p.alto * i) / n); fuera.push(new T.Vector2(this.p.r(y) - grosor, y)); } fuera.push(new T.Vector2(.001, fondo));
    const geo = new T.LatheGeometry(fuera, lados + 16);
    this.atras = new T.Mesh(geo, M.vidrio(T.BackSide, estrias)); this.frente = new T.Mesh(geo, M.vidrio(T.FrontSide, estrias)); this.atras.renderOrder = 1; this.frente.renderOrder = 6;
    for (const m of [this.atras, this.frente]) m.material.uniforms.uAlto.value = this.p.alto;
    const F = (this.filas = 18), A = (this.aros = 9), L = lados;
    this.cuerpo = this.malla(L, F, M.liquido(color)); this.tapa = this.malla(L, A, M.superficie(color)); this.cuerpo.renderOrder = this.tapa.renderOrder = 2;
    const uv = this.tapa.geometry.attributes.uv; for (let j = 0, k = 0; j <= A; j++) for (let i = 0; i <= L; i++, k++) uv.setXY(k, j / A, i / L);
    this.g.add(this.atras, this.cuerpo, this.tapa, this.frente); this.actualiza();
  }
  malla(L, F, mat) {
    const g = new T.BufferGeometry(), n = (L + 1) * (F + 1), ix = [];
    for (const [a, k] of [["position", 3], ["normal", 3], ["uv", 2]]) g.setAttribute(a, new T.BufferAttribute(new Float32Array(n * k), k).setUsage(T.DynamicDrawUsage));
    for (let j = 0; j < F; j++) for (let i = 0; i < L; i++) { const a = j * (L + 1) + i, b = a + L + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(ix); const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  }
  color(c) { this.cuerpo.material.uniforms.uColor.value.set(c); this.tapa.material.uniforms.uColor.value.set(c); }
  get y() { return this.y0 + (this.y1 - this.y0) * this.nivel; }
  altura(x, z) { // altura de la superficie en un punto
    let h = this.y + this.ix * x + this.iz * z + this.amp * Math.sin(x * 5.2 + this.fase) * Math.cos(z * 4.1 - this.fase * .7);
    for (const o of this.ondas) { const d = Math.hypot(x - o.x, z - o.z), f = o.t * 2.4; if (d < f) h += o.a * Math.exp(-o.t * 2.1) * Math.exp(-(f - d) * 1.4) * Math.sin((d - f) * 13); }
    return lim(h, this.y0 + .004, this.p.alto - .01);
  }
  golpe(x, z, a = .05) { if (this.ondas.length < 7) this.ondas.push({ x, z, a, t: 0 }); }
  empuja(x, z) { this.vx = lim(this.vx + x, -2.4, 2.4); this.vz = lim(this.vz + z, -2.4, 2.4); }
  paso(dt, gx = 0, gz = 0) { // resorte amortiguado; gx y gz son la inclinación del teléfono
    const s = lim(this.nivel * 5, .15, 1); this.vx += (-(this.ix - gx) * 58 - this.vx * 2.5) * dt; this.vz += (-(this.iz - gz) * 58 - this.vz * 2.5) * dt;
    this.ix = lim(this.ix + this.vx * dt, -.42 * s, .42 * s); this.iz = lim(this.iz + this.vz * dt, -.42 * s, .42 * s);
    const e = Math.abs(this.vx) + Math.abs(this.vz); this.amp += (Math.min(.03, e * .02) - this.amp) * Math.min(1, dt * 3); this.fase += dt * 7;
    this.ondas = this.ondas.filter((o) => (o.t += dt) < 2.4); return e + this.amp * 20 + this.ondas.length * .1 + Math.abs(this.ix - gx) + Math.abs(this.iz - gz);
  }
  actualiza() {
    const hay = this.nivel > .002; this.cuerpo.visible = this.tapa.visible = hay; if (!hay) return;
    const L = this.lados, F = this.filas, A = this.aros, bp = this.cuerpo.geometry.attributes, tp = this.tapa.geometry.attributes, gr = this.grosor + .004; let k = 0;
    const cs = (this.cs ||= Array.from({ length: L + 1 }, (_, i) => [Math.cos((i / L) * TAU), Math.sin((i / L) * TAU)])), r0 = this.p.r(this.y) - gr, top = cs.map(([c, s]) => this.altura(c * r0, s * r0));
    for (let j = 0; j <= F; j++) for (let i = 0; i <= L; i++, k++) { const y = this.y0 + (top[i] - this.y0) * (j / F), r = this.p.r(y) - gr, [c, s] = cs[i], d = this.p.d(y), q = 1 / Math.hypot(1, d); bp.position.setXYZ(k, c * r, y, s * r); bp.normal.setXYZ(k, c * q, -d * q, s * q); }
    k = 0;
    for (let j = 0; j <= A; j++) for (let i = 0; i <= L; i++, k++) {
      const [c, s] = cs[i], R = this.p.r(top[i]) - gr, x = (c * R * j) / A, z = (s * R * j) / A, y = j === A ? top[i] : this.altura(x, z), e = .03;
      const nx = -(this.altura(x + e, z) - this.altura(x - e, z)) / (2 * e), nz = -(this.altura(x, z + e) - this.altura(x, z - e)) / (2 * e), q = 1 / Math.hypot(nx, 1, nz);
      tp.position.setXYZ(k, x, y, z); tp.normal.setXYZ(k, nx * q, q, nz * q);
    }
    bp.position.needsUpdate = bp.normal.needsUpdate = tp.position.needsUpdate = tp.normal.needsUpdate = true; this.cuerpo.material.uniforms.uTope.value = this.y;
  }
}
export const VITROLERO = [[0, .8], [.1, .87], [.5, .97], [1.1, 1], [1.6, .95], [1.92, .78], [2.06, .7], [2.2, .72], [2.32, .78]];
export const VASO = [[0, .33], [.08, .345], [.6, .4], [1.24, .47]];

export function limon() { const m = new T.Mesh(new T.CylinderGeometry(.2, .2, .05, 36, 1), M.lima()); return m; }

export function llave() { // la llave del vitrolero, con su perilla
  const g = new T.Group(), metal = M.solido("#dfe6e3", .9), per = M.solido("#fdfdf8", .5);
  const cil = (r, h, m, x, y, z, rx = 0) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, h, 22), m); c.position.set(x, y, z); c.rotation.x = rx; g.add(c); return c; };
  cil(.13, .06, metal, 0, 0, .02, Math.PI / 2); cil(.065, .3, metal, 0, 0, .16, Math.PI / 2); cil(.09, .2, metal, 0, 0, .3); cil(.055, .16, metal, 0, -.14, .3);
  const p = new T.Group(); p.position.set(0, .13, .3); const v = new T.Mesh(new T.CylinderGeometry(.03, .03, .1, 12), metal); v.position.y = .03; const t = new T.Mesh(new T.CapsuleGeometry(.05, .24, 6, 14), per); t.rotation.z = Math.PI / 2; t.position.y = .1; p.add(v, t); g.add(p);
  g.userData.perilla = p; return g;
}
export function banco() { // base de madera torneada
  const p = [[.001, 0], [.86, 0], [.9, .05], [.86, .11], [.7, .18], [.62, .3], [.66, .44], [.84, .54], [.93, .6], [.95, .67], [.92, .72], [.001, .72]].map(([x, y]) => new T.Vector2(x, y));
  return new T.Mesh(new T.LatheGeometry(new T.SplineCurve(p).getPoints(70), 56), M.solido("#a8622c", .22, 1));
}
export function plano(mat, s, y = .004) { const m = new T.Mesh(new T.PlaneGeometry(s, s), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 0; return m; }

export class Chorro { // columna de agua que cae
  constructor(color, r = .045) { this.r = r; this.m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 18, 26, true), M.liquido(color)); this.m.renderOrder = 4; this.m.frustumCulled = false; this.m.visible = false; this.base = this.m.geometry.attributes.position.array.slice(); }
  pon(x, z, arriba, abajo, t, grueso = 1) {
    const h = arriba - abajo; this.m.visible = h > .01 && grueso > .02; if (!this.m.visible) return; const a = this.m.geometry.attributes.position, b = this.base;
    for (let i = 0; i < a.count; i++) { const v = b[i * 3 + 1] + .5, y = v * h, ca = arriba - (abajo + y), r = this.r * grueso * (1 / Math.sqrt(1 + ca * .8)) * (1 + .13 * Math.sin(y * 21 + t * 30) + .06 * Math.sin(y * 47 + t * 41)); a.setXYZ(i, b[i * 3] * r + Math.sin(y * 7 + t * 18) * .006, y, b[i * 3 + 2] * r); }
    a.needsUpdate = true; this.m.position.set(x, abajo, z); this.m.material.uniforms.uTope.value = h;
  }
}
export class Gotas { // salpicaduras y pedacitos
  constructor(n, geo, mat) { this.m = new T.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.renderOrder = 5; this.v = []; this.n = n; this.o = new T.Object3D(); this.pinta(); }
  lanza(k, x, y, z, f = 1, tam = 1, suelo = 0) { for (let i = 0; i < k && this.v.length < this.n; i++) { const a = Math.random() * TAU, q = (.3 + Math.random() * .8) * f; this.v.push({ x, y, z, vx: Math.cos(a) * q, vz: Math.sin(a) * q, vy: (1.3 + Math.random() * 1.5) * f, s: (.5 + Math.random() * .8) * tam, t: 0, g: Math.random() * 6, suelo }); } }
  paso(dt) { for (const p of this.v) { p.t += dt; p.vy -= 7.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.g += dt * 5; } this.v = this.v.filter((p) => p.y > p.suelo && p.t < 2); this.pinta(); return this.v.length; }
  pinta() { for (let i = 0; i < this.n; i++) { const p = this.v[i]; if (p) { this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(p.g, p.g * .7, 0); this.o.scale.setScalar(p.s); } else { this.o.position.set(0, -9, 0); this.o.scale.setScalar(0); } this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}

export class Flor { // flor de jamaica: cinco pétalos que se abren
  constructor(color = "#d3204f") {
    this.g = new T.Group(); this.g.rotation.order = 'XYZ'; this.mat = M.petalo(color); this.pet = []; const U = 16, V = 12;
    for (let i = 0; i < 5; i++) { const geo = new T.PlaneGeometry(1, 1, U, V), m = new T.Mesh(geo, this.mat); m.rotation.y = (i / 5) * TAU; this.g.add(m); this.pet.push(m); }
    this.U = U; this.V = V; const pis = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(.016, .022, .4, 10), M.solido("#f6b8b0", .2)); c.position.y = .2; pis.add(c);
    const po = M.solido("#f7c531", .2), eg = new T.SphereGeometry(.022, 10, 8); for (let i = 0; i < 16; i++) { const s = new T.Mesh(eg, po), a = i * 2.4; s.position.set(Math.cos(a) * .045, .2 + i * .013, Math.sin(a) * .045); pis.add(s); } this.g.add(pis); this.abre(.35);
  }
  abre(k) { // 0 botón, 1 abierta
    if (k === this.k) return; this.k = k; const { U, V } = this;
    this.pet.forEach((m, n) => { const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv; for (let j = 0, i = 0; j <= V; j++) for (let q = 0; q <= U; q++, i++) { const u = q / U, v = j / V, w = v * 2 - 1, an = Math.pow(u, .6) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 5))) * .36 * (.5 + .5 * k), inc = (1.42 - k * .92) - u * k * .42, l = u * .62, on = Math.sin(w * 9 + n) * .022 * u * u; p.setXYZ(i, Math.cos(inc) * l + .02, Math.sin(inc) * l + on - Math.abs(w) * w * w * .05 * k + (1 - w * w) * -.03 * u, w * an); uv.setXY(i, u, v); } p.needsUpdate = true; m.geometry.computeVertexNormals(); });
  }
}

export class Marqueta { // bloque de hielo con una flor adentro; se encoge y se redondea al derretirse
  constructor() {
    this.g = new T.Group(); this.S = 13; this.geo = new T.BoxGeometry(1, 1, 1, this.S, this.S, this.S); this.b = this.geo.attributes.position.array.slice();
    this.a = new T.Mesh(this.geo, M.hielo(T.BackSide)); this.f = new T.Mesh(this.geo, M.hielo(T.FrontSide)); this.a.renderOrder = 3; this.f.renderOrder = 4;
    this.flor = new Flor(); this.charco = plano(M.charco(), 2.6, .006); this.charco.renderOrder = 1; this.sombra = plano(M.sombra("#9ad8e6"), 3.2, .003); this.bloque = new T.Group(); this.bloque.add(this.a, this.f); this.g.add(this.sombra, this.charco, this.bloque, this.flor.g); this.k = -1; this.pon(0, 1);
  }
  pon(avance, tam = 1) {
    const q = avance + tam * 10; if (Math.abs(q - this.k) < 1e-4) return; this.k = q;
    const vive = Math.cbrt(Math.max(0, 1 - avance)), W = 1.02 * tam * vive, H = 1.3 * tam * vive, r = (.09 + .32 * avance) * Math.min(W, H), p = this.geo.attributes.position, c = new T.Vector3(), d = new T.Vector3(), hx = W / 2 - r, hy = H / 2 - r;
    const on = (x, y, z) => Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 - y * 2.9);
    for (let i = 0; i < p.count; i++) { const x = this.b[i * 3] * W, y = this.b[i * 3 + 1] * H, z = this.b[i * 3 + 2] * W; c.set(lim(x, -hx, hx), lim(y, -hy, hy), lim(z, -hx, hx)); d.set(x, y, z).sub(c); if (d.lengthSq() < 1e-9) d.set(0, 1, 0); d.normalize().multiplyScalar(r + on(x, y, z) * (.012 + .05 * avance) * tam); p.setXYZ(i, c.x + d.x, c.y + d.y + H / 2, c.z + d.z); }
    p.needsUpdate = true; this.geo.computeVertexNormals(); this.bloque.visible = vive > .02;
    this.charco.material.uniforms.uR.value = (.3 + .3 * Math.sqrt(avance)) * tam * (avance >= 1 ? .8 : 1); this.charco.visible = avance > .01 && avance < 1; this.sombra.scale.setScalar(Math.max(.35, tam * (.4 + .6 * vive)));
    const libre = avance >= 1; this.alto = H; const e = tam * (libre ? .98 : Math.min(.92, .5 + vive * .42)); this.flor.g.scale.setScalar(e); this.flor.g.position.y = libre ? .2 : Math.max(.03, H * .28); this.flor.g.rotation.x = libre ? .5 : .12; this.flor.abre(libre ? 1 : .3 + avance * .35);
  }
}
