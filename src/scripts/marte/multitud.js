// Astronautas dibujados con InstancedMesh: 7 draw calls tengan 6 o 600 astronautas.
// Mismo diseño que el astronauta del video (1,8 m, traje blanco, visor dorado, cinturón/guantes/parche de color).
// LOD: lejos de la cámara las piernas y brazos se ocultan y la pose se actualiza menos seguido.
// Skins (skins.json): `skins[i] = { skin, color, accesorios }`. Cada skin o accesorio es otra InstancedMesh con
// tantas instancias como astronautas la llevan, así que sumar skins no sube el costo por astronauta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAL } from './mundo.js';

function pintar(geo, col, m) {
  geo.applyMatrix4(m ?? new THREE.Matrix4());
  const c = new THREE.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

const LEJOS = 60; // m: más allá, sin extremidades

// sombras: false = la multitud no proyecta sombra (el pase de sombras vuelve a dibujar cada instancia: es lo más caro).
export function crearMultitud(escena, n, { movil = false, skins = [], sombras = true, seg: segPedido } = {}) {
  const seg = segPedido ?? (movil ? 6 : 10);
  const cuerpoGeo = mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.24, 0.42, 3, seg), PAL.blanco, T(0, 1.17, 0)),
    pintar(new THREE.BoxGeometry(0.44, 0.58, 0.24), '#D9D6CF', T(0, 1.2, -0.26)),
    pintar(new THREE.SphereGeometry(0.2, seg + 4, seg), PAL.blanco, T(0, 1.66, 0)),
  ]);
  const visorGeo = new THREE.SphereGeometry(0.185, seg + 4, seg, 0.7, 1.75, 0.75, 1.15); visorGeo.translate(0, 1.66, 0.03);
  // el color de cada astronauta: cinturón, parche, franja del casco, hombreras y franja de la mochila
  // (se ve desde lejos, así nadie es una figura blanca vacía)
  const acentoGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.255, 0.255, 0.08, seg + 4).translate(0, 0.98, 0),
    new THREE.BoxGeometry(0.14, 0.1, 0.02).translate(0.1, 1.32, 0.24),
    new THREE.TorusGeometry(0.2, 0.028, 5, seg + 6).rotateX(Math.PI / 2).translate(0, 1.73, 0),
    new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(-0.3, 1.43, 0),
    new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(0.3, 1.43, 0),
    new THREE.BoxGeometry(0.46, 0.12, 0.26).translate(0, 1.36, -0.26),
  ]);
  const piernaGeo = mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.11, 0.62, 3, seg), PAL.blanco, T(0, -0.36, 0)),
    pintar(new THREE.BoxGeometry(0.2, 0.12, 0.3), '#6E6E72', T(0, -0.8, 0.04)),
  ]);
  const brazoGeo = new THREE.CapsuleGeometry(0.075, 0.48, 3, seg).translate(0, -0.3, 0);
  const guanteGeo = new THREE.SphereGeometry(0.085, 8, 6).translate(0, -0.6, 0);
  const cajaGeo = mergeGeometries([
    pintar(new THREE.BoxGeometry(0.55, 0.42, 0.42), '#D9D6CF'),
    pintar(new THREE.BoxGeometry(0.56, 0.08, 0.43), PAL.naranja),
  ]);
  cajaGeo.translate(0, 1.12, 0.42);

  const blanco = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const plano = new THREE.MeshStandardMaterial({ color: PAL.blanco, roughness: 0.6, metalness: 0.1 });
  const color = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  const visorMat = new THREE.MeshStandardMaterial({ color: PAL.visor, metalness: 0.9, roughness: 0.15, emissive: '#3A2604', emissiveIntensity: 0.4 });

  const im = (geo, mat, k, sombra) => {
    const m = new THREE.InstancedMesh(geo, mat, k);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    m.castShadow = sombra && sombras; m.receiveShadow = false; escena.add(m); return m;
  };
  const cuerpo = im(cuerpoGeo, blanco, n, true), visor = im(visorGeo, visorMat, n, false), acento = im(acentoGeo, color, n, false);
  const piernas = im(piernaGeo, blanco, n * 2, true), brazos = im(brazoGeo, plano, n * 2, false), guantes = im(guanteGeo, color, n * 2, false);
  const cajas = im(cajaGeo, blanco, n, true);
  const todas = [cuerpo, visor, acento, piernas, brazos, guantes, cajas];
  const c = new THREE.Color();

  // ---------- skins y accesorios ----------
  const con = (id) => { const r = []; skins.forEach((s, i) => { if (s && (s.skin === id || s.accesorios?.includes(id))) r.push(i); }); return r; };
  const ranura = new Map(); // i -> [[malla, slot, modo]]
  const extra = (id, geo, mat, modo = 'cuerpo', porPar = false) => {
    const quienes = con(id); if (!quienes.length) return null;
    const m = im(geo, mat, quienes.length * (porPar ? 2 : 1), modo !== 'mano');
    for (let k = 0; k < m.count; k++) m.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0));
    quienes.forEach((i, k) => { if (!ranura.has(i)) ranura.set(i, []); ranura.get(i).push([m, porPar ? k * 2 : k, modo]); });
    todas.push(m); return { m, quienes };
  };
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  const tinte = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.05 });
  const R = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  // frijol: cuerpo de un color, visor celeste ancho, mochila y piernas cortas (sin brazos)
  const fr = extra('frijol', mergeGeometries([
    new THREE.CapsuleGeometry(0.34, 0.5, 4, seg + 2).translate(0, 0.95, 0),
    new THREE.BoxGeometry(0.4, 0.5, 0.2).translate(0, 0.92, -0.34),
  ]), tinte);
  if (fr) {
    extra('frijol', new THREE.CapsuleGeometry(0.11, 0.3, 3, seg).applyMatrix4(R(0, 1.18, 0.28, 0, 0, Math.PI / 2, 1, 1, 0.6)),
      new THREE.MeshStandardMaterial({ color: '#9FDCF5', metalness: 0.6, roughness: 0.12, emissive: '#1d4a5c', emissiveIntensity: 0.35 }));
    const frP = extra('frijol', new THREE.CapsuleGeometry(0.13, 0.22, 3, seg).translate(0, -0.2, 0), tinte, 'pierna', true);
    fr.quienes.forEach((i, k) => { c.set(skins[i].color || '#C51111'); fr.m.setColorAt(k, c); frP.m.setColorAt(k * 2, c); frP.m.setColorAt(k * 2 + 1, c); });
    fr.m.instanceColor.needsUpdate = true; frP.m.instanceColor.needsUpdate = true;
  }
  // marciano: cabeza verde sobre el casco, ojos negros almendrados y dos antenas
  const ojo = (x) => pintar(new THREE.SphereGeometry(0.06, 10, 8), '#111114', R(x, 1.69, 0.19, 0, 0, x > 0 ? -0.5 : 0.5, 0.75, 1.35, 0.5));
  const antena = (x) => [
    pintar(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), '#5BCB3A', R(x, 1.96, 0, 0, 0, x > 0 ? -0.35 : 0.35)),
    pintar(new THREE.SphereGeometry(0.035, 8, 6), '#C8FF6A', T(x * 1.75, 2.06, 0)),
  ];
  extra('marciano', mergeGeometries([
    pintar(new THREE.SphereGeometry(0.215, seg + 4, seg + 2), '#6BD84A', R(0, 1.68, 0, 0, 0, 0, 1, 1.1, 1)),
    ojo(-0.08), ojo(0.08), ...antena(-0.06), ...antena(0.06),
  ]), vc);
  // brote (🌱) y corazón (💘) sobre la cabeza
  extra('brote', mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.012, 0.015, 0.16, 5), '#3F9C3A', T(0, 1.98, 0)),
    pintar(new THREE.SphereGeometry(0.06, 8, 6), '#5DBB4C', R(-0.06, 2.07, 0, 0, 0, 0.4, 1.5, 0.35, 0.8)),
    pintar(new THREE.SphereGeometry(0.06, 8, 6), '#8FD45A', R(0.06, 2.08, 0, 0, 0, -0.4, 1.5, 0.35, 0.8)),
  ]), vc);
  {
    const f = new THREE.Shape(); f.moveTo(0, -0.09); f.bezierCurveTo(-0.16, 0.02, -0.07, 0.13, 0, 0.05); f.bezierCurveTo(0.07, 0.13, 0.16, 0.02, 0, -0.09);
    extra('corazon', pintar(new THREE.ExtrudeGeometry(f, { depth: 0.04, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.02), '#FF3D6E', R(0.16, 2.12, 0, 0, 0, -0.25, 1.4, 1.4, 1.4)), vc);
  }
  // pelo en puntas (negro) sobre el casco
  {
    const puntas = [];
    for (let k = 0; k < 9; k++) {
      const a = -1.2 + k * 0.3;
      puntas.push(pintar(new THREE.ConeGeometry(0.065, 0.3, 5), '#16161A', R(Math.sin(a) * 0.13, 1.86 + Math.cos(a) * 0.02, -0.06, -0.45 - Math.abs(a) * 0.15, 0, -a * 0.95)));
    }
    puntas.push(pintar(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, 1.2), '#16161A', T(0, 1.68, -0.02)));
    extra('pelo-puntas', mergeGeometries(puntas), vc);
  }
  // casco de obra, bombonas de O₂ y llave en la mano derecha
  extra('casco', mergeGeometries([
    pintar(new THREE.SphereGeometry(0.215, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#FFC21A', T(0, 1.73, 0)),
    pintar(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 18), '#FFC21A', T(0, 1.74, 0.02)),
  ]), vc);
  extra('bombonas', mergeGeometries([-0.12, 0.12].flatMap((x) => [
    pintar(new THREE.CapsuleGeometry(0.09, 0.42, 3, 10), '#3D8BFF', T(x, 1.2, -0.46)),
    pintar(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6), '#C3C7CC', T(x, 1.53, -0.46)),
  ])), vc);
  extra('llave', mergeGeometries([
    pintar(new THREE.BoxGeometry(0.035, 0.32, 0.02), '#B9BEC5', T(0, -0.72, 0.06)),
    pintar(new THREE.TorusGeometry(0.045, 0.018, 5, 10, 4.6), '#B9BEC5', R(0, -0.9, 0.06, 0, 0, -0.7)),
  ]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.8, roughness: 0.3 }), 'mano');
  const esFrijol = (i) => skins[i]?.skin === 'frijol';
  const ocultaVisor = (i) => skins[i]?.skin === 'marciano' || skins[i]?.skin === 'pelo-puntas';

  const pintarAcento = (i, hex) => {
    c.set(hex); acento.setColorAt(i, c); guantes.setColorAt(i * 2, c); guantes.setColorAt(i * 2 + 1, c);
    acento.instanceColor.needsUpdate = true; guantes.instanceColor.needsUpdate = true;
  };

  const raiz = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
    p = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), cero = new THREE.Matrix4().makeScale(0, 0, 0);
  const HIP = [T(-0.13, 0.86, 0), T(0.13, 0.86, 0)], HOMBRO = [T(-0.32, 1.42, 0), T(0.32, 1.42, 0)];
  const L = new THREE.Matrix4();
  const limb = (dest, idx, base, rx, rz) => {
    e.set(rx, 0, rz); L.makeRotationFromEuler(e); M.multiplyMatrices(raiz, base).multiply(L); dest.setMatrixAt(idx, M);
  };
  const HIPF = [T(-0.15, 0.5, 0), T(0.15, 0.5, 0)];
  // modo: 'cuerpo' (pone lo que va en el cuerpo), 'pierna' (piernas del frijol), 'lejos' (oculta extremidades), null (oculta todo)
  const ponerExtras = (i, modo, pierna = 0) => {
    const r = ranura.get(i); if (!r) return;
    for (const [m, k, md] of r) {
      if (modo === null) { m.setMatrixAt(k, cero); if (md === 'pierna') m.setMatrixAt(k + 1, cero); }
      else if (md === 'cuerpo') { if (modo === 'cuerpo') m.setMatrixAt(k, raiz); }
      else if (md === 'pierna') {
        if (modo === 'pierna') { limb(m, k, HIPF[0], pierna, 0); limb(m, k + 1, HIPF[1], -pierna, 0); }
        else if (modo === 'lejos') { m.setMatrixAt(k, cero); m.setMatrixAt(k + 1, cero); }
      } else if (md === 'mano' && modo === 'lejos') m.setMatrixAt(k, cero);
    }
  };

  // a: { x, y, z, yaw, visible, paso, andar, trabajo, saludo, cargando }, t: segundos, dist: a la cámara
  function poner(i, a, t, dist) {
    if (!a.visible) {
      for (const m of [cuerpo, visor, acento, cajas]) m.setMatrixAt(i, cero);
      for (const m of [piernas, brazos, guantes]) { m.setMatrixAt(i * 2, cero); m.setMatrixAt(i * 2 + 1, cero); }
      ponerExtras(i, null);
      return;
    }
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.yaw);
    p.set(a.x, a.y, a.z); raiz.compose(p, q, uno);
    cajas.setMatrixAt(i, a.cargando ? raiz : cero);
    ponerExtras(i, 'cuerpo');
    const s = Math.sin(a.paso * Math.PI * 2) * 0.55 * a.andar;
    if (esFrijol(i)) { // el frijol no lleva traje: su cuerpo de color y piernas cortas
      for (const m of [cuerpo, visor, acento]) m.setMatrixAt(i, cero);
      for (const m of [piernas, brazos, guantes]) { m.setMatrixAt(i * 2, cero); m.setMatrixAt(i * 2 + 1, cero); }
      ponerExtras(i, dist > LEJOS ? 'lejos' : 'pierna', s);
      return;
    }
    cuerpo.setMatrixAt(i, raiz); visor.setMatrixAt(i, ocultaVisor(i) ? cero : raiz); acento.setMatrixAt(i, raiz);
    if (dist > LEJOS) {
      piernas.setMatrixAt(i * 2, cero); piernas.setMatrixAt(i * 2 + 1, cero);
      for (const m of [brazos, guantes]) { m.setMatrixAt(i * 2, cero); m.setMatrixAt(i * 2 + 1, cero); }
      ponerExtras(i, 'lejos');
      return;
    }
    limb(piernas, i * 2, HIP[0], s, 0); limb(piernas, i * 2 + 1, HIP[1], -s, 0);
    let ix = -s * 0.8, iz = -0.12, dx = s * 0.8 * (1 - a.saludo), dz = 0.12 + a.saludo * (2.45 + Math.sin(t * 9) * 0.35);
    if (a.cargando) { ix = dx = -1.05; iz = 0.18; dz = -0.18; }
    else if (a.trabajo > 0) {
      const g = Math.sin(t * 7 + i) * 0.45;
      dx = -1.1 + g; ix = ix * (1 - a.trabajo) + (-0.7 - g * 0.4) * a.trabajo; dz = 0.12; iz = -0.12;
    }
    for (const m of [brazos, guantes]) { limb(m, i * 2, HOMBRO[0], ix, iz); limb(m, i * 2 + 1, HOMBRO[1], dx, dz); }
    const r = ranura.get(i);
    if (r) for (const [m, k, md] of r) if (md === 'mano') limb(m, k, HOMBRO[1], dx, dz);
  }

  function listo() { for (const m of todas) m.instanceMatrix.needsUpdate = true; }

  return { mallas: todas, cuerpo, poner, listo, pintarAcento };
}
