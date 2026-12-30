// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// La anatomía del gato, en las mismas unidades que el perro (altura a la cruz = 1) y con los mismos huesos: por eso comparten
// malla, pesos, pelo y animador. Aquí está solo lo que cambia: proporciones, cabeza, cola y dibujo del pelaje. No usa three.
import { capsula, DEDOS, elipsoide, rampa } from './malla.js';

export const GATO_BASE = {
  especie: 'gato', talla: 0.25, melena: 0, cabeza: 1.06, abreOrejas: 0.35, ojosGrandes: 0.5, cuerpo: 1, patas: 1, hocico: 1, orejas: 'erguidas', largoOrejas: 1, cola: 'caida', pelo: 0.012, largo: 1, cuello: 1,
  colores: { base: '#a98a63', manto: '#3a2a1c', claro: '#f1e9dc', orejas: '#8f7350', ojos: '#8fa83a', nariz: '#b8736a' },
  // rayas: atigrado. puntas: cara, orejas, patas y cola del color de `orejas`, como un siamés. parches: manchas grandes, como un calicó.
  patron: { manto: 0, claro: 0.4, franja: 0, pecas: 0, rayas: 0, puntas: 0, parches: 0 },
};

/** Dónde van nariz, ojos, lengua y collar. */
export const caraGato = (a, zh) => ({ nariz: [1.128, zh(0.775)], tamNariz: 0.56, ojo: [0.062, 1.176, 0.698], giroOjo: [-0.05, 0.34, 0.03], tamOjo: 1.2, lengua: [1.066, 0.66], largoLengua: 0.4 * a.hocico, boca: [1.09, zh(0.79)], collar: [1.025, 0.452], morro: 0.25 * a.cabeza });

export function articulacionesGato(a) {
  const pl = a.patas - 1, sube = 0.5 * pl, y = (v) => v + sube, c = 1 + pl, lo = a.largoOrejas, ab = a.abreOrejas, gira = 0.22 + 0.5 * ab;
  const J = {
    pelvis: [null, 0, y(0.86), -0.44], lomo: ['pelvis', 0, y(0.87), -0.13], pecho: ['lomo', 0, y(0.83), 0.19],
    cerviz: ['pecho', 0, y(0.85), 0.28], cuello: ['cerviz', 0, y(0.965), 0.4], cabeza: ['cuello', 0, y(1.115), 0.535], mandibula: ['cabeza', 0, y(1.075), 0.625],
  };
  const colas = { caida: [[0.88, -0.6], [0.8, -0.82], [0.7, -1.02], [0.63, -1.23]], alta: [[0.91, -0.59], [1.11, -0.69], [1.34, -0.73], [1.56, -0.71]], enroscada: [[0.91, -0.59], [1.11, -0.7], [1.34, -0.74], [1.53, -0.66]] }[a.cola];
  colas.forEach(([cy, cz], i) => { J['cola' + (i + 1)] = [i ? 'cola' + i : 'pelvis', 0, y(cy), cz]; });
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    J['oreja1' + l] = ['cabeza', s * 0.082, y(1.243), 0.57];
    J['oreja2' + l] = ['oreja1' + l, s * (0.082 + 0.075 * lo * Math.sin(gira)), y(1.243 + 0.075 * lo * Math.cos(gira)), 0.578];
    J['brazo' + l] = ['pecho', s * 0.105, y(0.69), 0.26];
    J['antebrazo' + l] = ['brazo' + l, s * 0.115, 0.49 * c, 0.15];
    J['mano' + l] = ['antebrazo' + l, s * 0.115, 0.15 * c, 0.195];
    J['dedosM' + l] = ['mano' + l, s * 0.122, 0.05, 0.235];
    J['muslo' + l] = ['pelvis', s * 0.1, y(0.76), -0.43];
    J['pierna' + l] = ['muslo' + l, s * 0.13, 0.485 * c, -0.3];
    J['pie' + l] = ['pierna' + l, s * 0.122, 0.225 * c, -0.565];
    J['dedosP' + l] = ['pie' + l, s * 0.125, 0.05, -0.47];
  }
  return { J, y, h: a.hocico, zt: (z) => z, dz: 0, L: 1 }; // mismo contrato que el perro; el gato no usa `largo`
}

export function volumenesGato(a, { J, y, h }) {
  const g = a.cuerpo, p = (n) => J[n].slice(1), V = [], R = [], M = [], O = { I: [], D: [] }, add = (...v) => V.push(...v), zh = (z) => 0.7 + (z - 0.7) * h;
  // Tronco largo y parejo, sin la cintura recogida del perro, con el pecho angosto
  add(elipsoide('pecho', [0, y(0.735), 0.17], [0.132 * g, 0.205 * g, 0.25], 0.09), elipsoide('lomo', [0, y(0.752), -0.05], [0.142 * g, 0.188 * g, 0.27], 0.09), elipsoide('lomo', [0, y(0.775), -0.27], [0.132 * g, 0.165 * g, 0.24], 0.09),
    elipsoide('pelvis', [0, y(0.8), -0.45], [0.126 * g, 0.148 * g, 0.175], 0.09), elipsoide('pecho', [0, y(0.875), 0.18], [0.06, 0.06, 0.13], 0.1), elipsoide('pecho', [0, y(0.7), 0.35], [0.082, 0.115, 0.08], 0.09),
    capsula('cerviz', [0, y(0.83), 0.29], [0, y(0.95), 0.4], 0.118, 0.106, 0.09), capsula('cuello', [0, y(0.95), 0.4], [0, y(1.08), 0.51], 0.106, 0.1, 0.09));
  // Cabeza redonda y ancha, mejillas llenas y hocico muy corto
  add(elipsoide('cabeza', [0, y(1.17), 0.592], [0.142, 0.118, 0.136], 0.06), capsula('cabeza', [0, y(1.185), 0.68], [0, y(1.137), zh(0.752)], 0.042, 0.027, 0.045));
  for (const s of [1, -1]) add(elipsoide('cabeza', [s * 0.074, y(1.122), 0.62], [0.066, 0.062, 0.078], 0.05), elipsoide('cabeza', [s * 0.027, y(1.103), zh(0.737)], [0.04, 0.03, 0.036], 0.025));
  M.push(capsula('mandibula', [0, y(1.078), 0.61], [0, y(1.07), zh(0.735)], 0.036, 0.024, 0.02));
  for (const [s, l] of [[1, 'I'], [-1, 'D']]) {
    const e = (q, d) => [q[0] + s * d[0], q[1] + d[1], q[2] + d[2]];
    add(capsula('pecho', [s * 0.058 * g, y(0.89), 0.16], [s * 0.095 * g, y(0.71), 0.28], 0.056, 0.064, 0.07),
      capsula('brazo' + l, e(p('brazo' + l), [-0.01, 0.02, 0]), p('antebrazo' + l), 0.074, 0.05, 0.06), elipsoide('brazo' + l, e(p('antebrazo' + l), [0, 0.09, 0.015]), [0.044, 0.09, 0.058], 0.06),
      capsula('antebrazo' + l, p('antebrazo' + l), p('mano' + l), 0.05, 0.036, 0.03), capsula('mano' + l, p('mano' + l), p('dedosM' + l), 0.037, 0.038, 0.03), elipsoide('dedosM' + l, e(p('dedosM' + l), [0, -0.008, 0.02]), [0.05, 0.04, 0.052], 0.03));
    add(capsula('muslo' + l, e(p('muslo' + l), [-0.018, 0, 0]), e(p('pierna' + l), [-0.01, 0.02, -0.01]), 0.108, 0.06, 0.07), elipsoide('muslo' + l, e(p('muslo' + l), [0, -0.09, -0.02]), [0.06, 0.15, 0.13], 0.07, 0, -0.35),
      capsula('muslo' + l, e(p('muslo' + l), [-0.02, 0, -0.105]), e(p('pierna' + l), [-0.01, 0.04, -0.12]), 0.058, 0.044, 0.07), capsula('pierna' + l, p('pierna' + l), p('pie' + l), 0.056, 0.031, 0.045), elipsoide('pierna' + l, e(p('pierna' + l), [-0.004, -0.06, -0.08]), [0.04, 0.075, 0.05], 0.045, 0, 0.8),
      capsula('pie' + l, p('pie' + l), p('dedosP' + l), 0.034, 0.035, 0.03), elipsoide('dedosP' + l, e(p('dedosP' + l), [0, -0.008, 0.02]), [0.048, 0.038, 0.052], 0.03));
    for (const [par, z] of [['dedosM', 0.062], ['dedosP', 0.06]]) for (const [dx, dz] of DEDOS) add(elipsoide(par + l, e(p(par + l), [dx * 0.94, -0.02, z + dz]), [0.0165, 0.026, 0.026], 0.01));
    // Orejas: triángulos anchos en la base, un poco girados hacia fuera
    const lo = a.largoOrejas, gi = 0.22 + 0.5 * a.abreOrejas, o1 = p('oreja1' + l), o2 = p('oreja2' + l), en = (o, t, z) => [o[0] + s * Math.sin(gi) * t, o[1] + Math.cos(gi) * t, o[2] + z], hoja = (b, c, r) => elipsoide(b + l, c, r, 0.025, s * -gi, 0, s * -0.42);
    O[l].push(hoja('oreja1', en(o1, 0.0, 0), [0.07, 0.05, 0.026]), hoja('oreja1', en(o1, 0.04 * lo, 0.004), [0.056, 0.052 * lo, 0.018]), hoja('oreja2', en(o2, 0.006 * lo, 0.002), [0.037, 0.045 * lo, 0.0135]), hoja('oreja2', en(o2, 0.032 * lo, 0.003), [0.018, 0.036 * lo, 0.0105]));
    const oj = 1.2 * (1 + 0.16 * a.ojosGrandes); R.push(elipsoide('cabeza', [s * 0.065, y(1.176), 0.715], [0.0285 * oj, 0.022 * oj, 0.03], 0.012));
  }
  // Cola larga y pareja, de punta redonda
  for (let i = 1; i <= 4; i++) {
    const q = p('cola' + i), r = p('cola3'), fin = i < 4 ? p('cola' + (i + 1)) : [0, q[1] + (q[1] - r[1]) * 0.8 + (a.cola === 'caida' ? 0.05 : -0.02), q[2] + (q[2] - r[2]) * 0.8 + (a.cola === 'enroscada' ? 0.1 : 0)];
    add(capsula('cola' + i, q, fin, [0.044, 0.035, 0.032, 0.03][i - 1], [0.035, 0.032, 0.03, 0.022][i - 1], i === 1 ? 0.06 : 0.02));
  }
  return { V, R, M, O, J, y, h, zh, caja: { atras: -1.58, techo: 1.92 } };
}

const mancha = (x, y, z) => Math.sin(x * 9 + Math.sin(z * 7 + 1.3) * 1.4) * 0.5 + Math.sin(z * 8.3 - y * 6.1 + Math.sin(x * 11) * 0.8) * 0.5;
/** Manto, claro, orejas (o puntas) y piel en 0..1, igual que en el perro; 0,5 es el borde y el sombreador le pone las hebras. */
export function zonasGato(x, y, z, a, zh, hueso, nz, n) {
  const p = { ...GATO_BASE.patron, ...a.patron }, ax = Math.abs(x), cola = hueso.startsWith('cola'), oreja = hueso.startsWith('oreja'), cabeza = /cabeza|mandibula/.test(hueso), pata = /brazo|mano|dedos|pierna|pie[ID]|muslo/.test(hueso);
  let manto = 0, claro = 0, puntas = 0, piel = 0; const raya = (f) => rampa(Math.sin(f), -0.25, 0.75) * p.rayas; // bandas más angostas que el fondo
  if (oreja) return [0, rampa(nz, 0.15, 0.5) * 0.3, 1 - rampa(nz, 0.1, 0.5), 0]; // por dentro, clara
  if (cabeza) {
    const frente = rampa(y - 1.2, 0, 0.025) * rampa(z, 0.52, 0.6);
    manto = Math.max(frente * raya(ax * 125 + 1.6), rampa(ax - 0.085, 0, 0.02) * rampa(y - 1.07, 0, 0.02) * rampa(1.19 - y, 0, 0.02) * raya(y * 105 + (z - 0.6) * 40)); // la M de la frente y las rayas de la mejilla
    if (p.manto) manto = Math.max(manto, rampa(y - 1.13 - 0.5 * Math.max(0, 0.05 - ax) + n * 0.01, -0.02, 0.03) * p.manto);
    const boca = Math.max(hueso === 'mandibula' ? 1 : 0, rampa(z - (0.715 + ax * 0.35) - 0.9 * Math.max(0, y - 1.13), -0.015, 0.02), rampa(1.075 - y, -0.02, 0.02));
    claro = Math.max(boca * rampa(p.claro, 0.05, 0.3), rampa(0.022 + 0.32 * Math.max(0, 1.2 - y) - ax, -0.01, 0.012) * rampa(z, 0.62, 0.66) * p.franja);
    puntas = p.puntas * rampa(0.135 - Math.hypot(ax * 0.95, (y - 1.13) * 0.9, (z - 0.75) * 0.75), -0.03, 0.05);
    piel = hueso === 'mandibula' ? rampa(y - 1.072, -0.002, 0.008) : rampa(1.083 - y, -0.003, 0.006) * rampa(z, 0.67, 0.71) * rampa(0.05 - ax, 0, 0.012);
  } else if (cola) {
    const largo = a.cola === 'caida' ? -z : y; manto = Math.max(raya(largo * 48), rampa(largo, a.cola === 'caida' ? 1.27 : 1.6, a.cola === 'caida' ? 1.32 : 1.65) * p.rayas, p.manto); puntas = p.puntas;
  } else {
    const alto = y - 0.62;
    manto = pata && y < 0.55 ? raya(y * 62 + z * 8) * rampa(y, 0.1, 0.2) : Math.max(raya(z * 47 + Math.sin(y * 9 + z * 5) * 1.6 + n * 1.3) * rampa(alto, -0.02, 0.1) * (1 - 0.75 * rampa(mancha(x * 1.7, y * 2.6, z * 1.9), 0.3, 0.6)), rampa(0.026 - ax, -0.008, 0.012) * rampa(y, 0.85, 0.9) * p.rayas);
    manto = Math.max(manto, rampa(y - 0.66 + n * 0.02, -0.04, 0.05) * p.manto);
    const pecho = rampa(z - 0.3 - ax * 0.9 - 0.7 * Math.max(0, y - 0.82), -0.04, 0.04) * rampa(p.claro, 0.15, 0.45), panza = rampa(0.62 - y + n * 0.012, -0.03, 0.04) * rampa(0.12 - ax, -0.02, 0.04) * (pata ? rampa(y, 0.5, 0.56) : 1) * rampa(p.claro, 0.25, 0.45), medias = pata ? rampa((z > -0.1 ? 0.13 : 0.2) + 0.25 * p.claro - y + n * 0.02, -0.03, 0.03) * rampa(p.claro, 0.5, 0.58) : 0;
    claro = Math.max(pecho, panza, medias); puntas = p.puntas * (pata ? rampa(0.34 - y, -0.1, 0.12) : 0);
  }
  if (p.parches && hueso !== 'mandibula') { const m = mancha(x + 2.1, y, z); manto = Math.max(manto, rampa(m, 0.12, 0.3) * p.parches); claro = Math.max(claro * (1 - rampa(m, 0.12, 0.3) * 0.9), rampa(-m, 0.25, 0.42) * p.parches); }
  return [manto * (1 - rampa(claro, 0.4, 0.6)), claro, puntas, piel];
}
