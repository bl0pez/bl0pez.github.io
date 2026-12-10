// Cielo, luz, niebla de polvo y polvo en suspensión, todo movido por la hora marciana.
// Datos reales: de día el cielo de Marte es color caramelo; al atardecer queda azul alrededor del Sol.
import * as THREE from 'three';
import { alturaSol } from './reloj.js';

const C = (h) => new THREE.Color(h);
// Paleta del canal (canales/cuarto.json) + tonos de día.
const NOCHE_ARRIBA = C('#0C0A16'), NOCHE_HORIZ = C('#2A2235');
const TARDE_ARRIBA = C('#251C30'), TARDE_HORIZ = C('#A57E66');
const DIA_ARRIBA = C('#B48A68'), DIA_HORIZ = C('#E0BC98');
const HALO = C('#6F9EDC'); // halo azul (canal: #96BEF0, algo más profundo para que se note tras el tono ACES)

const vert = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(mat3(modelMatrix) * position); // el domo va centrado en la cámara (sirve a cualquier altura)
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const frag = /* glsl */`
uniform vec3 arriba; uniform vec3 horiz; uniform vec3 halo; uniform vec3 sol;
uniform float fuerzaHalo; uniform float estrellas; uniform float polvo; uniform float espacio; uniform vec3 cenit; uniform float sinSol;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = dot(d, cenit); // «arriba» del lugar (en la base, +y; lejos, la vertical del punto bajo la cámara)
  vec3 c = mix(horiz, arriba, smoothstep(-0.02, 0.55, h));
  c = mix(c, horiz * 0.82, smoothstep(0.0, -0.25, h));
  float m = max(dot(d, normalize(sol)), 0.0);
  float k = clamp((pow(m, 16.0) * 0.8 + pow(m, 5.0) * 0.2) * fuerzaHalo, 0.0, 0.9);
  c = mix(c, halo, k * (1.0 - espacio));                                      // halo azul del atardecer
  c = mix(c, vec3(0.004, 0.003, 0.008), espacio);                              // subiendo: el cielo se vuelve espacio negro
  c += vec3(1.0, 0.97, 0.92) * smoothstep(0.99955, 0.9998, m) * max(step(-0.05, dot(normalize(sol), cenit)), espacio) * (1.0 - sinSol); // en la vista de órbita el Sol lo pone orbita.js // disco solar (pequeño: Marte está lejos)
  c += vec3(0.9, 0.95, 1.0) * pow(m, 900.0) * 0.5 * (1.0 - sinSol);
  if (estrellas > 0.0 && (h > 0.0 || espacio > 0.5)) {
    vec3 q = floor(d * 380.0);
    float s = hash(q);
    c += vec3(step(0.9965, s) * (0.5 + 0.5 * hash(q + 3.1))) * estrellas * max(smoothstep(0.0, 0.25, h), espacio);
  }
  c = mix(c, horiz, polvo * (1.0 - espacio) * smoothstep(0.7, -0.1, h));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

// Dirección del Sol: sale por +x y se pone por -x (como en el video), algo inclinado hacia el fondo (-z).
export function dirSol(fase, out = new THREE.Vector3()) {
  const a = (fase - 0.25) * Math.PI * 2;
  return out.set(Math.cos(a), Math.sin(a) * 0.85, -0.42).normalize();
}

export function crearCielo(escena, { movil = false } = {}) {
  const u = {
    arriba: { value: C('#000') }, horiz: { value: C('#000') }, halo: { value: HALO.clone() }, sol: { value: new THREE.Vector3() },
    fuerzaHalo: { value: 1 }, estrellas: { value: 0 }, polvo: { value: 0 }, espacio: { value: 0 }, cenit: { value: new THREE.Vector3(0, 1, 0) }, sinSol: { value: 0 },
  };
  const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }));
  domo.scale.setScalar(1500); domo.frustumCulled = false; domo.renderOrder = -1; escena.add(domo);

  const hemi = new THREE.HemisphereLight('#E9C3A0', '#5A2A18', 1.2); escena.add(hemi);
  const sol = new THREE.DirectionalLight('#FFE6CC', 3.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(movil ? 1024 : 2048, movil ? 1024 : 2048);
  const s = sol.shadow.camera; s.left = -48; s.right = 48; s.top = 48; s.bottom = -48; s.near = 1; s.far = 260;
  sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.06;
  sol.target.position.set(0, 0, -2); escena.add(sol, sol.target);
  const relleno = new THREE.DirectionalLight('#9DB8FF', 0.6); relleno.position.set(40, 20, 60); escena.add(relleno);

  escena.fog = new THREE.FogExp2('#C49A78', 0.004);

  // Polvo en suspensión alrededor de la cámara (más y más rápido en tormenta).
  const N = movil ? 260 : 600;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 14; pos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const polvo = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#D9A47A', size: 0.09, transparent: true, opacity: 0.55, depthWrite: false }));
  polvo.frustumCulled = false; escena.add(polvo);

  const dir = new THREE.Vector3(), tmp = C('#000'), tmp2 = C('#000');
  let tormenta = 0;

  // fase: 0..1 del sol marciano. Devuelve cuánta noche hay (0 = día, 1 = noche cerrada).
  // camPos: el domo se centra en la cámara; espacio: 0 en el suelo → 1 en órbita (cielo negro con estrellas)
  // cenit: vertical del lugar en el marco de la colonia; lejos: 0 en la base → 1 lejos (la altura del Sol sale de
  // la vertical del lugar y no de la hora de la base: en el otro lado de Marte puede ser de día)
  function actualizar(fase, dt, centro, conTormenta, { camPos = null, espacio = 0, cenit = null, lejos = 0, sinSol = 0 } = {}) {
    u.sinSol.value = sinSol;
    tormenta += ((conTormenta ? 1 : 0) - tormenta) * Math.min(1, dt * 0.5);
    dirSol(fase, dir);
    u.sol.value.copy(dir);
    if (cenit) u.cenit.value.copy(cenit); else u.cenit.value.set(0, 1, 0);
    const e = THREE.MathUtils.lerp(alturaSol(fase), THREE.MathUtils.clamp(dir.dot(u.cenit.value) / 0.85, -1, 1), lejos);

    const dia = THREE.MathUtils.smoothstep(e, 0.05, 0.45);   // pleno día
    const tarde = 1 - Math.min(1, Math.abs(e - 0.02) / 0.32); // franja del amanecer/atardecer
    const noche = THREE.MathUtils.smoothstep(-e, 0.02, 0.22);

    tmp.copy(TARDE_ARRIBA).lerp(DIA_ARRIBA, dia).lerp(NOCHE_ARRIBA, noche);
    tmp2.copy(TARDE_HORIZ).lerp(DIA_HORIZ, dia).lerp(NOCHE_HORIZ, noche);
    u.arriba.value.copy(tmp); u.horiz.value.copy(tmp2);
    u.fuerzaHalo.value = 0.35 + Math.max(0, tarde) * 1.1 - noche * 0.35;
    u.estrellas.value = Math.max(noche * (1 - tormenta), espacio);
    u.espacio.value = espacio;
    if (camPos) domo.position.copy(camPos);
    u.polvo.value = tormenta * 0.85;

    // Sol: sombras largas cuando está bajo; de noche queda una luz fría muy suave para que la base se lea.
    const k = THREE.MathUtils.smoothstep(e, -0.04, 0.2);
    sol.intensity = 3.4 * k * (1 - tormenta * 0.6);
    sol.color.set('#FFC79A').lerp(C('#FFF0DC'), dia);
    sol.position.copy(centro).addScaledVector(dir, 120);
    if (sol.position.y < centro.y + 4) sol.position.y = centro.y + 4;
    sol.target.position.copy(centro);
    sol.castShadow = k > 0.02;
    hemi.intensity = 0.35 + 0.85 * k + noche * 0.25;
    hemi.color.set('#E9C3A0').lerp(C('#56628F'), noche);
    hemi.groundColor.set('#5A2A18').lerp(C('#1C1426'), noche);
    relleno.intensity = 0.25 + 0.35 * k;

    escena.fog.color.copy(tmp2).lerp(C('#B98560'), tormenta * 0.7);
    escena.fog.density = 0.0032 + tormenta * 0.016;

    // polvo: deriva con el viento y sigue a la cámara
    const p = geo.attributes.position.array, v = (0.6 + tormenta * 9) * dt;
    for (let i = 0; i < N; i++) {
      p[i * 3] += v; p[i * 3 + 1] -= v * 0.05;
      if (p[i * 3] > 30) p[i * 3] -= 60;
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 14;
    }
    geo.attributes.position.needsUpdate = true;
    polvo.position.set(centro.x, centro.y, centro.z);
    polvo.material.opacity = 0.35 + tormenta * 0.5;
    polvo.material.size = 0.09 + tormenta * 0.08;
    return noche;
  }
  return { actualizar, sol, hemi, polvo };
}
