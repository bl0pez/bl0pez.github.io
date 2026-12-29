// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Vegetación procedural: geometrías que se dibujan muchas veces (instanciadas) y se mueven con un mismo viento.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const viento = { uT: { value: 0 }, uViento: { value: 1 } };
/** Color que toman las hojas según la hora: de noche se apagan y tiran a azul. */
export const tinte = { value: new THREE.Vector3(1, 1, 1) };
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function lienzo(w, h, f) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;

const texturas = {
  hojas: (h = 95) => lienzo(512, 512, (g) => {
    const r = rng(7);
    for (let i = 0; i < 120; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 200, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, l = 26 + r() * 20 + (i / 120) * 12;
      g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.scale(0.75 + r() * 0.5, 0.75 + r() * 0.5);
      g.fillStyle = hsl(h - 12 + r() * 24, 42 + r() * 16, l); g.beginPath(); g.moveTo(0, -34); g.bezierCurveTo(24, -16, 20, 16, 0, 34); g.bezierCurveTo(-20, 16, -24, -16, 0, -34); g.fill();
      g.strokeStyle = hsl(h, 35, l + 12); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 34); g.stroke(); g.restore();
    }
  }),
  aguja: () => lienzo(256, 512, (g) => {
    const r = rng(5); g.lineCap = 'round';
    g.strokeStyle = '#4a3524'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 512); g.lineTo(128, 30); g.stroke();
    for (let i = 0; i < 620; i++) { const y = 505 - (i / 620) * 480, s = i % 2 ? 1 : -1, l = (22 + 92 * Math.min(1, (y + 40) / 330)) * (0.6 + r() * 0.45); g.strokeStyle = hsl(118 + r() * 34, 28 + r() * 16, 14 + r() * 20); g.lineWidth = 2.6 + r() * 1.6; g.beginPath(); g.moveTo(128, y); g.lineTo(128 + s * l, y - l * (0.35 + r() * 0.5)); g.stroke(); }
  }),
  fronda: (h = 88) => lienzo(256, 1024, (g) => {
    const r = rng(9); g.lineCap = 'round';
    for (let i = 0; i < 180; i++) { const k = i / 180, y = 1005 - k * 980, s = i % 2 ? 1 : -1, l = 118 * Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.84)) ** 0.7; g.strokeStyle = hsl(h - 8 + r() * 18, 45 + r() * 14, 22 + r() * 18); g.lineWidth = 8 - k * 3.5; g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + s * l * 0.6, y - 26, 128 + s * l, y - 8 - r() * 26); g.stroke(); }
    g.strokeStyle = hsl(70, 38, 42); g.lineWidth = 9; g.beginPath(); g.moveTo(128, 1024); g.lineTo(128, 24); g.stroke();
  }),
  corteza: (a = '#6b5643', b = '#3c2e23') => { const t = lienzo(256, 512, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 512); const r = rng(3); for (let i = 0; i < 900; i++) { g.strokeStyle = i % 3 ? b : '#8d7862'; g.globalAlpha = 0.14 + r() * 0.3; g.lineWidth = 1 + r() * 4; const x = r() * 256, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 16, y + 20 + r() * 70); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; },
  flor: (petalo, centro, n = 11) => lienzo(128, 128, (g) => { g.translate(64, 64); for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * 6.283); g.fillStyle = petalo; g.beginPath(); g.ellipse(0, -36, n > 6 ? 11 : 27, 25, 0, 0, 7); g.fill(); g.globalAlpha = 0.18; g.fillStyle = '#000'; g.beginPath(); g.ellipse(0, -22, 5, 14, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = centro; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); }),
};
const memo = new Map();
export const textura = (n, ...a) => { const k = n + a; if (!memo.has(k)) memo.set(k, texturas[n](...a)); return memo.get(k); };

/** Material de hoja: doble cara, se mece con el viento y deja pasar la luz del sol. */
export function materialHoja(map, { fuerza = 1, brillo = 0.5, color = '#ffffff', corte = 0.4 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, color, side: THREE.DoubleSide, roughness: 0.78, alphaTest: corte, alphaToCoverage: true, envMapIntensity: 0.7 });
  const vert = (s) => { Object.assign(s.uniforms, viento, { uTinte: tinte, uFuerza: { value: fuerza } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlex; uniform float uT, uViento, uFuerza; varying float vTono;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vec3 raizI = vec3(0.0);
        #ifdef USE_INSTANCING
          raizI = instanceMatrix[3].xyz;
        #endif
        float fI = dot(raizI.xz, vec2(0.7, 1.3));
        vTono = fract(sin(fI * 91.7) * 437.5);
        float rac = 0.6 + 0.4 * sin(uT * 0.45 + raizI.x * 0.12);
        transformed.x += aFlex * uFuerza * uViento * rac * (0.05 * sin(uT * 1.1 + fI) + 0.018 * sin(uT * 3.7 + position.y * 5.0 + position.x * 7.0));
        transformed.z += aFlex * uFuerza * uViento * rac * (0.035 * sin(uT * 0.9 + fI * 1.7) + 0.018 * sin(uT * 4.3 + position.z * 6.0 + position.y * 3.0));`); };
  m.onBeforeCompile = (s) => { vert(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTono; uniform vec3 uTinte;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.82, 0.9, 0.8), vec3(1.16, 1.08, 0.86), vTono) * uTinte;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); // la copa se ilumina como un volumen, no hoja por hoja')
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
        outgoingLight += diffuseColor.rgb * directionalLights[0].color * ${brillo.toFixed(2)} * 0.16 * pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 2.0);
      #endif
      #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'hoja' + brillo;
  const p = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: corte, side: THREE.DoubleSide });
  p.onBeforeCompile = vert; p.customProgramCacheKey = () => 'hojaProf';
  m.userData.prof = p; return m;
}

const con = (g, flex) => { const n = g.attributes.position.count; g.setAttribute('aFlex', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => (typeof flex === 'function' ? flex(g.attributes.position, i) : flex)), 1)); return g.index ? g.toNonIndexed() : g; };
function tubo(puntos, r0, r1, lados = 8, seg = 6) {
  const c = new THREE.CatmullRomCurve3(puntos), g = new THREE.TubeGeometry(c, seg, 1, lados, false), p = g.attributes.position, uv = g.attributes.uv, L = c.getLength();
  for (let i = 0; i <= seg; i++) { const k = i / seg, o = c.getPointAt(k), r = r0 + (r1 - r0) * k; for (let j = 0; j <= lados; j++) { const q = i * (lados + 1) + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * r, o.y + (p.getY(q) - o.y) * r, o.z + (p.getZ(q) - o.z) * r); uv.setXY(q, uv.getY(q) * Math.max(1, Math.round(r0 * 7)), k * L * 0.6); } }
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Tarjeta de hojas con la normal hacia fuera de la copa. */
function tarjeta(w, h, pos, rot, centro, base = false) {
  const g = new THREE.PlaneGeometry(w, h); if (base) g.translate(0, h / 2, 0); g.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), V(1, 1, 1)));
  const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)).sub(centro).normalize(); v.y += 0.35; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g;
}

/** Árbol de hoja ancha. Tronco de radio 0,3 y unos 6 m de alto. */
export function arbol(semilla, detalle = 1) {
  const r = rng(semilla), alt = 2.1 + r() * 0.5, copa = V((r() - 0.5) * 0.5, alt + 2.1, (r() - 0.5) * 0.5), mad = [], hoj = [];
  mad.push(tubo([V(0, -0.3, 0), V(0.02, 0.35, 0.02), V((r() - 0.5) * 0.35, alt * 0.6, (r() - 0.5) * 0.35), copa.clone().setY(alt + 0.9)], 0.36, 0.14, 12, 9));
  const centros = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + r(), s = 0.9 + r() * 1.25, y = alt + 0.4 + r() * 2.4, f = V(Math.cos(a) * s, y, Math.sin(a) * s), o = V(0, alt * (0.65 + r() * 0.5), 0); mad.push(tubo([o, V(f.x * 0.45, (o.y + f.y) / 2 + 0.05, f.z * 0.45), f], 0.11, 0.025, 6, 5)); centros.push(f); }
  for (let i = 0; i < 13; i++) { const a = r() * 6.28, u = r() * 2 - 1, q = Math.sqrt(1 - u * u); centros.push(V(copa.x + Math.cos(a) * q * 1.75, copa.y + u * 1.35 + 0.3, copa.z + Math.sin(a) * q * 1.75)); }
  const porCentro = Math.round(30 * detalle), t = 0.62 / Math.sqrt(detalle);
  for (const c of centros) for (let i = 0; i < porCentro; i++) { const a = r() * 6.28, u = r() * 2 - 1, q = Math.sqrt(1 - u * u), d = 0.35 + r() * 0.42; hoj.push(tarjeta(t, t, V(c.x + Math.cos(a) * q * d, c.y + u * d * 0.75, c.z + Math.sin(a) * q * d), new THREE.Euler(r() * 3, r() * 6.28, r() * 3), copa)); }
  return { madera: con(mergeGeometries(mad), (p, i) => Math.max(0, p.getY(i) - 1.5) * 0.3), hoja: con(mergeGeometries(hoj), (p, i) => 0.3 * Math.max(0, p.getY(i) - 1.5)) };
}
export function pino(semilla, detalle = 1) {
  const r = rng(semilla), H = 7.2, mad = [tubo([V(0, -0.3, 0), V(0, H * 0.5, 0), V(0.05, H, 0)], 0.33, 0.03, 9, 8)], hoj = [], pisos = Math.round(17 * Math.sqrt(detalle));
  for (let i = 0; i < pisos; i++) { const k = i / (pisos - 1), y = 1.15 + k * (H - 1.35), l = 1.95 * (1 - k) ** 0.8 + 0.3, n = Math.round((11 - k * 5) * Math.sqrt(detalle)) + 2; for (let j = 0; j < n; j++) { const a = (j / n) * 6.28 + i * 1.3 + r() * 0.4, inc = 1.45 + 0.35 * (1 - k) + r() * 0.16; const g = new THREE.PlaneGeometry(l * 0.72, l, 1, 2); g.translate(0, l / 2, 0); g.rotateX(inc); g.rotateY(a); g.translate(0, y, 0); const p = g.attributes.position, nn = g.attributes.normal; for (let q = 0; q < p.count; q++) { const v = V(p.getX(q), 0.75, p.getZ(q)).normalize(); nn.setXYZ(q, v.x, v.y, v.z); } hoj.push(g); } }
  return { madera: con(mergeGeometries(mad), (p, i) => Math.max(0, p.getY(i) - 2) * 0.12), hoja: con(mergeGeometries(hoj), (p, i) => 0.12 * p.getY(i) + 0.2 * Math.hypot(p.getX(i), p.getZ(i))) };
}
function fronda(l, w, sube, cae, seg = 9) {
  const g = new THREE.PlaneGeometry(w, l, 2, seg); g.translate(0, l / 2, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) / l, x = p.getX(i); p.setXYZ(i, x, sube * k - cae * k * k - Math.abs(x) * 0.35, k * l * (1 - 0.18 * k)); } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g;
}
export function palmera(semilla) {
  const r = rng(semilla), H = 4.6 + r() * 0.8, dx = 0.5 + r() * 0.9, top = V(dx, H, 0), mad = [tubo([V(0, -0.3, 0), V(0.05, H * 0.3, 0), V(dx * 0.45, H * 0.7, 0), top], 0.21, 0.11, 10, 14)], hoj = [];
  for (let i = 0; i < 17; i++) { const g = fronda(2.0 + r() * 0.4, 0.85, i < 6 ? 1.3 : 0.55, i < 6 ? 1.2 : 1.5 + r() * 0.5); g.rotateY((i / 17) * 6.28 * 2.6 + r() * 0.3); g.translate(top.x, top.y, top.z); hoj.push(g); }
  for (let i = 0; i < 5; i++) { const c = new THREE.SphereGeometry(0.13, 10, 8); c.translate(top.x + Math.cos(i * 1.3) * 0.17, top.y - 0.15, Math.sin(i * 1.3) * 0.17); mad.push(c); }
  return { madera: con(mergeGeometries(mad), (p, i) => Math.max(0, p.getY(i) - 1.5) * 0.16), hoja: con(mergeGeometries(hoj), (p, i) => 0.5 + 1.2 * Math.hypot(p.getX(i) - top.x, p.getZ(i))) };
}
export function helecho(semilla) { const r = rng(semilla), h = []; for (let i = 0; i < 9; i++) { const g = fronda(0.42 + r() * 0.16, 0.17, 0.34, 0.3, 5); g.rotateY((i / 9) * 6.28 + r() * 0.4); h.push(g); } return con(mergeGeometries(h), (p, i) => 0.5 * p.getY(i)); }
export function arbusto(semilla, radio = 0.9) { const r = rng(semilla), h = [], c = V(0, radio * 0.35, 0); for (let i = 0; i < 230; i++) { const a = r() * 6.28, u = r(), q = Math.sqrt(1 - u * u * 0.9), d = radio * (0.72 + r() * 0.28); h.push(tarjeta(0.42, 0.42, V(Math.cos(a) * q * d, 0.05 + u * d * 0.95, Math.sin(a) * q * d), new THREE.Euler(r() * 3, r() * 6.28, r() * 3), c)); } return con(mergeGeometries(h), (p, i) => 0.4 * p.getY(i)); }
export function piedra(semilla) {
  const g0 = new THREE.IcosahedronGeometry(1, 7); g0.deleteAttribute('normal'); g0.deleteAttribute('uv'); const g = mergeVertices(g0, 1e-4), p = g.attributes.position, r = rng(semilla), pl = Array.from({ length: 11 }, () => { const v = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(); return [v, 0.68 + r() * 0.24]; });
  for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(); let d = 1; for (const [n, k] of pl) { const c = v.dot(n); if (c > 0.01) d = Math.min(d, k / c); } d += 0.018 * (Math.sin(v.x * 13 + v.y * 9) + Math.sin(v.z * 17 - v.y * 12)); p.setXYZ(i, v.x * d, v.y * d * 0.72, v.z * d); }
  g.computeVertexNormals(); return g;
}

/** Pasto: briznas que siguen a la cámara; nacen donde la textura del terreno dice que hay pasto y se apartan de las mascotas. */
/** Manchas grandes del pasto: x, de sombrío a soleado; y, dónde crece alto. El suelo y las hojas usan la misma cuenta, así coinciden. */
export const MANCHAS = /* glsl */ `
  float azM(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruM(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azM(i), azM(i + vec2(1, 0)), f.x), mix(azM(i + vec2(0, 1)), azM(i + vec2(1, 1)), f.x), f.y); }
  vec2 manchas(vec2 p) { p += 200.0; return vec2(smoothstep(0.28, 0.72, ruM(p * 0.23) * 0.65 + ruM(p * 0.61 + 7.0) * 0.35), smoothstep(0.56, 0.78, ruM(p * 0.37 + 31.0) * 0.6 + ruM(p * 1.1 + 5.0) * 0.4)); }
  vec3 tonoPasto(vec3 c, vec2 m) { return c * mix(vec3(0.66, 0.86, 0.74), vec3(1.12, 1.14, 0.84), m.x) * mix(vec3(1.0), vec3(0.86, 0.95, 0.84), m.y); }`;

export function pasto({ n, lado, ancho, mapa, area, foco, mascotas, colores, alto, cerca = 0 }) {
  const g = new THREE.InstancedBufferGeometry(), v = [], S = 3; // tres tramos y punta
  for (let i = 0; i < S; i++) v.push(-0.5, i / S, 0, 0.5, i / S, 0); v.push(0, 1, 0);
  const ind = []; for (let i = 0; i < S - 1; i++) ind.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); ind.push(S * 2 - 2, S * 2 - 1, S * 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ind);
  const r = rng(17), a = new Float32Array(n * 4), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([r() * lado, r() * lado, r() * 6.283, r()], i * 4); b.set([r(), r()], i * 2); }
  g.setAttribute('aRaiz', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aVar', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.65 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, viento, { uFoco: foco, uMascotas: mascotas, uMapa: { value: mapa }, uArea: { value: area }, uBaseC: { value: new THREE.Color(colores[0]) }, uPuntaC: { value: new THREE.Color(colores[1]) }, uSeca: { value: new THREE.Color(colores[2]) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aRaiz; attribute vec2 aVar; uniform vec3 uFoco; uniform vec4 uMascotas[4]; uniform sampler2D uMapa; uniform float uArea, uT, uViento; varying float vAlto; varying vec2 vVar, vMan;
      ${MANCHAS}`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        const float L = ${lado.toFixed(2)};
        vec2 raiz = aRaiz.xy + L * floor((uFoco.xz - aRaiz.xy) / L + 0.5);
        vec4 suelo = texture2D(uMapa, raiz / (2.0 * uArea) + 0.5);
        float dist = length(raiz - uFoco.xz);
        float mata = 0.62 + 0.75 * (0.5 + 0.5 * sin(raiz.x * 2.1 + sin(raiz.y * 1.7) * 1.4)) * (0.5 + 0.5 * sin(raiz.y * 2.7 + raiz.x * 0.6));
        vMan = manchas(raiz); mata *= 0.9 + 0.55 * vMan.y;
        float hoja = ${alto.toFixed(3)} * (0.55 + 0.75 * aVar.x) * mata * step(aRaiz.w, suelo.g) * smoothstep(${(lado * 0.5).toFixed(2)}, ${(lado * 0.36).toFixed(2)}, dist) * smoothstep(${(cerca * 0.8 - 0.01).toFixed(2)}, ${(cerca * 1.15 + 0.01).toFixed(2)}, dist);
        vec2 dir = vec2(cos(aRaiz.z), sin(aRaiz.z)); float k = position.y;
        vec3 objectNormal = normalize(vec3(-dir.y * 0.38, 1.0, dir.x * 0.38));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(1.0, 0.0, 0.0);
        #endif`)
      .replace('#include <begin_vertex>', /* glsl */ `
        float onda = sin(uT * 1.5 + raiz.x * 0.55 + raiz.y * 0.35) * 0.5 + 0.5, fino = sin(uT * 5.1 + aRaiz.z * 3.0 + raiz.x * 2.0);
        vec2 dobla = dir.yx * (0.28 + 0.35 * aVar.y) + vec2(0.85, 0.35) * uViento * (0.08 + 0.42 * onda * onda + 0.07 * fino);
        float aplasta = 0.0;
        for (int i = 0; i < 4; i++) { vec2 d = raiz - uMascotas[i].xy; float e = 1.0 - smoothstep(0.35, 1.0, length(d) / max(uMascotas[i].z, 0.001)); dobla += normalize(d + 1e-4) * e * 1.5; aplasta = max(aplasta, e); }
        vec3 transformed = vec3(raiz.x, suelo.r - 0.01, raiz.y);
        transformed.xz += dir * position.x * ${ancho.toFixed(4)} * (1.0 - k * 0.7) * (0.7 + 0.6 * aVar.y) * step(0.001, hoja) + dobla * hoja * k * k;
        transformed.y += hoja * k * (1.0 - 0.22 * dot(dobla, dobla) * k) * (1.0 - 0.72 * aplasta);
        vAlto = k; vVar = vec2(aVar.x, 0.5 + 0.5 * sin(raiz.x * 0.45 + 1.3 * sin(raiz.y * 0.38)));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto; varying vec2 vVar, vMan; uniform vec3 uBaseC, uPuntaC, uSeca;' + MANCHAS)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = tonoPasto(mix(uBaseC, mix(uPuntaC, uSeca, smoothstep(0.62, 1.0, vVar.x) * (0.25 + 0.45 * vMan.x) + vVar.y * 0.12), vAlto * vAlto * 0.75 + 0.25 * vAlto) * (0.82 + 0.36 * vVar.x), vMan);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
        outgoingLight += diffuseColor.rgb * directionalLights[0].color * 0.14 * vAlto * pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 2.5);
      #endif
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `pasto2${lado}|${ancho}|${alto}|${cerca}`;
  const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; malla.receiveShadow = true; return malla;
}
