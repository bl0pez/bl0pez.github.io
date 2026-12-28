// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Modelo de perro paramétrico. La ficha de apariencia (medidas y colores sacados de la foto) construye siempre la
// misma malla con esqueleto, así la mascota conserva su identidad entre videos y visitas. Mira hacia +z; +x es su izquierda.
import * as THREE from 'three';
import { campo, capsula, elipsoide, lineas, mallar } from './malla.js';

export const APARIENCIA_BASE = {
  talla: 0.4, melena: 0, cabeza: 1.08, abreOrejas: 0, ojosGrandes: 0, cuerpo: 1, patas: 1, hocico: 1, orejas: 'caidas', largoOrejas: 1, cola: 'alta', pelo: 0.01,
  colores: { base: '#b9763a', manto: '#17130f', claro: '#f3eee6', orejas: '#6b3a1e', ojos: '#4a2411', nariz: '#14110f' },
  patron: { manto: 0.9, claro: 0.6, franja: 0.4, pecas: 0.3, fuego: 0, canas: 0 }, // fuego: negro con marcas en hocico, cejas, pecho y patas
};

/** Articulaciones en reposo, con altura a la cruz = 1. */
export function articulaciones(a) {
  const pl = a.patas - 1, h = a.hocico;
  const sube = 0.5 * pl; // patas más largas levantan todo el tronco
  const y = (v) => v + sube;
  const J = {
    pelvis: [null, 0, y(0.86), -0.42], lomo: ['pelvis', 0, y(0.88), -0.12], pecho: ['lomo', 0, y(0.84), 0.2],
    cerviz: ['pecho', 0, y(0.855), 0.275], cuello: ['cerviz', 0, y(1.0), 0.415], cabeza: ['cuello', 0, y(1.2), 0.56], mandibula: ['cabeza', 0, y(1.115), 0.645],
  };
  const erg = a.orejas === 'erguidas', lo = a.largoOrejas;
  const colas = { alta: [[0.92, -0.585], [1.04, -0.675], [1.18, -0.735], [1.32, -0.745]], enroscada: [[0.95, -0.56], [1.08, -0.6], [1.17, -0.53], [1.15, -0.42]], caida: [[0.88, -0.6], [0.78, -0.7], [0.65, -0.77], [0.52, -0.81]] }[a.cola];
  colas.forEach(([cy, cz], i) => { J['cola' + (i + 1)] = [i ? 'cola' + i : 'pelvis', 0, y(cy), cz]; });
  const ab = a.abreOrejas, gira = 0.3 + ab; // orejas paradas: de verticales (0) a abiertas hacia los lados (1)
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    J['oreja1' + l] = ['cabeza', s * (erg ? 0.08 + 0.018 * ab : 0.092), y(erg ? 1.29 - 0.03 * ab : 1.282), 0.565];
    J['oreja2' + l] = ['oreja1' + l, erg ? s * (0.08 + 0.018 * ab + 0.115 * lo * Math.sin(gira)) : s * 0.147, y(erg ? 1.29 - 0.03 * ab + 0.115 * lo * Math.cos(gira) : 1.282 - 0.09 * lo), 0.59];
    const c = 1 + pl;
    J['brazo' + l] = ['pecho', s * 0.125, y(0.7), 0.27];
    J['antebrazo' + l] = ['brazo' + l, s * 0.135, 0.5 * c, 0.15];
    J['mano' + l] = ['antebrazo' + l, s * 0.122, 0.17 * c, 0.19];
    J['dedosM' + l] = ['mano' + l, s * 0.122, 0.05, 0.235];
    J['muslo' + l] = ['pelvis', s * 0.115, y(0.76), -0.42];
    J['pierna' + l] = ['muslo' + l, s * 0.142, 0.488 * c, -0.312];
    J['pie' + l] = ['pierna' + l, s * 0.125, 0.245 * c, -0.555];
    J['dedosP' + l] = ['pie' + l, s * 0.125, 0.05, -0.47];
  }
  return { J, y, h };
}

// Los cuatro dedos de cada pie: separación lateral y cuánto se adelanta cada uno
const DEDOS = [[-0.036, -0.016], [-0.0125, 0.004], [0.0125, 0.004], [0.036, -0.016]];

function volumenes(a) {
  const { J, y, h } = articulaciones(a);
  const g = a.cuerpo, p = (n) => J[n].slice(1), V = [], R = [], M = [], O = { I: [], D: [] };
  const add = (...v) => V.push(...v);
  // Tronco: costillar hondo, cintura recogida, cruz y grupa
  add(elipsoide('pecho', [0, y(0.735), 0.195], [0.158 * g, 0.245 * g, 0.255], 0.09),
    elipsoide('lomo', [0, y(0.765), -0.03], [0.163 * g, 0.21 * g, 0.27], 0.09),
    elipsoide('lomo', [0, y(0.812), -0.245], [0.128 * g, 0.143 * g, 0.24], 0.09),
    elipsoide('pelvis', [0, y(0.822), -0.42], [0.13 * g, 0.148 * g, 0.172], 0.09),
    elipsoide('pecho', [0, y(0.925), 0.17], [0.055, 0.055, 0.13], 0.1),
    elipsoide('pecho', [0, y(0.69), 0.385], [0.088, 0.125, 0.085], 0.09),
    capsula('cerviz', [0, y(0.86), 0.3], [0, y(0.99), 0.4], 0.142, 0.121, 0.09), capsula('cuello', [0, y(0.99), 0.4], [0, y(1.12), 0.5], 0.121, 0.1, 0.09),
    capsula('cerviz', [0, y(0.965), 0.245], [0, y(1.08), 0.355], 0.075, 0.073, 0.08), capsula('cuello', [0, y(1.08), 0.355], [0, y(1.205), 0.475], 0.073, 0.072, 0.08));
  // Cabeza: cráneo, frente, pómulos y un hocico cuadrado con belfos que tapan la mandíbula
  const zh = (z) => 0.72 + (z - 0.72) * h;
  add(elipsoide('cabeza', [0, y(1.226), 0.585], [0.119, 0.103, 0.136], 0.06),
    capsula('cabeza', [0, y(1.182), 0.7], [0, y(1.163), zh(0.925)], 0.066, 0.05, 0.05));
  for (const s of [1, -1]) add(elipsoide('cabeza', [s * 0.066, y(1.17), 0.63], [0.058, 0.07, 0.09], 0.05),
    elipsoide('cabeza', [s * 0.05, y(1.262), 0.682], [0.042, 0.03, 0.042], 0.045),
    capsula('cabeza', [s * 0.036, y(1.142), 0.735], [s * 0.031, y(1.128), zh(0.915)], 0.048, 0.043, 0.03));
  // La mandíbula es una pieza aparte: así la boca abre limpia y cerrada queda metida bajo los belfos
  M.push(capsula('mandibula', [0, y(1.118), 0.63], [0, y(1.096), zh(0.885)], 0.046, 0.03, 0.02), elipsoide('mandibula', [0, y(1.1), 0.66], [0.056, 0.036, 0.06], 0.03));
  // Patas
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    const e = (q, d) => [q[0] + s * d[0], q[1] + d[1], q[2] + d[2]];
    add(capsula('pecho', [s * 0.066 * g, y(0.915), 0.15], [s * 0.112 * g, y(0.72), 0.3], 0.062, 0.072, 0.07), // escápula
      capsula('brazo' + l, e(p('brazo' + l), [-0.012, 0.02, 0.0]), p('antebrazo' + l), 0.086, 0.056, 0.06),
      elipsoide('brazo' + l, e(p('antebrazo' + l), [0, 0.1, 0.02]), [0.05, 0.1, 0.068], 0.06), // tríceps
      capsula('antebrazo' + l, p('antebrazo' + l), p('mano' + l), 0.056, 0.038, 0.03),
      elipsoide('antebrazo' + l, e(p('antebrazo' + l), [0, -0.075, 0.012]), [0.046, 0.085, 0.05], 0.04),
      capsula('mano' + l, p('mano' + l), p('dedosM' + l), 0.04, 0.038, 0.03),
      elipsoide('dedosM' + l, e(p('dedosM' + l), [0, -0.01, 0.024]), [0.052, 0.038, 0.056], 0.03));
    add(capsula('muslo' + l, e(p('muslo' + l), [-0.02, 0.0, 0.0]), e(p('pierna' + l), [-0.012, 0.02, -0.01]), 0.112, 0.064, 0.07),
      elipsoide('muslo' + l, e(p('muslo' + l), [0.0, -0.09, -0.02]), [0.062, 0.15, 0.13], 0.07, 0, -0.35),
      capsula('muslo' + l, e(p('muslo' + l), [-0.02, 0.0, -0.115]), e(p('pierna' + l), [-0.012, 0.04, -0.13]), 0.062, 0.046, 0.07), // isquiotibiales
      capsula('pierna' + l, p('pierna' + l), p('pie' + l), 0.062, 0.031, 0.045),
      elipsoide('pierna' + l, e(p('pierna' + l), [-0.004, -0.06, -0.085]), [0.043, 0.075, 0.055], 0.045, 0, 0.8), // pantorrilla
      capsula('pie' + l, p('pie' + l), p('dedosP' + l), 0.034, 0.034, 0.03),
      elipsoide('pie' + l, e(p('pie' + l), [0, 0.012, -0.018]), [0.022, 0.03, 0.022], 0.03), // punta del corvejón
      elipsoide('dedosP' + l, e(p('dedosP' + l), [0, -0.01, 0.022]), [0.049, 0.037, 0.054], 0.03));
    for (const [par, z] of [['dedosM', 0.07], ['dedosP', 0.066]]) for (const [dx, dz] of DEDOS)
      add(elipsoide(par + l, e(p(par + l), [dx, -0.021, z + dz]), [0.0155, 0.026, 0.032], 0.01));
    // Orejas: piezas aparte, finas, que nacen arriba del cráneo y caen junto a la mejilla
    const lo = a.largoOrejas, o1 = p('oreja1' + l), o2 = p('oreja2' + l);
    if (a.orejas === 'erguidas') { // hojas planas y triangulares a lo largo del eje de la oreja
      const gi = 0.3 + a.abreOrejas, an = 1 + 0.22 * a.abreOrejas, en = (o, t, z) => [o[0] + s * Math.sin(gi) * t, o[1] + Math.cos(gi) * t, o[2] + z], hoja = (h, c, r) => elipsoide(h + l, c, r, 0.03, s * -gi, 0, s * -0.35 * (1 - 0.6 * a.abreOrejas));
      O[l].push(hoja('oreja1', en(o1, 0.0, -0.002), [0.054 * an, 0.062, 0.03]), hoja('oreja1', en(o1, 0.058 * lo, 0.012), [0.047 * an, 0.085 * lo, 0.0185]), hoja('oreja2', en(o2, 0.012 * lo, 0.004), [0.032 * an, 0.08 * lo, 0.0145]), hoja('oreja2', en(o2, 0.064 * lo, 0.006), [0.0165 * an, 0.05 * lo, 0.0105]));
    } else O[l].push(elipsoide('oreja1' + l, e(o1, [0.018, -0.012, 0.004]), [0.021, 0.072, 0.06], 0.03, s * 0.86, 0, s * -0.15),
      elipsoide('oreja2' + l, [o2[0] + s * 0.012, o2[1] - 0.062 * lo, o2[2] + 0.012], [0.0165, 0.118 * lo, 0.083], 0.035, s * 0.05, 0, s * -0.42),
      elipsoide('oreja2' + l, [o2[0] + s * 0.007, o2[1] - 0.128 * lo, o2[2] + 0.024], [0.0155, 0.078 * lo, 0.066], 0.03, s * -0.08, 0, s * -0.5));
    const oj = 1 + 0.16 * a.ojosGrandes; R.push(elipsoide('cabeza', [s * 0.0625, y(1.213), 0.7315], [0.029 * oj, 0.021 * oj * (1 + 0.2 * a.ojosGrandes), 0.03], 0.014));
  }
  for (let i = 1; i <= 4; i++) {
    const fin = i < 4 ? p('cola' + (i + 1)) : (() => { const q = p('cola4'), r = p('cola3'); return [0, q[1] + (q[1] - r[1]) * 0.8, q[2] + (q[2] - r[2]) * 0.8 + 0.03]; })();
    add(capsula('cola' + i, p('cola' + i), fin, [0.05, 0.036, 0.03, 0.025][i - 1], [0.036, 0.03, 0.025, 0.011][i - 1], i === 1 ? 0.07 : 0.02));
  }
  return { V, R, M, O, J, y, h, zh };
}

const ruido = (x, y, z) => Math.sin(x * 17.1 + Math.sin(z * 11.3 + y * 7.7) * 1.7) * 0.5 + Math.sin(y * 23.7 - z * 19.1 + Math.sin(x * 13.9) * 1.3) * 0.5;
const rampa = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Negro con marcas fuego: el dibujo de un pinscher, un rottweiler o un dóberman. Devuelve [manto, claro]; donde no hay ninguno se ve el color base. */
function negroYFuego(x, y, z, p, zh, hueso, n) {
  const ax = Math.abs(x), bulto = (cx, cy, cz, rx, ry, rz) => Math.exp(-(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2)), j = n * 0.012;
  if (/cabeza|mandibula/.test(hueso)) {
    // Costados del hocico, mejillas bajas y garganta en fuego; el puente de la nariz y la frente quedan negros
    const lados = rampa(z + (1.19 - y) * 0.7 - 0.735 + j, -0.02, 0.025) * rampa(1.205 - y + ax * 0.35 + j, -0.015, 0.02) * rampa(ax - 0.014 - 0.02 * rampa(z, 0.86, 0.74) + rampa(1.17 - y, 0, 0.02), -0.006, 0.01), bajo = rampa(1.12 - y, -0.012, 0.015) * rampa(0.085 - ax, -0.01, 0.02);
    const ceja = bulto(0.046, 1.272, 0.7, 0.021, 0.017, 0.05), fuego = Math.max(hueso === 'mandibula' ? 1 : 0, lados, bajo), menton = Math.max(hueso === 'mandibula' ? rampa(z, 0.74, 0.8) : 0, rampa(1.122 - y, -0.012, 0.012) * rampa(z, 0.78, 0.84));
    const canas = p.canas * Math.min(0.62, 0.62 * bulto(0.04, 1.135, 0.86, 0.06, 0.045, 0.13) + 0.44 * bulto(0.045, 1.18, 0.8, 0.05, 0.045, 0.09) + 0.42 * bulto(0.075, 1.205, 0.735, 0.045, 0.035, 0.05));
    return [1 - fuego, Math.max(ceja * 0.95, menton * (0.36 + 0.26 * p.canas), canas)];
  }
  if (/cola/.test(hueso)) return [1, 0];
  const frente = (z - 0.4) * 0.79 - (y - 0.99) * 0.61, arriba = (y - 0.99) * 0.79 + (z - 0.4) * 0.61; // cara de adelante del cuello y altura a lo largo de él
  const garganta = /cuello|cerviz/.test(hueso) ? rampa(frente, 0.045, 0.075) * rampa(arriba + j, 0.035, 0.075) * rampa(0.085 - ax, -0.01, 0.02) : 0;
  const pecho = /pecho|brazo|cerviz/.test(hueso) && z > 0.3 ? rampa(Math.exp(-(((ax - 0.075) / 0.082) ** 4) - ((y - 0.735 - (ax - 0.07) * 0.18 - j * 1.6) / 0.05) ** 2 - ((z - 0.42) / 0.16) ** 2), 0.3, 0.5) * rampa(ax - 0.01 - j * 0.3, 0, 0.012) : 0;
  let pata = 0;
  if (/antebrazo|mano|dedosM/.test(hueso)) pata = rampa(0.4 - y - (ax - 0.125) * 1.6 + (z - 0.17) * 0.5 + j * 2, -0.05, 0.05);
  else if (/pierna|pie[ID]|dedosP|muslo/.test(hueso)) pata = Math.max(rampa(0.3 - y - (ax - 0.13) * 1.2 + j * 2, -0.05, 0.05), rampa(0.1 - ax, -0.015, 0.02) * rampa(0.62 - y, -0.03, 0.05));
  const dedos = /dedos/.test(hueso) ? rampa(z - (hueso.startsWith('dedosM') ? 0.235 : -0.47), 0.045, 0.075) * rampa(0.06 - y, 0, 0.02) : 0;
  return [1 - Math.max(garganta, pecho, pata * (1 - 0.9 * dedos)), p.canas * 0.3 * bulto(0, 0.84, 0.44, 0.09, 0.09, 0.12)];
}

/** Zonas de color en 0..1 (0,5 es el borde): manto, claro, orejas y piel oscura. El sombreador les pone el detalle. */
function zonas(x, y0, z, sube, a, zh, hueso, nz) {
  const y = y0 - sube, ax = Math.abs(x), n = ruido(x, y, z), p = a.patron;
  const cabeza = /cabeza|mandibula|oreja/.test(hueso), pata = /brazo|mano|dedos|pierna|pie|muslo/.test(hueso), oreja = hueso.startsWith('oreja');
  let manto = 0, claro = 0, orejas = 0, piel = 0;
  if (oreja) orejas = a.orejas === 'erguidas' ? rampa(0.35 - nz, -0.15, 0.2) : rampa(ax, 0.1, 0.13) * 0.85 + 0.15; // por dentro, la oreja parada es clara
  else if (p.fuego > 0.5) [manto, claro] = negroYFuego(x, y, z, p, zh, hueso, n);
  else if (cabeza) {
    // Franja fina en la frente que se abre hacia el hocico blanco
    const franja = -0.004 + 0.014 * p.franja * rampa(z, 0.6, 0.7) + 0.075 * p.franja * rampa(z, 0.72, 0.8);
    const frente = rampa(z, 0.62, 0.69) * p.franja * 2;
    const boca = hueso === 'mandibula' ? 1 : rampa(z - (0.775 + ax * 0.3 - 0.25 * Math.max(0, 1.17 - y)), -0.03, 0.035);
    claro = Math.max(rampa(franja + 0.01 - ax, -0.01, 0.01) * Math.min(1, frente), boca * rampa(p.claro, 0.1, 0.5), rampa(1.115 - y, -0.02, 0.03) * rampa(0.1 - ax, 0, 0.04) * rampa(z, 0.5, 0.58));
    manto = 0.42 * rampa(p.manto, 0.3, 1) * Math.exp(-(((ax - 0.085) / 0.03) ** 2 + ((y - 1.27) / 0.035) ** 2 + ((z - 0.62) / 0.05) ** 2));
  } else if (/cola/.test(hueso)) {
    manto = rampa(1.12 - y, -0.05, 0.05) * p.manto;
    claro = rampa(y - 1.27, -0.05, 0.05) * rampa(p.claro, 0.1, 0.4);
  } else {
    const caida = 0.72 + 0.1 * rampa(z, 0.0, 0.2) - 0.13 * rampa(z, 0.24, 0.36) + 0.07 * rampa(-z, 0.3, 0.5);
    manto = rampa(y - caida + n * 0.02, -0.05, 0.05) * p.manto * (1 - rampa(-z, 0.5, 0.62) * 0.6);
    // Pecho, garganta, panza y parte baja de las patas
    const pecho = rampa(z - (0.4 - 0.2 * rampa(0.75 - y, 0, 0.3) + 0.6 * Math.max(0, y - 0.86)) - ax * (0.58 + 0.25 * rampa(y, 0.82, 0.95)), -0.05, 0.05);
    const panza = rampa(0.565 - y + n * 0.012, -0.03, 0.04) * rampa(0.13 - ax, -0.02, 0.05);
    const medias = pata ? rampa((z > -0.1 ? 0.42 : 0.5) - y - ax * 0.15 + n * 0.02, -0.05, 0.05) : 0;
    claro = Math.max(pecho, panza, medias) * rampa(p.claro, 0.05, 0.45);
    if (z > 0.25) manto *= 1 - rampa(ax * 0.2 + pecho, 0.4, 0.9);
    if (pata && y < 0.68) manto = 0;
  }
  // Contorno del ojo, labio y piel de dentro de la boca
  const ojo = Math.hypot(ax - 0.0625, (y - 1.213) * 1.35, (z - 0.742) * 0.8);
  if (hueso === 'mandibula') piel = Math.max(rampa(y - 1.103 + 0.02 * rampa(z, 0.7, 0.85), -0.004, 0.008), 0);
  else if (cabeza && !oreja) piel = Math.max(rampa(0.032 - ojo, -0.004, 0.006), rampa(1.098 - y, -0.003, 0.007) * rampa(z, 0.7, 0.75) * rampa(0.075 - ax, 0, 0.012));
  return [manto, claro, orejas, piel];
}

const PELO_VERT = /* glsl */ `
  float capa = uCapa;
  float lado = sign(aReposo.x), alt = aReposo.y - uSube;
  float enPata = 1.0 - smoothstep(0.46, 0.7, alt), enCara = smoothstep(1.02, 1.12, alt) * step(0.5, aReposo.z), enOreja = step(0.5, aParte);
  vec3 peine = normalize(vec3(lado * 0.12, -0.42, -1.0));
  peine = normalize(mix(peine, vec3(0.0, -1.0, -0.12), enPata));
  peine = normalize(mix(peine, vec3(lado * 0.45, -0.25, -0.86), enCara));
  peine = mix(peine, normalize(vec3(0.0, -1.0, 0.12)), enOreja);
  vMezcla = vec3(enPata, enCara, enOreja);
  peine -= objectNormal * dot(peine, objectNormal);
  transformed += objectNormal * uRespira * exp(-dot(vec2(aReposo.y - uSube - 0.72, aReposo.z - 0.02) * vec2(4.0, 3.4), vec2(aReposo.y - uSube - 0.72, aReposo.z - 0.02) * vec2(4.0, 3.4)));
  transformed += (objectNormal * capa * 0.62 + peine * capa * capa * 1.05) * uPelo * aPelo;
  vReposo = aReposo; vZona = aZona; vPelo = aPelo; vParte = aParte;`;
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
  if (capa > 0) {
    // La cobertura no debe quedar escrita como transparencia: el fondo de la página se colaba por el pelo y aclaraba el negro.
    m.alphaToCoverage = true; m.transparent = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor;
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, comunes, { uCapa: { value: capa } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aReposo; attribute vec4 aZona; attribute float aPelo, aParte; uniform float uCapa, uPelo, uRespira, uSube; varying vec3 vReposo, vMezcla; varying vec4 vZona; varying float vPelo, vParte;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + PELO_VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uCapa, uDensidad, uPecas, uSube; float hebra = 0.5; uniform vec3 uBase, uManto, uClaro, uOrejas, uNariz; varying vec3 vReposo, vMezcla; varying vec4 vZona; varying float vPelo, vParte;` + PELO_FRAG)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 q = vReposo + (vec3(ruidoS(vReposo * 40.0), ruidoS(vReposo * 40.0 + 9.0), ruidoS(vReposo * 40.0 + 21.0)) - 0.5) * 0.012;
        // Hebras largas en el sentido del pelo. Entre zonas, unos mechones siguen a una y otros a la otra.
        float mecha = ruidoS(vReposo * 26.0) * 0.8 + 0.1, lado = vReposo.x < 0.0 ? -1.0 : 1.0; vec3 pn = normalize(vec3(lado * 0.12, -0.42, -1.0));
        if (mecha < vMezcla.x) pn = normalize(vec3(0.0, -1.0, -0.12));
        if (mecha < vMezcla.y) pn = normalize(vec3(lado * 0.45, -0.25, -0.86));
        if (vMezcla.z > 0.5) pn = normalize(vec3(0.0, -1.0, 0.12));
        q -= pn * dot(q, pn) * 0.88;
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
        diffuseColor.rgb = colorPelo(vReposo, vZona, az) * mix(0.55, 1.08, uCapa) * mix(0.78 + 0.44 * az, 1.0, smoothstep(0.6, 1.4, length(fwidth(cel)) * 0.6));
        { float pie = vReposo.z < -0.2 ? -0.47 : 0.235, cx = pie < 0.0 ? 0.125 : 0.122, dx = abs(vReposo.x) - cx, sep = min(abs(abs(dx) - 0.0245), abs(dx)), alP = vReposo.y;
          float raya = (1.0 - smoothstep(0.0012, 0.0055, sep)) * smoothstep(0.052, 0.034, alP) * smoothstep(0.052, 0.074, vReposo.z - pie); diffuseColor.rgb *= 1.0 - 0.55 * raya; }
        if (vParte < -0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.09, 0.09), smoothstep(0.45, 0.9, vZona.w) * smoothstep(0.052, 0.03, abs(vReposo.x)));
        diffuseColor.rgb += (0.006 + 0.016 * az) * uCapa * vec3(1.0, 0.93, 0.86); // luz que se cuela entre las hebras: el negro conserva el volumen
        hebra = az; diffuseColor.a = cobertura;`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float br = 0.35 + 1.5 * hebra * uCapa; material.specularColor *= br; material.specularColorBlended *= br; material.specularF90 = 0.45; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.95, 0.62, uCapa), 0.45, smoothstep(0.4, 0.7, vZona.w));');
  };
  m.customProgramCacheKey = () => (capa > 0 ? 'pelo3' : 'piel3');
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
  const { V, R, M, O, J, y, zh } = volumenes(a), sube = y(0);
  const nombres = Object.keys(J), idx = Object.fromEntries(nombres.map((n, i) => [n, i]));
  const f = campo(V, R), fino = paso * 0.62, alto = y(1.03), medio = Math.max(0.26, 0.19 * a.cuerpo + 0.04); // la rejilla crece con el cuerpo y con las orejas para no cortarlos
  const borde = (vols, i, s) => s * Math.max(...vols.map((v) => s * v.c[i] + v.R)) + s * 0.015;
  const piezas = [{ id: 0, vols: V, m: mallar(f, lineas(-medio, medio, paso * 0.92), lineas(-0.02, y(1.62), paso, [[-1, 0.8], [0.12, 1], [alto, 0.64]]), lineas(-1.0, zh(0.93) + 0.12, paso, [[0.52, 0.66]]), paso) },
    { id: -1, vols: M, m: mallar(campo(M), lineas(-0.08, 0.08, fino), lineas(y(1.03), y(1.19), fino), lineas(0.55, zh(0.885) + 0.06, fino), fino) },
    ...['I', 'D'].map((l) => { const vols = O[l], xs = J['oreja2' + l][1], s = Math.sign(xs); return { id: 1, vols, raiz: 'oreja1' + l, m: mallar(campo(vols), s > 0 ? lineas(0.0, borde(vols, 0, 1), fino * 0.8) : lineas(borde(vols, 0, -1), 0.0, fino * 0.8), lineas(borde(vols, 1, -1), borde(vols, 1, 1), fino), lineas(borde(vols, 2, -1), borde(vols, 2, 1), fino), fino) }; })];
  const suma = (k) => piezas.reduce((t, p) => t + p.m[k].length, 0), pos = new Float32Array(suma('pos')), normal = new Float32Array(pos.length), ind = new Uint32Array(suma('ind')), parte = new Float32Array(pos.length / 3), volsDe = [];
  { let v = 0, i = 0; for (const p of piezas) { pos.set(p.m.pos, v * 3); normal.set(p.m.normal, v * 3); for (const q of p.m.ind) ind[i++] = q + v; const n = p.m.pos.length / 3; parte.fill(p.id, v, v + n); volsDe.push([v, v + n, p]); v += n; } }
  // Pesos: manda el volumen más cercano y se reparte solo con huesos vecinos en el esqueleto.
  const vecinos = nombres.map((n) => new Set([n, J[n][0], ...nombres.filter((m) => J[m][0] === n)].filter(Boolean).map((m) => idx[m])));
  const nv = pos.length / 3, hueso = new Uint16Array(nv * 4), peso = new Float32Array(nv * 4), zona = new Float32Array(nv * 4), pelo = new Float32Array(nv), reposo = pos.slice();
  const nb = nombres.length, d = new Float64Array(nb), todos = new Float32Array(nv * nb);
  for (const [ini, fin, pieza] of volsDe) for (let i = ini; i < fin; i++) {
    const [px, py, pz] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    d.fill(9);
    for (const v of pieza.vols) { const k = idx[v.hueso]; d[k] = Math.min(d[k], v.d(px, py, pz)); }
    let m = 0; for (let k = 1; k < d.length; k++) if (d[k] < d[m]) m = k;
    if (pieza.raiz) d[idx.cabeza] = d[m] + 0.05 * rampa(Math.hypot(Math.abs(px) - Math.abs(J[pieza.raiz][1]), py - J[pieza.raiz][2]), 0.0, 0.06); // la raíz de la oreja va pegada al cráneo
    let s = 0; for (const k of vecinos[m]) s += todos[i * nb + k] = Math.exp(-(((d[k] - d[m]) / 0.042) ** 1.6));
    for (const k of vecinos[m]) todos[i * nb + k] /= s;
    const z = zonas(px, py, pz, sube, a, zh, nombres[m], normal[i * 3 + 2]);
    zona.set(z, i * 4);
    const n = nombres[m], cerca = Math.hypot(px, py - y(1.165), pz - zh(0.925) - 0.046);
    let l = /cabeza/.test(n) ? 0.36 - 0.24 * rampa(pz, 0.68, 0.84) : /mandibula/.test(n) ? 0.1 : /oreja/.test(n) ? 0.2 : /mano|dedos|pie[ID]/.test(n) ? 0.26 : /antebrazo|pierna/.test(n) ? 0.42 : /cola/.test(n) ? 1.1 : 0.85;
    l *= 1 + (a.melena ?? 0) * (/oreja/.test(n) ? 4 : /cola/.test(n) ? 1.6 : /cabeza|mandibula|mano|dedos|pie[ID]/.test(n) ? 0.5 : 1.3); // pelo largo
    l *= (1 - z[3]) * rampa(cerca, 0.022, 0.05);
    pelo[i] = l;
  }
  // Reparte los pesos por la piel vecina: las articulaciones se doblan como carne y no como papel.
  const vuelta = new Float32Array(nv * nb), veces = new Float32Array(nv);
  for (let t = 0; t < ind.length; t++) veces[ind[t]] += 2;
  for (let it = 0; it < 9; it++) {
    vuelta.fill(0);
    for (let t = 0; t < ind.length; t += 3) for (let k = 0; k < 3; k++) { const a = ind[t + k] * nb, b = ind[t + ((k + 1) % 3)] * nb; for (let h = 0; h < nb; h++) { const p = todos[a + h], q = todos[b + h]; if (q) vuelta[a + h] += q; if (p) vuelta[b + h] += p; } }
    for (let i = 0; i < nv; i++) if (veces[i]) for (let h = 0, o = i * nb; h < nb; h++, o++) { const x = 0.4 * todos[o] + (0.6 * vuelta[o]) / veces[i]; todos[o] = x < 1e-4 ? 0 : x; }
  }
  for (let i = 0; i < nv; i++) {
    const c = []; for (let h = 0; h < nb; h++) if (todos[i * nb + h] > 0.004) c.push([h, todos[i * nb + h]]);
    c.sort((p, q) => q[1] - p[1]).splice(4); const s = c.reduce((t, q) => t + q[1], 0);
    c.forEach(([h, w], j) => { hueso[i * 4 + j] = h; peso[i * 4 + j] = w / s; });
  }
  const geo = new THREE.BufferGeometry();
  for (let i = 0; i < pos.length; i++) pos[i] *= T;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('aReposo', new THREE.BufferAttribute(reposo, 3)); geo.setAttribute('aZona', new THREE.BufferAttribute(zona, 4)); geo.setAttribute('aPelo', new THREE.BufferAttribute(pelo, 1)); geo.setAttribute('aParte', new THREE.BufferAttribute(parte, 1));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(hueso, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4));
  geo.setIndex(new THREE.BufferAttribute(ind, 1));

  const grupo = new THREE.Group(), huesos = {}, rep = {};
  for (const n of nombres) { const b = new THREE.Bone(); b.name = n; huesos[n] = b; rep[n] = new THREE.Vector3(...J[n].slice(1)).multiplyScalar(T); }
  for (const n of nombres) { const padre = J[n][0]; if (padre) { huesos[padre].add(huesos[n]); huesos[n].position.copy(rep[n]).sub(rep[padre]); } else { grupo.add(huesos[n]); huesos[n].position.copy(rep[n]); } }
  grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(nombres.map((n) => huesos[n]));

  huesos.cabeza.scale.setScalar(a.cabeza); // después de fijar el esqueleto: agranda cabeza, orejas, ojos y mandíbula juntos

  const col = (h) => new THREE.Color(h);
  const comunes = { uPelo: { value: a.pelo }, uDensidad: { value: 380 }, uRespira: { value: 0 }, uSube: { value: sube }, uPecas: { value: a.patron.pecas },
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
  nariz.add(bola(0.0345, 0.022, 0.026, mNariz, 0, 0.004, 0), bola(0.022, 0.021, 0.021, mNariz, 0, -0.011, 0.002));
  for (const s of [1, -1]) nariz.add(bola(0.014, 0.0155, 0.015, mNariz, s * 0.021, -0.004, 0.006), bola(0.0065, 0.006, 0.006, new THREE.MeshStandardMaterial({ color: '#020101', roughness: 1 }), s * 0.0175, -0.005, 0.0185));
  en('cabeza', nariz, 0, 1.17, zh(0.925) + 0.046);
  const tex = texturaOjo(a.colores.ojos), mOjo = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.55 });
  // Párpado: pelo del color de la cara con un filo oscuro. Los dos casquetes se abren como una almendra.
  const mPar = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), filo = col(a.colores.nariz), piel = a.patron.fuego > 0.5 ? col(a.colores.manto).multiplyScalar(1.6) : col(a.colores.base).multiplyScalar(0.5), lerpC = new THREE.Color();
  const ojos = [], parpados = [];
  for (const s of [1, -1]) {
    const cuenca = new THREE.Group(); en('cabeza', cuenca, s * 0.0605, 1.213, 0.7255); cuenca.rotation.set(-0.06, s * 0.36, s * -0.13); cuenca.scale.setScalar(1 + 0.16 * a.ojosGrandes);
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.0292 * T, 32, 24, -Math.PI / 2, Math.PI * 2), mOjo);
    // UV planar por delante, para que el iris quede redondo
    const gp = globo.geometry.attributes.position, uv = globo.geometry.attributes.uv; for (let i = 0; i < gp.count; i++) uv.setXY(i, 0.5 + gp.getX(i) / (0.0292 * T) / 2 * 1.12, gp.getZ(i) > 0 ? 0.5 + gp.getY(i) / (0.0292 * T) / 2 * 1.12 : 0.02);
    const parp = (dy) => { const g = new THREE.SphereGeometry(0.0315 * T, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), n = g.attributes.position.count, cs = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) lerpC.lerpColors(filo, piel, rampa(g.attributes.position.getY(i) / (0.0315 * T), 0.1, 0.26)).toArray(cs, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); const m = new THREE.Mesh(g, mPar); m.scale.y = dy; return m; };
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
  // Uñas: una punta oscura en cada dedo
  const mUna = new THREE.MeshStandardMaterial({ color: '#2a211c', roughness: 0.5 }), gUna = new THREE.ConeGeometry(0.0062 * T, 0.026 * T, 8).rotateX(Math.PI / 2 + 0.55);
  for (const [par, z] of [['dedosM', 0.07], ['dedosP', 0.066]]) for (const [s, l] of [[1, 'I'], [-1, 'D']]) for (const [dx, dz] of DEDOS) { const u = new THREE.Mesh(gUna, mUna); u.position.set(s * dx * T, -0.029 * T, (z + dz + 0.035) * T); huesos[par + l].add(u); }
  if (collar) {
    // Una correa plana que sigue el contorno real del cuello, así le queda justa a cualquier mascota
    const eje = new THREE.Vector3(...J.cabeza.slice(1)).sub(new THREE.Vector3(...J.cuello.slice(1))).normalize(), cen = new THREE.Vector3(0, y(1.03), 0.435), arr = new THREE.Vector3(0, eje.z, -eje.y), nA = 72, nB = 12, ps = [], is = [], dir = new THREE.Vector3(), q = new THREE.Vector3(), radios = [];
    for (let k = 0; k < nA; k++) { const t = (k / nA) * Math.PI * 2; dir.set(Math.sin(t), 0, 0).addScaledVector(arr, Math.cos(t)); let r = 0.02; while (r < 0.3 && f(cen.x + dir.x * r, cen.y + dir.y * r, cen.z + dir.z * r) < 0) r += 0.002; radios.push(r); }
    // Cada tramo se mueve con el punto de piel que tiene debajo: la correa no se despega al doblar el cuello
    const cerca = radios.map((r, k) => { const t = (k / nA) * Math.PI * 2, [cx, cy, cz] = [cen.x + Math.sin(t) * r, cen.y + arr.y * Math.cos(t) * r, cen.z + arr.z * Math.cos(t) * r]; let m = 9, j = 0; for (let i = 0; i < nv; i++) { const e = (reposo[i * 3] - cx) ** 2 + (reposo[i * 3 + 1] - cy) ** 2 + (reposo[i * 3 + 2] - cz) ** 2; if (e < m) { m = e; j = i; } } return j; });
    const conPiel = (g, mat, dev) => { const si = [], sw = []; for (const i of dev) for (let j = 0; j < 4; j++) { si.push(hueso[i * 4 + j]); sw.push(peso[i * 4 + j]); } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); const m = new THREE.SkinnedMesh(g, mat); m.bind(esqueleto, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; grupo.add(m); };
    const de = [];
    for (let k = 0; k < nA; k++) {
      const t = (k / nA) * Math.PI * 2, r = [-3, -2, -1, 0, 1, 2, 3].reduce((x, o) => x + radios[(k + o + nA) % nA], 0) / 7 + a.pelo * 0.32; dir.set(Math.sin(t), 0, 0).addScaledVector(arr, Math.cos(t));
      for (let b = 0; b < nB; b++) { const w = (b / nB) * Math.PI * 2, cu = (x) => Math.sign(x) * Math.abs(x) ** 0.6; q.copy(cen).addScaledVector(dir, r + cu(Math.sin(w)) * 0.0075).addScaledVector(eje, cu(Math.cos(w)) * 0.0185).multiplyScalar(T); ps.push(q.x, q.y, q.z); de.push(cerca[k]); const k2 = (k + 1) % nA, b2 = (b + 1) % nB; is.push(k * nB + b, k2 * nB + b, k * nB + b2, k2 * nB + b, k2 * nB + b2, k * nB + b2); }
    }
    const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); gc.setIndex(is); gc.computeVertexNormals();
    conPiel(gc, new THREE.MeshStandardMaterial({ color: collar, roughness: 0.62, side: THREE.DoubleSide }), de);
    const oro = new THREE.MeshStandardMaterial({ color: '#e0b95a', metalness: 0.95, roughness: 0.28 }), placa = new THREE.CylinderGeometry(0.024 * T, 0.024 * T, 0.006 * T, 28).rotateX(Math.PI / 2 - 0.2), aro = new THREE.TorusGeometry(0.008 * T, 0.0022 * T, 8, 20).rotateY(Math.PI / 2), bajo = radios[nA / 2] + a.pelo * 0.32 + 0.009;
    q.copy(cen).addScaledVector(arr, -bajo).multiplyScalar(T); aro.translate(q.x, q.y - 0.006 * T, q.z + 0.002 * T); placa.translate(q.x, q.y - 0.035 * T, q.z + 0.006 * T);
    for (const g of [aro, placa]) conPiel(g, oro, Array(g.attributes.position.count).fill(cerca[nA / 2]));
  }
  const boca = new THREE.Object3D(); en('mandibula', boca, 0, 1.118, zh(0.93));
  return { grupo, huesos, reposo: rep, padres: Object.fromEntries(nombres.map((n) => [n, J[n][0]])), talla: T, ficha: a, uniformes: comunes, ojos, parpados, lengua, punta, boca, triangulos: ind.length / 3 };
}
