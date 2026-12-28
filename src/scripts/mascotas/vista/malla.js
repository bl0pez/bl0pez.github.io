// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Superficie suave a partir de volúmenes (SDF): capsulas y elipsoides que se funden entre sí.
// Cada volumen pertenece a un hueso, y de ahí salen también los pesos del esqueleto.
const lim = (x, a, b) => (x < a ? a : x > b ? b : x);

export function capsula(hueso, a, b, r1, r2, k = 0.05) {
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-9;
  return {
    hueso, k, c, R: Math.sqrt(bb) / 2 + Math.max(r1, r2),
    d(x, y, z) {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const h = lim((px * bx + py * by + pz * bz) / bb, 0, 1);
      return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r1 + (r2 - r1) * h);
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
      const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
      const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
    },
  };
}

const unir = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Campo total: une `vols` en orden y luego talla `restas` (cuencas, boca). */
export function campo(vols, restas = []) {
  return (x, y, z) => {
    let d = 1e3;
    for (const v of vols) {
      const lejos = Math.hypot(x - v.c[0], y - v.c[1], z - v.c[2]) - v.R;
      if (lejos > d + v.k) continue; // no puede cambiar el resultado
      d = unir(d, v.d(x, y, z), v.k);
    }
    for (const v of restas) d = -unir(-d, v.d(x, y, z), v.k);
    return d;
  };
}

/** Surface nets: una malla regular de cuadriláteros, sin las astillas de marching cubes. */
export function mallar(f, caja, paso) {
  const [x0, y0, z0, x1, y1, z1] = caja;
  const nx = Math.ceil((x1 - x0) / paso) + 1, ny = Math.ceil((y1 - y0) / paso) + 1, nz = Math.ceil((z1 - z0) / paso) + 1;
  const v = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  // Muestreo en bloques: donde el campo está lejos de la superficie no hace falta el detalle.
  const B = 4;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(x0 + (i + B / 2) * paso, y0 + (j + B / 2) * paso, z0 + (k + B / 2) * paso);
    const salta = Math.abs(c) > B * paso * 1.4;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
      v[id(ii, jj, kk)] = salta ? c : f(x0 + ii * paso, y0 + jj * paso, z0 + kk * paso);
  }
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], ind = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    const c = [v[id(i, j, k)], v[id(i + 1, j, k)], v[id(i, j + 1, k)], v[id(i + 1, j + 1, k)], v[id(i, j, k + 1)], v[id(i + 1, j, k + 1)], v[id(i, j + 1, k + 1)], v[id(i + 1, j + 1, k + 1)]];
    for (const [a, b] of ARISTAS) {
      if (c[a] < 0 === c[b] < 0) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + t * ((b & 1) - (a & 1));
      sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
      sz += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1));
      n++;
    }
    if (!n) continue;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(x0 + (i + sx / n) * paso, y0 + (j + sy / n) * paso, z0 + (k + sz / n) * paso);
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
    for (let it = 0; it < 2; it++) {
      const [x, y, z] = [pos[q], pos[q + 1], pos[q + 2]];
      const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
      const l = Math.hypot(...g) || 1;
      normal.set([g[0] / l, g[1] / l, g[2] / l], q);
      if (it === 0) { const d = lim(f(x, y, z), -paso, paso); for (let m = 0; m < 3; m++) pos[q + m] -= (g[m] / l) * d; }
    }
  }
  return { pos: new Float32Array(pos), normal, ind: new Uint32Array(ind) };
}
const ARISTAS = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
