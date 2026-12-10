// Fobos y Deimos a escala real (NASA Mars Fact Sheet): órbita casi ecuatorial, tamaño y período reales.
// · Fobos: a = 9 376 km, 27 × 22 × 18 km, 7 h 39 min. Gira más rápido que Marte: desde el suelo sale por el OESTE
//   y cruza el cielo en ~5 h (vuelve a salir cada ~11 h).
// · Deimos: a = 23 463 km, 15 × 12 × 11 km, 30,3 h: casi acompaña la rotación (de un orto al siguiente, ~2,7 días).
// Se calculan en el espacio del planeta (fijo a Marte: y = norte) y se pasan al marco de la colonia.
// Si la luna queda más lejos que el `far` de la cámara (desde el suelo, siempre), se dibuja en la misma dirección a
// 0,9·far con la escala reducida en la misma proporción: se ve igual (mismo tamaño aparente) y no rompe el near/far.
import * as THREE from 'three';
import { RADIO, ruido } from './relieve.js';

const DIA_SIDEREO_H = 24.6229; // rotación de Marte respecto de las estrellas
const LUNAS = [
  { nombre: 'Fobos', a: 9_376e3, periodoH: 7.6539, radios: [13.5e3, 11e3, 9.2e3], color: '#6B625C', lon0: 40 },
  { nombre: 'Deimos', a: 23_463e3, periodoH: 30.312, radios: [7.5e3, 6.1e3, 5.2e3], color: '#8A7F74', lon0: 200 },
];

const vert = /* glsl */ `
  varying vec3 vN;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const frag = /* glsl */ `
  uniform vec3 uCol; uniform vec3 uSol; uniform float uOpac;
  varying vec3 vN;
  void main() {
    vec3 c = uCol * (max(dot(normalize(vN), uSol), 0.0) * 1.25 + 0.03); // uCol ya viene lineal (THREE.Color)
    gl_FragColor = vec4(c, uOpac);
    #include <colorspace_fragment>
  }
`;

export function crearLunas(escena, planeta, { movil = false } = {}) {
  const lunas = LUNAS.map((L, k) => {
    // papa irregular: icosaedro con ruido (con cráteres insinuados por el mismo ruido)
    const geo = new THREE.IcosahedronGeometry(1, movil ? 3 : 4), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = 1 + (ruido(x * 2.2 + k * 7, y * 2.2, z * 2.2) - 0.5) * 0.28 + (ruido(x * 6 + 3, y * 6, z * 6 + k) - 0.5) * 0.08;
      p.setXYZ(i, x * r, y * r, z * r);
    }
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(L.color) }, uSol: { value: new THREE.Vector3(1, 0, 0) }, uOpac: { value: 1 } },
      vertexShader: vert, fragmentShader: frag, transparent: true, fog: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.name = L.nombre; m.renderOrder = 1; m.frustumCulled = false;
    escena.add(m);
    return { L, m, pl: new THREE.Vector3(), col: new THREE.Vector3() };
  });

  const centro = new THREE.Vector3(), d = new THREE.Vector3(), cPl = new THREE.Vector3(), mPl = new THREE.Vector3();
  // ¿el segmento cámara → luna pasa por dentro de Marte? (entonces está bajo el horizonte o detrás del planeta)
  function tapada(cam, luna) {
    d.copy(luna).sub(cam); const len = d.length(); d.divideScalar(len);
    const oc = cPl.copy(cam), b = oc.dot(d), c = oc.lengthSq() - (RADIO - 2500) ** 2, disc = b * b - c;
    if (disc < 0) return false;
    const t = -b - Math.sqrt(disc);
    return t > 0 && t < len;
  }

  // ms: hora real; solDir: dirección del Sol (marco colonia); visible: 0..1 (de día casi no se ven desde el suelo)
  function actualizar(camara, { ms = Date.now(), solDir, visible = 1, altoPx = 800 } = {}) {
    const radPorPx = THREE.MathUtils.degToRad(camara.fov) / altoPx;
    const horas = ms / 3_600_000;
    planeta.aPlaneta(camara.position, mPl);
    for (const u of lunas) {
      const { L, m } = u;
      // longitud (este) de la luna sobre Marte: su movimiento orbital menos la rotación del planeta
      const lon = THREE.MathUtils.degToRad(L.lon0 + 360 * (horas / L.periodoH - horas / DIA_SIDEREO_H));
      u.pl.set(Math.cos(lon) * L.a, 0, -Math.sin(lon) * L.a);
      planeta.aColonia(u.pl, u.col);
      // cara mirando siempre a Marte (rotación sincrónica): el eje largo apunta al centro del planeta
      planeta.aColonia(centro.set(0, 0, 0), centro);
      m.up.copy(planeta.dirAColonia(cPl.set(0, 1, 0), d));
      const oculto = tapada(mPl, u.pl);
      m.visible = !oculto && visible > 0.01;
      if (!m.visible) continue;
      // posición (con el truco de la distancia si queda más allá del far)
      d.copy(u.col).sub(camara.position); const D = d.length(), lim = camara.far * 0.9;
      const k = D > lim ? lim / D : 1;
      // a escala real Fobos mide menos de un píxel desde casi todos lados: nunca menos de ~2 px de radio (solo la marca)
      const g = Math.max(1, (2 * radPorPx * D) / L.radios[0]);
      m.position.copy(camara.position).addScaledVector(d, k);
      m.scale.set(L.radios[1] * k * g, L.radios[2] * k * g, L.radios[0] * k * g); // el eje largo (z) mira a Marte
      m.lookAt(centro.sub(u.col).multiplyScalar(k).add(m.position)); // el eje z del modelo hacia Marte
      m.material.uniforms.uSol.value.copy(solDir);
      m.material.uniforms.uOpac.value = visible;
    }
  }
  return { actualizar, mallas: lunas.map((u) => u.m), datos: LUNAS };
}
