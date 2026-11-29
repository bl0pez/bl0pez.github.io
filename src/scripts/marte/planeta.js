// Marte entero, a escala real (1 unidad = 1 km), en su propia escena y con su propia cámara.
// La colonia sigue en metros cerca del origen (escena3d.js): son escalas separadas para no perder precisión
// en float32 (a 3.396 km del centro la GPU solo distingue ~25 cm). Ver docs/marte-escala-real.md.
import * as THREE from 'three';
import CameraControls from 'camera-controls';

// ---------- datos reales (NASA Mars Fact Sheet, JPL «Approximate Positions of the Planets») ----------
export const MARTE = {
  radioEcuatorial: 3396.2, // km
  radioPolar: 3376.2,
  oblicuidad: 25.19, // grados
  solSegundos: 88_775.244,
  periodoDias: 686.98,
};
// Dónde está la base: cráter Jezero (donde aterrizó Perseverance). Cambiar aquí si la historia elige otro sitio.
export const SITIO = { nombre: 'Cráter Jezero', lat: 18.38, lon: 77.58 };

// Elementos orbitales J2000 (a en UA, ángulos en grados; L con su tasa por siglo juliano)
const ELEMENTOS = {
  marte: { a: 1.52371034, e: 0.0933941, i: 1.84969142, L0: -4.55343205, Ldot: 19140.30268499, w: -23.94362959, O: 49.55953891 },
  tierra: { a: 1.00000261, e: 0.01671123, i: -0.00001531, L0: 100.46457166, Ldot: 35999.37244981, w: 102.93768193, O: 0 },
};
export const UA_KM = 149_597_870.7;
const rad = THREE.MathUtils.degToRad;

// Posición heliocéntrica (eclíptica J2000, km) de 'marte' o 'tierra' en la fecha dada. Kepler + Newton: error < 1° hasta 2050.
export function posicionOrbital(cual = 'marte', ms = Date.now()) {
  const el = ELEMENTOS[cual], T = (ms - Date.UTC(2000, 0, 1, 12)) / 86_400_000 / 36_525;
  const L = el.L0 + el.Ldot * T, M = rad(((L - el.w) % 360 + 540) % 360 - 180), e = el.e;
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = el.a * (Math.cos(E) - e), yp = el.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = rad(el.w - el.O), O = rad(el.O), I = rad(el.i);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
  const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  const z = sw * sI * xp + cw * sI * yp;
  return { x: x * UA_KM, y: y * UA_KM, z: z * UA_KM, distanciaSol: Math.hypot(x, y, z) * UA_KM };
}

// lat/lon (grados) → punto en la esfera (espacio del planeta, y = norte)
export function enEsfera(lat, lon, r = 1, out = new THREE.Vector3()) {
  const f = rad(lat), l = rad(lon);
  return out.set(Math.cos(f) * Math.cos(l), Math.sin(f), -Math.cos(f) * Math.sin(l)).multiplyScalar(r);
}

// ---------- shaders: suelo procedural sin costuras (ruido 3D sobre la esfera) + atmósfera ----------
const RUIDO = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ruido3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p, int oct) { float a = 0.5, s = 0.0; for (int k = 0; k < 7; k++) { if (k >= oct) break; s += a * ruido3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;

const vertSuelo = /* glsl */ `
  varying vec3 vPos; varying vec3 vMundo; varying vec3 vNormal;
  void main() {
    vPos = normalize(position);
    vec4 m = modelMatrix * vec4(position, 1.0); vMundo = m.xyz;
    vNormal = normalize(mat3(modelMatrix) * normalize(position));
    gl_Position = projectionMatrix * viewMatrix * m;
  }
`;
const fragSuelo = /* glsl */ `
  uniform vec3 uSol; uniform float uRelieve; uniform int uOct;
  varying vec3 vPos; varying vec3 vMundo; varying vec3 vNormal;
  ${RUIDO}
  void main() {
    vec3 p = vPos;
    float n = fbm3(p * 2.6, uOct), m = fbm3(p * 8.0 + 7.0, uOct), c = fbm3(p * 22.0 + 3.0, max(uOct - 2, 2));
    // albedo: llanuras ocres, mesetas oscuras de basalto, polvo claro
    vec3 col = mix(vec3(0.30, 0.17, 0.12), vec3(0.72, 0.40, 0.23), smoothstep(0.38, 0.62, n));
    col = mix(col, vec3(0.88, 0.62, 0.44), smoothstep(0.58, 0.78, m) * 0.45);
    col *= 0.85 + 0.3 * c;
    // casquetes polares (más grande el norte)
    float casquete = smoothstep(0.90, 0.935, p.y + (m - 0.5) * 0.05) + smoothstep(0.93, 0.96, -p.y + (m - 0.5) * 0.05);
    col = mix(col, vec3(0.93, 0.92, 0.9), clamp(casquete, 0.0, 1.0));
    // relieve por derivadas de pantalla (bump mapping de Mikkelsen): sin textura ni geometría extra
    float h = (n * 0.6 + m * 0.3 + c * 0.1) * uRelieve;
    vec3 N = normalize(vNormal), dx = dFdx(vMundo), dy = dFdy(vMundo);
    vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    N = normalize(abs(det) * N - grad);
    float luz = dot(N, uSol), terminador = smoothstep(-0.08, 0.25, dot(normalize(vNormal), uSol));
    vec3 color = col * (max(luz, 0.0) * 1.25 * terminador + 0.025);
    gl_FragColor = vec4(pow(color, vec3(1.0 / 1.6)), 1.0);
  }
`;
const fragAire = /* glsl */ `
  uniform vec3 uSol;
  varying vec3 vPos; varying vec3 vMundo; varying vec3 vNormal;
  void main() {
    vec3 N = normalize(vNormal), V = normalize(cameraPosition - vMundo);
    float borde = pow(1.0 - abs(dot(N, V)), 3.0);
    float dia = smoothstep(-0.25, 0.35, dot(N, uSol));
    // polvo de día (naranja rosado); en el terminador tira a azul, como los atardeceres marcianos
    vec3 col = mix(vec3(0.35, 0.5, 1.0), vec3(1.0, 0.6, 0.4), smoothstep(0.0, 0.4, dot(N, uSol)));
    gl_FragColor = vec4(col * borde * dia * 1.4, borde * dia);
  }
`;

// ---------- la vista ----------
export function crearVistaPlaneta(renderer, { bajo = false } = {}) {
  const R = MARTE.radioEcuatorial;
  const escena = new THREE.Scene(); escena.background = new THREE.Color('#05040a');
  const camara = new THREE.PerspectiveCamera(45, 1, 1, 2e6);

  // esfera de cubo (6 caras normalizadas): sin polos pellizcados, triángulos parejos
  const s = bajo ? 32 : 64;
  const geo = new THREE.BoxGeometry(2, 2, 2, s, s, s);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).normalize().multiplyScalar(R); pos.setXYZ(k, v.x, v.y, v.z); }
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo.computeBoundingSphere();
  const uSol = { value: new THREE.Vector3(1, 0, 0) };
  const suelo = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: vertSuelo, fragmentShader: fragSuelo,
    uniforms: { uSol, uRelieve: { value: 14 }, uOct: { value: bajo ? 4 : 6 } },
  }));
  const planeta = new THREE.Group(); planeta.add(suelo);
  planeta.scale.y = MARTE.radioPolar / MARTE.radioEcuatorial; // achatado real
  escena.add(planeta);

  const aire = new THREE.Mesh(new THREE.SphereGeometry(R * 1.03, 64, 32), new THREE.ShaderMaterial({
    vertexShader: vertSuelo, fragmentShader: fragAire, uniforms: { uSol },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  escena.add(aire);

  // estrellas (lejos, sin tamaño por distancia)
  {
    const n = bajo ? 900 : 2200, a = new Float32Array(n * 3), r = (k) => ((Math.sin(k * 127.1) * 43758.5453) % 1 + 1) % 1;
    for (let k = 0; k < n; k++) { enEsfera(Math.asin(r(k) * 2 - 1) * 57.2958, r(k + 9e3) * 360, 9e5, v); a.set([v.x, v.y, v.z], k * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    escena.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfd6ff', size: 1.4, sizeAttenuation: false })));
  }

  // la base: punto con nombre, del tamaño fijo en pantalla
  const sitio = enEsfera(SITIO.lat, SITIO.lon, R + 6);
  sitio.y *= planeta.scale.y;
  {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const g = cv.getContext('2d');
    g.fillStyle = '#FF7A1A'; g.beginPath(); g.arc(48, 48, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
    g.font = '800 40px Geist, system-ui, sans-serif'; g.fillStyle = '#fff'; g.textBaseline = 'middle';
    g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText('La base · ' + SITIO.nombre, 84, 50);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const marca = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }));
    marca.center.set(48 / 512, 0.5); marca.scale.set(0.2, 0.0375, 1); marca.position.copy(sitio); marca.renderOrder = 5;
    escena.add(marca);
  }
  const marca = escena.children[escena.children.length - 1], normalSitio = sitio.clone().normalize(), aCam = new THREE.Vector3();

  // cámara: gira alrededor del centro del planeta; la altitud manda (más adelante, el zoom continuo con la base)
  const controles = new CameraControls(camara, renderer.domElement);
  controles.enabled = false;
  controles.minDistance = R + 300; controles.maxDistance = R * 9;
  controles.smoothTime = 0.45; controles.draggingSmoothTime = 0.15; controles.dollySpeed = 0.6;
  controles.minPolarAngle = 0.05; controles.maxPolarAngle = Math.PI - 0.05;

  const altitud = () => camara.position.length() - R;

  // Sol: a mediodía de la base (fase 0.5) está sobre ella; latitud subsolar 0 por ahora (sin estaciones)
  function ponerSol(fase) { enEsfera(0, SITIO.lon - (fase - 0.5) * 360, 1, uSol.value); }

  function entrar(fase = 0.5) {
    controles.enabled = true; ponerSol(fase);
    // arranca sobre la base y se aleja hasta ver el disco entero; se corre hacia el Sol para que (aunque en la
    // base sea de noche) se vea la parte de día y el terminador con la base cerca
    const arriba = sitio.clone().normalize();
    const lado = arriba.clone().addScaledVector(uSol.value, Math.max(0, 0.9 - arriba.dot(uSol.value))).normalize();
    const cerca = lado.multiplyScalar(R + 900);
    controles.setLookAt(cerca.x, cerca.y, cerca.z, 0, 0, 0, false);
    controles.dollyTo(R * 3.4, true);
  }
  function salir() { controles.enabled = false; }

  function render(dt, fase, w, h) {
    ponerSol(fase);
    controles.update(dt);
    // el cartel de la base se ve encima del suelo, salvo cuando la base queda del lado de atrás del planeta
    marca.visible = aCam.copy(camara.position).sub(sitio).dot(normalSitio) > 0;
    camara.aspect = w / h; camara.fov = h > w ? 60 : 45;
    const alt = Math.max(1, altitud());
    camara.near = Math.max(0.5, alt * 0.25); camara.far = 2e6; camara.updateProjectionMatrix();
    renderer.render(escena, camara);
  }

  return { escena, camara, controles, entrar, salir, render, altitud, cerca: () => controles.distance <= controles.minDistance + 40 };
}
