// Materiales propios. Todo se ilumina con el mismo "cuarto": pared, mesa y una ventana a la izquierda que se refleja en el vidrio.
import * as T from "three";
export const cuarto = { uPared: { value: new T.Color() }, uPiso: { value: new T.Color() }, uLuz: { value: 1 }, uT: { value: 0 } };
const COMUN = /* glsl */ `
uniform vec3 uPared; uniform vec3 uPiso; uniform float uLuz; uniform float uT;
float caja(vec2 p, vec2 b, float s){ vec2 d = abs(p) - b; return 1. - smoothstep(-s, s, max(d.x, d.y)); }
vec3 cuarto(vec3 d){
  float a = d.y * .5 + .5;
  vec3 c = mix(uPiso * .92, uPared * .96, smoothstep(.42, .5, a));
  c = mix(c, uPared * 1.12 + .06 * uLuz, smoothstep(.6, 1., a));
  vec3 L = normalize(vec3(-.74, .5, .58)), X = normalize(cross(vec3(0., 1., 0.), L)), Y = cross(L, X);
  float k = dot(d, L); if (k > .05) { vec2 q = vec2(dot(d, X), dot(d, Y)) / k;
    float v = caja(q, vec2(.3, .46), .03); v *= 1. - .85 * max(caja(vec2(q.x, 0.), vec2(.018, 1.), .012), caja(vec2(0., q.y - .06), vec2(1., .018), .012)); c += v * vec3(1., .98, .92) * 1.25 * uLuz; }
  vec3 M = normalize(vec3(.95, .25, .1)); float m = dot(d, M); if (m > .1) { vec2 q = vec2(d.z, d.y - .2) / m; c += caja(q, vec2(.08, .7), .08) * .38 * uLuz; }
  return c;
}
float azar(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float ruido(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y), mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec2 vUv;
void main(){ vUv = uv; vL = position; mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FR = "varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec2 vUv;\n";
const mat = (frag, u = {}, x = {}) => new T.ShaderMaterial({ uniforms: { ...cuarto, ...u }, vertexShader: x.vert || VERT, fragmentShader: COMUN + FR + frag, transparent: !!x.transparent, depthWrite: x.depthWrite ?? !x.transparent, side: x.side ?? T.FrontSide, premultipliedAlpha: true, blending: x.transparent ? T.CustomBlending : T.NormalBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
const col = (c) => ({ value: new T.Color(c) });

export const vidrio = (side, estrias = 0) => mat(/* glsl */ `
uniform float uEstrias; uniform float uAlto;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  if (uEstrias > 0.) { float a = atan(vL.z, vL.x), y = vL.y / uAlto, k = smoothstep(.06, .12, y) * (1. - smoothstep(.3, .36, y)); N = normalize(N + vec3(-sin(a), 0., cos(a)) * sin(a * uEstrias) * .34 * k); }
  float nv = clamp(dot(N, V), 0., 1.), F = .035 + .965 * pow(1. - nv, 4.2);
  vec3 r = cuarto(reflect(-V, N)); float brillo = smoothstep(1., 1.7, max(r.r, max(r.g, r.b)));
  float orilla = pow(1. - nv, 2.2);
  vec3 c = r * F + vec3(1.) * brillo * .62 + mix(uPared, vec3(.6, .84, .8), .6) * orilla * mix(.55, .2, uLuz);
  float al = clamp(F * .9 + brillo * .62 + orilla * .26, 0., 1.);
  gl_FragColor = vec4(c, al);
}`, { uEstrias: { value: estrias }, uAlto: { value: 1 } }, { transparent: true, side });

export const liquido = (color) => mat(/* glsl */ `
uniform vec3 uColor; uniform float uTope;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float nv = clamp(dot(N, V), 0., 1.);
  vec3 L = normalize(vec3(-.74, .5, .58)); vec3 claro = mix(uColor, vec3(1.), .28), hondo = uColor * uColor * .8 + uColor * .12;
  float g = clamp(dot(N, -L) * .5 + .5, 0., 1.);
  vec3 c = mix(claro, uColor, smoothstep(.0, .55, nv)); c = mix(c, hondo, smoothstep(.45, 1., nv) * .62);
  c += claro * pow(g, 3.) * .34 * uLuz; c += mix(uColor, vec3(1., .75, .6), .35) * pow(clamp(dot(N, normalize(vec3(.8, -.05, .6))), 0., 1.), 5.) * .34 * (1. - .5 * vL.y / max(uTope, .3)); c *= mix(.8, 1.06, smoothstep(0., 1., vL.y / max(uTope, .3)));
  float linea = smoothstep(.07, .0, uTope - vL.y); c = mix(c, claro, linea * .55);
  c += cuarto(refract(-V, N, .75)) * .05;
  gl_FragColor = vec4(c * mix(.72, 1., uLuz), 1.);
}`, { uColor: col(color), uTope: { value: 1 } });

export const superficie = (color) => mat(/* glsl */ `
uniform vec3 uColor;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float nv = clamp(dot(N, V), 0., 1.), F = .04 + .96 * pow(1. - nv, 3.);
  float r = vUv.x; vec3 claro = mix(uColor, vec3(1.), .34);
  vec3 c = mix(mix(uColor, claro, .5), claro, smoothstep(.5, 1., r)); c = mix(c, vec3(1.), smoothstep(.93, .985, r) * .45);
  c = mix(c, cuarto(reflect(-V, N)), F * .55);
  gl_FragColor = vec4(c * mix(.75, 1., uLuz), 1.);
}`, { uColor: col(color) }, { side: T.DoubleSide });

export const solido = (color, brillo = .3, veta = 0) => mat(/* glsl */ `
uniform vec3 uColor; uniform float uBrillo; uniform float uVeta;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN), L = normalize(vec3(-.74, .5, .58));
  float d = clamp(dot(N, L) * .55 + .5, 0., 1.), F = .04 + .96 * pow(1. - clamp(dot(N, V), 0., 1.), 4.);
  vec3 b = uColor; if (uVeta > 0.) b *= .86 + .2 * ruido(vec3(vL.x * 1.5, vL.y * 34., vL.z * 1.5)) + .05 * sin(vL.y * 70. + ruido(vL * 1.5) * 4.);
  vec3 c = b * (mix(.5, 1.12, d) * mix(.62, 1., uLuz)) + uPared * b * .16;
  c = mix(c, cuarto(reflect(-V, N)), clamp(F * uBrillo * 1.6 + uBrillo * .12, 0., 1.));
  gl_FragColor = vec4(c, 1.);
}`, { uColor: col(color), uBrillo: { value: brillo }, uVeta: { value: veta } });

export const lima = () => mat(/* glsl */ `
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); vec2 p = vL.xz / .2; float r = length(p), a = atan(p.y, p.x);
  vec3 cas = vec3(.36, .6, .12), pul = vec3(.8, .9, .42), bla = vec3(.97, .98, .84), c = cas;
  if (abs(vL.y) > .02) { float g = abs(sin(a * 4.)); float s = smoothstep(.1, .22, g * r) * (1. - smoothstep(.76, .8, r)); c = mix(bla, pul * (.9 + .14 * ruido(vec3(p * 9., 1.))), s); c = mix(c, cas, smoothstep(.88, .92, r)); }
  float d = clamp(dot(N, normalize(vec3(-.74, .5, .58))) * .4 + .66, 0., 1.1);
  c = c * d * mix(.7, 1., uLuz) + cuarto(reflect(-V, N)) * .06;
  gl_FragColor = vec4(c, 1.);
}`);

export const hielo = (side) => mat(/* glsl */ `
uniform float uVida;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  N = normalize(N + (vec3(ruido(vL * 5.), ruido(vL * 5. + 7.), ruido(vL * 5. + 13.)) - .5) * .22);
  float nv = clamp(dot(N, V), 0., 1.), F = .04 + .96 * pow(1. - nv, 3.4);
  vec3 r = cuarto(reflect(-V, N)), t = cuarto(refract(-V, N, .77));
  float gr = 0.; vec3 q = vL * 3.1; for (int i = 0; i < 2; i++) { float n = ruido(q + float(i) * 9.); gr += smoothstep(.045, 0., abs(n - .5)) * .5; q = q.yzx * 1.9; }
  float niebla = smoothstep(.35, .8, ruido(vL * 1.6 + 3.));
  vec3 agua = mix(vec3(.78, .93, .97), vec3(1.), .35) * mix(.7, 1., uLuz);
  float br = smoothstep(1.05, 1.7, max(r.r, max(r.g, r.b)));
  float al = clamp(.1 + F * .75 + gr * .3 + niebla * .16 + br * .55, 0., .96);
  vec3 c = mix(t * .35 + agua * .7, r, F * .6) + gr * .25 + br * .7;
  gl_FragColor = vec4(c * al, al) * uVida;
}`, { uVida: { value: 1 } }, { transparent: true, side });

export const petalo = (color) => mat(/* glsl */ `
uniform vec3 uColor;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float u = vUv.x, v = abs(vUv.y * 2. - 1.);
  float vena = smoothstep(.12, 0., abs(sin((vUv.y - .5) * 34. * (1.2 - u * .6)))) * (1. - u) * .3;
  vec3 c = mix(uColor * .42, uColor, smoothstep(.0, .42, u)); c = mix(c, mix(uColor, vec3(1., .82, .86), .5), smoothstep(.55, 1., u)); c -= vena * .3;
  float d = clamp(dot(N, normalize(vec3(-.74, .5, .58))) * .45 + .68, 0., 1.15);
  c = c * d * mix(.7, 1., uLuz) + uColor * pow(1. - clamp(dot(N, V), 0., 1.), 2.) * .25;
  gl_FragColor = vec4(c, 1.);
}`, { uColor: col(color) }, { side: T.DoubleSide });

export const sombra = (color) => mat(/* glsl */ `
uniform vec3 uColor; uniform float uTinte; uniform float uFuerza;
void main(){
  vec2 p = vUv * 2. - 1.; float r = length(p); vec2 q = (p - vec2(.24, -.05)) * vec2(.95, 1.25);
  float s = pow(clamp(1. - length(q), 0., 1.), 1.5) * .34 * uFuerza;
  float luz = pow(clamp(1. - length((p - vec2(.42, .05)) * vec2(1.6, 2.4)), 0., 1.), 1.3) * uTinte;
  float ag = max(0., 1. - smoothstep(.0, 1., r)); s *= smoothstep(0., .2, ag);
  vec3 c = mix(vec3(.10, .16, .16), uColor, clamp(luz * 1.6, 0., .9)); float al = clamp(s + luz * .55, 0., .8) * smoothstep(0., .15, ag);
  gl_FragColor = vec4(c * al, al);
}`, { uColor: col(color), uTinte: { value: 0 }, uFuerza: { value: 1 } }, { transparent: true });

export const charco = () => mat(/* glsl */ `
uniform float uR;
void main(){
  vec2 p = vUv * 2. - 1.; float a = atan(p.y, p.x), r = length(p), b = uR * (.86 + .14 * ruido(vec3(cos(a) * 1.6, sin(a) * 1.6, 4.)));
  float d = b - r; if (d < 0.) discard; float o = smoothstep(.0, .05, d); vec3 V = normalize(cameraPosition - vP), N = normalize(vec3(p.x / max(r, .01) * (1. - o), 1.4, -p.y / max(r, .01) * (1. - o)));
  vec3 c = cuarto(reflect(-V, N)); float al = mix(.55, .3, o); gl_FragColor = vec4(c * al, al);
}`, { uR: { value: .5 } }, { transparent: true });
