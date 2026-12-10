// Relieve de Marte sin three.js: lo usan la escena (hilo principal) y el worker que arma los trozos del planeta.
// Dos escalas que se funden en una sola superficie:
//  · la colonia (metros, plano tangente en el cráter Jezero): `altura(x, z)`, el mismo terreno de siempre;
//  · el planeta entero (esfera de 3.389,5 km): `crearRelieve(sitio).H(px, py, pz, detalle)` con accidentes reales
//    (Tharsis, Olympus Mons, Hellas, Valles Marineris…), dicotomía norte/sur, ruido y campos de cráteres.
// Marco de la colonia: x = este, y = arriba, z = sur (mano derecha), origen en la base.

// ---------- ruido determinista (antes en mundo.js) ----------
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

// ---------- terreno de la colonia (llanura inspirada en Arcadia Planitia; 1 unidad = 1 m) ----------
export const CRATERES = [[-70, -110, 24], [80, -150, 35], [-140, -70, 18], [55, -55, 10], [-45, 32, 6], [120, -35, 14], [-100, -210, 40]];
export const MON_X = -70, MON_Z = -18;
// el cuadro de 700 m que dibuja terreno() en mundo.js (centrado en x = 0, corrido 245 m hacia -z)
export const COLONIA = { x0: -350, x1: 350, z0: -595, z1: 105 };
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

// ---------- el planeta ----------
export const RADIO = 3_389_500; // radio medio (m); el achatado real (20 km) no se modela en la malla
const RAD = Math.PI / 180;
// lat/lon (grados, lon este) → dirección unitaria (espacio del planeta, y = norte); igual que enEsfera() de planeta.js
export function dirDe(lat, lon) {
  const f = lat * RAD, l = lon * RAD;
  return [Math.cos(f) * Math.cos(l), Math.sin(f), -Math.cos(f) * Math.sin(l)];
}
// Accidentes reales (lat, lon este, radio km, alto m, tipo). Fuente: USGS/MOLA, valores redondeados.
const ACCIDENTES = [
  [2, -105, 2600, 5500, 'domo'], // abultamiento de Tharsis
  [40.5, -109.6, 750, 3500, 'domo'], // Alba Mons
  [18.65, -133.8, 320, 19000, 'volcan'], // Olympus Mons (+21,9 km sobre el datum con la base de Tharsis)
  [11.8, -104.5, 230, 12000, 'volcan'], // Ascraeus Mons
  [1.5, -113, 190, 9000, 'volcan'], // Pavonis Mons
  [-8.3, -120.1, 220, 11000, 'volcan'], // Arsia Mons
  [25, 147, 210, 9000, 'volcan'], // Elysium Mons
  [-42.4, 70.5, 1150, -7000, 'cuenca'], // Hellas
  [-49.7, -44, 900, -4000, 'cuenca'], // Argyre
  [12.9, 87, 750, -3000, 'cuenca'], // Isidis (Jezero está en su borde oeste)
  [49.7, 118, 1650, -2200, 'cuenca'], // Utopia
  [18.38, 77.58, 24, -550, 'crater'], // Jezero: la base está en su fondo
].map(([lat, lon, rkm, alto, tipo]) => {
  const c = dirDe(lat, lon), ang = (rkm * 1000) / RADIO;
  return { c, ang, cosLim: Math.cos(Math.min(Math.PI, ang * 1.5)), alto, tipo };
});
// manchas de albedo (oscuras: basalto; claras: polvo)
const MANCHAS = [
  [8.4, 69.5, 700, -0.55], // Syrtis Major (oscura, al lado de Jezero)
  [46.7, -22, 900, -0.4], // Acidalia
  [-3, -5, 600, -0.3], // Meridiani
  [-20, 100, 1200, -0.25], // Mare Tyrrhenum
  [-25, -20, 1300, -0.3], // Mare Erythraeum
  [15, 150, 900, 0.35], // Elysium (clara)
  [5, -120, 1800, 0.45], // Tharsis (polvo claro)
  [20, -50, 900, 0.3], // Chryse/Arabia
].map(([lat, lon, rkm, k]) => ({ c: dirDe(lat, lon), ang: (rkm * 1000) / RADIO, k }));

const ESCALAS_CRATER = [180e3, 62e3, 21e3, 7.2e3, 2.5e3, 860, 300]; // tamaño de celda (m) de cada campo de cráteres

export function crearRelieve({ lat, lon }) {
  const U = dirDe(lat, lon);
  const E = [-Math.sin(lon * RAD), 0, -Math.cos(lon * RAD)];
  const N = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD), Math.sin(lat * RAD) * Math.sin(lon * RAD)];

  // altura «natural» (m sobre RADIO) en la dirección unitaria p; `detalle` = separación de vértices (m):
  // se omiten las octavas y cráteres más chicos que eso (no se verían y cuestan)
  // Relieve MOLA opcional (ver cargarMola en planeta.js): { w, h, alt: Int16Array (m), ppd, paso (m), off (m) }.
  // Si está, reemplaza la escala grande (dicotomía, volcanes, cuencas, Valles) y el procedural solo agrega el
  // detalle más chico que un píxel del mapa (octavas finas y cráteres chicos).
  let mola = null;
  function molaEn(x, y, z) {
    const { w, h: alto, alt, ppd } = mola;
    const lat = Math.asin(Math.max(-1, Math.min(1, y))) / RAD;
    let lon = Math.atan2(-z, x) / RAD; if (lon < 0) lon += 360;
    const u = lon * ppd - 0.5, v = (90 - lat) * ppd - 0.5;
    let i0 = Math.floor(u); const fu = u - i0; i0 = ((i0 % w) + w) % w; const i1 = (i0 + 1) % w;
    const j = Math.max(0, Math.min(alto - 1.001, v)), j0 = Math.floor(j), fv = j - j0, j1 = Math.min(alto - 1, j0 + 1);
    const a0 = alt[j0 * w + i0], a1 = alt[j0 * w + i1], b0 = alt[j1 * w + i0], b1 = alt[j1 * w + i1];
    return (a0 + (a1 - a0) * fu) * (1 - fv) + (b0 + (b1 - b0) * fu) * fv;
  }

  function natural(x, y, z, detalle = 1) {
    let h = 0;
    if (mola) h = molaEn(x, y, z) + mola.off;
    else {
      // dicotomía: el norte es ~3 km más bajo que el sur, con borde irregular
      const borde = -y + 0.2 + (ruido(x * 1.7 + 5, y * 1.7, z * 1.7) - 0.5) * 0.5;
      h += -2600 + 4200 * smooth(-0.2, 0.25, borde);
    }
    // ruido continental (octavas hasta el detalle pedido; con MOLA, solo las más finas que su píxel)
    let a = 1500, f = 3;
    for (let k = 0; k < 18; k++) {
      if (RADIO / f < detalle * 3) break;
      if (!mola || RADIO / f < mola.paso) h += a * (ruido(x * f + 11.3 * k, y * f, z * f) - 0.5) * 2;
      f *= 2.03; a *= 0.52;
    }
    if (!mola) h += grandes(x, y, z);
    // campos de cráteres (una celda 3D por escala; cada celda tiene o no tiene un cráter)
    for (let s = 0; s < ESCALAS_CRATER.length; s++) {
      const celda = ESCALAS_CRATER[s];
      if (celda < detalle * 6) break;
      if (mola && celda > mola.paso * 1.5) continue; // esos ya están en el mapa
      const k = RADIO / celda, qx = x * k, qy = y * k, qz = z * k;
      const ix = Math.floor(qx), iy = Math.floor(qy), iz = Math.floor(qz);
      if (h3(ix + 17 * s, iy, iz) > 0.6) continue;
      const cx = ix + 0.3 + 0.4 * h3(ix, iy + 7, iz + s), cy = iy + 0.3 + 0.4 * h3(ix + 3, iy, iz + 5 * s), cz = iz + 0.3 + 0.4 * h3(ix + 9 * s, iy + 1, iz);
      const rq = 0.1 + 0.16 * h3(ix + 2, iy + 2 * s, iz + 2);
      const r = Math.hypot(qx - cx, qy - cy, qz - cz) / rq;
      if (r > 1.45) continue;
      const hondo = rq * celda * 0.2;
      h += (r < 1 ? (r * r - 1) * hondo : 0) + hondo * 0.35 * Math.exp(-(((r - 1) / 0.22) ** 2));
    }
    return h;
  }

  // accidentes reales y Valles Marineris (solo sin MOLA: el mapa ya los trae)
  function grandes(x, y, z) {
    let h = 0;
    for (const A of ACCIDENTES) {
      const d = x * A.c[0] + y * A.c[1] + z * A.c[2];
      if (d < A.cosLim) continue;
      const r = Math.acos(Math.min(1, d)) / A.ang;
      if (A.tipo === 'domo') { if (r < 1) h += A.alto * 0.5 * (1 + Math.cos(Math.PI * r)); }
      else if (A.tipo === 'volcan') {
        if (r < 1) h += A.alto * Math.pow(1 - r, 1.5);
        if (r < 0.09) h -= A.alto * 0.13 * sm(1 - r / 0.09); // caldera
      } else {
        const fondo = A.tipo === 'crater' ? A.alto * (1 - smooth(0.6, 1, r)) : (r < 1 ? A.alto * (1 - r * r) : 0);
        h += fondo + Math.abs(A.alto) * (A.tipo === 'crater' ? 0.4 : 0.22) * Math.exp(-(((r - 1) / 0.16) ** 2));
      }
    }
    // Valles Marineris: un cañón de ~4.000 km, 7 km de hondo, a lo largo del ecuador sur
    {
      const la = Math.asin(Math.max(-1, Math.min(1, y))) / RAD, lo = Math.atan2(-z, x) / RAD;
      if (lo > -112 && lo < -38 && la > -20 && la < 4) {
        const centro = -8 + 3 * Math.sin((lo + 75) * 0.1) + (ruido(x * 40, y * 40, z * 40) - 0.5) * 1.2;
        const dl = Math.abs(la - centro) / 1.7, e = smooth(-112, -98, lo) * smooth(-38, -52, lo);
        if (dl < 1.2) h -= 6500 * e * (1 - smooth(0.5, 1, dl));
      }
    }
    return h;
  }

  const h0 = natural(U[0], U[1], U[2], 1);
  // activa el mapa MOLA; el desnivel se corrige para que la base quede a la misma altura (h0 no cambia y la
  // colonia no se mueve)
  function usarMola(datos) {
    mola = { ...datos, paso: (Math.PI * RADIO) / (180 * datos.ppd), off: 0 };
    mola.off = h0 - natural(U[0], U[1], U[2], 1);
  }
  const Rb = RADIO + h0; // radio del plano de la colonia (y = 0)
  const COS_CERCA = Math.cos(0.02); // ~68 km alrededor de la base: ahí se mezcla con la colonia
  const SUMIDO = 30, BORDE_IN = 50, MEZCLA = 1800;
  const { x0, x1, z0, z1 } = COLONIA;

  // coordenadas de la colonia (gnomónicas: el rayo desde el centro corta el plano tangente) o null si está lejos
  function local(x, y, z) {
    const du = x * U[0] + y * U[1] + z * U[2];
    if (du < COS_CERCA) return null;
    const t = Rb / du;
    return [(x * E[0] + y * E[1] + z * E[2]) * t, -(x * N[0] + y * N[1] + z * N[2]) * t];
  }
  // cuánto pesa la colonia en este punto: 1 dentro del cuadro de 700 m, baja a 0 a 1,8 km del borde
  function fuera(lx, lz) { return Math.hypot(Math.max(x0 - lx, 0, lx - x1), Math.max(z0 - lz, 0, lz - z1)); }

  // Altura final (m sobre RADIO). Dentro del cuadro de la colonia queda hundida (el terreno de la colonia la tapa);
  // en el borde coincide con él y se funde con el relieve del planeta en 1,8 km.
  function H(x, y, z, detalle = 1) {
    const nat = natural(x, y, z, detalle);
    const L = local(x, y, z);
    if (!L) return nat;
    const [lx, lz] = L, curva = (lx * lx + lz * lz) / (2 * Rb);
    const fu = fuera(lx, lz);
    if (fu <= 0) {
      const din = Math.min(lx - x0, x1 - lx, lz - z0, z1 - lz);
      return h0 + altura(lx, lz) + curva - SUMIDO * smooth(0, BORDE_IN, din);
    }
    if (fu >= MEZCLA) return nat;
    const cx = Math.min(x1, Math.max(x0, lx)), cz = Math.min(z1, Math.max(z0, lz));
    const loc = h0 + altura(cx, cz) + curva, k = smooth(0, MEZCLA, fu);
    return loc + (nat - loc) * k;
  }

  // Color (sRGB 0..1) del suelo en p con altura h
  const COL = { oscuro: [0.34, 0.19, 0.13], ocre: [0.72, 0.42, 0.25], polvo: [0.86, 0.6, 0.42], hielo: [0.93, 0.92, 0.9] };
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  const PALC = { polvo: hex('#C98A5E'), oxido: hex('#B5643A'), oscuro: hex('#7A3B22') };
  const mix = (a, b, t, out) => { out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t; return out; };
  const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  function color(x, y, z, h, out) {
    let n = fbm(x * 4 + 3, y * 4, z * 4, 4) + (h / 9000);
    for (const M of MANCHAS) {
      const d = x * M.c[0] + y * M.c[1] + z * M.c[2];
      if (d > Math.cos(M.ang * 1.3)) n += M.k * (1 - smooth(0.4, 1.3, Math.acos(Math.min(1, d)) / M.ang));
    }
    mix(COL.oscuro, COL.ocre, smooth(0.25, 0.7, n), out);
    mix(out, COL.polvo, smooth(0.7, 1.05, n + (ruido(x * 30, y * 30, z * 30) - 0.5) * 0.2) * 0.7, out);
    const v = 0.9 + ruido(x * 260, y * 260, z * 260) * 0.2;
    out[0] *= v; out[1] *= v; out[2] *= v;
    // casquetes polares (el norte más grande)
    const cap = smooth(0.955, 0.972, y + (ruido(x * 9, y * 9, z * 9) - 0.5) * 0.03) + smooth(0.968, 0.982, -y + (ruido(x * 9 + 4, y * 9, z * 9) - 0.5) * 0.03);
    if (cap > 0) mix(out, COL.hielo, Math.min(1, cap), out);
    // cerca de la base, los mismos tonos que el terreno de la colonia (para que el borde no se note)
    const L = local(x, y, z);
    if (L) {
      const k = 1 - smooth(0, 2600, fuera(L[0], L[1]));
      if (k > 0) {
        mix(PALC.oxido, PALC.polvo, fbm(L[0] * 0.03, L[1] * 0.03, 7, 4), tmp);
        mix(tmp, PALC.oscuro, smooth(0.45, 0.8, fbm(L[0] * 0.012 + 9, L[1] * 0.012, 2, 3)) * 0.45, tmp);
        mix(out, tmp, k, tmp2); out[0] = tmp2[0]; out[1] = tmp2[1]; out[2] = tmp2[2];
      }
    }
    return out;
  }

  return { U, E, N, h0, Rb, H, natural, color, local, usarMola, conMola: () => !!mola };
}

// ---------- trozos del planeta (cube-sphere) ----------
// 6 caras del cubo: normal n y ejes u, v con u × v = n (así los triángulos miran hacia afuera)
export const CARAS = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
export const LADO = 32; // cuadros por lado de cada trozo → 33 × 33 vértices
// s, t ∈ [-1, 1] en la cara → dirección unitaria (con la deformación tangente: celdas de área pareja)
export function dirCara(cara, s, t, out) {
  const [n, u, v] = CARAS[cara], a = Math.tan(s * Math.PI / 4), b = Math.tan(t * Math.PI / 4);
  const x = n[0] + u[0] * a + v[0] * b, y = n[1] + u[1] * a + v[1] * b, z = n[2] + u[2] * a + v[2] * b, l = Math.hypot(x, y, z);
  out[0] = x / l; out[1] = y / l; out[2] = z / l; return out;
}
// metros por lado de un trozo de tamaño `size` (en unidades de cara; la cara entera mide 2)
export const ladoMetros = (size) => (size / 2) * (Math.PI / 2) * RADIO;

// Índices de un trozo: la grilla + faldas (skirts) en los 4 bordes, con las dos caras para no pensar el sentido
export function indicesNodo(S = LADO) {
  const G = S + 1, idx = [];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const a = j * G + i, b = a + 1, c = a + G, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const borde = (e, k) => (e === 0 ? k : e === 1 ? k * G + S : e === 2 ? S * G + k : k * G);
  for (let e = 0; e < 4; e++) for (let k = 0; k < S; k++) {
    const p0 = borde(e, k), p1 = borde(e, k + 1), q0 = G * G + e * G + k, q1 = q0 + 1;
    idx.push(p0, p1, q1, p0, q1, q0, p0, q1, p1, p0, q0, q1);
  }
  return new Uint16Array(idx);
}

// Arma un trozo: posiciones relativas a su centro (float32 sin perder precisión), normales y color (sRGB, 8 bits).
export function construirNodo(rel, { cara, s0, t0, size, S = LADO }) {
  const G = S + 1, nv = G * G + 4 * G;
  const P = new Float64Array(nv * 3), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Uint8Array(nv * 3);
  const detalle = ladoMetros(size) / S, d = [0, 0, 0], c = [0, 0, 0];
  let hMin = Infinity, hMax = -Infinity;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    dirCara(cara, s0 + (i / S) * size, t0 + (j / S) * size, d);
    const h = rel.H(d[0], d[1], d[2], detalle), r = RADIO + h, k = (j * G + i) * 3;
    P[k] = d[0] * r; P[k + 1] = d[1] * r; P[k + 2] = d[2] * r;
    if (h < hMin) hMin = h; if (h > hMax) hMax = h;
    rel.color(d[0], d[1], d[2], h, c);
    col[k] = c[0] * 255; col[k + 1] = c[1] * 255; col[k + 2] = c[2] * 255;
  }
  // normales por diferencias de la grilla
  const at = (i, j) => (Math.min(S, Math.max(0, j)) * G + Math.min(S, Math.max(0, i))) * 3;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const a = at(i + 1, j), b = at(i - 1, j), e = at(i, j + 1), f = at(i, j - 1), k = (j * G + i) * 3;
    const ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2];
    const vx = P[e] - P[f], vy = P[e + 1] - P[f + 1], vz = P[e + 2] - P[f + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
  }
  // faldas: copia de cada borde hundida hacia el centro del planeta (tapan las grietas entre niveles)
  const falda = detalle * 3 + 15;
  const borde = (e, k) => (e === 0 ? k : e === 1 ? k * G + S : e === 2 ? S * G + k : k * G);
  for (let e = 0; e < 4; e++) for (let k = 0; k < G; k++) {
    const src = borde(e, k) * 3, dst = (G * G + e * G + k) * 3;
    const x = P[src], y = P[src + 1], z = P[src + 2], l = Math.hypot(x, y, z), s = (l - falda) / l;
    P[dst] = x * s; P[dst + 1] = y * s; P[dst + 2] = z * s;
    for (let q = 0; q < 3; q++) { nor[dst + q] = nor[src + q]; col[dst + q] = col[src + q]; }
  }
  // centro = vértice del medio; radio de la esfera que lo envuelve
  const m = ((S >> 1) * G + (S >> 1)) * 3, cx = P[m], cy = P[m + 1], cz = P[m + 2];
  let radio = 0;
  for (let k = 0; k < nv * 3; k += 3) {
    const x = P[k] - cx, y = P[k + 1] - cy, z = P[k + 2] - cz;
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
    const r2 = x * x + y * y + z * z; if (r2 > radio) radio = r2;
  }
  return { pos, nor, col, centro: [cx, cy, cz], radio: Math.sqrt(radio), hMin, hMax };
}
