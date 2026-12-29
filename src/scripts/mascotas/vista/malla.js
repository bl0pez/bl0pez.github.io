// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Superficie suave a partir de volúmenes (SDF): capsulas y elipsoides que se funden entre sí.
// Cada volumen pertenece a un hueso, y de ahí salen también los pesos del esqueleto.
const lim = (x, a, b) => (x < a ? a : x > b ? b : x), largo = (x, y, z) => Math.sqrt(x * x + y * y + z * z); // Math.hypot es varias veces más lento

export const rampa = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Los cuatro dedos de cada pie: separación lateral y cuánto se adelanta cada uno
export const DEDOS = [[-0.036, -0.016], [-0.0125, 0.004], [0.0125, 0.004], [0.036, -0.016]];

export function capsula(hueso, a, b, r1, r2, k = 0.05) {
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-9;
  return {
    hueso, k, c, R: Math.sqrt(bb) / 2 + Math.max(r1, r2),
    d(x, y, z) {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const h = lim((px * bx + py * by + pz * bz) / bb, 0, 1);
      return largo(px - bx * h, py - by * h, pz - bz * h) - (r1 + (r2 - r1) * h);
    },
  };
}

/** Elipsoide con giros en radianes: z (abre orejas), x y luego y (las orienta hacia delante). */
export function elipsoide(hueso, c, r, k = 0.05, giroZ = 0, giroX = 0, giroY = 0) {
  const cz = Math.cos(giroZ), sz = Math.sin(giroZ), cx = Math.cos(giroX), sx = Math.sin(giroX), cy = Math.cos(giroY), sy = Math.sin(giroY);
  return {
    hueso, k, c, R: Math.max(...r),
    d(x, y, z) {
      let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (giroY) { const t = px * cy - pz * sy; pz = px * sy + pz * cy; px = t; }
      if (giroZ) { const t = px * cz + py * sz; py = -px * sz + py * cz; px = t; }
      if (giroX) { const t = py * cx + pz * sx; pz = -py * sx + pz * cx; py = t; }
      const k0 = largo(px / r[0], py / r[1], pz / r[2]);
      const k1 = largo(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
    },
  };
}

const unir = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Campo total: une `vols` en orden y luego talla `restas` (cuencas, boca). */
export function campo(vols, restas = []) {
  const lejosDe = (v, x, y, z) => largo(x - v.c[0], y - v.c[1], z - v.c[2]) - v.R;
  const f = (x, y, z) => {
    let d = 1e3;
    for (const v of vols) {
      if (lejosDe(v, x, y, z) > d + v.k) continue; // no puede cambiar el resultado
      d = unir(d, v.d(x, y, z), v.k);
    }
    for (const v of restas) d = -unir(-d, v.d(x, y, z), v.k);
    return d;
  };
  /** El mismo campo con solo los volúmenes que pueden influir a `r` o menos de un punto donde vale `d`: da igual resultado y cuesta mucho menos. */
  f.cerca = (x, y, z, r, d) => campo(vols.filter((v) => lejosDe(v, x, y, z) - r <= d + r + v.k), restas.filter((v) => lejosDe(v, x, y, z) - r + d - r <= v.k));
  return f;
}

/** Líneas de una rejilla entre a y b; `tramos` = [desde, factor]: a partir de ahí el paso se multiplica por el factor. */
export function lineas(a, b, paso, tramos = []) { const l = [a]; while (l.at(-1) < b) { const x = l.at(-1); let k = 1; for (const [desde, f] of tramos) if (x >= desde) k = f; l.push(x + paso * k); } return l; }

/** Surface nets: una malla regular de cuadriláteros, sin las astillas de marching cubes. `X`, `Y`, `Z` son las líneas de la rejilla. */
export function mallar(f, X, Y, Z, paso) {
  const nx = X.length, ny = Y.length, nz = Z.length;
  const v = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  // Muestreo en bloques: donde el campo está lejos de la superficie no hace falta el detalle.
  const B = 4, mx = Math.ceil(nx / B), my = Math.ceil(ny / B), locales = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const cx = X[Math.min(i + B / 2, nx - 1)], cy = Y[Math.min(j + B / 2, ny - 1)], cz = Z[Math.min(k + B / 2, nz - 1)], c = f(cx, cy, cz);
    const salta = Math.abs(c) > B * paso * 1.4, g = salta ? f : f.cerca(cx, cy, cz, B * paso * 1.6, c);
    locales[i / B + mx * (j / B + my * (k / B))] = g;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
      v[id(ii, jj, kk)] = salta ? c : g(X[ii], Y[jj], Z[kk]);
  }
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], ind = [], campos = [], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0, dentro = 0;
    const o = id(i, j, k); for (let q = 0; q < 8; q++) if ((c[q] = v[o + (q & 1) + (q & 2 ? nx : 0) + (q & 4 ? nx * ny : 0)]) < 0) dentro++;
    if (!dentro || dentro === 8) continue;
    for (const [a, b] of ARISTAS) {
      if (c[a] < 0 === c[b] < 0) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + t * ((b & 1) - (a & 1));
      sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
      sz += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1));
      n++;
    }
    vert[o] = pos.length / 3; campos.push(locales[(i / B | 0) + mx * ((j / B | 0) + my * (k / B | 0))]);
    pos.push(X[i] + (sx / n) * (X[i + 1] - X[i]), Y[j] + (sy / n) * (Y[j + 1] - Y[j]), Z[k] + (sz / n) * (Z[k + 1] - Z[k]));
  }
  const cara = (a, b, c, d, voltear) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (voltear) ind.push(a, c, b, a, d, c); else ind.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = v[id(i, j, k)] < 0;
    if (a !== v[id(i + 1, j, k)] < 0) cara(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !a);
    if (a !== v[id(i, j + 1, k)] < 0) cara(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !a);
    if (a !== v[id(i, j, k + 1)] < 0) cara(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !a);
  }
  // Se pega cada vértice a la superficie exacta y la normal sale del campo, no de los triángulos.
  const normal = new Float32Array(pos.length), e = paso * 0.5;
  for (let q = 0; q < pos.length; q += 3) {
    const f = campos[q / 3];
    for (let it = 0; it < 2; it++) { // pendiente con cuatro muestras en tetraedro
      const x = pos[q], y = pos[q + 1], z = pos[q + 2], a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), h = f(x - e, y + e, z - e), w = f(x + e, y + e, z + e);
      const gx = a - b - h + w, gy = h + w - a - b, gz = b + w - a - h, l = largo(gx, gy, gz) || 1;
      normal[q] = gx / l; normal[q + 1] = gy / l; normal[q + 2] = gz / l;
      if (it === 0) { const d = lim(f(x, y, z), -paso, paso) / l; pos[q] -= gx * d; pos[q + 1] -= gy * d; pos[q + 2] -= gz * d; }
    }
  }
  return { pos: new Float32Array(pos), normal, ind: new Uint32Array(ind) };
}
const ARISTAS = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
