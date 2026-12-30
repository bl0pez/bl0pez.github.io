// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// El cuerpo de cada mascota como números: malla, colores por zona y pesos del esqueleto. No usa three, así un Worker puede
// armarlo sin que la página se detenga. Mira hacia +z; +x es su izquierda.
import { articulacionesGato, caraGato, GATO_BASE, volumenesGato, zonasGato } from './gato.js';
import { campo, capsula, DEDOS, elipsoide, lineas, mallar, rampa } from './malla.js';

export { DEDOS, rampa } from './malla.js';

export const TRAMOS_CORREA = 72;

export const APARIENCIA_BASE = {
  talla: 0.4, largo: 1, cuello: 0.92, melena: 0, cabeza: 1.08, abreOrejas: 0, ojosGrandes: 0, cuerpo: 1, patas: 1, hocico: 1, orejas: 'caidas', largoOrejas: 1, cola: 'alta', pelo: 0.01,
  colores: { base: '#b9763a', manto: '#17130f', claro: '#f3eee6', orejas: '#6b3a1e', ojos: '#4a2411', nariz: '#14110f' },
  patron: { manto: 0.9, claro: 0.6, franja: 0.4, pecas: 0.3, fuego: 0, canas: 0 }, // fuego: negro con marcas en hocico, cejas, pecho y patas
};

const esGato = (a) => a?.especie === 'gato';
/** Articulaciones en reposo, con altura a la cruz = 1. */
export function articulaciones(a) {
  if (esGato(a)) return articulacionesGato(a);
  const pl = a.patas - 1, h = a.hocico;
  const sube = 0.5 * pl; // patas más largas levantan todo el tronco
  const y = (v) => v + sube;
  // `largo` estira el tronco desde el hombro hacia atrás: 1 es un perro cuadrado y 1.3 un salchicha
  const L = a.largo ?? 1, zt = (z) => (z < 0.2 ? 0.2 + (z - 0.2) * L : z), dz = zt(-0.42) + 0.42;
  const q = 0.4 + 0.6 * (1 + pl); // con patas cortas, la rodilla y el corvejón se separan menos
  const J = {
    pelvis: [null, 0, y(0.86), zt(-0.42)], lomo: ['pelvis', 0, y(0.88), zt(-0.12)], pecho: ['lomo', 0, y(0.84), 0.2],
    cerviz: ['pecho', 0, y(0.855), 0.275], cuello: ['cerviz', 0, y(1.0), 0.415], cabeza: ['cuello', 0, y(1.2), 0.56], mandibula: ['cabeza', 0, y(1.115), 0.645],
  };
  const erg = a.orejas === 'erguidas', lo = a.largoOrejas;
  const colas = { alta: [[0.9, -0.575], [0.985, -0.69], [1.09, -0.785], [1.21, -0.85]], enroscada: [[0.95, -0.56], [1.08, -0.6], [1.17, -0.53], [1.15, -0.42]], caida: [[0.88, -0.6], [0.78, -0.7], [0.65, -0.77], [0.52, -0.81]] }[a.cola];
  colas.forEach(([cy, cz], i) => { J['cola' + (i + 1)] = [i ? 'cola' + i : 'pelvis', 0, y(cy), cz + dz]; });
  const ab = a.abreOrejas, gira = 0.3 + ab; // orejas paradas: de verticales (0) a abiertas hacia los lados (1)
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    J['oreja1' + l] = ['cabeza', s * (erg ? 0.08 + 0.018 * ab : 0.092), y(erg ? 1.29 - 0.03 * ab : 1.282), 0.565];
    J['oreja2' + l] = ['oreja1' + l, erg ? s * (0.08 + 0.018 * ab + 0.115 * lo * Math.sin(gira)) : s * 0.147, y(erg ? 1.29 - 0.03 * ab + 0.115 * lo * Math.cos(gira) : 1.282 - 0.09 * lo), 0.59];
    const c = 1 + pl;
    J['brazo' + l] = ['pecho', s * 0.125, y(0.7), 0.27];
    J['antebrazo' + l] = ['brazo' + l, s * 0.135, 0.5 * c, 0.15];
    J['mano' + l] = ['antebrazo' + l, s * 0.122, 0.17 * c, 0.19];
    J['dedosM' + l] = ['mano' + l, s * 0.122, 0.05, 0.235];
    J['muslo' + l] = ['pelvis', s * 0.115, y(0.76), -0.42 + dz];
    J['pierna' + l] = ['muslo' + l, s * 0.142, 0.488 * c, -0.42 + 0.1 * q + dz];
    J['pie' + l] = ['pierna' + l, s * 0.125, 0.245 * c, -0.42 - 0.115 * q + dz];
    J['dedosP' + l] = ['pie' + l, s * 0.125, 0.05, -0.42 - 0.07 * q + dz];
  }
  return { J, y, h, zt, dz, L };
}

/** Dónde van nariz, ojos, lengua, boca y collar, y cuánto sobresale el morro desde la articulación de la cabeza. */
export function caraDe(a) {
  if (esGato(a)) return caraGato(a, (z) => 0.7 + (z - 0.7) * a.hocico);
  const zh = (z) => 0.72 + (z - 0.72) * a.hocico;
  return { nariz: [1.165, zh(0.925) + 0.046], tamNariz: 0.8, ojo: [0.0585, 1.211, 0.7135], giroOjo: [-0.06, 0.36, -0.13], tamOjo: 1, lengua: [1.092, 0.72], largoLengua: a.hocico, boca: [1.118, zh(0.93)], collar: [1.03, 0.435], morro: 0.37 * a.cabeza * a.hocico ** 0.4 };
}

/** Oreja caída: una hoja fina que sale del cráneo hacia el lado, se dobla y cuelga. Es una sola superficie repartida entre los dos huesos, así no se le nota la unión. */
function orejaCaida(l, s, y, lo) {
  const P = [[0.07, 1.292], [0.1, 1.286], [0.125, 1.258], [0.136, 1.21], [0.14, 1.145], [0.14, 1.075], [0.136, 1.015]].map(([x, v]) => [x, y(1.3 + (v - 1.3) * lo)]), C = [];
  for (let i = 0; i < P.length - 1; i++) { const q = (k) => P[Math.min(P.length - 1, Math.max(0, i + k))]; for (let j = 0; j < 3; j++) { const t = j / 3; C.push([0, 1].map((e) => 0.5 * (2 * q(0)[e] + (q(1)[e] - q(-1)[e]) * t + (2 * q(-1)[e] - 5 * q(0)[e] + 4 * q(1)[e] - q(2)[e]) * t * t + (3 * q(0)[e] - q(-1)[e] - 3 * q(1)[e] + q(2)[e]) * t ** 3))); } }
  C.push(P.at(-1)); const n = C.length - 1;
  const hoja = (x, v, z) => {
    let t = 0, dn = 9; const zc = 0.567, ax = s * x + (z - zc - 0.02) * 0.3; // el borde de adelante se arrima a la mejilla
    for (let i = 0; i < n; i++) { const bx = C[i + 1][0] - C[i][0], by = C[i + 1][1] - C[i][1], px = ax - C[i][0], py = v - C[i][1], h = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by))), d = Math.hypot(px - bx * h, py - by * h); if (d < dn) { dn = d; t = (i + h) / n; } }
    const w = (0.046 + 0.038 * rampa(t, 0.05, 0.65)) * Math.sqrt(Math.max(0.002, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.4)), g = 0.0125, dz = z - zc - 0.024 * t;
    const k0 = Math.hypot(dn / g, dz / w), k1 = Math.hypot(dn / (g * g), dz / (w * w)); return [k1 < 1e-9 ? -g : (k0 * (k0 - 1)) / k1, t];
  };
  const c = [s * 0.11, y(1.3 - 0.14 * lo), 0.58], R = 0.1 + 0.1 * lo;
  return [{ hueso: 'oreja1' + l, k: 0.004, c, R, d: (x, v, z) => { const [d, t] = hoja(x, v, z); return d + Math.max(0, t - 0.5) * 0.12; } },
    { hueso: 'oreja2' + l, k: 0.004, c, R, d: (x, v, z) => { const [d, t] = hoja(x, v, z); return d + Math.max(0, 0.5 - t) * 0.12; } }];
}

function volumenes(a) {
  const { J, y, h, zt, dz, L } = articulaciones(a), fl = a.cuello; if (esGato(a)) return volumenesGato(a, { J, y, h });
  const g = a.cuerpo, p = (n) => J[n].slice(1), V = [], R = [], M = [], O = { I: [], D: [] };
  const add = (...v) => V.push(...v);
  // Tronco: costillar hondo, cintura recogida, cruz y grupa
  add(elipsoide('pecho', [0, y(0.735), 0.195], [0.158 * g, 0.245 * g, 0.255], 0.09),
    elipsoide('lomo', [0, y(0.765), zt(-0.03)], [0.158 * g, 0.205 * g, 0.27 * L], 0.09),
    elipsoide('lomo', [0, y(0.812), zt(-0.245)], [0.13 * g, 0.15 * g, 0.24 * L], 0.09),
    elipsoide('pelvis', [0, y(0.822), -0.42 + dz], [0.13 * g, 0.148 * g, 0.172], 0.09),
    elipsoide('pecho', [0, y(0.925), 0.17], [0.055, 0.055, 0.13], 0.1),
    elipsoide('pecho', [0, y(0.72), 0.40], [0.078, 0.12, 0.09], 0.09),
    capsula('cerviz', [0, y(0.86), 0.3], [0, y(0.99), 0.4], 0.142 * fl, 0.121 * fl, 0.09), capsula('cuello', [0, y(0.99), 0.4], [0, y(1.12), 0.5], 0.121 * fl, 0.1 * fl, 0.09),
    capsula('cerviz', [0, y(0.965), 0.245], [0, y(1.08), 0.355], 0.075, 0.073, 0.08), capsula('cuello', [0, y(1.08), 0.355], [0, y(1.205), 0.475], 0.073, 0.072, 0.08));
  // Cabeza: cráneo, frente, pómulos y un hocico cuadrado con belfos que tapan la mandíbula
  const zh = (z) => 0.72 + (z - 0.72) * h;
  add(elipsoide('cabeza', [0, y(1.226), 0.585], [0.119, 0.103, 0.136], 0.06),
    capsula('cabeza', [0, y(1.176), 0.7], [0, y(1.156), zh(0.925)], 0.062, 0.042, 0.06));
  for (const s of [1, -1]) add(elipsoide('cabeza', [s * 0.066, y(1.17), 0.63], [0.058, 0.07, 0.09], 0.05),
    elipsoide('cabeza', [s * 0.054, y(1.25), 0.69], [0.036, 0.026, 0.036], 0.04),
    capsula('cabeza', [s * 0.032, y(1.14), 0.735], [s * 0.018, y(1.122), zh(0.912)], 0.044, 0.034, 0.03));
  // La mandíbula es una pieza aparte: así la boca abre limpia y cerrada queda metida bajo los belfos
  M.push(capsula('mandibula', [0, y(1.118), 0.63], [0, y(1.096), zh(0.875)], 0.042, 0.021, 0.02), elipsoide('mandibula', [0, y(1.1), 0.66], [0.056, 0.036, 0.06], 0.03));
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
    } else O[l].push(...orejaCaida(l, s, y, lo));
    const oj = 1 + 0.16 * a.ojosGrandes; R.push(elipsoide('cabeza', [s * 0.0625, y(1.212), 0.7215], [0.029 * oj, 0.021 * oj * (1 + 0.2 * a.ojosGrandes), 0.03], 0.014));
  }
  for (let i = 1; i <= 4; i++) {
    const fin = i < 4 ? p('cola' + (i + 1)) : (() => { const q = p('cola4'), r = p('cola3'); return [0, q[1] + (q[1] - r[1]) * 0.8, q[2] + (q[2] - r[2]) * 0.8 + 0.03]; })();
    add(capsula('cola' + i, p('cola' + i), fin, [0.05, 0.036, 0.027, 0.019][i - 1], [0.036, 0.027, 0.019, 0.008][i - 1], i === 1 ? 0.07 : 0.008));
  }
  return { V, R, M, O, J, y, h, zh, caja: { atras: -1.05 + dz, techo: 1.62 } };
}

const ruido = (x, y, z) => Math.sin(x * 17.1 + Math.sin(z * 11.3 + y * 7.7) * 1.7) * 0.5 + Math.sin(y * 23.7 - z * 19.1 + Math.sin(x * 13.9) * 1.3) * 0.5;

/** Negro con marcas fuego: el dibujo de un pinscher, un rottweiler o un dóberman. Devuelve [manto, claro]; donde no hay ninguno se ve el color base. */
function negroYFuego(x, y, z, p, zh, hueso, n) {
  const ax = Math.abs(x), bulto = (cx, cy, cz, rx, ry, rz) => Math.exp(-(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2)), j = n * 0.012;
  if (/cabeza|mandibula/.test(hueso)) {
    // Costados del hocico, mejillas bajas y garganta en fuego; el puente de la nariz y la frente quedan negros
    const lados = rampa(z + (1.19 - y) * 0.7 - 0.735 + j, -0.02, 0.025) * rampa(1.19 - y + ax * 0.3 + j, -0.015, 0.02) * rampa(ax - 0.014 - 0.02 * rampa(z, 0.86, 0.74) + rampa(1.17 - y, 0, 0.02), -0.006, 0.01), bajo = rampa(1.12 - y, -0.012, 0.015) * rampa(0.085 - ax, -0.01, 0.02);
    const ceja = bulto(0.043, 1.266, 0.7, 0.02, 0.018, 0.05), fuego = Math.max(hueso === 'mandibula' ? 1 : 0, lados, bajo), menton = Math.max(hueso === 'mandibula' ? rampa(z, 0.74, 0.8) : 0, rampa(1.122 - y, -0.012, 0.012) * rampa(z, 0.78, 0.84));
    const canas = p.canas * Math.min(0.62, 0.62 * bulto(0.04, 1.135, 0.86, 0.06, 0.045, 0.13) + 0.44 * bulto(0.045, 1.18, 0.8, 0.05, 0.045, 0.09) + 0.42 * bulto(0.075, 1.205, 0.735, 0.045, 0.035, 0.05));
    return [(1 - fuego) * (1 - rampa(ceja, 0.36, 0.62)), Math.max(p.canas * rampa(ceja, 0.36, 0.62), menton * (0.36 + 0.26 * p.canas), canas)];
  }
  if (/cola/.test(hueso)) return [1, 0];
  const frente = (z - 0.4) * 0.79 - (y - 0.99) * 0.61, arriba = (y - 0.99) * 0.79 + (z - 0.4) * 0.61; // cara de adelante del cuello y altura a lo largo de él
  const garganta = /cuello|cerviz/.test(hueso) ? rampa(frente, 0.045, 0.075) * rampa(arriba + j, 0.035, 0.075) * rampa(0.085 - ax, -0.01, 0.02) : 0;
  const pecho = /pecho|brazo|cerviz/.test(hueso) && z > 0.3 ? rampa(Math.exp(-(((ax - 0.07) / 0.066) ** 2) - ((y - 0.735 - (ax - 0.07) * 0.25 - j) / 0.046) ** 2 - ((z - 0.46) / 0.12) ** 2), 0.25, 0.55) * rampa(ax - 0.01 - j * 0.3, 0, 0.012) : 0;
  let pata = 0;
  if (/antebrazo|mano|dedosM/.test(hueso)) pata = rampa(0.4 - y - (ax - 0.125) * 1.6 + (z - 0.17) * 0.5 + j * 2, -0.05, 0.05);
  else if (/pierna|pie[ID]|dedosP|muslo/.test(hueso)) pata = Math.max(rampa(0.3 - y - (ax - 0.13) * 1.2 + j * 2, -0.05, 0.05), rampa(0.1 - ax, -0.015, 0.02) * rampa(0.62 - y, -0.03, 0.05));
  const dedos = /dedos/.test(hueso) ? rampa(z - (hueso.startsWith('dedosM') ? 0.235 : -0.47), 0.045, 0.075) * rampa(0.06 - y, 0, 0.02) : 0;
  return [1 - Math.max(garganta, pecho, pata * (1 - 0.9 * dedos)), p.canas * 0.3 * bulto(0, 0.84, 0.44, 0.09, 0.09, 0.12)];
}

/** Zonas de color en 0..1 (0,5 es el borde): manto, claro, orejas y piel oscura. El sombreador les pone el detalle. */
function zonas(x, y0, z, sube, a, zh, hueso, nz) {
  const y = y0 - sube, ax = Math.abs(x), n = ruido(x, y, z), p = a.patron; if (esGato(a)) return zonasGato(x, y, z, a, zh, hueso, nz, n);
  const cabeza = /cabeza|mandibula|oreja/.test(hueso), pata = /brazo|mano|dedos|pierna|pie|muslo/.test(hueso), oreja = hueso.startsWith('oreja');
  let manto = 0, claro = 0, orejas = 0, piel = 0;
  if (oreja) orejas = a.orejas === 'erguidas' ? rampa(0.35 - nz, -0.15, 0.2) : (p.fuego > 0.5 ? 1 : rampa(ax, 0.07, 0.1)); // por dentro, la oreja parada es clara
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
  const ojo = Math.hypot(ax - 0.0625, (y - 1.213) * 1.35, (z - 0.73) * 0.8);
  if (hueso === 'mandibula') piel = Math.max(rampa(y - 1.103 + 0.02 * rampa(z, 0.7, 0.85), -0.004, 0.008), 0);
  else if (cabeza && !oreja) piel = Math.max(rampa(0.032 - ojo, -0.004, 0.006), rampa(1.098 - y, -0.003, 0.007) * rampa(z, 0.7, 0.75) * rampa(0.075 - ax, 0, 0.012));
  return [manto, claro, orejas, piel];
}

export const mezclarFicha = (a) => { const b = esGato(a) ? GATO_BASE : APARIENCIA_BASE; return { ...b, ...a, colores: { ...b.colores, ...a?.colores }, patron: { ...b.patron, ...a?.patron }, ...(esGato(a) && { orejas: 'erguidas' }) }; };


/** Una bola con la nariz o un ojo, pegada a la cabeza: lo que se distingue de lejos sin sumar piezas. */
function bolita(cx, cy, cz, rx, ry, rz) {
  const A = 10, B = 6, pos = [], normal = [], ind = [];
  for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) { const v = (j / B) * Math.PI, u = (i / A) * 2 * Math.PI, n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]; pos.push(cx + n[0] * rx, cy + n[1] * ry, cz + n[2] * rz); normal.push(...n); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + ((i + 1) % A); ind.push(a, b, a + A, b, b + A, a + A); }
  return { pos, normal, ind };
}

/**
 * Arma el cuerpo. Con el mismo `paso` da siempre lo mismo.
 * @param lejos cuerpo para ver a la distancia: lleva la nariz y los ojos en la misma malla y no hace falta nada más.
 */
export function construirCuerpo(ficha = {}, { paso = 0.0135, lejos = false } = {}) {
  const a = mezclarFicha(ficha), T = a.talla;
  const est = articulaciones(a), { V, R, M, O, J, y, zh, caja } = volumenes(a), sube = y(0), gato = esGato(a), cara = caraDe(a), [narizY, narizZ] = cara.nariz;
  const nombres = Object.keys(J), idx = Object.fromEntries(nombres.map((n, i) => [n, i]));
  const f = campo(V, R), fino = paso * 0.62, alto = y(1.03), medio = Math.max(0.26, 0.19 * a.cuerpo + 0.04); // la rejilla crece con el cuerpo y con las orejas para no cortarlos
  const borde = (vols, i, s) => s * Math.max(...vols.map((v) => s * v.c[i] + v.R)) + s * 0.015;
  const piezas = [{ id: 0, vols: V, m: mallar(f, lineas(-medio, medio, paso * 0.92), lineas(-0.02, y(caja.techo), paso, [[-1, 0.8], [0.12, 1], [alto, 0.64]]), lineas(caja.atras, zh(0.93) + 0.12, paso, [[0.52, 0.66]]), paso) },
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
    const { zt, dz, L } = est, zp = pz > 0.2 ? pz : /pecho|lomo|pelvis/.test(nombres[m]) ? 0.2 + (pz - 0.2) / L : /dedosP/.test(nombres[m]) ? pz - J.dedosPI[3] - 0.47 : pz < 0.05 ? pz - dz : pz; // los dibujos del pelo no saben del largo
    const z = zonas(px, py, zp, sube, a, zh, nombres[m], normal[i * 3 + 2]);
    zona.set(z, i * 4);
    const n = nombres[m], cerca = gato ? Math.hypot(px, py - y(narizY), pz - narizZ) * 1.5 : Math.hypot(px, py - y(1.165), pz - zh(0.925) - 0.046);
    let l = /cabeza/.test(n) ? 0.36 - 0.24 * rampa(pz, 0.68, 0.84) : /mandibula/.test(n) ? 0.1 : /oreja/.test(n) ? 0.2 : /mano|dedos|pie[ID]/.test(n) ? 0.26 : /antebrazo|pierna/.test(n) ? 0.42 : /cola/.test(n) ? 1.1 : 0.85;
    l *= 1 + (a.melena ?? 0) * (/oreja/.test(n) ? 4 : /cola/.test(n) ? 1.6 : /cabeza|mandibula|mano|dedos|pie[ID]/.test(n) ? 0.5 : 1.3); // pelo largo
    l *= (1 - z[3]) * rampa(cerca, 0.022, 0.05);
    pelo[i] = l;
  }
  // Reparte los pesos por la piel vecina: las articulaciones se doblan como carne y no como papel.
  // Cada punto lleva la lista de los huesos que lo mueven (un bit por hueso): son unos pocos de treinta y seis.
  const vuelta = new Float32Array(nv * nb), veces = new Float32Array(nv), baja = new Int32Array(nv), alta = new Int32Array(nv), marcar = () => { for (let i = 0; i < nv; i++) { let b = 0, c = 0; for (let h = 0; h < nb; h++) if (todos[i * nb + h]) { if (h < 31) b |= 1 << h; else c |= 1 << (h - 31); } baja[i] = b; alta[i] = c; } };
  for (let t = 0; t < ind.length; t++) veces[ind[t]] += 2;
  for (let it = 0; it < 9; it++) {
    vuelta.fill(0); marcar();
    for (let t = 0; t < ind.length; t += 3) for (let k = 0; k < 3; k++) {
      const u = ind[t + k], w = ind[k === 2 ? t : t + k + 1], a = u * nb, b = w * nb;
      for (let m = baja[u] | baja[w]; m; m &= m - 1) { const h = 31 - Math.clz32(m & -m); vuelta[a + h] += todos[b + h]; vuelta[b + h] += todos[a + h]; }
      for (let m = alta[u] | alta[w]; m; m &= m - 1) { const h = 62 - Math.clz32(m & -m); vuelta[a + h] += todos[b + h]; vuelta[b + h] += todos[a + h]; }
    }
    for (let i = 0; i < nv; i++) if (veces[i]) for (let h = 0, o = i * nb; h < nb; h++, o++) { const x = 0.4 * todos[o] + (0.6 * vuelta[o]) / veces[i]; todos[o] = x < 1e-4 ? 0 : x; }
  }
  for (let i = 0; i < nv; i++) {
    const c = []; for (let h = 0; h < nb; h++) if (todos[i * nb + h] > 0.004) c.push([h, todos[i * nb + h]]);
    c.sort((p, q) => q[1] - p[1]).splice(4); const s = c.reduce((t, q) => t + q[1], 0);
    c.forEach(([h, w], j) => { hueso[i * 4 + j] = h; peso[i * 4 + j] = w / s; });
  }
  for (let i = 0; i < pos.length; i++) pos[i] *= T;
  // La correa sigue el contorno real del cuello y cada tramo se mueve con la piel que tiene debajo: no se despega al doblarlo.
  const [, ex, ey, ez] = J.cabeza.map((v, i) => (i ? v - J.cuello[i] : 0)), el = Math.hypot(ex, ey, ez), arrY = ez / el, arrZ = -ey / el, cy = y(cara.collar[0]), cz = cara.collar[1], nA = TRAMOS_CORREA, correa = { radios: new Float32Array(nA), hueso: new Uint16Array(nA * 4), peso: new Float32Array(nA * 4) };
  for (let k = 0; k < nA; k++) {
    const t = (k / nA) * Math.PI * 2, dx = Math.sin(t), dy = arrY * Math.cos(t), dz = arrZ * Math.cos(t); let r = 0.02; while (r < 0.3 && f(dx * r, cy + dy * r, cz + dz * r) < 0) r += 0.002; correa.radios[k] = r;
    let m = 9, j = 0; for (let i = 0; i < nv; i++) { const e = (reposo[i * 3] - dx * r) ** 2 + (reposo[i * 3 + 1] - cy - dy * r) ** 2 + (reposo[i * 3 + 2] - cz - dz * r) ** 2; if (e < m) { m = e; j = i; } }
    for (let q = 0; q < 4; q++) { correa.hueso[k * 4 + q] = hueso[j * 4 + q]; correa.peso[k * 4 + q] = peso[j * 4 + q]; }
  }
  let r = { pos, normal, reposo, zona, pelo, parte, hueso, peso, ind };
  const bolas = !lejos ? [] : gato ? [bolita(0, y(narizY), narizZ, 0.02, 0.014, 0.014), ...[1, -1].map((s) => bolita(s * cara.ojo[0], y(cara.ojo[1]), cara.ojo[2] + 0.004, 0.034, 0.028, 0.034))] : [bolita(0, y(1.163), zh(0.925) + 0.046, 0.029, 0.02, 0.022), ...[1, -1].map((s) => bolita(s * 0.0605, y(1.211), 0.7175, 0.029, 0.023, 0.029))];
  for (const b of bolas) {
    const n = b.pos.length / 3, v = r.pos.length / 3, sumar = (a, l) => { const o = new a.constructor(a.length + l.length); o.set(a); o.set(l, a.length); return o; }, cada = (l) => Array.from({ length: n }, () => l).flat();
    r = { pos: sumar(r.pos, b.pos.map((x) => x * T)), normal: sumar(r.normal, b.normal), reposo: sumar(r.reposo, b.pos), zona: sumar(r.zona, cada([0, 0, 0, 1])), pelo: sumar(r.pelo, cada([0])), parte: sumar(r.parte, cada([0])), hueso: sumar(r.hueso, cada([idx.cabeza, 0, 0, 0])), peso: sumar(r.peso, cada([1, 0, 0, 0])), ind: sumar(r.ind, b.ind.map((x) => x + v)) };
  }
  if (r.pos.length / 3 < 65536) r.ind = new Uint16Array(r.ind);
  return { ...r, correa };
}
