// Astronautas dibujados con InstancedMesh: 7 draw calls tengan 6 o 600 astronautas.
// Mismo diseño que el astronauta del video (1,8 m, traje blanco, visor dorado, cinturón/guantes/parche de color).
// LOD: lejos de la cámara las piernas y brazos se ocultan y la pose se actualiza menos seguido.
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

export function crearMultitud(escena, n, { movil = false } = {}) {
  const seg = movil ? 6 : 10;
  const cuerpoGeo = mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.24, 0.42, 3, seg), PAL.blanco, T(0, 1.17, 0)),
    pintar(new THREE.BoxGeometry(0.44, 0.58, 0.24), '#D9D6CF', T(0, 1.2, -0.26)),
    pintar(new THREE.SphereGeometry(0.2, seg + 4, seg), PAL.blanco, T(0, 1.66, 0)),
  ]);
  const visorGeo = new THREE.SphereGeometry(0.185, seg + 4, seg, 0.7, 1.75, 0.75, 1.15); visorGeo.translate(0, 1.66, 0.03);
  const acentoGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.255, 0.255, 0.08, seg + 4).translate(0, 0.98, 0),
    new THREE.BoxGeometry(0.14, 0.1, 0.02).translate(0.1, 1.32, 0.24),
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
    m.castShadow = sombra; m.receiveShadow = false; escena.add(m); return m;
  };
  const cuerpo = im(cuerpoGeo, blanco, n, true), visor = im(visorGeo, visorMat, n, false), acento = im(acentoGeo, color, n, false);
  const piernas = im(piernaGeo, blanco, n * 2, true), brazos = im(brazoGeo, plano, n * 2, false), guantes = im(guanteGeo, color, n * 2, false);
  const cajas = im(cajaGeo, blanco, n, true);
  const todas = [cuerpo, visor, acento, piernas, brazos, guantes, cajas];

  const c = new THREE.Color();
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

  // a: { x, y, z, yaw, visible, paso, andar, trabajo, saludo, cargando }, t: segundos, dist: a la cámara
  function poner(i, a, t, dist) {
    if (!a.visible) {
      for (const m of [cuerpo, visor, acento, cajas]) m.setMatrixAt(i, cero);
      for (const m of [piernas, brazos, guantes]) { m.setMatrixAt(i * 2, cero); m.setMatrixAt(i * 2 + 1, cero); }
      return;
    }
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.yaw);
    p.set(a.x, a.y, a.z); raiz.compose(p, q, uno);
    cuerpo.setMatrixAt(i, raiz); visor.setMatrixAt(i, raiz); acento.setMatrixAt(i, raiz);
    cajas.setMatrixAt(i, a.cargando ? raiz : cero);
    if (dist > LEJOS) {
      piernas.setMatrixAt(i * 2, cero); piernas.setMatrixAt(i * 2 + 1, cero);
      for (const m of [brazos, guantes]) { m.setMatrixAt(i * 2, cero); m.setMatrixAt(i * 2 + 1, cero); }
      return;
    }
    const s = Math.sin(a.paso * Math.PI * 2) * 0.55 * a.andar;
    limb(piernas, i * 2, HIP[0], s, 0); limb(piernas, i * 2 + 1, HIP[1], -s, 0);
    let ix = -s * 0.8, iz = -0.12, dx = s * 0.8 * (1 - a.saludo), dz = 0.12 + a.saludo * (2.45 + Math.sin(t * 9) * 0.35);
    if (a.cargando) { ix = dx = -1.05; iz = 0.18; dz = -0.18; }
    else if (a.trabajo > 0) {
      const g = Math.sin(t * 7 + i) * 0.45;
      dx = -1.1 + g; ix = ix * (1 - a.trabajo) + (-0.7 - g * 0.4) * a.trabajo; dz = 0.12; iz = -0.12;
    }
    for (const m of [brazos, guantes]) { limb(m, i * 2, HOMBRO[0], ix, iz); limb(m, i * 2 + 1, HOMBRO[1], dx, dz); }
  }

  function listo() { for (const m of todas) m.instanceMatrix.needsUpdate = true; }

  return { mallas: todas, cuerpo, poner, listo, pintarAcento };
}
