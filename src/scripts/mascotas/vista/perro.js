// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Modelo de perro paramétrico. La ficha de apariencia (medidas y colores sacados de la foto) construye siempre la
// misma malla con esqueleto, así la mascota conserva su identidad entre videos y visitas. Mira hacia +z; +x es su izquierda.
import * as THREE from 'three';
import { campo, capsula, elipsoide, mallar } from './malla.js';

export const APARIENCIA_BASE = {
  talla: 0.4, cuerpo: 1, patas: 1, hocico: 1, orejas: 'caidas', largoOrejas: 1, cola: 'alta', pelo: 0.01,
  colores: { base: '#b9763a', manto: '#17130f', claro: '#f3eee6', orejas: '#6b3a1e', ojos: '#4a2411', nariz: '#14110f' },
  patron: { manto: 0.9, claro: 0.6, franja: 0.4, pecas: 0.3 },
};

/** Articulaciones en reposo, con altura a la cruz = 1. */
export function articulaciones(a) {
  const pl = a.patas - 1, h = a.hocico;
  const sube = 0.5 * pl; // patas más largas levantan todo el tronco
  const y = (v) => v + sube;
  const J = {
    pelvis: [null, 0, y(0.86), -0.42], lomo: ['pelvis', 0, y(0.88), -0.12], pecho: ['lomo', 0, y(0.84), 0.2],
    cuello: ['pecho', 0, y(0.93), 0.38], cabeza: ['cuello', 0, y(1.2), 0.56], mandibula: ['cabeza', 0, y(1.115), 0.645],
  };
  const erg = a.orejas === 'erguidas', lo = a.largoOrejas;
  const colas = { alta: [[0.92, -0.585], [1.04, -0.675], [1.18, -0.735], [1.32, -0.745]], enroscada: [[0.95, -0.56], [1.08, -0.6], [1.17, -0.53], [1.15, -0.42]], caida: [[0.88, -0.6], [0.78, -0.7], [0.65, -0.77], [0.52, -0.81]] }[a.cola];
  colas.forEach(([cy, cz], i) => { J['cola' + (i + 1)] = [i ? 'cola' + i : 'pelvis', 0, y(cy), cz]; });
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    J['oreja1' + l] = ['cabeza', s * (erg ? 0.08 : 0.112), y(erg ? 1.29 : 1.268), 0.575];
    J['oreja2' + l] = ['oreja1' + l, s * (erg ? 0.115 : 0.166), y(erg ? 1.29 + 0.11 * lo : 1.268 - 0.12 * lo), 0.6];
    const c = 1 + pl;
    J['brazo' + l] = ['pecho', s * 0.125, y(0.7), 0.27];
    J['antebrazo' + l] = ['brazo' + l, s * 0.135, 0.5 * c, 0.15];
    J['mano' + l] = ['antebrazo' + l, s * 0.122, 0.17 * c, 0.19];
    J['dedosM' + l] = ['mano' + l, s * 0.122, 0.05, 0.235];
    J['muslo' + l] = ['pelvis', s * 0.115, y(0.76), -0.42];
    J['pierna' + l] = ['muslo' + l, s * 0.142, 0.5 * c, -0.29];
    J['pie' + l] = ['pierna' + l, s * 0.125, 0.245 * c, -0.555];
    J['dedosP' + l] = ['pie' + l, s * 0.125, 0.05, -0.47];
  }
  return { J, y, h };
}

function volumenes(a) {
  const { J, y, h } = articulaciones(a);
  const g = a.cuerpo, p = (n) => J[n].slice(1), V = [], R = [];
  const add = (...v) => V.push(...v);
  // Tronco
  add(elipsoide('pecho', [0, y(0.735), 0.215], [0.17 * g, 0.245 * g, 0.255], 0.09),
    elipsoide('lomo', [0, y(0.745), 0.0], [0.178 * g, 0.222 * g, 0.3], 0.09),
    elipsoide('lomo', [0, y(0.785), -0.21], [0.15 * g, 0.172 * g, 0.27], 0.09),
    elipsoide('pelvis', [0, y(0.8), -0.42], [0.148 * g, 0.165 * g, 0.185], 0.09),
    elipsoide('pecho', [0, y(0.7), 0.4], [0.095, 0.13, 0.085], 0.09),
    capsula('cuello', [0, y(0.86), 0.32], [0, y(1.13), 0.52], 0.158, 0.112, 0.09));
  // Cabeza: cráneo, pómulos, cejas y hocico con belfos
  const zh = (z) => 0.72 + (z - 0.72) * h;
  add(elipsoide('cabeza', [0, y(1.222), 0.6], [0.124, 0.108, 0.142], 0.06),
    capsula('cabeza', [0, y(1.172), 0.7], [0, y(1.147), zh(0.93)], 0.082, 0.057, 0.055));
  for (const s of [1, -1]) add(elipsoide('cabeza', [s * 0.058, y(1.165), 0.645], [0.066, 0.075, 0.095], 0.05),
    elipsoide('cabeza', [s * 0.05, y(1.262), 0.695], [0.042, 0.03, 0.04], 0.045),
    elipsoide('cabeza', [s * 0.028, y(1.108), zh(0.875)], [0.04, 0.05, 0.09 * h], 0.03));
  add(capsula('mandibula', [0, y(1.088), 0.665], [0, y(1.072), zh(0.905)], 0.05, 0.028, 0.012));
  // Patas
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    const e = (q, d) => [q[0] + s * d[0], q[1] + d[1], q[2] + d[2]];
    add(capsula('brazo' + l, e(p('brazo' + l), [-0.02, 0.05, -0.02]), p('antebrazo' + l), 0.1, 0.06, 0.07),
      capsula('antebrazo' + l, p('antebrazo' + l), p('mano' + l), 0.058, 0.041, 0.03),
      capsula('mano' + l, p('mano' + l), p('dedosM' + l), 0.041, 0.04, 0.03),
      elipsoide('dedosM' + l, e(p('dedosM' + l), [0, -0.008, 0.03]), [0.052, 0.04, 0.062], 0.03));
    add(capsula('muslo' + l, e(p('muslo' + l), [-0.015, 0.0, 0.0]), e(p('pierna' + l), [-0.01, 0.02, -0.01]), 0.128, 0.076, 0.07),
      capsula('pierna' + l, p('pierna' + l), p('pie' + l), 0.07, 0.034, 0.04),
      capsula('pie' + l, p('pie' + l), p('dedosP' + l), 0.036, 0.035, 0.03),
      elipsoide('dedosP' + l, e(p('dedosP' + l), [0, -0.008, 0.028]), [0.049, 0.039, 0.06], 0.03));
    for (const [par, z] of [['dedosM', 0.074], ['dedosP', 0.07]]) for (const [dx, dz] of [[-0.034, -0.012], [-0.012, 0.004], [0.012, 0.004], [0.034, -0.012]])
      add(elipsoide(par + l, e(p(par + l), [dx, -0.022, z + dz]), [0.0135, 0.022, 0.026], 0.008));
    // Orejas
    if (a.orejas === 'erguidas') add(capsula('oreja1' + l, p('oreja1' + l), p('oreja2' + l), 0.05, 0.03, 0.03), capsula('oreja2' + l, p('oreja2' + l), e(p('oreja2' + l), [0.01, 0.07 * a.largoOrejas, 0]), 0.03, 0.01, 0.03));
    else {
      const o1 = p('oreja1' + l), lo = a.largoOrejas;
      add(elipsoide('oreja1' + l, e(o1, [0.02, -0.04, 0.004]), [0.024, 0.085, 0.07], 0.024, s * 0.5, 0, s * -0.35),
        elipsoide('oreja2' + l, [o1[0] + s * 0.062, o1[1] - 0.045 - 0.115 * lo, o1[2] + 0.024], [0.0185, 0.135 * lo, 0.1], 0.022, s * 0.1, 0, s * -0.55));
    }
    R.push(elipsoide('cabeza', [s * 0.0615, y(1.213), 0.7385], [0.027, 0.024, 0.026], 0.012));
  }
  for (let i = 1; i <= 4; i++) {
    const fin = i < 4 ? p('cola' + (i + 1)) : (() => { const q = p('cola4'), r = p('cola3'); return [0, q[1] + (q[1] - r[1]) * 0.8, q[2] + (q[2] - r[2]) * 0.8 + 0.03]; })();
    add(capsula('cola' + i, p('cola' + i), fin, [0.05, 0.036, 0.03, 0.026][i - 1], [0.036, 0.03, 0.026, 0.012][i - 1], i === 1 ? 0.07 : 0.02));
  }
  // Comisura: una ranura fina entre el hocico y la mandíbula
  R.push(elipsoide('mandibula', [0, y(1.092), zh(0.875)], [0.075, 0.0065, 0.145 * h], 0.008, 0, 0.06));
  return { V, R, J, y, h, zh };
}

const ruido = (x, y, z) => Math.sin(x * 17.1 + Math.sin(z * 11.3 + y * 7.7) * 1.7) * 0.5 + Math.sin(y * 23.7 - z * 19.1 + Math.sin(x * 13.9) * 1.3) * 0.5;
const rampa = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Zonas de color en 0..1 (0,5 es el borde): manto, claro, orejas y piel oscura. El sombreador les pone el detalle. */
function zonas(x, y0, z, sube, a, zh, hueso) {
  const y = y0 - sube, ax = Math.abs(x), n = ruido(x, y, z), p = a.patron;
  const cabeza = /cabeza|mandibula|oreja/.test(hueso), pata = /brazo|mano|dedos|pierna|pie|muslo/.test(hueso), oreja = hueso.startsWith('oreja');
  let manto = 0, claro = 0, orejas = 0, piel = 0;
  if (oreja) orejas = rampa(ax, 0.1, 0.13) * 0.85 + 0.15;
  else if (cabeza) {
    // Franja fina en la frente que se abre hacia el hocico blanco
    const franja = -0.004 + 0.022 * p.franja * rampa(z, 0.62, 0.7) + 0.05 * p.franja * rampa(z, 0.72, 0.79);
    const frente = rampa(z, 0.62, 0.7) * p.franja * 1.6;
    claro = Math.max(rampa(franja + 0.012 - ax, -0.012, 0.012) * Math.min(1, frente), rampa(z - (0.785 + ax * 0.25), -0.03, 0.035) * rampa(p.claro, 0.1, 0.5), rampa(1.125 - y, -0.02, 0.03) * rampa(0.13 - ax, 0, 0.05));
    manto = 0.42 * rampa(p.manto, 0.3, 1) * Math.exp(-(((ax - 0.085) / 0.03) ** 2 + ((y - 1.27) / 0.035) ** 2 + ((z - 0.62) / 0.05) ** 2)) * 1.6;
  } else if (/cola/.test(hueso)) {
    manto = rampa(1.12 - y, -0.05, 0.05) * p.manto;
    claro = rampa(y - 1.27, -0.05, 0.05) * rampa(p.claro, 0.1, 0.4);
  } else {
    const caida = 0.72 + 0.1 * rampa(z, 0.0, 0.2) - 0.13 * rampa(z, 0.24, 0.36) + 0.07 * rampa(-z, 0.3, 0.5);
    manto = rampa(y - caida + n * 0.02, -0.05, 0.05) * p.manto * (1 - rampa(-z, 0.5, 0.62) * 0.6);
    // Pecho, garganta, panza y parte baja de las patas
    const pecho = rampa(z - (0.4 - 0.2 * rampa(0.75 - y, 0, 0.3)) - ax * 0.75, -0.05, 0.05);
    const panza = rampa(0.565 - y + n * 0.012, -0.03, 0.04) * rampa(0.13 - ax, -0.02, 0.05);
    const medias = pata ? rampa((z > -0.1 ? 0.42 : 0.5) - y - ax * 0.15 + n * 0.02, -0.05, 0.05) : 0;
    claro = Math.max(pecho, panza, medias) * rampa(p.claro, 0.05, 0.45);
    if (z > 0.25) manto *= 1 - rampa(ax * 0.2 + pecho, 0.4, 0.9);
    if (pata && y < 0.68) manto = 0;
  }
  // Párpados y labios
  const ojo = Math.hypot(ax - 0.0615, (y - 1.213) * 1.15, z - 0.742);
  if (cabeza && !oreja) piel = Math.max(rampa(0.0375 - ojo, -0.006, 0.006), 0.8 * rampa(0.0052 - Math.abs(y - 1.0925 - (z - 0.875) * 0.06 - 0.02 * rampa(0.83 - z, 0, 0.1)), -0.004, 0.004) * rampa(z, 0.72, 0.78) * rampa(ax + rampa(z, zh(0.9), zh(0.95)), 0.01, 0.03) * 0.85);
  return [manto, claro, orejas, piel];
}

const PELO_VERT = /* glsl */ `
  float capa = uCapa;
  vec3 peine = normalize(vec3(sign(aReposo.x) * 0.12, -0.42, -1.0));
  float alt = aReposo.y - uSube;
  peine = mix(peine, vec3(0.0, -1.0, -0.12), 1.0 - smoothstep(0.48, 0.72, alt));
  peine = normalize(mix(peine, vec3(sign(aReposo.x) * 0.45, -0.25, -0.86), smoothstep(1.02, 1.12, alt) * step(0.5, aReposo.z)));
  vPeine = peine;
  peine -= objectNormal * dot(peine, objectNormal);
  transformed += objectNormal * uRespira * exp(-dot(vec2(aReposo.y - uSube - 0.72, aReposo.z - 0.02) * vec2(4.0, 3.4), vec2(aReposo.y - uSube - 0.72, aReposo.z - 0.02) * vec2(4.0, 3.4)));
  transformed += (objectNormal * capa * 0.62 + peine * capa * capa * 1.05) * uPelo * aPelo;
  vReposo = aReposo; vZona = aZona; vPelo = aPelo;`;
const PELO_FRAG = /* glsl */ `
  const mat3 GIRO_A = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
  const mat3 GIRO_B = mat3(0.6, 0.0, 0.8, 0.64, 0.6, -0.48, -0.48, 0.8, 0.36);
  float azar3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float ruidoS(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(azar3(i), azar3(i + vec3(1,0,0)), f.x), mix(azar3(i + vec3(0,1,0)), azar3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(azar3(i + vec3(0,0,1)), azar3(i + vec3(1,0,1)), f.x), mix(azar3(i + vec3(0,1,1)), azar3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  vec3 colorPelo(vec3 r, vec4 z, float azarHebra) {
    float borde = (ruidoS(r * vec3(60.0, 34.0, 34.0)) - 0.5) * 0.42 + (ruidoS(r * 150.0) - 0.5) * 0.2 + (azarHebra - 0.5) * 0.22;
    vec3 c = uBase * (0.82 + 0.36 * ruidoS(r * 9.0));
    c = mix(c, uBase * vec3(1.28, 1.24, 1.16), smoothstep(0.1, 0.45, z.y) * 0.45);
    c = mix(c, uOrejas * (0.8 + 0.4 * ruidoS(r * 14.0)), smoothstep(0.35, 0.65, z.z + borde * 0.6));
    c = mix(c, uManto, smoothstep(0.4, 0.6, z.x + borde));
    float claro = smoothstep(0.42, 0.58, z.y + borde * 0.8);
    float peca = smoothstep(0.70, 0.74, ruidoS(r * 30.0 + 3.7) * 0.8 + 0.2 * ruidoS(r * 60.0)) * uPecas * smoothstep(0.02, 0.05, abs(r.x)) * step(r.y - uSube, 0.62) ;
    c = mix(c, mix(uClaro, mix(uBase, uClaro, 0.25), peca), claro);
    return mix(c, uNariz, smoothstep(0.35, 0.65, z.w));
  }`;

function materialPelo(a, capa, comunes) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMapIntensity: 0.75 });
  if (capa > 0) { m.alphaToCoverage = true; m.transparent = false; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, comunes, { uCapa: { value: capa } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aReposo; attribute vec4 aZona; attribute float aPelo; uniform float uCapa, uPelo, uRespira, uSube; varying vec3 vReposo, vPeine; varying vec4 vZona; varying float vPelo;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + PELO_VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uCapa, uDensidad, uPecas, uSube; uniform vec3 uBase, uManto, uClaro, uOrejas, uNariz; varying vec3 vReposo, vPeine; varying vec4 vZona; varying float vPelo;` + PELO_FRAG)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 q = vReposo + (vec3(ruidoS(vReposo * 40.0), ruidoS(vReposo * 40.0 + 9.0), ruidoS(vReposo * 40.0 + 21.0)) - 0.5) * 0.012;
        vec3 pn = normalize(vPeine); q -= pn * dot(q, pn) * 0.86; // hebras largas en el sentido del pelo
        vec3 cel = GIRO_A * q * uDensidad, celB = GIRO_B * q * uDensidad + 0.5;
        vec3 idc = floor(cel), idb = floor(celB) + 71.0; float azA = azar3(idc), azB = azar3(idb), az = azA;
        float cobertura = 1.0;
        if (uCapa > 0.0) {
          vec3 dA = fract(cel) - 0.5 + (vec3(azA, fract(azA * 7.3), fract(azA * 13.7)) - 0.5) * 0.45;
          vec3 dB = fract(celB) - 0.5 + (vec3(azB, fract(azB * 7.3), fract(azB * 13.7)) - 0.5) * 0.45;
          float gA = 0.6 * (1.0 - uCapa / (0.4 + 0.6 * fract(azA * 91.7))) - length(dA), gB = 0.6 * (1.0 - uCapa / (0.4 + 0.6 * fract(azB * 91.7))) - length(dB);
          if (gB > gA) az = azB;
          float px = max(length(fwidth(cel)) * 0.6, 0.05);
          cobertura = smoothstep(-px, px, max(gA, gB)) * step(0.02, vPelo);
          cobertura = mix(cobertura, pow(1.0 - uCapa, 2.2), smoothstep(0.6, 1.3, px));
          if (cobertura < 0.04) discard;
        }
        diffuseColor.rgb = colorPelo(vReposo, vZona, az) * mix(0.6, 1.1, uCapa) * mix(0.78 + 0.44 * az, 1.0, smoothstep(0.6, 1.4, length(fwidth(cel)) * 0.6));
        diffuseColor.a = cobertura;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.45, smoothstep(0.4, 0.7, vZona.w));');
  };
  m.customProgramCacheKey = () => (capa > 0 ? 'pelo' : 'piel');
  return m;
}

function texturaOjo(color) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), base = new THREE.Color(color);
  const css = (k) => '#' + base.clone().multiplyScalar(k).getHexString();
  g.fillStyle = '#2a1a14'; g.fillRect(0, 0, 256, 256); // borde: casi no se ve la esclera, como en un perro
  const r = g.createRadialGradient(128, 128, 20, 128, 128, 92);
  r.addColorStop(0, css(0.7)); r.addColorStop(0.7, css(1.7)); r.addColorStop(0.9, css(0.7)); r.addColorStop(1, '#0c0706');
  g.fillStyle = r; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill();
  g.globalAlpha = 0.25;
  for (let i = 0; i < 90; i++) { const t = (i / 90) * Math.PI * 2; g.strokeStyle = i % 2 ? css(3) : '#160b07'; g.beginPath(); g.moveTo(128 + Math.cos(t) * 54, 128 + Math.sin(t) * 54); g.lineTo(128 + Math.cos(t + 0.05) * 86, 128 + Math.sin(t + 0.05) * 86); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = '#050302'; g.beginPath(); g.arc(128, 128, 64, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const mezclarFicha = (a) => ({ ...APARIENCIA_BASE, ...a, colores: { ...APARIENCIA_BASE.colores, ...a?.colores }, patron: { ...APARIENCIA_BASE.patron, ...a?.patron } });

/** @returns {{grupo: THREE.Group, huesos: Record<string, THREE.Bone>, reposo: Record<string, THREE.Vector3>, ...}} */
export function crearPerro(ficha = {}, { capas = 18, paso = 0.0135, collar = '#c8372d' } = {}) {
  const a = mezclarFicha(ficha), T = a.talla;
  const { V, R, J, y, zh } = volumenes(a), sube = y(0);
  const nombres = Object.keys(J), idx = Object.fromEntries(nombres.map((n, i) => [n, i]));
  const f = campo(V, R);
  const { pos, normal, ind } = mallar(f, [-0.34, -0.02, -0.98, 0.34, y(1.55), zh(0.93) + 0.12], paso);

  // Pesos: manda el volumen más cercano y se reparte solo con huesos vecinos en el esqueleto.
  const vecinos = nombres.map((n) => new Set([n, J[n][0], ...nombres.filter((m) => J[m][0] === n)].filter(Boolean).map((m) => idx[m])));
  const nv = pos.length / 3, hueso = new Uint16Array(nv * 4), peso = new Float32Array(nv * 4), zona = new Float32Array(nv * 4), pelo = new Float32Array(nv), reposo = pos.slice();
  const nb = nombres.length, d = new Float64Array(nb), todos = new Float32Array(nv * nb);
  for (let i = 0; i < nv; i++) {
    const [px, py, pz] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    d.fill(9);
    for (const v of V) { const k = idx[v.hueso]; d[k] = Math.min(d[k], v.d(px, py, pz)); }
    let m = 0; for (let k = 1; k < d.length; k++) if (d[k] < d[m]) m = k;
    let s = 0; for (const k of vecinos[m]) s += todos[i * nb + k] = Math.exp(-(((d[k] - d[m]) / 0.042) ** 1.6));
    for (const k of vecinos[m]) todos[i * nb + k] /= s;
    const z = zonas(px, py, pz, sube, a, zh, nombres[m]);
    zona.set(z, i * 4);
    const n = nombres[m], cerca = Math.hypot(px, py - y(1.15), pz - zh(1.0));
    let l = /cabeza|mandibula/.test(n) ? 0.4 - 0.25 * rampa(pz, 0.7, 0.88) : /oreja/.test(n) ? 0.26 : /mano|dedos|pie[ID]/.test(n) ? 0.4 : /antebrazo|pierna/.test(n) ? 0.6 : /cola/.test(n) ? 1.25 : 1;
    l *= (1 - z[3]) * rampa(cerca, 0.03, 0.09);
    pelo[i] = l;
  }
  // Reparte los pesos por la piel vecina: las articulaciones se doblan como carne y no como papel.
  const vuelta = new Float32Array(nv * nb), veces = new Float32Array(nv);
  for (let it = 0; it < 9; it++) {
    vuelta.fill(0); veces.fill(0);
    for (let t = 0; t < ind.length; t += 3) for (let k = 0; k < 3; k++) { const a = ind[t + k], b = ind[t + ((k + 1) % 3)]; veces[a]++; veces[b]++; for (let h = 0; h < nb; h++) { vuelta[a * nb + h] += todos[b * nb + h]; vuelta[b * nb + h] += todos[a * nb + h]; } }
    for (let i = 0; i < nv; i++) if (veces[i]) for (let h = 0; h < nb; h++) todos[i * nb + h] = 0.4 * todos[i * nb + h] + (0.6 * vuelta[i * nb + h]) / veces[i];
  }
  for (let i = 0; i < nv; i++) {
    const c = []; for (let h = 0; h < nb; h++) if (todos[i * nb + h] > 0.004) c.push([h, todos[i * nb + h]]);
    c.sort((p, q) => q[1] - p[1]).splice(4); const s = c.reduce((t, q) => t + q[1], 0);
    c.forEach(([h, w], j) => { hueso[i * 4 + j] = h; peso[i * 4 + j] = w / s; });
  }
  const geo = new THREE.BufferGeometry();
  for (let i = 0; i < pos.length; i++) pos[i] *= T;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('aReposo', new THREE.BufferAttribute(reposo, 3)); geo.setAttribute('aZona', new THREE.BufferAttribute(zona, 4)); geo.setAttribute('aPelo', new THREE.BufferAttribute(pelo, 1));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(hueso, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4));
  geo.setIndex(new THREE.BufferAttribute(ind, 1));

  const grupo = new THREE.Group(), huesos = {}, rep = {};
  for (const n of nombres) { const b = new THREE.Bone(); b.name = n; huesos[n] = b; rep[n] = new THREE.Vector3(...J[n].slice(1)).multiplyScalar(T); }
  for (const n of nombres) { const padre = J[n][0]; if (padre) { huesos[padre].add(huesos[n]); huesos[n].position.copy(rep[n]).sub(rep[padre]); } else { grupo.add(huesos[n]); huesos[n].position.copy(rep[n]); } }
  grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(nombres.map((n) => huesos[n]));

  const col = (h) => new THREE.Color(h);
  const comunes = { uPelo: { value: a.pelo }, uDensidad: { value: 300 }, uRespira: { value: 0 }, uSube: { value: sube }, uPecas: { value: a.patron.pecas },
    uBase: { value: col(a.colores.base) }, uManto: { value: col(a.colores.manto) }, uClaro: { value: col(a.colores.claro) }, uOrejas: { value: col(a.colores.orejas) }, uNariz: { value: col(a.colores.nariz) } };
  for (let c = 0; c <= capas; c++) {
    const m = new THREE.SkinnedMesh(geo, materialPelo(a, c / (capas + 1), comunes));
    m.bind(esqueleto, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = c === 0; m.receiveShadow = true; m.renderOrder = c;
    grupo.add(m);
  }

  // Nariz, ojos con párpados, lengua, dientes no visibles y collar
  const en = (hue, obj, x, yy, z) => { obj.position.set(x * T, y(yy) * T, z * T).sub(rep[hue]); huesos[hue].add(obj); return obj; };
  const brillo = (c, r = 0.32) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const nariz = new THREE.Group(), mNariz = brillo(a.colores.nariz, 0.42);
  const bola = (rx, ry, rz, mat, dx = 0, dy = 0, dz = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat); m.scale.set(rx * T, ry * T, rz * T); m.position.set(dx * T, dy * T, dz * T); m.castShadow = true; return m; };
  nariz.add(bola(0.034, 0.025, 0.024, mNariz), bola(0.017, 0.02, 0.019, mNariz, 0, -0.013, 0.004));
  for (const s of [1, -1]) nariz.add(bola(0.014, 0.0155, 0.015, mNariz, s * 0.021, -0.004, 0.006), bola(0.0065, 0.006, 0.006, new THREE.MeshStandardMaterial({ color: '#020101', roughness: 1 }), s * 0.0175, -0.005, 0.0185));
  en('cabeza', nariz, 0, 1.162, zh(0.93) + 0.05);
  const tex = texturaOjo(a.colores.ojos), mOjo = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.55 });
  const mPar = new THREE.MeshStandardMaterial({ roughness: 0.75 }), parpado = { material: mPar, borde: col(a.colores.nariz).lerp(col(a.colores.base), 0.12), pelaje: col(a.colores.base).multiplyScalar(0.92) }; mPar.color.copy(parpado.borde);
  const ojos = [], parpados = [];
  for (const s of [1, -1]) {
    const cuenca = new THREE.Group(); en('cabeza', cuenca, s * 0.0595, 1.213, 0.7315); cuenca.rotation.set(-0.04, s * 0.42, 0);
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.0292 * T, 32, 24, -Math.PI / 2, Math.PI * 2), mOjo);
    // UV planar por delante, para que el iris quede redondo
    const gp = globo.geometry.attributes.position, uv = globo.geometry.attributes.uv; for (let i = 0; i < gp.count; i++) uv.setXY(i, 0.5 + gp.getX(i) / (0.0292 * T) / 2 * 1.12, gp.getZ(i) > 0 ? 0.5 + gp.getY(i) / (0.0292 * T) / 2 * 1.12 : 0.02);
    const parp = (dy) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0312 * T, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mPar); m.scale.y = dy; m.material.side = THREE.DoubleSide; return m; };
    const sup = parp(1), inf = parp(-1);
    // Brillo fijo: acompaña a la luz, no a la mirada, y el párpado lo tapa al cerrarse
    for (const [bx, by, r] of [[-0.3, 0.42, 0.0062], [0.26, -0.24, 0.0028]]) { const n = new THREE.Vector3(bx, by, 0).setZ(Math.sqrt(1 - bx * bx - by * by)), b = new THREE.Mesh(new THREE.CircleGeometry(r * T, 20), new THREE.MeshBasicMaterial({ color: '#f4f2ea', transparent: true, opacity: r > 0.004 ? 0.92 : 0.4, depthWrite: false })); b.position.copy(n).multiplyScalar(0.0298 * T); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); cuenca.add(b); }
    cuenca.add(globo, sup, inf); ojos.push(globo); parpados.push([sup, inf]);
  }
  const lengua = new THREE.Group(); en('mandibula', lengua, 0, 1.092, 0.72);
  const mLen = new THREE.MeshPhysicalMaterial({ color: '#d9707c', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const lenguaFija = bola(0.026, 0.008, 0.09 * a.hocico, mLen, 0, 0.004, 0.085 * a.hocico);
  const punta = new THREE.Group(); punta.position.set(0, 0.004 * T, 0.165 * a.hocico * T); punta.add(bola(0.0235, 0.0065, 0.05, mLen, 0, -0.001, 0.038));
  lengua.add(lenguaFija, punta);
  if (collar) {
    const eje = rep.cabeza.clone().sub(rep.cuello).normalize(), c = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 12, 56), new THREE.MeshStandardMaterial({ color: collar, roughness: 0.55 }));
    c.scale.set(0.139 * T, 0.146 * T, 0.2 * T); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), eje); c.castShadow = true;
    en('cuello', c, 0, 1.005, 0.432);
    const placa = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * T, 0.026 * T, 0.006 * T, 28), new THREE.MeshStandardMaterial({ color: '#e0b95a', metalness: 0.95, roughness: 0.28 }));
    placa.rotation.x = Math.PI / 2 - 0.5; placa.castShadow = true; en('cuello', placa, 0, 0.895, 0.562);
  }
  const boca = new THREE.Object3D(); en('mandibula', boca, 0, 1.118, zh(0.93));
  return { grupo, huesos, reposo: rep, padres: Object.fromEntries(nombres.map((n) => [n, J[n][0]])), talla: T, ficha: a, uniformes: comunes, ojos, parpados, parpado, lengua, punta, boca, triangulos: ind.length / 3 };
}
