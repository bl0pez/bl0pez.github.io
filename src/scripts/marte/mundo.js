// Mundo de «Vamos a Marte» a escala real (1 unidad = 1 metro).
// Portado de la escena de los videos (videos-final: branding/vamos-a-marte/escena.js y el refugio del Día 2)
// para que la web se vea igual que el reel. Cada pieza pasa por `pieza(id, ...)`: si estado.json trae un GLB
// para ese id (`modelos`), se carga el GLB y la pieza procedural queda de respaldo.
import * as THREE from 'three';

export const PAL = {
  polvo: '#C98A5E', oxido: '#B5643A', oscuro: '#7A3B22', roca: '#4E2A1C',
  blanco: '#EDEBE6', metal: '#9EA4AC', acero: '#C3C7CC', naranja: '#FF7A1A', amarillo: '#FFD23F', panel: '#1B2C5A',
  visor: '#D8A23A', vidrio: '#BFE6FF', planta: '#5DBB4C',
  acentos: ['#FF7A1A', '#2EC4B6', '#FFD23F', '#8E7DFF', '#FF5D8F', '#4CC9F0', '#9BE564', '#F15BB5', '#9B5DE5'],
};

// ---------- azar y ruido deterministas ----------
export function rng(seed = 7) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(...n) {
  let h = 2166136261;
  for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; }
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function h3(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (t) => t * t * (3 - 2 * t);
export function ruido(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = sm(x - X), fy = sm(y - Y), fz = sm(z - Z);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), fx), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), fx), fy),
    l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), fx), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), fx), fy), fz);
}
export function fbm(x, y, z = 0, oct = 5) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * ruido(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s / (1 - Math.pow(0.5, oct));
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return sm(t); };

// ---------- materiales y primitivas ----------
const mats = new Map();
export function mat(col, extra = {}) {
  const k = col + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.1, ...extra }));
  return mats.get(k);
}
function poner(padre, geo, col, x, y, z, extra) {
  const m = new THREE.Mesh(geo, mat(col, extra)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; padre.add(m); return m;
}
const box = (p, w, h, d, col, x, y, z, e) => poner(p, new THREE.BoxGeometry(w, h, d), col, x, y, z, e);
const cil = (p, rt, rb, h, col, x, y, z, lados = 20, e) => poner(p, new THREE.CylinderGeometry(rt, rb, h, lados), col, x, y, z, e);
const esf = (p, r, col, x, y, z, e) => poner(p, new THREE.SphereGeometry(r, 20, 12), col, x, y, z, e);
function grupo(padre, x, y, z, giro = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; padre.add(g); return g; }
// Ventanas encendidas: el brillo sube de noche (lo maneja la escena con `LUZ.emissiveIntensity`).
export const LUZ = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#FFC870', emissiveIntensity: 1.6, roughness: 0.4 });
function ventana(p, w, h, d, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), LUZ); m.position.set(x, y, z); p.add(m); return m; }

// ---------- terreno (llanura inspirada en Arcadia Planitia) ----------
const CRATERES = [[-70, -110, 24], [80, -150, 35], [-140, -70, 18], [55, -55, 10], [-45, 32, 6], [120, -35, 14], [-100, -210, 40]];
const MON_X = -70, MON_Z = -18;
export function altura(x, z) {
  let h = fbm(x * 0.008, z * 0.008) * 7 + fbm(x * 0.05, z * 0.05) * 1.1 + fbm(x * 0.4, z * 0.4, 3, 3) * 0.12;
  h *= 0.1 + 0.9 * smooth(35, 100, Math.hypot(x, z * 1.3)); // la base está en un llano
  const lejos = smooth(150, 240, -z);
  const n = fbm(x * 0.006 + 40, z * 0.006, 1, 3);
  h += smooth(0.52, 0.56, n) * 28 * lejos + smooth(0.62, 0.65, n) * 14 * lejos; // mesetas al fondo
  for (const [cx, cz, R] of CRATERES) {
    const d = Math.hypot(x - cx, z - cz) / R;
    if (d < 1.6) h += (d < 1 ? (d * d - 1) * R * 0.22 : 0) + Math.exp(-(((d - 1) / 0.22) ** 2)) * R * 0.09;
  }
  // loma suave al borde oeste de la base para el Monumento a los Pioneros (cima plana de 15,5 m de radio)
  const dm = Math.hypot(x - MON_X, z - MON_Z);
  if (dm < 42) {
    const k = 1 - smooth(15.5, 42, dm);
    h = h * (1 - k) + 7.4 * k;
  }
  return h - 3.5;
}

// Devuelve el terreno y `suelo(x, z)`: altura interpolada sobre la malla (rápida, para cientos de astronautas).
export function terreno(escena, { tam = 700, seg = 260, piedras = 1100 } = {}) {
  const geo = new THREE.PlaneGeometry(tam, tam, seg, seg); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -tam * 0.35);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, altura(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, col = new Float32Array(pos.count * 3), c = new THREE.Color(), a = new THREE.Color(PAL.polvo),
    b = new THREE.Color(PAL.oxido), o = new THREE.Color(PAL.oscuro), r = new THREE.Color(PAL.roca);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    c.copy(b).lerp(a, fbm(x * 0.03, z * 0.03, 7, 4));
    c.lerp(o, smooth(0.45, 0.8, fbm(x * 0.012 + 9, z * 0.012, 2, 3)) * 0.45);
    c.lerp(r, smooth(0.92, 0.6, nor.getY(i)) * 0.8);
    c.lerp(a, smooth(4, 20, y) * 0.3);
    c.multiplyScalar(0.92 + ruido(x * 2.1, z * 2.1, 5) * 0.16);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 }));
  m.receiveShadow = true; escena.add(m);

  const paso = tam / seg, x0 = -tam / 2, z0 = -tam / 2 - tam * 0.35, fila = seg + 1, Y = pos.array;
  const suelo = (x, z) => {
    const fx = Math.min(seg - 1e-4, Math.max(0, (x - x0) / paso)), fz = Math.min(seg - 1e-4, Math.max(0, (z - z0) / paso));
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, k = iz * fila + ix;
    const a0 = Y[k * 3 + 1], a1 = Y[(k + 1) * 3 + 1], b0 = Y[(k + fila) * 3 + 1], b1 = Y[(k + fila + 1) * 3 + 1];
    return (a0 + (a1 - a0) * tx) * (1 - tz) + (b0 + (b1 - b0) * tx) * tz;
  };

  // piedras sueltas (fuera de la zona de la base)
  const rr = rng(4);
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#5A3222', roughness: 1, flatShading: true }), piedras);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < piedras; i++) {
    const x = (rr() - 0.5) * 200, z = -rr() * 200 + 60, k = 0.08 + rr() ** 3 * 0.9;
    if (
      (Math.abs(x) < 40 && z > -40 && z < 22 && k > 0.25) ||
      Math.hypot(x - MON_X, z - MON_Z) < 20 ||
      Math.hypot(x - 45, z - 4) < 9 ||
      (x > 42 && x < 140 && z > -24 && z < 60 && k > 0.2)
    ) { M.makeScale(0, 0, 0); im.setMatrixAt(i, M); continue; }
    e.set(rr() * 3, rr() * 3, rr() * 3); q.setFromEuler(e); s.set(k * (1 + rr()), k * 0.7, k * (1 + rr()));
    p.set(x, suelo(x, z) + k * 0.15, z); M.compose(p, q, s); im.setMatrixAt(i, M);
  }
  im.castShadow = true; im.receiveShadow = true; escena.add(im);
  return { malla: m, suelo };
}

// ---------- vehículos ----------
function rover(g) {
  box(g, 3.4, 0.5, 2, PAL.blanco, 0, 0.95, 0); box(g, 1.5, 0.9, 1.8, PAL.blanco, -0.7, 1.6, 0);
  box(g, 0.05, 0.6, 1.5, '#223', 0.06, 1.65, 0, { metalness: 0.6, roughness: 0.2 });
  for (const [dx, dz] of [[-1.2, -1.1], [0, -1.1], [1.2, -1.1], [-1.2, 1.1], [0, 1.1], [1.2, 1.1]]) {
    const w = cil(g, 0.42, 0.42, 0.32, '#3A3C40', dx, 0.42, dz, 14); w.rotation.x = Math.PI / 2;
  }
  cil(g, 0.03, 0.03, 1.2, PAL.metal, 1.3, 1.8, 0.5); box(g, 0.6, 0.04, 0.4, PAL.panel, 1.3, 2.4, 0.5);
}

function cohete(g) {
  const A = { metalness: 0.35, roughness: 0.35 };
  cil(g, 2.2, 2.2, 18, PAL.acero, 0, 11, 0, 32, A);
  const perfil = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return new THREE.Vector2(2.2 * Math.sqrt(Math.max(0, 1 - t * t)), t * 6); });
  poner(g, new THREE.LatheGeometry(perfil, 32), PAL.acero, 0, 20, 0, A);
  cil(g, 2.22, 2.22, 0.5, '#2B2B2E', 0, 14, 0, 32);
  cil(g, 2.22, 2.22, 0.9, PAL.naranja, 0, 5, 0, 32);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const p = box(g, 0.25, 3.5, 2.2, '#8E949B', Math.cos(a) * 2.8, 2.8, Math.sin(a) * 2.8, { metalness: 0.3 }); p.rotation.y = -a;
  }
  cil(g, 1.6, 2, 2, '#3A3A3E', 0, 1.2, 0, 24);
  for (let i = 0; i < 5; i++) { const v = ventana(g, 0.5, 0.5, 0.1, -1.1 + i * 0.55, 17, 2.18); v.scale.set(1, 1, 1); }
  // escotilla y rampa (por aquí entran a dormir mientras no hay refugio)
  box(g, 1.3, 2, 0.12, '#2B2B2E', 0, 3.6, 2.2);
  const rampa = box(g, 1.3, 0.1, 3.4, '#8E949B', 0, 1.3, 3.6); rampa.rotation.x = 0.68;
}

// ---------- estaciones ----------
function patas(g, n, R, h) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; cil(g, 0.12, 0.16, h, PAL.metal, Math.cos(a) * R, h / 2, Math.sin(a) * R, 8); } }

function habitat(g) {
  cil(g, 3.2, 3.2, 4.5, PAL.blanco, 0, 3.4, 0, 32); esf(g, 3.2, PAL.blanco, 0, 5.6, 0).scale.y = 0.45;
  cil(g, 3.22, 3.22, 0.35, PAL.naranja, 0, 4.4, 0, 32); patas(g, 6, 2.6, 1.3);
  for (const s of [-1, 1]) {
    cil(g, 2, 2, 9, PAL.blanco, s * 7.5, 3, 0, 28).rotation.z = Math.PI / 2;
    esf(g, 2, PAL.blanco, s * 12, 3, 0).scale.x = 0.4;
    for (let i = 0; i < 4; i++) ventana(g, 0.7, 0.45, 0.1, s * (5 + i * 1.9), 3.5, 1.93);
    box(g, 9, 0.18, 0.1, PAL.naranja, s * 7.5, 4.3, 1.75);
  }
}

function energia(g, avance = 1) {
  const filas = 3, cols = 5, total = filas * cols, n = Math.round(total * avance);
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / cols), c = i % cols, px = (c - (cols - 1) / 2) * 3.6, pz = f * 3.2 - 3.2;
    cil(g, 0.08, 0.08, 1.3, PAL.metal, px, 0.65, pz, 8);
    box(g, 3.3, 0.08, 2.2, PAL.panel, px, 1.35, pz, { metalness: 0.5, roughness: 0.25 }).rotation.x = -0.45;
  }
  box(g, 1.6, 1.4, 1.2, PAL.blanco, (cols / 2) * 3.6 + 0.6, 0.7, 0); box(g, 1.62, 0.15, 1.22, PAL.amarillo, (cols / 2) * 3.6 + 0.6, 1.2, 0);
}

function invernadero(g, avance = 1, R = 7) {
  const r = rng(5);
  cil(g, R + 0.3, R + 0.5, 0.8, PAL.metal, 0, 0.4, 0, 40);
  for (let i = 0; i < 70 * avance; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.85, h = 0.4 + r() * 1.4;
    esf(g, 0.3 + r() * 0.5, ['#5DBB4C', '#3F9C3A', '#8FD45A'][i % 3], Math.cos(a) * d, 0.8 + h * 0.6, Math.sin(a) * d).scale.y = 0.8 + h * 0.4;
  }
  if (avance < 1) return;
  const vid = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#CFEFFF', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, emissive: '#7FE07F', emissiveIntensity: 0.12 }));
  vid.position.y = 0.8; g.add(vid);
}

function agua(g, avance = 1) {
  const H = 9;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cil(g, 0.1, 0.12, H * Math.max(0.2, avance), PAL.naranja, dx * 0.9, H * Math.max(0.2, avance) / 2, dz * 0.9, 8);
  if (avance < 0.5) return;
  cil(g, 0.22, 0.22, H + 2, PAL.metal, 0, (H + 2) / 2 - 1, 0, 10);
  box(g, 2.6, 1.6, 2.4, PAL.blanco, 0, H + 0.6, 0);
  if (avance < 1) return;
  esf(g, 2.4, PAL.blanco, 5, 3.4, 0); patas(grupo(g, 5, 0, 0), 4, 1.6, 1.6);
  cil(g, 2.42, 2.42, 0.3, '#3DA5FF', 5, 3.4, 0, 28);
}

function comunicaciones(g, avance = 1) {
  cil(g, 0.35, 0.5, 8 * Math.max(0.25, avance), PAL.blanco, 0, 4 * Math.max(0.25, avance), 0, 12);
  if (avance < 1) return;
  const plato = new THREE.Group(); plato.position.set(0, 8.6, 0); plato.rotation.set(-0.7, 0.6, 0); g.add(plato);
  poner(plato, new THREE.SphereGeometry(3.4, 32, 12, 0, Math.PI * 2, Math.PI - 0.55, 0.55), PAL.blanco, 0, 3.1, 0, { side: THREE.DoubleSide });
  esf(plato, 0.2, PAL.naranja, 0, 2.5, 0, { emissive: PAL.naranja, emissiveIntensity: 1 });
}

function oxigeno(g, avance = 1) {
  const piezas = [
    () => box(g, 10, 0.5, 7, '#8E949B', 0, 0.25, 0),
    () => { cil(g, 1.1, 1.1, 4.2, PAL.blanco, -3.2, 2.6, -1.6, 24); esf(g, 1.1, PAL.blanco, -3.2, 4.7, -1.6); cil(g, 1.12, 1.12, 0.3, '#4CC9F0', -3.2, 3.4, -1.6, 24); },
    () => { cil(g, 1.1, 1.1, 4.2, PAL.blanco, -0.6, 2.6, -1.6, 24); esf(g, 1.1, PAL.blanco, -0.6, 4.7, -1.6); cil(g, 1.12, 1.12, 0.3, '#4CC9F0', -0.6, 3.4, -1.6, 24); },
    () => box(g, 4.4, 2.8, 2.6, PAL.blanco, -1.6, 1.9, 2),
    () => box(g, 4.42, 0.3, 2.62, PAL.naranja, -1.6, 2.8, 2),
    () => { for (let i = 0; i < 3; i++) cil(g, 0.12, 0.12, 5, PAL.metal, 0.4, 0.9 + i * 0.4, 0.2, 8).rotation.z = Math.PI / 2; },
    () => { cil(g, 1.1, 1.1, 4.2, PAL.blanco, 2, 2.6, -1.6, 24); esf(g, 1.1, PAL.blanco, 2, 4.7, -1.6); },
    () => box(g, 2.4, 3.6, 2.4, PAL.blanco, 3.4, 2.3, 1.8),
    () => cil(g, 0.4, 0.4, 3, PAL.metal, 3.8, 5.6, 1.8, 12),
    () => cil(g, 1.12, 1.12, 0.3, '#4CC9F0', 2, 3.4, -1.6, 24),
    () => box(g, 2.42, 0.3, 2.42, PAL.naranja, 3.4, 3.6, 1.8),
  ];
  piezas.slice(0, Math.max(1, Math.round(piezas.length * avance))).forEach((f) => f());
}

// Andamio + grúa mientras una estación está en obra (igual que en el video).
function andamio(g, ancho = 10.8, fondo = 7.6) {
  const A = '#E8A317', hx = ancho / 2, hz = fondo / 2;
  for (const [dx, dz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) cil(g, 0.08, 0.08, 7, A, dx, 3.5, dz, 6);
  for (const y of [2.3, 4.6, 6.9]) {
    box(g, ancho, 0.08, 0.08, A, 0, y, hz); box(g, ancho, 0.08, 0.08, A, 0, y, -hz);
    box(g, 0.08, 0.08, fondo, A, hx, y, 0); box(g, 0.08, 0.08, fondo, A, -hx, y, 0);
  }
  box(g, 0.5, 14, 0.5, A, hx + 2.1, 7, -hz); box(g, 13, 0.45, 0.5, A, hx - 2.4, 14, -hz); box(g, 1.6, 1.2, 1.2, '#666', hx + 3.6, 13.6, -hz);
}

// Refugio del Día 2: 12 paneles de pared + 8 gajos de domo = 20 piezas. Las que faltan se ven como fantasma.
// Devuelve `poner(n)` para mostrar n piezas (lo usa la línea de tiempo).
function refugio(g, piezas, meta) {
  const blanco = mat(PAL.blanco), naranja = mat(PAL.naranja, { roughness: 0.5 });
  const fant = new THREE.MeshBasicMaterial({ color: '#9BD7FF', transparent: true, opacity: 0.22, wireframe: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.4, 36), mat('#6E6A66', { roughness: 0.9 }));
  base.position.y = 0.2; base.receiveShadow = true; g.add(base);
  const partes = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3, 0.25), i % 3 === 0 ? naranja : blanco);
    p.position.set(Math.cos(a) * 4, 1.9, Math.sin(a) * 4); p.rotation.y = -a + Math.PI / 2; partes.push(p);
  }
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(4.1, 10, 6, i / 8 * Math.PI * 2, Math.PI / 4, 0, Math.PI / 2), blanco);
    p.position.y = 3.4; partes.push(p);
  }
  const fantasmas = partes.map((p) => {
    p.castShadow = p.receiveShadow = true; g.add(p);
    const f = new THREE.Mesh(p.geometry, fant); f.position.copy(p.position); f.rotation.copy(p.rotation); g.add(f); return f;
  });
  const grua = new THREE.Group(); g.add(grua); andamio(grua, 10.4, 10.4);
  const mostrar = (n) => {
    const k = Math.round((n / meta) * partes.length);
    partes.forEach((p, i) => { p.visible = i < k; fantasmas[i].visible = i >= k; });
    grua.visible = n < meta;
  };
  mostrar(piezas);
  return mostrar;
}

// ---------- disposición de la base (metros; el cohete y el refugio están donde los pone el video) ----------
export const SITIOS = {
  cohete: { x: -8, z: -6, r: 4.2, giro: 0 },
  rover: { x: -15, z: 3, r: 2.6, giro: 0.7 },
  refugio: { x: 6, z: -4, r: 5.4, giro: 0 },
  energia: { x: 24, z: -16, r: 9.5, giro: 0 },
  oxigeno: { x: -26, z: -20, r: 6.5, giro: 0.3 },
  agua: { x: 26, z: 10, r: 6, giro: -0.4 },
  invernadero: { x: -28, z: 12, r: 8, giro: 0 },
  comunicaciones: { x: 4, z: -30, r: 3, giro: 0 },
  habitat: { x: -2, z: 22, r: 12.5, giro: 0 },
  pila: { x: -1.5, z: -1, r: 1.2, giro: 0.3 },
  // Emergencia (entre el Día 2 y el Día 3): los dos cohetes extra que trajeron a los 1.250 (fuera de la zona de trabajo, con la multitud alrededor)
  cohete2: { x: -30, z: -56, r: 4.2, giro: 0.5 },
  cohete3: { x: 26, z: -60, r: 4.2, giro: -0.4 },
  // Día 4: Barrio Domo al este, Oxxo en la esquina y Monumento a los Pioneros en la loma mirando al atardecer
  barrio: { x: 76, z: 18, r: 24, giro: 0 },
  oxxo: { x: 45, z: 4, r: 4.8, giro: -Math.PI / 2 },
  monumento: { x: MON_X, z: MON_Z, r: 15.5, giro: Math.atan2(-0.922, -0.387) },
};

// Cuadrícula compartida del Barrio Domo (también la usa gentio.js para caminar por las calles).
export const BARRIO_GRID = { x0: 56, z0: -16, paso: 9.5 };

// Cohete de la Emergencia con el parche de la fuga de oxígeno (lo taparon Fran y Enzo a mitad del viaje).
function cohete2(g) {
  cohete(g);
  const p = new THREE.Group(); p.position.set(0, 9, 0); p.rotation.y = 0.35; g.add(p);
  box(p, 1.5, 1.2, 0.12, '#8E949B', 0, 0, 2.22, { metalness: 0.6, roughness: 0.3 });
  for (const [y, r] of [[-0.25, 0.12], [0.1, -0.1], [0.4, 0.06]]) box(p, 2, 0.16, 0.05, '#D8DCE0', 0, y, 2.3, { metalness: 0.7, roughness: 0.25 }).rotation.z = r;
}

// El Oxxo de Marte (en la esquina del Barrio Domo): una planta roja con franja amarilla, frente de vidrio con
// luz blanca, estantes, letrero luminoso amarillo solo «24 H», botellas azules de oxígeno y perro salchicha gordito.
let tex24H = null;
function textura24H() {
  if (tex24H) return tex24H;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#FFD23F'; ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#C81D25'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = '#1B1410'; ctx.font = '900 58px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('24 H', 128, 52);
  tex24H = new THREE.CanvasTexture(cv);
  tex24H.colorSpace = THREE.SRGBColorSpace;
  return tex24H;
}

function oxxo(g) {
  const ROJO = '#C81D25', AMARILLO = '#FFD23F', PISO = '#6E6A66';
  // vereda y base
  box(g, 7.6, 0.24, 6.2, PISO, 0, 0.12, 0.35, { roughness: 0.9 });
  // piso interior claro y paredes exteriores rojas
  box(g, 6.1, 0.08, 4.5, '#E6EAEE', 0, 0.26, -0.05, { roughness: 0.6 });
  box(g, 6.4, 2.7, 0.24, ROJO, 0, 1.59, -2.3);       // fondo
  box(g, 0.24, 2.7, 4.8, ROJO, -3.08, 1.59, 0);      // izq
  box(g, 0.24, 2.7, 4.8, ROJO, 3.08, 1.59, 0);       // der
  box(g, 6.6, 0.28, 5.0, '#8E949B', 0, 3.38, 0);     // techo
  // zócalo rojo bajo la vitrina (deja espacio de puerta a la izquierda)
  box(g, 3.8, 0.72, 0.22, ROJO, 1.08, 0.6, 2.3);
  box(g, 0.72, 0.72, 0.22, ROJO, -2.6, 0.6, 2.3);
  // franja amarilla superior + remate rojo
  box(g, 6.8, 0.54, 5.2, AMARILLO, 0, 3.05, 0.08, { roughness: 0.45 });
  box(g, 6.86, 0.14, 5.26, ROJO, 0, 3.36, 0.08);
  // marquesina sobre la entrada
  box(g, 6.8, 0.12, 0.9, ROJO, 0, 2.76, 2.65);

  // luz blanca interior (techo y fondo iluminado, se ve brillante tras el vidrio)
  const luzBlanca = mat('#FFFFFF', { emissive: '#F4FAFF', emissiveIntensity: 1.9, roughness: 0.2 });
  for (const x of [-1.6, 0, 1.6]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 3.4), luzBlanca);
    t.position.set(x, 2.82, -0.1); g.add(t);
  }
  const fondoLuz = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.4), mat('#F2F7FC', { emissive: '#E8F4FF', emissiveIntensity: 0.75, roughness: 0.5 }));
  fondoLuz.position.set(0, 1.55, -2.14); g.add(fondoLuz);

  // estantes interiores con mercadería
  const coloresProd = ['#FF7A1A', '#2EC4B6', '#FFD23F', '#E63946', '#4CC9F0', '#9BE564'];
  for (const sx of [-1.8, 0.15, 1.9]) {
    box(g, 1.25, 1.75, 0.45, '#DCE2E8', sx, 1.15, -1.35);
    for (let f = 0; f < 3; f++) {
      for (let c = 0; c < 4; c++) {
        box(g, 0.22, 0.26, 0.24, coloresProd[(f * 4 + c + Math.abs(Math.round(sx * 3))) % coloresProd.length],
          sx - 0.42 + c * 0.28, 0.72 + f * 0.46, -1.16);
      }
    }
  }
  // mostrador y vitrina frontal con botellas azules de oxígeno
  box(g, 3.6, 0.68, 0.55, '#E4E8EC', 1.05, 0.62, 1.85);
  for (let i = 0; i < 6; i++) {
    const bx = -0.35 + i * 0.52;
    cil(g, 0.11, 0.11, 0.56, '#29B6F6', bx, 1.24, 1.86, 12, { emissive: '#1E88E5', emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.25 });
    esf(g, 0.11, '#29B6F6', bx, 1.52, 1.86, { emissive: '#1E88E5', emissiveIntensity: 0.3, roughness: 0.25 });
    cil(g, 0.045, 0.05, 0.1, '#EDEBE6', bx, 1.64, 1.86, 8);
  }

  // frente de vidrio + perfiles de aluminio + puerta
  const vidrio = new THREE.Mesh(
    new THREE.BoxGeometry(5.9, 2.38, 0.06),
    new THREE.MeshStandardMaterial({ color: '#E8F7FF', transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.18, depthWrite: false })
  );
  vidrio.position.set(0, 1.58, 2.32); g.add(vidrio);
  for (const mx of [-2.95, -2.2, -0.82, 0.95, 2.95]) box(g, 0.07, 2.42, 0.1, PAL.acero, mx, 1.58, 2.33, { metalness: 0.5 });
  box(g, 1.42, 0.07, 0.1, PAL.acero, -1.51, 2.42, 2.33, { metalness: 0.5 });

  // letrero luminoso amarillo SIN logo ni marca (solo «24 H»)
  box(g, 1.92, 0.72, 0.16, '#3A2E20', 0, 3.08, 2.66);
  const t24 = textura24H();
  const cartel24 = new THREE.Mesh(
    new THREE.PlaneGeometry(1.82, 0.64),
    new THREE.MeshStandardMaterial({ map: t24, emissive: '#FFE066', emissiveMap: t24, emissiveIntensity: 1.35, roughness: 0.3 })
  );
  cartel24.position.set(0, 3.08, 2.75); g.add(cartel24);

  // perro salchicha gordito con chaleco rojo en la puerta
  const perro = grupo(g, -0.35, 0.24, 2.95, 0.45);
  const CAFE = '#6E3B1E', OREJA = '#4A2511', CHALECO = '#D62828';
  // cuerpo largo y gordito
  const torso = cil(perro, 0.17, 0.18, 0.56, CAFE, 0, 0.24, 0, 14, { roughness: 0.8 }); torso.rotation.z = Math.PI / 2;
  esf(perro, 0.17, CAFE, 0.27, 0.24, 0, { roughness: 0.8 });
  esf(perro, 0.18, CAFE, -0.27, 0.24, 0, { roughness: 0.8 });
  // chaleco rojo ceñido al torso gordito + ribete amarillo
  const chal = cil(perro, 0.19, 0.195, 0.32, CHALECO, 0.02, 0.245, 0, 14, { roughness: 0.65 }); chal.rotation.z = Math.PI / 2;
  const rib = cil(perro, 0.195, 0.198, 0.04, AMARILLO, 0.02, 0.245, 0, 14); rib.rotation.z = Math.PI / 2;
  // 4 patitas cortitas
  for (const [px, pz] of [[0.2, 0.09], [0.2, -0.09], [-0.2, 0.09], [-0.2, -0.09]]) cil(perro, 0.042, 0.036, 0.15, CAFE, px, 0.075, pz, 8);
  // cabeza, hocico, nariz y orejas caídas
  esf(perro, 0.13, CAFE, 0.42, 0.34, 0, { roughness: 0.8 });
  const hoc = cil(perro, 0.05, 0.075, 0.18, CAFE, 0.56, 0.31, 0, 10); hoc.rotation.z = Math.PI / 2;
  esf(perro, 0.03, '#181414', 0.65, 0.31, 0, { roughness: 0.3 });
  for (const sz of [-1, 1]) {
    const o = box(perro, 0.09, 0.18, 0.035, OREJA, 0.39, 0.27, sz * 0.125, { roughness: 0.85 });
    o.rotation.x = sz * 0.22; o.rotation.z = -0.15;
  }
  // colita parada
  const cola = cil(perro, 0.02, 0.035, 0.2, CAFE, -0.45, 0.34, 0, 8); cola.rotation.z = 0.7;
}

// Barrio Domo: calles claras en cuadrícula + cientos de casas domo con InstancedMesh que se pierden en la niebla.
export function crearBarrio(escena, suelo, { habitantes = 1000, bajo = false, movil = false } = {}) {
  const g = new THREE.Group();
  const meta = Math.max(48, Math.min(bajo ? 180 : movil ? 320 : 620, Math.round(habitantes / 10)));
  const { x0, z0, paso } = BARRIO_GRID;
  const rr = rng(404);
  const casas = [];
  const filasSet = new Set();
  const colsMaxPorFila = new Map();

  // Generar lotes en cuadrícula extendiéndose hacia el este (+x) hasta juntar `meta` casas
  const filas = 10; // z de -16 a +69.5
  const colsMax = Math.ceil(meta / filas) + 6;
  const sitioChoca = (x, z) => {
    if (Math.hypot(x - SITIOS.oxxo.x, z - SITIOS.oxxo.z) < 10.5) return true;
    for (const id of ['agua', 'energia', 'habitat', 'cohete3']) {
      const s = SITIOS[id]; if (s && Math.hypot(x - s.x, z - s.z) < s.r + 5) return true;
    }
    for (const [cx, cz, R] of CRATERES) if (Math.hypot(x - cx, z - cz) < R * 1.15 + 3) return true;
    return false;
  };

  for (let col = 0; col < colsMax && casas.length < meta; col++) {
    for (let row = 0; row < filas && casas.length < meta; row++) {
      // ordenando desde el centro de z hacia afuera en cada columna
      const rIdx = (row % 2 === 0 ? 3 + (row >> 1) : 2 - (row >> 1));
      const x = x0 + col * paso, z = z0 + rIdx * paso;
      if (x > 295 || z < -28 || z > 78 || sitioChoca(x, z)) continue;
      const gira = (rIdx % 2 === 0 ? 0 : Math.PI) + (rr() - 0.5) * 0.08;
      const esc = 0.94 + rr() * 0.12;
      casas.push({ x, z, y: suelo(x, z), gira, esc, col, rIdx });
      filasSet.add(rIdx);
      colsMaxPorFila.set(rIdx, Math.max(colsMaxPorFila.get(rIdx) ?? -1, col));
    }
  }

  const n = casas.length;
  const segW = bajo ? 10 : movil ? 12 : 16, segH = bajo ? 6 : 8;
  const imDomo = new THREE.InstancedMesh(new THREE.SphereGeometry(2.25, segW, segH, 0, Math.PI * 2, 0, Math.PI / 2), mat(PAL.blanco, { roughness: 0.55 }), n);
  const imFranja = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.29, 2.38, 0.55, segW), mat(PAL.naranja, { roughness: 0.5 }), n);
  const imPuerta = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 1.32, 0.72), mat('#8C929A', { roughness: 0.5, metalness: 0.25 }), n);
  const geoVent = new THREE.CylinderGeometry(0.4, 0.4, 0.16, 10); geoVent.rotateX(Math.PI / 2);
  const imVent = new THREE.InstancedMesh(geoVent, LUZ, n);

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const c = casas[i], sc = c.esc;
    // cúpula blanca
    e.set(0, c.gira, 0); q.setFromEuler(e); s.setScalar(sc); p.set(c.x, c.y + 0.36 * sc, c.z);
    M.compose(p, q, s); imDomo.setMatrixAt(i, M);
    // franja naranja en la base
    p.set(c.x, c.y + 0.2 * sc, c.z); M.compose(p, q, s); imFranja.setMatrixAt(i, M);
    // puerta de esclusa orientada hacia la calle
    p.set(c.x + Math.sin(c.gira) * 2.2 * sc, c.y + 0.64 * sc, c.z + Math.cos(c.gira) * 2.2 * sc);
    M.compose(p, q, s); imPuerta.setMatrixAt(i, M);
    // ventana redonda cálida junto a la esclusa sobre la curva del domo
    const av = c.gira + 0.6;
    e.set(-0.36, av, 0, 'YXZ'); q.setFromEuler(e);
    p.set(c.x + Math.sin(av) * 2.06 * sc, c.y + 1.2 * sc, c.z + Math.cos(av) * 2.06 * sc);
    M.compose(p, q, s); imVent.setMatrixAt(i, M);
  }
  for (const im of [imDomo, imFranja, imPuerta]) { im.castShadow = !bajo && !movil; im.receiveShadow = true; }
  g.add(imDomo, imFranja, imPuerta, imVent);

  // calles claras en cuadrícula (un solo InstancedMesh de tramos pegados al suelo)
  const tramos = [];
  const maxCol = Math.max(0, ...casas.map((c) => c.col));
  // calles horizontales (este-oeste) entre los frentes de filas pares e impares (-2/-1, 0/1, 2/3, 4/5, 6/7)
  for (let rIdx = -2; rIdx <= 6; rIdx += 2) {
    const cMax = Math.max(colsMaxPorFila.get(rIdx) ?? -1, colsMaxPorFila.get(rIdx + 1) ?? -1);
    if (cMax < 0) continue;
    const zC = z0 + (rIdx + 0.5) * paso;
    for (let col = 0; col <= cMax; col++) {
      const xC = x0 + col * paso;
      if (Math.hypot(xC - SITIOS.oxxo.x, zC - SITIOS.oxxo.z) < 6) continue;
      tramos.push([xC, zC, paso, 3.0]);
    }
  }
  // avenidas transversales (norte-sur) cada 2 columnas + acceso frente al Oxxo
  const zMin = z0 - 2.5 * paso, zMax = z0 + 7.5 * paso;
  for (let col = 0; col <= maxCol + 1; col += 2) {
    const xA = x0 + (col - 0.5) * paso;
    for (let z = zMin + paso * 0.5; z < zMax; z += paso) {
      if (Math.hypot(xA - SITIOS.oxxo.x, z - SITIOS.oxxo.z) < 6) continue;
      tramos.push([xA, z, 3.2, paso]);
    }
  }
  if (tramos.length) {
    const imCalle = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 1), mat('#D6B89A', { roughness: 0.92, metalness: 0 }), tramos.length);
    q.identity();
    for (let i = 0; i < tramos.length; i++) {
      const [tx, tz, w, d] = tramos[i];
      p.set(tx, suelo(tx, tz) - 0.03, tz); s.set(w, 1, d);
      M.compose(p, q, s); imCalle.setMatrixAt(i, M);
    }
    imCalle.receiveShadow = true;
    g.add(imCalle);
  }
  escena.add(g);
  return { grupo: g, casas: n };
}

const PROCEDURALES = { habitat, cohete, rover, energia, oxigeno, agua, invernadero, comunicaciones, cohete2, cohete3: cohete, oxxo };

// Punto de cambio para modelos GLB (Tripo + Blender): `modelos` = { id: '/marte/modelos/id.glb' }.
// El GLB debe venir a escala real (1 unidad = 1 m) con el origen en la base de la pieza.
let cargadorGLB = null;
async function cargarGLB(url) {
  if (!cargadorGLB) {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    cargadorGLB = new GLTFLoader();
  }
  const gltf = await cargadorGLB.loadAsync(url);
  gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return gltf.scene;
}

export function pieza(escena, id, suelo, { avance = 1, modelos = {}, piezas = 0, meta = 1 } = {}) {
  const s = SITIOS[id];
  const g = grupo(escena, s.x, suelo(s.x, s.z), s.z, s.giro);
  let mostrar = null;
  if (id === 'refugio') mostrar = refugio(g, avance >= 1 ? meta : piezas, meta);
  else {
    PROCEDURALES[id](g, avance);
    if (avance < 1 && !/^cohete|^rover$|^habitat$/.test(id)) andamio(g);
  }
  if (modelos[id]) {
    cargarGLB(modelos[id]).then((m) => {
      g.children.slice().forEach((c) => g.remove(c));
      g.add(m);
    }).catch((e) => console.warn(`[marte] no se pudo cargar el GLB de ${id}; queda la pieza procedural.`, e));
  }
  return { grupo: g, mostrar };
}

// Pila de cajas junto al cohete: de aquí saca piezas el equipo de carga.
export function pila(escena, suelo) {
  const s = SITIOS.pila, g = grupo(escena, s.x, suelo(s.x, s.z), s.z, s.giro), r = rng(11);
  for (let i = 0; i < 7; i++) {
    const f = i < 4 ? 0 : i < 6 ? 1 : 2, k = f === 0 ? i : f === 1 ? i - 4 : 0;
    box(g, 0.8, 0.6, 0.8, i % 3 ? '#D9D6CF' : PAL.naranja, (k - (f === 0 ? 1.5 : f === 1 ? 0.5 : 0)) * 0.85 + (r() - 0.5) * 0.1, 0.3 + f * 0.6, (r() - 0.5) * 0.2);
  }
  return g;
}
