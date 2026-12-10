// Astronautas dibujados con InstancedMesh: 7 draw calls tengan 6 o 600 astronautas.
// Mismo diseño que el astronauta del video (1,8 m, traje blanco, visor dorado, cinturón/guantes/parche de color).
// LOD: lejos de la cámara cada astronauta es una figura simple; solo se dibujan los que están en cámara.
// Skins (skins.json): `skins[i] = { skin, color, accesorios }`. Cada skin o accesorio es otra InstancedMesh con
// tantas instancias como astronautas la llevan, así que sumar skins no sube el costo por astronauta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAL } from './mundo.js';
import { registrarSkinsDia5, CUERPO_DIA5, SIN_VISOR_DIA5, trajesDia5 } from './skins-dia5.js';
import { registrarSkinsDia6, CUERPO_DIA6, SIN_VISOR_DIA6, trajesDia6, trajesIndividualesDia6 } from './skins-dia6.js';

function pintar(geo, col, m) {
  geo.applyMatrix4(m ?? new THREE.Matrix4());
  const c = new THREE.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// sombras: false = la multitud no proyecta sombra (el pase de sombras vuelve a dibujar cada instancia: es lo más caro).
export function crearMultitud(escena, n, { movil = false, skins = [], sombras = true, seg: segPedido, renderer = null } = {}) {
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
    fr.m.userData.col = new Map(); frP.m.userData.col = fr.m.userData.col;
    fr.quienes.forEach((i) => fr.m.userData.col.set(i, new THREE.Color(skins[i].color || '#C51111')));
    fr.m.setColorAt(0, c.set('#ffffff')); frP.m.setColorAt(0, c);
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

  // ---------- skins y accesorios nuevos ----------
  const pieza = (id, fn, mat = vc, modo = 'cuerpo', porPar = false) => (con(id).length ? extra(id, fn(), mat, modo, porPar) : null);
  // vegeta: pelo negro alto en llama hacia arriba y atrás + entradas en la frente
  pieza('vegeta', () => {
    const p = [
      pintar(new THREE.SphereGeometry(0.212, seg + 2, 8, 0, Math.PI * 2, 0, 1.65), '#141418', T(0, 1.67, -0.02)),
      pintar(new THREE.ConeGeometry(0.055, 0.14, 4), '#141418', R(0, 1.79, 0.175, Math.PI - 0.25, 0, 0)),
      pintar(new THREE.BoxGeometry(0.055, 0.15, 0.09), '#141418', R(-0.17, 1.74, 0.09, 0, 0.25, 0.12)),
      pintar(new THREE.BoxGeometry(0.055, 0.15, 0.09), '#141418', R(0.17, 1.74, 0.09, 0, -0.25, -0.12)),
      pintar(new THREE.ConeGeometry(0.155, 0.56, 7), '#141418', R(0, 2.06, -0.05, -0.22, 0, 0)),
    ];
    for (let k = 0; k < 8; k++) {
      const a = -1.05 + k * 0.3;
      p.push(pintar(new THREE.ConeGeometry(0.08, 0.44 - Math.abs(a) * 0.08, 5), '#141418',
        R(Math.sin(a) * 0.12, 1.98 - Math.abs(a) * 0.04, -0.06 - Math.cos(a) * 0.05, -0.32 - Math.abs(a) * 0.12, 0, -a * 0.42)));
    }
    return mergeGeometries(p);
  });
  // gojo: venda negra sobre los ojos + pelo blanco en puntas suaves hacia arriba
  pieza('gojo', () => {
    const p = [
      pintar(new THREE.CylinderGeometry(0.234, 0.216, 0.135, seg + 4), '#141418', T(0, 1.7, 0.005)),
      pintar(new THREE.SphereGeometry(0.222, seg + 2, 7, 0, Math.PI * 2, 0, 1.35), '#EEF2F8', T(0, 1.73, -0.01)),
    ];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2, r = k % 2 ? 0.11 : 0.06;
      p.push(pintar(new THREE.ConeGeometry(0.072, 0.28 - r * 0.3, 6), k % 2 ? '#F6F8FC' : '#E3E8F2',
        R(Math.sin(a) * r, 1.94, Math.cos(a) * r - 0.01, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35)));
    }
    return mergeGeometries(p);
  });
  // aracnido: máscara roja con ojos blancos almendrados, telaraña fina y costados azules (traje teñido en TRAJE)
  pieza('aracnido', () => {
    const p = [
      pintar(new THREE.SphereGeometry(0.207, seg + 4, seg), '#D62828', T(0, 1.66, 0)),
      pintar(new THREE.CylinderGeometry(0.252, 0.252, 0.14, seg + 4), '#1D4ED8', T(0, 0.96, 0)),
      ...[-1, 1].flatMap((s) => [
        pintar(new THREE.SphereGeometry(0.068, 8, 6), '#141418', R(s * 0.078, 1.68, 0.172, 0, s * 0.35, -s * 0.48, 0.82, 1.28, 0.35)),
        pintar(new THREE.SphereGeometry(0.056, 8, 6), '#F8FAFC', R(s * 0.079, 1.682, 0.182, 0, s * 0.35, -s * 0.48, 0.76, 1.2, 0.35)),
        pintar(new THREE.CapsuleGeometry(0.11, 0.36, 3, 6), '#1D4ED8', R(s * 0.165, 1.16, 0, 0, 0, 0, 0.85, 1, 1.45)),
      ]),
      pintar(new THREE.TorusGeometry(0.209, 0.0045, 4, seg + 4), '#18181C', R(0, 1.66, 0, 0, Math.PI / 2, 0)),
      pintar(new THREE.TorusGeometry(0.209, 0.0045, 4, seg + 4), '#18181C', R(0, 1.66, 0, 0, Math.PI / 2 + 0.55, 0)),
      pintar(new THREE.TorusGeometry(0.209, 0.0045, 4, seg + 4), '#18181C', R(0, 1.66, 0, 0, Math.PI / 2 - 0.55, 0)),
      pintar(new THREE.TorusGeometry(0.194, 0.0045, 4, seg + 4), '#18181C', R(0, 1.75, 0, Math.PI / 2, 0, 0)),
    ];
    return mergeGeometries(p);
  });
  // murcielago: máscara negra con orejas puntiagudas, capa larga hasta las rodillas y cinturón amarillo
  pieza('murcielago', () => mergeGeometries([
    pintar(new THREE.SphereGeometry(0.208, seg + 4, seg), '#14161B', T(0, 1.66, 0)),
    pintar(new THREE.SphereGeometry(0.12, 8, 6), '#E5B89B', R(0, 1.56, 0.14, 0, 0, 0, 0.95, 0.65, 0.6)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.055, 0.018, 0.025), '#F8FAFC', R(s * 0.068, 1.685, 0.198, 0, 0, -s * 0.18)),
      pintar(new THREE.ConeGeometry(0.042, 0.24, 5), '#14161B', R(s * 0.115, 1.91, 0.01, 0, 0, -s * 0.08)),
      pintar(new THREE.BoxGeometry(0.18, 1.04, 0.035), '#121419', R(s * 0.32, 0.93, -0.4, 0.09, s * 0.42, 0)),
    ]),
    pintar(new THREE.BoxGeometry(0.56, 0.12, 0.32), '#121419', T(0, 1.48, -0.26)),
    pintar(new THREE.BoxGeometry(0.58, 1.08, 0.04), '#121419', R(0, 0.94, -0.44, 0.09, 0, 0)),
    pintar(new THREE.CylinderGeometry(0.256, 0.256, 0.075, seg + 4), '#F5C518', T(0, 0.98, 0)),
    ...[-0.18, -0.07, 0.07, 0.18].map((x) => pintar(new THREE.BoxGeometry(0.06, 0.085, 0.05), '#D9A40E', T(x, 0.98, 0.235))),
  ]));
  // minion: cápsula amarilla con overol azul, goggle plateado con ojo, pelitos negros y piernas cortas
  if (pieza('minion', () => mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.32, 0.56, 4, seg + 2), '#FFD829', T(0, 0.98, 0)),
    pintar(new THREE.CylinderGeometry(0.328, 0.328, 0.24, seg + 2), '#2463B8', T(0, 0.72, 0)),
    pintar(new THREE.SphereGeometry(0.328, seg + 2, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#2463B8', T(0, 0.62, 0)),
    pintar(new THREE.BoxGeometry(0.34, 0.26, 0.06), '#2463B8', T(0, 0.94, 0.305)),
    pintar(new THREE.BoxGeometry(0.34, 0.24, 0.06), '#2463B8', T(0, 0.94, -0.305)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.055, 0.2, 0.05), '#2463B8', R(s * 0.29, 0.94, 0.14, 0, s * 0.4, 0)),
      pintar(new THREE.BoxGeometry(0.055, 0.2, 0.05), '#2463B8', R(s * 0.29, 0.94, -0.14, 0, -s * 0.4, 0)),
      pintar(new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), '#FFD829', R(s * 0.36, 0.86, 0.02, 0, 0, s * 0.22)),
      pintar(new THREE.SphereGeometry(0.06, 6, 6), '#18181C', T(s * 0.4, 0.7, 0.04)),
    ]),
    pintar(new THREE.CylinderGeometry(0.33, 0.33, 0.075, seg + 2), '#1A1A1E', T(0, 1.24, 0)),
    pintar(new THREE.TorusGeometry(0.135, 0.032, 6, seg + 4), '#B8C0CC', T(0, 1.24, 0.32)),
    pintar(new THREE.SphereGeometry(0.125, 10, 8), '#F8FAFC', R(0, 1.24, 0.3, 0, 0, 0, 1, 1, 0.55)),
    pintar(new THREE.SphereGeometry(0.055, 8, 6), '#6B3F1D', R(0, 1.24, 0.36, 0, 0, 0, 1, 1, 0.4)),
    pintar(new THREE.SphereGeometry(0.028, 6, 6), '#111114', R(0, 1.24, 0.376, 0, 0, 0, 1, 1, 0.4)),
    pintar(new THREE.BoxGeometry(0.11, 0.02, 0.03), '#1A1A1E', T(0, 1.07, 0.32)),
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((a) => pintar(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 4), '#141418', R(a * 0.12, 1.64, 0, 0, 0, -a))),
  ]))) {
    extra('minion', mergeGeometries([
      pintar(new THREE.CapsuleGeometry(0.095, 0.22, 3, seg), '#2463B8', T(0, -0.22, 0)),
      pintar(new THREE.BoxGeometry(0.16, 0.11, 0.24), '#1A1A1E', T(0, -0.44, 0.04)),
    ]), vc, 'pierna', true);
  }
  // dino: capucha con hocico y dientes, cola gruesa y cresta de púas (traje verde en TRAJE)
  pieza('dino', () => mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.19, 0.34, 3, seg), '#B6E86B', R(0, 1.15, 0.16, 0, 0, 0, 1, 1, 0.55)),
    pintar(new THREE.SphereGeometry(0.22, seg + 4, seg), '#3FA846', T(0, 1.67, -0.01)),
    pintar(new THREE.BoxGeometry(0.24, 0.13, 0.24), '#3FA846', T(0, 1.71, 0.25)),
    pintar(new THREE.SphereGeometry(0.11, 8, 6), '#3FA846', R(0, 1.71, 0.36, 0, 0, 0, 1.05, 0.6, 0.65)),
    pintar(new THREE.BoxGeometry(0.21, 0.05, 0.18), '#3FA846', T(0, 1.56, 0.22)),
    pintar(new THREE.BoxGeometry(0.19, 0.08, 0.14), '#2A1518', T(0, 1.61, 0.22)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.018, 6, 4), '#1A3A1C', T(s * 0.055, 1.74, 0.4)),
      pintar(new THREE.SphereGeometry(0.042, 8, 6), '#FFF3B0', T(s * 0.11, 1.8, 0.18)),
      pintar(new THREE.SphereGeometry(0.022, 6, 4), '#141418', T(s * 0.12, 1.8, 0.215)),
    ]),
    ...[-0.09, -0.045, 0, 0.045, 0.09].map((x) => pintar(new THREE.ConeGeometry(0.022, 0.055, 4), '#F8FAFC', R(x, 1.62, 0.36 - Math.abs(x) * 0.35, Math.PI, 0, 0))),
    pintar(new THREE.CylinderGeometry(0.11, 0.16, 0.36, seg), '#3FA846', R(0, 0.8, -0.34, -1.75, 0, 0)),
    pintar(new THREE.ConeGeometry(0.11, 0.42, seg), '#3FA846', R(0, 0.78, -0.71, -1.42, 0, 0)),
    ...[
      [1.91, -0.02, -0.15], [1.85, -0.16, -0.65], [1.44, -0.41, -1.57], [1.26, -0.41, -1.57],
      [1.08, -0.41, -1.57], [0.91, -0.38, -0.4], [0.86, -0.56, -0.2], [0.86, -0.74, -0.1],
    ].map(([y, z, rx]) => pintar(new THREE.ConeGeometry(0.038, 0.11, 4), '#9BE048', R(0, y, z, rx, 0, 0))),
  ]));
  // chaleco rojo de tienda con franja amarilla
  pieza('chaleco', () => mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.264, 0.268, 0.44, seg + 4), '#D92323', T(0, 1.2, 0)),
    pintar(new THREE.CylinderGeometry(0.273, 0.273, 0.08, seg + 4), '#F5C518', T(0, 1.18, 0)),
    pintar(new THREE.BoxGeometry(0.025, 0.44, 0.02), '#8F1414', T(0, 1.2, 0.268)),
    pintar(new THREE.BoxGeometry(0.08, 0.06, 0.28), '#D92323', T(-0.16, 1.43, 0)),
    pintar(new THREE.BoxGeometry(0.08, 0.06, 0.28), '#D92323', T(0.16, 1.43, 0)),
  ]));
  // capa azul corta en la espalda
  pieza('capa-azul', () => mergeGeometries([
    pintar(new THREE.BoxGeometry(0.5, 0.08, 0.28), '#1E60D5', T(0, 1.5, -0.26)),
    pintar(new THREE.BoxGeometry(0.52, 0.66, 0.035), '#1E60D5', R(0, 1.17, -0.43, 0.11, 0, 0)),
  ]));
  // camisetas de fútbol con números 7 segmentos (pecho y espalda sobre la mochila)
  const SEG7 = { '0': 'abcdef', '1': 'bc', '7': 'abc', '9': 'abcdfg' };
  const digito = (d, cx, cy, z, col, w, h, dir = 1, dep = 0.022) => {
    const t = Math.min(w, h) * 0.22, hh = h * 0.5, hw = w * 0.5, qh = h * 0.25;
    const def = {
      a: [cx, cy + hh, w + t * 0.5, t], b: [cx + dir * hw, cy + qh, t, hh], c: [cx + dir * hw, cy - qh, t, hh],
      d: [cx, cy - hh, w + t * 0.5, t], e: [cx - dir * hw, cy - qh, t, hh], f: [cx - dir * hw, cy + qh, t, hh],
      g: [cx, cy, w, t],
    };
    return [...SEG7[d]].map((k) => { const [x, y, bw, bh] = def[k]; return pintar(new THREE.BoxGeometry(bw, bh, dep), col, T(x, y, z)); });
  };
  pieza('camiseta-7', () => mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.266, 0.268, 0.45, seg + 4), '#F5F6F8', T(0, 1.2, 0)),
    pintar(new THREE.TorusGeometry(0.18, 0.022, 5, seg + 4), '#D62828', R(0, 1.43, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.BoxGeometry(0.47, 0.47, 0.02), '#F5F6F8', T(0, 1.2, -0.398)),
    ...digito('7', 0, 1.21, 0.272, '#D62828', 0.09, 0.16, 1, 0.024),
    ...digito('7', 0, 1.21, -0.414, '#D62828', 0.13, 0.24, -1, 0.014),
  ]));
  pieza('camiseta-10', () => mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.265, 0.267, 0.45, seg + 4), '#F5F6F8', T(0, 1.2, 0)),
    ...[-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((a) => pintar(new THREE.BoxGeometry(0.058, 0.448, 0.014), '#5BB8F5', R(Math.sin(a) * 0.264, 1.2, Math.cos(a) * 0.264, 0, a, 0))),
    pintar(new THREE.TorusGeometry(0.18, 0.022, 5, seg + 4), '#1A1A1E', R(0, 1.43, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.BoxGeometry(0.47, 0.47, 0.02), '#F5F6F8', T(0, 1.2, -0.398)),
    ...[-0.16, 0, 0.16].map((x) => pintar(new THREE.BoxGeometry(0.075, 0.468, 0.006), '#5BB8F5', T(x, 1.2, -0.409))),
    ...digito('1', -0.08, 1.21, 0.274, '#141418', 0.05, 0.15, 1, 0.026),
    ...digito('0', 0.035, 1.21, 0.274, '#141418', 0.08, 0.15, 1, 0.026),
    ...digito('1', 0.095, 1.21, -0.416, '#141418', 0.06, 0.22, -1, 0.014),
    ...digito('0', -0.045, 1.21, -0.416, '#141418', 0.11, 0.22, -1, 0.014),
  ]));
  // balón blanco y negro en la mano
  pieza('balon', () => {
    const cx = 0.04, cy = -0.72, cz = 0.08, d = 0.129;
    return mergeGeometries([
      pintar(new THREE.SphereGeometry(0.135, seg + 2, seg), '#F5F6F8', T(cx, cy, cz)),
      pintar(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 5), '#18181C', T(cx, cy + d, cz)),
      pintar(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 5), '#18181C', T(cx, cy - d, cz)),
      pintar(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 5), '#18181C', R(cx, cy, cz + d, Math.PI / 2, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 5), '#18181C', R(cx, cy, cz - d, Math.PI / 2, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 5), '#18181C', R(cx + d, cy, cz, 0, 0, Math.PI / 2)),
      pintar(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 5), '#18181C', R(cx - d, cy, cz, 0, 0, Math.PI / 2)),
    ]);
  }, vc, 'mano');
  // sombrero de paja con cinta roja y sombrero de panqueques con miel y mantequilla
  pieza('sombrero-paja', () => mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.4, 0.43, 0.025, seg + 8), '#F0C946', T(0, 1.77, 0)),
    pintar(new THREE.CylinderGeometry(0.17, 0.215, 0.16, seg + 6), '#E8BE38', T(0, 1.86, 0)),
    pintar(new THREE.SphereGeometry(0.17, seg + 6, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#F0C946', R(0, 1.94, 0, 0, 0, 0, 1, 0.45, 1)),
    pintar(new THREE.CylinderGeometry(0.212, 0.222, 0.055, seg + 6), '#D62828', T(0, 1.805, 0)),
  ]));
  pieza('sombrero-panqueques', () => mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.19, 0.195, 0.032, seg + 4), '#D89642', T(0, 1.845, 0)),
    pintar(new THREE.CylinderGeometry(0.185, 0.185, 0.032, seg + 4), '#E2A54E', T(0.008, 1.88, -0.006)),
    pintar(new THREE.CylinderGeometry(0.18, 0.18, 0.032, seg + 4), '#D89642', T(-0.007, 1.915, 0.005)),
    pintar(new THREE.CylinderGeometry(0.175, 0.175, 0.032, seg + 4), '#E6AC56', T(0.004, 1.95, 0)),
    pintar(new THREE.CylinderGeometry(0.135, 0.145, 0.014, seg + 2), '#B55B12', T(0, 1.97, 0)),
    pintar(new THREE.CapsuleGeometry(0.018, 0.09, 3, 5), '#A34E0E', T(0.175, 1.9, 0.04)),
    pintar(new THREE.CapsuleGeometry(0.018, 0.09, 3, 5), '#A34E0E', T(-0.14, 1.89, 0.11)),
    pintar(new THREE.CapsuleGeometry(0.018, 0.08, 3, 5), '#A34E0E', T(0.04, 1.91, -0.175)),
    pintar(new THREE.BoxGeometry(0.08, 0.036, 0.08), '#FFF199', R(0.01, 1.992, -0.005, 0, 0.35, 0)),
  ]));
  // mascotas (caminan a la derecha del dueño con modo 'mascota')
  const patas4 = (lx, lz, h, rTop, rBot, col) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) =>
    pintar(new THREE.CylinderGeometry(rTop, rBot, h, 6), col, T(sx * lx, h * 0.5, sz * lz))));
  pieza('perro', () => mergeGeometries([
    ...patas4(0.085, 0.14, 0.22, 0.036, 0.03, '#8D5524'),
    pintar(new THREE.CapsuleGeometry(0.11, 0.24, 3, 7), '#8D5524', R(0, 0.27, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.115, 8, 6), '#8D5524', T(0, 0.42, 0.22)),
    pintar(new THREE.BoxGeometry(0.09, 0.075, 0.11), '#C68E53', T(0, 0.39, 0.32)),
    pintar(new THREE.SphereGeometry(0.024, 6, 4), '#1A1614', T(0, 0.41, 0.38)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.035, 0.12, 0.07), '#693C16', R(s * 0.115, 0.4, 0.2, 0, 0, s * 0.22)),
      pintar(new THREE.SphereGeometry(0.018, 6, 4), '#141418', T(s * 0.048, 0.45, 0.315)),
    ]),
    pintar(new THREE.CapsuleGeometry(0.025, 0.14, 3, 5), '#8D5524', R(0, 0.38, -0.24, -0.55, 0, 0)),
    pintar(new THREE.TorusGeometry(0.095, 0.018, 5, 8), '#D62828', R(0, 0.35, 0.16, 1.1, 0, 0)),
  ]), vc, 'mascota');
  pieza('caniche', () => mergeGeometries([
    ...patas4(0.075, 0.13, 0.24, 0.024, 0.022, '#F6F4EF'),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => pintar(new THREE.SphereGeometry(0.046, 7, 5), '#F6F4EF', T(sx * 0.075, 0.06, sz * 0.13)))),
    pintar(new THREE.SphereGeometry(0.125, 8, 6), '#F6F4EF', T(0, 0.3, 0.08)),
    pintar(new THREE.CapsuleGeometry(0.085, 0.16, 3, 7), '#F6F4EF', R(0, 0.27, -0.05, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.095, 8, 6), '#F6F4EF', T(0, 0.44, 0.2)),
    pintar(new THREE.SphereGeometry(0.095, 8, 6), '#FFFFFF', T(0, 0.52, 0.19)),
    pintar(new THREE.BoxGeometry(0.065, 0.055, 0.1), '#F6F4EF', T(0, 0.42, 0.29)),
    pintar(new THREE.SphereGeometry(0.02, 6, 4), '#18181C', T(0, 0.435, 0.345)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.06, 7, 5), '#FFFFFF', R(s * 0.105, 0.43, 0.18, 0, 0, 0, 0.7, 1.3, 0.85)),
      pintar(new THREE.SphereGeometry(0.016, 6, 4), '#141418', T(s * 0.042, 0.46, 0.28)),
    ]),
    pintar(new THREE.CylinderGeometry(0.015, 0.018, 0.13, 5), '#F6F4EF', R(0, 0.36, -0.22, -0.45, 0, 0)),
    pintar(new THREE.SphereGeometry(0.052, 7, 5), '#FFFFFF', T(0, 0.43, -0.26)),
    pintar(new THREE.TorusGeometry(0.085, 0.016, 5, 8), '#F472B6', R(0, 0.36, 0.15, 1.1, 0, 0)),
  ]), vc, 'mascota');
  pieza('perro-robot', () => mergeGeometries([
    ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [
      pintar(new THREE.BoxGeometry(0.055, 0.22, 0.06), '#9AA4B2', T(sx * 0.09, 0.11, sz * 0.14)),
      pintar(new THREE.BoxGeometry(0.065, 0.04, 0.07), '#4A525E', T(sx * 0.09, 0.12, sz * 0.14)),
    ])),
    pintar(new THREE.BoxGeometry(0.2, 0.18, 0.38), '#9AA4B2', T(0, 0.28, 0)),
    pintar(new THREE.BoxGeometry(0.14, 0.025, 0.26), '#4A525E', T(0, 0.38, -0.02)),
    pintar(new THREE.BoxGeometry(0.17, 0.15, 0.18), '#AAB4C2', T(0, 0.42, 0.23)),
    pintar(new THREE.BoxGeometry(0.15, 0.065, 0.02), '#141820', T(0, 0.435, 0.322)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.042, 0.032, 0.015), '#5CF8FF', T(s * 0.038, 0.435, 0.334)),
      pintar(new THREE.BoxGeometry(0.03, 0.09, 0.04), '#647080', T(s * 0.08, 0.52, 0.21)),
    ]),
    pintar(new THREE.CylinderGeometry(0.012, 0.016, 0.14, 5), '#647080', R(0, 0.4, -0.22, -0.45, 0, 0)),
    pintar(new THREE.SphereGeometry(0.026, 6, 4), '#5CF8FF', T(0, 0.47, -0.26)),
  ]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.72, roughness: 0.25 }), 'mascota');
  pieza('snoopy', () => mergeGeometries([
    ...patas4(0.08, 0.13, 0.2, 0.034, 0.034, '#F8F8F8'),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => pintar(new THREE.SphereGeometry(0.04, 6, 4), '#F8F8F8', R(sx * 0.08, 0.02, sz * 0.13 + 0.02, 0, 0, 0, 1, 0.6, 1.3)))),
    pintar(new THREE.CapsuleGeometry(0.105, 0.22, 3, 7), '#F8F8F8', R(0, 0.26, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.065, 7, 5), '#151518', R(0, 0.355, -0.04, 0, 0, 0, 1.1, 0.35, 1.3)),
    pintar(new THREE.SphereGeometry(0.11, 8, 6), '#F8F8F8', T(0, 0.41, 0.19)),
    pintar(new THREE.CapsuleGeometry(0.075, 0.13, 3, 7), '#F8F8F8', R(0, 0.39, 0.31, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.034, 7, 5), '#151518', T(0, 0.41, 0.44)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.CapsuleGeometry(0.045, 0.14, 3, 6), '#151518', R(s * 0.115, 0.34, 0.17, 0, 0, s * 0.12, 0.65, 1, 1.15)),
      pintar(new THREE.SphereGeometry(0.015, 6, 4), '#151518', T(s * 0.048, 0.44, 0.285)),
    ]),
    pintar(new THREE.CapsuleGeometry(0.02, 0.1, 3, 5), '#F8F8F8', R(0, 0.35, -0.22, -0.5, 0, 0)),
    pintar(new THREE.TorusGeometry(0.09, 0.016, 5, 8), '#D62828', R(0, 0.34, 0.15, 1.1, 0, 0)),
  ]), vc, 'mascota');
  pieza('gato', () => mergeGeometries([
    ...patas4(0.068, 0.13, 0.19, 0.026, 0.022, '#E87D24'),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => pintar(new THREE.SphereGeometry(0.026, 6, 4), '#FAD7A0', T(sx * 0.068, 0.02, sz * 0.13 + 0.01)))),
    pintar(new THREE.CapsuleGeometry(0.09, 0.24, 3, 7), '#E87D24', R(0, 0.23, 0, Math.PI / 2, 0, 0)),
    ...[-0.08, 0, 0.08].map((z) => pintar(new THREE.CylinderGeometry(0.093, 0.093, 0.028, 8), '#B85312', R(0, 0.23, z, Math.PI / 2, 0, 0))),
    pintar(new THREE.SphereGeometry(0.1, 8, 6), '#E87D24', T(0, 0.37, 0.19)),
    pintar(new THREE.SphereGeometry(0.045, 6, 5), '#FAD7A0', R(0, 0.345, 0.275, 0, 0, 0, 1.1, 0.75, 0.8)),
    pintar(new THREE.SphereGeometry(0.016, 6, 4), '#F48FB1', T(0, 0.355, 0.305)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.ConeGeometry(0.04, 0.09, 4), '#E87D24', R(s * 0.062, 0.47, 0.18, 0, 0, -s * 0.18)),
      pintar(new THREE.SphereGeometry(0.017, 6, 4), '#4ADE80', T(s * 0.042, 0.385, 0.275)),
    ]),
    pintar(new THREE.CapsuleGeometry(0.022, 0.22, 3, 5), '#E87D24', R(0, 0.37, -0.22, -0.3, 0, 0)),
    pintar(new THREE.CapsuleGeometry(0.02, 0.09, 3, 5), '#E87D24', R(0, 0.49, -0.22, 0.5, 0, 0)),
  ]), vc, 'mascota');
  pieza('huron', () => mergeGeometries([
    ...patas4(0.065, 0.16, 0.11, 0.026, 0.022, '#3B281E'),
    pintar(new THREE.CapsuleGeometry(0.078, 0.38, 3, 7), '#EDE0C4', R(0, 0.155, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.078, 8, 6), '#EDE0C4', R(0, 0.23, 0.29, 0, 0, 0, 0.95, 0.85, 1.2)),
    pintar(new THREE.BoxGeometry(0.145, 0.052, 0.055), '#3B281E', T(0, 0.24, 0.345)),
    pintar(new THREE.SphereGeometry(0.018, 6, 4), '#1C1410', T(0, 0.22, 0.395)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.028, 6, 4), '#EDE0C4', T(s * 0.062, 0.29, 0.27)),
      pintar(new THREE.SphereGeometry(0.014, 6, 4), '#141418', T(s * 0.038, 0.242, 0.375)),
    ]),
    pintar(new THREE.CapsuleGeometry(0.034, 0.22, 3, 5), '#3B281E', R(0, 0.14, -0.34, Math.PI / 2 - 0.15, 0, 0)),
  ]), vc, 'mascota');
  pieza('pollo', () => mergeGeometries([
    pintar(new THREE.SphereGeometry(0.135, 9, 7), '#FFD426', R(0, 0.22, -0.02, 0, 0, 0, 0.92, 0.95, 1.18)),
    pintar(new THREE.SphereGeometry(0.095, 8, 6), '#FFD426', T(0, 0.35, 0.1)),
    pintar(new THREE.ConeGeometry(0.038, 0.095, 5), '#F97316', R(0, 0.34, 0.22, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.026, 6, 4), '#DC2626', T(0, 0.455, 0.11)),
    pintar(new THREE.SphereGeometry(0.022, 6, 4), '#DC2626', T(0, 0.445, 0.07)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.018, 6, 4), '#141418', T(s * 0.055, 0.37, 0.175)),
      pintar(new THREE.SphereGeometry(0.075, 7, 5), '#F2C21A', R(s * 0.125, 0.23, -0.02, 0, 0, 0, 0.4, 0.85, 1.25)),
      pintar(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 5), '#F97316', T(s * 0.055, 0.055, 0)),
      pintar(new THREE.BoxGeometry(0.065, 0.018, 0.09), '#F97316', T(s * 0.055, 0.009, 0.02)),
    ]),
    pintar(new THREE.ConeGeometry(0.055, 0.11, 5), '#FFD426', R(0, 0.29, -0.17, -0.7, 0, 0)),
  ]), vc, 'mascota');
  pieza('camello', () => {
    const ox = -0.18;
    return mergeGeometries([
      ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [
        pintar(new THREE.CylinderGeometry(0.045, 0.036, 0.56, 6), '#D9A76A', T(ox + sx * 0.11, 0.28, sz * 0.24)),
        pintar(new THREE.CylinderGeometry(0.042, 0.048, 0.06, 6), '#4A3728', T(ox + sx * 0.11, 0.03, sz * 0.24)),
      ])),
      pintar(new THREE.CapsuleGeometry(0.17, 0.38, 3, 8), '#D9A76A', R(ox, 0.65, 0, Math.PI / 2, 0, 0)),
      pintar(new THREE.SphereGeometry(0.17, 8, 6), '#C79355', R(ox, 0.87, -0.02, 0, 0, 0, 0.9, 1.15, 1.15)),
      pintar(new THREE.CapsuleGeometry(0.075, 0.32, 3, 6), '#D9A76A', R(ox, 0.82, 0.38, 0.45, 0, 0)),
      pintar(new THREE.BoxGeometry(0.13, 0.12, 0.24), '#D9A76A', T(ox, 1.02, 0.54)),
      pintar(new THREE.BoxGeometry(0.11, 0.08, 0.06), '#B58246', T(ox, 1, 0.66)),
      ...[-1, 1].flatMap((s) => [
        pintar(new THREE.SphereGeometry(0.028, 6, 4), '#B58246', T(ox + s * 0.065, 1.09, 0.46)),
        pintar(new THREE.SphereGeometry(0.018, 6, 4), '#1A1614', T(ox + s * 0.068, 1.04, 0.54)),
      ]),
      pintar(new THREE.CylinderGeometry(0.018, 0.014, 0.28, 5), '#B58246', R(ox, 0.56, -0.38, 0.18, 0, 0)),
    ]);
  }, vc, 'mascota');
  registrarSkinsDia5({ THREE, mergeGeometries, pintar, T, R, seg, pieza, extra, digito, vc, tinte, skins });
  registrarSkinsDia6({ THREE, mergeGeometries, pintar, T, R, seg, pieza, extra, vc, skins });

  const esFrijol = (i) => skins[i]?.skin === 'frijol' || skins[i]?.skin === 'minion' || CUERPO_DIA5.has(skins[i]?.skin) || CUERPO_DIA6.has(skins[i]?.skin);
  const SIN_VISOR = new Set(['marciano', 'pelo-puntas', 'vegeta', 'gojo', 'aracnido', 'murcielago', 'dino', ...SIN_VISOR_DIA5, ...SIN_VISOR_DIA6]);
  const ocultaVisor = (i) => SIN_VISOR.has(skins[i]?.skin);
  const colBase = new THREE.Color('#ffffff');
  const mkT = (cH, pH, bH, gH = null, sinAcento = false) => ({
    c: new THREE.Color(cH), p: new THREE.Color(pH), b: new THREE.Color(bH),
    g: gH ? new THREE.Color(gH) : null, sinAcento,
  });
  const TRAJE = {
    'traje-verde': mkT('#35A84B', '#35A84B', '#35A84B'),
    'traje-negro': mkT('#262830', '#262830', '#262830'),
    aracnido: mkT('#D62828', '#1D4ED8', '#D62828', '#D62828', true),
    murcielago: mkT('#363A42', '#2B2E36', '#2B2E36', '#14161B', true),
    dino: mkT('#3FA846', '#3FA846', '#3FA846', '#3FA846', true),
    ...trajesDia5(mkT),
    ...trajesDia6(mkT),
  };
  // traje de un color pedido por persona (skins.json → "traje"): manda sobre el de la skin
  const TRAJE_I = trajesIndividualesDia6(THREE, mkT, skins, TRAJE);


  // ---------- colores por astronauta (las instancias se reordenan cada cuadro: el color va con el slot) ----------
  const colores = Array.from({ length: n }, () => new THREE.Color('#ffffff'));
  for (const m of [cuerpo, piernas, brazos, acento, guantes]) m.setColorAt(0, c.set('#ffffff'));
  const pintarAcento = (i, hex) => { colores[i].set(hex); };

  const raiz = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
    p = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  const HIP = [T(-0.13, 0.86, 0), T(0.13, 0.86, 0)], HOMBRO = [T(-0.32, 1.42, 0), T(0.32, 1.42, 0)];
  const HIPF = [T(-0.15, 0.5, 0), T(0.15, 0.5, 0)], MASC = T(-0.72, 0, -0.22);
  const L = new THREE.Matrix4();
  const pose = (base, rx, rz) => { e.set(rx, 0, rz); L.makeRotationFromEuler(e); return M.multiplyMatrices(raiz, base).multiply(L); };

  // ---------- impostores: de lejos, una «foto» del astronauta real (2 triángulos) en vez de geometría ----------
  // Al cargar se fotografía el astronauta completo desde 8 ángulos a un atlas (y una máscara de las piezas de
  // color). Cada lejano es un rectángulo que mira a la cámara y elige la foto según hacia dónde camina:
  // se ve el traje, el visor y su color de verdad, a una fracción del costo.
  const VISTAS = 8, FW = movil ? 96 : 128, FH = Math.round(FW * 1.95), IW = 1.1, IH = IW * 1.95;
  const atlas = new THREE.WebGLRenderTarget(FW * VISTAS, FH), mascara = atlas.clone();
  for (const t of [atlas.texture, mascara.texture]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  if (renderer) {
    const foto = new THREE.Scene(), modelo = new THREE.Group(); foto.add(modelo);
    const blancoB = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
    const parte = (geo, mat, base, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat); e.set(rx, 0, rz);
      m.applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, new THREE.Matrix4().makeRotationFromEuler(e))); modelo.add(m); return m;
    };
    const id = new THREE.Matrix4();
    const coloreadas = [parte(acentoGeo, blancoB, id), parte(guanteGeo, blancoB, HOMBRO[0], 0.05, -0.12), parte(guanteGeo, blancoB, HOMBRO[1], -0.05, 0.12)];
    parte(cuerpoGeo, blanco, id); parte(visorGeo, visorMat, id);
    parte(piernaGeo, blanco, HIP[0], 0.12); parte(piernaGeo, blanco, HIP[1], -0.12);
    parte(brazoGeo, plano, HOMBRO[0], 0.05, -0.12); parte(brazoGeo, plano, HOMBRO[1], -0.05, 0.12);
    foto.add(new THREE.HemisphereLight('#fff6ea', '#7a4a32', 1.6));
    const sol = new THREE.DirectionalLight('#ffffff', 2.2); foto.add(sol);
    const cam = new THREE.OrthographicCamera(-IW / 2, IW / 2, IH / 2, -IH / 2, 0.1, 20);
    const negro = new THREE.MeshBasicMaterial({ color: '#000000' }), blancoPuro = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const antes = { rt: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alfa: renderer.getClearAlpha(), sombras: renderer.shadowMap.enabled };
    renderer.shadowMap.enabled = false;
    const sacar = (rt) => {
      for (let k = 0; k < VISTAS; k++) {
        const a = k / VISTAS * Math.PI * 2;
        cam.position.set(Math.sin(a) * 6, IH / 2, Math.cos(a) * 6); cam.lookAt(0, IH / 2, 0);
        sol.position.set(Math.sin(a + 0.6) * 4, 6, Math.cos(a + 0.6) * 4);
        rt.viewport.set(k * FW, 0, FW, FH); rt.scissor.set(k * FW, 0, FW, FH); rt.scissorTest = true;
        renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(foto, cam);
      }
    };
    sacar(atlas);
    const originales = modelo.children.map((m) => m.material);
    modelo.children.forEach((m) => { m.material = coloreadas.includes(m) ? blancoPuro : negro; });
    sacar(mascara);
    modelo.children.forEach((m, k) => { m.material = originales[k]; });
    renderer.setRenderTarget(antes.rt); renderer.setClearColor(antes.color, antes.alfa); renderer.shadowMap.enabled = antes.sombras;
  }
  const impMat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uAtlas: { value: null }, uMascara: { value: null }, uLuz: { value: 1 } }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vUv; varying vec3 vCol;
      void main() {
        vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 f = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
        vec2 d = cameraPosition.xz - c.xz;
        float rel = atan(d.x, d.y) - atan(f.x, f.z);
        float k = mod(floor(rel / (6.2831853 / ${VISTAS}.0) + 0.5), ${VISTAS}.0);
        vUv = vec2((k + uv.x) / ${VISTAS}.0, uv.y);
        #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
        #else
          vCol = vec3(1.0);
        #endif
        vec3 derecha = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
        vec4 mvPosition = viewMatrix * vec4(c.xyz + derecha * position.x + vec3(0.0, position.y, 0.0), 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform sampler2D uMascara;
      uniform float uLuz;
      varying vec2 vUv; varying vec3 vCol;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(uAtlas, vUv);
        if (t.a < 0.45) discard;
        float m = texture2D(uMascara, vUv).r;
        gl_FragColor = vec4(mix(t.rgb, t.rgb * vCol, m) * uLuz, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  impMat.uniforms.uAtlas.value = atlas.texture; impMat.uniforms.uMascara.value = mascara.texture;
  const impostor = im(new THREE.PlaneGeometry(IW, IH).translate(0, IH / 2 - 0.02, 0), impMat, n, false);
  impostor.setColorAt(0, c.set('#ffffff'));
  todas.push(impostor);
  // de noche el atlas (hecho con luz de día) se oscurece junto con la escena
  const luz = (k) => { impMat.uniforms.uLuz.value = k; };

  // Compactación: cada cuadro solo se escriben los astronautas visibles, uno tras otro desde el slot 0, y
  // mesh.count = cuántos hay. La GPU no procesa a los que quedan fuera de cámara o adentro (antes se los ponía
  // con escala 0 y sus vértices se calculaban igual: con 1.256 eran ~2,4 M de triángulos por cuadro).
  const usados = new Map();
  const sig = (m) => { const k = usados.get(m) || 0; usados.set(m, k + 1); return k; };
  const put = (m, mat) => { m.setMatrixAt(sig(m), mat); };
  const putC = (m, mat, col) => { const k = sig(m); m.setMatrixAt(k, mat); if (col) m.setColorAt(k, col); };
  const frustum = new THREE.Frustum(), esfera = new THREE.Sphere(new THREE.Vector3(), 1.3), PV = new THREE.Matrix4();
  const LOD = movil ? 24 : 40; // m: más allá, el impostor (la foto)
  const MEDIO = movil ? 12 : 22; // m: entre MEDIO y LOD, traje completo sin brazos ni piernas (~60 % menos triángulos)
  // presupuesto de astronautas en 3D por cuadro: si hay más (gentío apretado frente a la cámara) la distancia del
  // impostor se acerca sola, hasta un mínimo; si sobran, vuelve a alejarse. De cerca no cambia nada.
  const PRESUPUESTO = movil ? 70 : 150, LOD_MIN = movil ? 11 : 15;
  let lod = LOD, medio = MEDIO, en3d = 0;

  function empezar(camara) {
    usados.clear(); en3d = 0;
    frustum.setFromProjectionMatrix(PV.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
  }

  // a: { x, y, z, yaw, visible, paso, andar, trabajo, saludo, cargando }, t: segundos, dist: a la cámara
  function poner(i, a, t, dist) {
    if (!a.visible) return;
    esfera.center.set(a.x, a.y + 0.9, a.z);
    if (!frustum.intersectsSphere(esfera)) return;
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.yaw);
    p.set(a.x, a.y, a.z); raiz.compose(p, q, uno);
    if (dist > lod) { putC(impostor, raiz, colores[i]); return; }
    en3d++;
    if (a.cargando) put(cajas, raiz);
    const r = ranura.get(i);
    const s = Math.sin(a.paso * Math.PI * 2) * 0.55 * a.andar;
    if (r) for (const [m, , md] of r) {
      const col = m.userData.col?.get(i);
      if (md === 'cuerpo') putC(m, raiz, col);
      else if (md === 'pierna') { putC(m, pose(HIPF[0], s, 0), col); putC(m, pose(HIPF[1], -s, 0), col); }
      else if (md === 'mascota') {
        const w = a.paso * Math.PI * 2;
        e.set(Math.sin(w * 2) * 0.04 * a.andar, 0, Math.sin(w) * 0.09 * a.andar);
        L.makeRotationFromEuler(e); L.elements[13] = Math.abs(Math.sin(w)) * 0.04 * a.andar;
        putC(m, M.multiplyMatrices(raiz, MASC).multiply(L), col);
      }
    }
    if (esFrijol(i)) return; // el frijol no lleva traje: su cuerpo de color y piernas cortas (en los extras)
    const tr = TRAJE_I.get(i) ?? TRAJE[skins[i]?.skin];
    putC(cuerpo, raiz, tr ? tr.c : colBase);
    if (!ocultaVisor(i)) put(visor, raiz);
    if (!tr?.sinAcento) putC(acento, raiz, colores[i]);
    if (dist > medio) return;
    const colP = tr ? tr.p : colBase, colB = tr ? tr.b : colBase, colG = tr?.g ?? colores[i];
    putC(piernas, pose(HIP[0], s, 0), colP); putC(piernas, pose(HIP[1], -s, 0), colP);
    let ix = -s * 0.8, iz = -0.12, dx = s * 0.8 * (1 - a.saludo), dz = 0.12 + a.saludo * (2.45 + Math.sin(t * 9) * 0.35);
    if (a.cargando) { ix = dx = -1.05; iz = 0.18; dz = -0.18; }
    else if (a.trabajo > 0) {
      const g = Math.sin(t * 7 + i) * 0.45;
      dx = -1.1 + g; ix = ix * (1 - a.trabajo) + (-0.7 - g * 0.4) * a.trabajo; dz = 0.12; iz = -0.12;
    }
    putC(brazos, pose(HOMBRO[0], ix, iz), colB); putC(guantes, M, colG);
    putC(brazos, pose(HOMBRO[1], dx, dz), colB); putC(guantes, M, colG);
    if (r) for (const [m, , md] of r) if (md === 'mano') putC(m, M, m.userData.col?.get(i));
  }

  // sube a la GPU solo el tramo usado de cada buffer
  function listo() {
    // ajuste suave de la distancia del impostor según cuántos se dibujaron en 3D este cuadro
    if (en3d > PRESUPUESTO) lod = Math.max(LOD_MIN, lod * 0.93);
    else if (en3d < PRESUPUESTO * 0.75) lod = Math.min(LOD, lod * 1.03);
    medio = Math.min(MEDIO, lod * 0.55);
    for (const m of todas) {
      const k = usados.get(m) || 0;
      m.count = k;
      m.visible = k > 0; // vacía: fuera de la lista de dibujo (ni estados ni pase de sombras)
      if (!k) continue;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k * 16); m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, k * 3); m.instanceColor.needsUpdate = true; }
    }
  }

  return { mallas: todas, cuerpo, empezar, poner, listo, pintarAcento, luz };
}
