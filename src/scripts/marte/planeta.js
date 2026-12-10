// Marte entero a escala real, como UN SOLO mundo con la colonia (ver docs/marte-escala-real.md, «Estado 2026-12-10»).
// · La colonia sigue en metros cerca del origen (escena3d.js). El planeta es un Group cuyo origen es el centro de
//   Marte, ubicado debajo de la base: el cráter Jezero cae en (0, 0, 0) de la colonia.
// · Superficie: esfera de cubo (6 caras) con LOD por quadtree; cada trozo es una malla de 33 × 33 vértices con
//   faldas, armada en un Web Worker (relieve.js). Cada trozo guarda sus vértices relativos a su centro y three
//   calcula modelView = vista × modelo en float64 (JS): es render relativo a la cámara, sin temblor a 3.390 km.
// · `crearVuelo`: la cámara sobre el planeta (paneo sobre la esfera, zoom continuo hasta ver el disco entero).
import * as THREE from 'three';
import { crearRelieve, construirNodo, indicesNodo, dirCara, ladoMetros, RADIO, LADO } from './relieve.js';

// ---------- datos reales (NASA Mars Fact Sheet, JPL «Approximate Positions of the Planets») ----------
export const MARTE = {
  radioEcuatorial: 3396.2, // km
  radioPolar: 3376.2,
  radioMedio: RADIO / 1000,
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

// ---------- shaders ----------
// Suelo: albedo por vértice (sRGB 8 bits del worker) + luz del Sol de la colonia + ambiente; con la niebla de la escena.
const vertSuelo = /* glsl */ `
  attribute vec3 albedo;
  varying vec3 vN; varying vec3 vCol;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vCol = albedo;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const fragSuelo = /* glsl */ `
  uniform vec3 uSol; uniform vec3 uSolCol; uniform vec3 uAmb;
  varying vec3 vN; varying vec3 vCol;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec3 N = normalize(vN);
    vec3 alb = pow(vCol, vec3(2.2)); // sRGB → lineal (igual que los colores de la colonia)
    vec3 c = alb * (uSolCol * max(dot(N, uSol), 0.0) + uAmb);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;
// Atmósfera: borde (fresnel) naranja rosado de día, azul en el terminador. En espacio de vista: preciso a cualquier escala.
const vertAire = /* glsl */ `
  varying vec3 vN; varying vec3 vP;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vP = mv.xyz; vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`;
const fragAire = /* glsl */ `
  uniform vec3 uSolV; uniform float uFuerza;
  varying vec3 vN; varying vec3 vP;
  void main() {
    vec3 N = normalize(vN), V = normalize(-vP);
    float borde = pow(1.0 - abs(dot(N, V)), 3.0);
    float s = dot(N, uSolV), dia = smoothstep(-0.25, 0.35, s);
    vec3 col = mix(vec3(0.35, 0.5, 1.0), vec3(1.0, 0.6, 0.4), smoothstep(0.0, 0.4, s));
    gl_FragColor = vec4(col * borde * dia * 1.4 * uFuerza, borde * dia * uFuerza);
  }
`;

const PISO = RADIO - 9000; // esfera que tapa el horizonte (más baja que el fondo de Hellas)

// ---------- relieve real opcional (MOLA) ----------
// Archivo: public/marte/mola_alturas.img = un MEGDR global de MOLA tal cual lo publica el PDS de la NASA
// (megt90n000cb.img: 4 px por grado, 1440 × 720; o megt90n000eb.img: 16 px por grado, 5760 × 2880). Formato:
// enteros de 16 bits con signo, big-endian, metros sobre el areoide; fila 0 = 90° N, columna 0 = 0° E hacia el este.
// La resolución sale del tamaño (ancho = 2 × alto, ancho múltiplo de 360). marte.astro avisa si existe (data-mola).
async function cargarMola() {
  const bytes = Number(document.getElementById('contenido')?.dataset.mola || 0);
  if (!bytes) return null;
  try {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
    const r = await fetch(`${base}marte/mola_alturas.img`);
    if (!r.ok) return null;
    const buf = await r.arrayBuffer(), n = buf.byteLength / 2, w = Math.round(Math.sqrt(2 * n)), h = w / 2;
    if (w * h !== n || w % 360) { console.warn('[marte] mola_alturas.img no tiene el tamaño de un MEGDR global (ancho = 2 × alto, ancho múltiplo de 360)'); return null; }
    const dv = new DataView(buf), alt = new Int16Array(n);
    for (let i = 0; i < n; i++) alt[i] = dv.getInt16(i * 2, false);
    return { w, h, ppd: w / 360, alt };
  } catch (e) { console.warn('[marte] no se pudo leer el relieve MOLA; sigue el procedural', e); return null; }
}

// ---------- el planeta (en la misma escena que la colonia) ----------
export function crearPlaneta(escena, { bajo = false, movil = false } = {}) {
  const rel = crearRelieve(SITIO);
  const { U, E, N, Rb } = rel;

  // marco: planeta → colonia. Filas: este, arriba, −norte (z = sur); el centro de Marte queda en (0, −Rb, 0)
  const grupo = new THREE.Group(); grupo.name = 'planeta';
  grupo.matrixAutoUpdate = false;
  grupo.matrix.set(E[0], E[1], E[2], 0, U[0], U[1], U[2], -Rb, -N[0], -N[1], -N[2], 0, 0, 0, 0, 1);
  grupo.matrixWorldNeedsUpdate = true;
  escena.add(grupo);
  const aColonia = (p, out = new THREE.Vector3()) => out.set(
    E[0] * p.x + E[1] * p.y + E[2] * p.z, U[0] * p.x + U[1] * p.y + U[2] * p.z - Rb, -(N[0] * p.x + N[1] * p.y + N[2] * p.z));
  const aPlaneta = (v, out = new THREE.Vector3()) => {
    const x = v.x, y = v.y + Rb, z = v.z;
    return out.set(E[0] * x + U[0] * y - N[0] * z, E[1] * x + U[1] * y - N[1] * z, E[2] * x + U[2] * y - N[2] * z);
  };
  const dirAPlaneta = (v, out = new THREE.Vector3()) => out.set(
    E[0] * v.x + U[0] * v.y - N[0] * v.z, E[1] * v.x + U[1] * v.y - N[1] * v.z, E[2] * v.x + U[2] * v.y - N[2] * v.z);
  const dirAColonia = (p, out = new THREE.Vector3()) => out.set(
    E[0] * p.x + E[1] * p.y + E[2] * p.z, U[0] * p.x + U[1] * p.y + U[2] * p.z, -(N[0] * p.x + N[1] * p.y + N[2] * p.z));
  // altura del suelo (m sobre RADIO) en la dirección unitaria p (espacio del planeta)
  const superficie = (p, detalle = 4) => rel.H(p.x, p.y, p.z, detalle);

  // material único para todos los trozos
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uSol: { value: new THREE.Vector3(0, 1, 0) }, uSolCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.05, 0.04, 0.04) },
  }]);
  const material = new THREE.ShaderMaterial({ vertexShader: vertSuelo, fragmentShader: fragSuelo, uniforms: uni, fog: true });

  // atmósfera (solo se ve desde arriba; adentro del cascarón las caras traseras no se dibujan)
  const uAire = { uSolV: { value: new THREE.Vector3() }, uFuerza: { value: 0 } };
  const aire = new THREE.Mesh(new THREE.SphereGeometry(RADIO * 1.025, bajo ? 48 : 64, bajo ? 24 : 32), new THREE.ShaderMaterial({
    vertexShader: vertAire, fragmentShader: fragAire, uniforms: uAire, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  aire.frustumCulled = false; aire.renderOrder = 2; aire.matrixAutoUpdate = false; aire.visible = false;
  grupo.add(aire);

  // la base: punto con nombre, de tamaño fijo en pantalla (solo desde lejos)
  const sitioPl = new THREE.Vector3(U[0], U[1], U[2]).multiplyScalar(Rb + 60);
  const marca = (() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const g = cv.getContext('2d');
    g.fillStyle = '#FF7A1A'; g.beginPath(); g.arc(48, 48, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
    g.font = '800 40px Geist, system-ui, sans-serif'; g.fillStyle = '#fff'; g.textBaseline = 'middle';
    g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText('La base · ' + SITIO.nombre, 84, 50);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true, fog: false }));
    m.center.set(48 / 512, 0.5); m.scale.set(0.2, 0.0375, 1); m.position.copy(sitioPl); m.renderOrder = 5; m.visible = false;
    m.matrixAutoUpdate = false; m.updateMatrix();
    grupo.add(m); return m;
  })();

  // ---------- quadtree ----------
  const K = bajo ? 1.6 : movil ? 1.9 : 2.5; // se divide si la cámara está a menos de K × lado del trozo
  const NIVEL_MAX = bajo ? 12 : movil ? 13 : 14; // 14 ≈ 10 m entre vértices
  const EN_VUELO = bajo ? 3 : 6, POR_CUADRO = bajo ? 1 : movil ? 2 : 4, POZO_MAX = bajo ? 24 : 48;
  const indices = indicesNodo(LADO);
  const nodos = new Map(); // id → nodo con pedido pendiente
  let siguienteId = 1, enVuelo = 0;
  const cola = [], llegados = [], pozo = [];
  const stats = { trozos: 0, dibujados: 0, pendientes: 0, mallas: 0 };

  // worker (con respaldo en el hilo principal: 1 trozo por cuadro)
  let worker = null;
  try {
    worker = new Worker(new URL('./planeta.worker.js', import.meta.url), { type: 'module' });
    worker.postMessage({ tipo: 'sitio', sitio: SITIO });
    worker.onmessage = (e) => { enVuelo--; llegados.push(e.data); };
    worker.onerror = (e) => { console.warn('[marte] worker del planeta falló; se arma en el hilo principal', e.message); worker?.terminate(); worker = null; enVuelo = 0; };
  } catch { worker = null; }

  const tmpD = [0, 0, 0];
  function nuevoNodo(cara, nivel, s0, t0, size, padre) {
    dirCara(cara, s0 + size / 2, t0 + size / 2, tmpD);
    const lado = ladoMetros(size);
    const n = {
      id: siguienteId++, cara, nivel, s0, t0, size, padre, lado,
      c: new THREE.Vector3(tmpD[0], tmpD[1], tmpD[2]).multiplyScalar(RADIO), r: lado * 0.75 + 23000,
      malla: null, hijos: null, vivo: true,
    };
    nodos.set(n.id, n); cola.push(n); stats.trozos++;
    return n;
  }
  const raices = Array.from({ length: 6 }, (_, k) => nuevoNodo(k, 0, -1, -1, 2, null));

  // relieve MOLA (opcional): cuando llega, el worker y este hilo cambian de relieve y el planeta se rearma
  cargarMola().then((datos) => {
    if (!datos) return;
    rel.usarMola(datos);
    worker?.postMessage({ tipo: 'mola', datos }); // (copia: el hilo principal también lo usa)
    for (let k = 0; k < 6; k++) { matar(raices[k]); raices[k] = nuevoNodo(k, 0, -1, -1, 2, null); }
    console.info(`[marte] relieve MOLA activo: ${datos.w} × ${datos.h} (${datos.ppd} px por grado)`);
  });

  function crearMalla(r) {
    let m = pozo.pop();
    if (m) {
      const g = m.geometry;
      g.attributes.position.array.set(r.pos); g.attributes.position.needsUpdate = true;
      g.attributes.normal.array.set(r.nor); g.attributes.normal.needsUpdate = true;
      g.attributes.albedo.array.set(r.col); g.attributes.albedo.needsUpdate = true;
    } else {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(r.nor, 3));
      g.setAttribute('albedo', new THREE.BufferAttribute(r.col, 3, true));
      g.setIndex(new THREE.BufferAttribute(indices.slice(), 1));
      g.boundingSphere = new THREE.Sphere();
      m = new THREE.Mesh(g, material);
      m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = false;
      grupo.add(m); stats.mallas++;
    }
    m.geometry.boundingSphere.set(new THREE.Vector3(0, 0, 0), r.radio);
    m.position.set(r.centro[0], r.centro[1], r.centro[2]); m.updateMatrix();
    m.visible = false;
    return m;
  }
  function soltarMalla(m) {
    m.visible = false;
    if (pozo.length < POZO_MAX) { pozo.push(m); return; }
    grupo.remove(m); m.geometry.dispose(); stats.mallas--; // .dispose() de verdad: libera la memoria de la GPU
  }
  function aplicar(r) {
    const n = nodos.get(r.id); nodos.delete(r.id);
    if (!n || !n.vivo) return;
    n.malla = crearMalla(r);
    n.c.set(r.centro[0], r.centro[1], r.centro[2]); n.r = r.radio;
  }
  function matar(n) {
    n.vivo = false; nodos.delete(n.id); stats.trozos--;
    if (n.malla) { soltarMalla(n.malla); n.malla = null; }
    if (n.hijos) { for (const h of n.hijos) matar(h); n.hijos = null; }
  }
  function dividir(n) {
    const h = n.size / 2, l = n.nivel + 1;
    n.hijos = [nuevoNodo(n.cara, l, n.s0, n.t0, h, n), nuevoNodo(n.cara, l, n.s0 + h, n.t0, h, n),
      nuevoNodo(n.cara, l, n.s0, n.t0 + h, h, n), nuevoNodo(n.cara, l, n.s0 + h, n.t0 + h, h, n)];
  }
  function unir(n) { for (const h of n.hijos) matar(h); n.hijos = null; }

  // ¿algo del trozo asoma sobre el horizonte? (cono del horizonte de la cámara + radio angular del trozo)
  const camPl = new THREE.Vector3(), esf = new THREE.Sphere(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  let camLen = RADIO * 2, angHor = 0;
  function sobreHorizonte(n) {
    const lc = n.c.length(), ang = Math.acos(THREE.MathUtils.clamp(n.c.dot(camPl) / (lc * camLen), -1, 1));
    return ang - n.r / lc < angHor + Math.acos(Math.min(1, PISO / (lc + n.r)));
  }
  const dibujados = [];
  let distNiebla = Infinity, nivelMax = NIVEL_MAX;
  function visitar(n) {
    const dist = Math.max(0, camPl.distanceTo(n.c) - n.r);
    const horizonte = sobreHorizonte(n), niebla = dist > distNiebla;
    let enCuadro = true;
    if (horizonte && !niebla) { aColonia(n.c, esf.center); esf.radius = n.r; enCuadro = frustum.intersectsSphere(esf); }
    const ve = horizonte && !niebla && enCuadro;
    if (n.hijos) {
      // histéresis: se une recién bastante más lejos de donde se dividió (no parpadea en el límite)
      // fuera de cuadro y no muy cerca también se une (menos mallas en memoria; al girar se ve el padre un momento)
      if (!horizonte || niebla || dist > K * 1.35 * n.lado || n.nivel >= nivelMax || (!enCuadro && dist > K * 0.6 * n.lado)) unir(n);
    } else if (ve && n.malla && n.nivel < nivelMax && dist < K * n.lado) dividir(n);
    if (!ve || !n.malla) return;
    if (n.hijos && n.hijos.every((h) => h.malla)) { for (const h of n.hijos) visitar(h); return; }
    n.malla.visible = true; dibujados.push(n.malla);
  }

  // ---------- por cuadro ----------
  const solV = new THREE.Vector3();
  let altitud = 0;
  // opciones: sol (dirección, marco colonia), solCol (Color ya × intensidad), amb (Color), niebla (densidad FogExp2)
  function actualizar(camara, { sol, solCol, amb, niebla = 0, colonia = false } = {}) {
    aPlaneta(camara.position, camPl); camLen = camPl.length();
    angHor = Math.acos(Math.min(1, PISO / camLen));
    altitud = camLen - RADIO - rel.H(camPl.x / camLen, camPl.y / camLen, camPl.z / camLen, 8);
    distNiebla = niebla > 0 ? 2.4 / niebla : Infinity;
    nivelMax = colonia ? Math.min(NIVEL_MAX, 12) : NIVEL_MAX; // en la colonia solo se ve el anillo de afuera, entre polvo
    camara.updateMatrixWorld(); grupo.updateMatrixWorld();
    pv.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);

    // llegan trozos del worker (presupuesto por cuadro) y salen pedidos nuevos, los más cercanos primero
    for (let k = 0; k < POR_CUADRO && llegados.length; k++) aplicar(llegados.shift());
    for (let k = cola.length - 1; k >= 0; k--) if (!cola[k].vivo) cola.splice(k, 1);
    if (cola.length) {
      cola.sort((a, b) => (b.nivel - a.nivel) || (camPl.distanceToSquared(b.c) - camPl.distanceToSquared(a.c)));
      if (worker) {
        while (cola.length && enVuelo < EN_VUELO) {
          const n = cola.pop(); enVuelo++;
          worker.postMessage({ tipo: 'nodo', id: n.id, cara: n.cara, s0: n.s0, t0: n.t0, size: n.size });
        }
      } else {
        const n = cola.pop();
        const r = construirNodo(rel, n); r.id = n.id; aplicar(r);
      }
    }
    for (const m of dibujados) m.visible = false;
    dibujados.length = 0;
    for (const n of raices) visitar(n);
    stats.dibujados = dibujados.length; stats.pendientes = nodos.size;

    // luz: la misma del Sol de la colonia (una sola dirección para todo el mundo)
    uni.uSol.value.copy(sol); uni.uSolCol.value.copy(solCol); uni.uAmb.value.copy(amb);
    const fuerza = THREE.MathUtils.smoothstep(altitud, 15e3, 250e3);
    aire.visible = fuerza > 0.001; uAire.uFuerza.value = fuerza;
    uAire.uSolV.value.copy(solV.copy(sol).transformDirection(camara.matrixWorldInverse));
    // la marca de la base: desde lejos y si la base mira hacia la cámara
    marca.visible = altitud > 25e3 && solV.copy(camPl).sub(sitioPl).dot(sitioPl) > 0;
    return altitud;
  }

  function dispose() {
    worker?.terminate();
    for (const n of raices) matar(n);
    for (const m of pozo) { grupo.remove(m); m.geometry.dispose(); }
    pozo.length = 0; material.dispose(); aire.geometry.dispose(); aire.material.dispose();
    marca.material.map.dispose(); marca.material.dispose(); escena.remove(grupo);
  }

  return {
    grupo, rel, aColonia, aPlaneta, dirAPlaneta, dirAColonia, superficie, actualizar, dispose,
    altitud: () => altitud, stats: () => ({ ...stats, pozo: pozo.length, worker: !!worker }),
    sitio: new THREE.Vector3(U[0], U[1], U[2]),
  };
}

// ---------- la cámara sobre el planeta ----------
// Estado en el espacio del planeta: f = punto mirado (dirección unitaria), d = distancia cámara–punto, az = rumbo,
// k = inclinación (0 mirando hacia abajo, 1 la máxima para esa altura). Arrastrar mueve el punto sobre la esfera
// («agarrar el globo»); rueda/pellizco acercan hacia el cursor; botón derecho o dos dedos giran.
export function crearVuelo(planeta, camara, dom, { reducido = false, alturaLocal = null } = {}) {
  const P = planeta, R = RADIO;
  const f = new THREE.Vector3(0, 1, 0), fObj = new THREE.Vector3(0, 1, 0);
  const st = { d: 1000, dObj: 1000, az: 0, k: 0.75, activo: false, anim: null };
  const up = new THREE.Vector3(), este = new THREE.Vector3(), norte = new THREE.Vector3(), rumbo = new THREE.Vector3(), der = new THREE.Vector3();
  const Fpl = new THREE.Vector3(), cam = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), Fcol = new THREE.Vector3();
  const POLO = new THREE.Vector3(0, 1, 0);
  const D_MAX = 4.5e11; // ~3 UA: se ve el sistema solar interior (orbita.js) sin cortar la rueda
  const inclMax = (d) => 1.42 * (1 - THREE.MathUtils.smoothstep(Math.log(d), Math.log(2500), Math.log(900e3)));

  function base(fd) {
    up.copy(fd);
    este.crossVectors(POLO, up); if (este.lengthSq() < 1e-10) este.set(1, 0, 0); este.normalize();
    norte.crossVectors(up, este).normalize();
    rumbo.copy(norte).multiplyScalar(Math.cos(st.az)).addScaledVector(este, Math.sin(st.az));
    der.crossVectors(rumbo, up).normalize();
  }
  // punto del suelo en f (en la colonia usa la altura exacta de su malla)
  function puntoSuelo(fd, out) {
    out.copy(fd).multiplyScalar(R + P.superficie(fd, 2));
    if (alturaLocal) {
      P.aColonia(out, Fcol);
      const y = alturaLocal(Fcol.x, Fcol.z);
      if (y !== null) { Fcol.y = y; P.aPlaneta(Fcol, out); }
    }
    return out;
  }
  const slerp = (a, b, t, out) => {
    const c = THREE.MathUtils.clamp(a.dot(b), -1, 1), ang = Math.acos(c);
    if (ang < 1e-9) return out.copy(b);
    const s = Math.sin(ang), wa = Math.sin((1 - t) * ang) / s, wb = Math.sin(t * ang) / s;
    return out.copy(a).multiplyScalar(wa).addScaledVector(b, wb).normalize();
  };
  // cerca de la base se puede bajar más (y ahí la cámara pasa a la colonia)
  const dMin = () => (P.aColonia(Fpl, Fcol), Math.hypot(Fcol.x, Fcol.z) < 1500 ? 100 : 250);

  // toma la pose actual de la cámara (de la colonia) mirando a `objetivo` (marco colonia)
  function desdeCamara(objetivo) {
    P.aPlaneta(objetivo, Fpl); f.copy(Fpl).normalize(); fObj.copy(f);
    P.aPlaneta(camara.position, cam);
    v.copy(cam).sub(Fpl); st.d = st.dObj = Math.max(1, v.length()); v.normalize();
    st.az = 0; base(f);
    const incl = Math.acos(THREE.MathUtils.clamp(v.dot(up), -1, 1));
    w.copy(v).addScaledVector(up, -v.dot(up)).multiplyScalar(-1); // horizontal hacia donde mira
    if (w.lengthSq() > 1e-8) { st.az = Math.atan2(w.dot(este), w.dot(norte)); base(f); }
    st.k = THREE.MathUtils.clamp(incl / Math.max(0.01, inclMax(st.d)), 0, 1);
    st.anim = null;
  }

  // vuelo animado hacia f1 / d1 (sube en el medio si el salto es largo)
  function volar(f1, d1, { k = null, dur = 2.6, alTerminar = null } = {}) {
    const ang = Math.acos(THREE.MathUtils.clamp(f.dot(f1), -1, 1));
    const l0 = Math.log(st.d), l1 = Math.log(d1);
    st.anim = { t: 0, dur: reducido ? 0.01 : dur, f0: f.clone(), f1: f1.clone().normalize(), l0, l1, k0: st.k, k1: k ?? st.k,
      bump: Math.max(0, Math.log(ang * R * 1.1 + 1) - Math.max(l0, l1)), alTerminar };
  }

  // la cámara a partir del estado
  function poner(dt) {
    const a = st.anim;
    if (a) {
      a.t = Math.min(1, a.t + dt / a.dur);
      const e = a.t < 0.5 ? 4 * a.t ** 3 : 1 - (-2 * a.t + 2) ** 3 / 2;
      slerp(a.f0, a.f1, e, f); fObj.copy(f);
      st.d = st.dObj = Math.exp(a.l0 + (a.l1 - a.l0) * e + a.bump * Math.sin(Math.PI * e));
      st.k = a.k0 + (a.k1 - a.k0) * e;
    } else {
      const s = reducido ? 1 : 1 - Math.exp(-9 * dt);
      slerp(f, fObj, s, f);
      st.d = Math.exp(Math.log(st.d) + (Math.log(st.dObj) - Math.log(st.d)) * s);
    }
    base(f); puntoSuelo(f, Fpl);
    const incl = inclMax(st.d) * st.k;
    cam.copy(up).multiplyScalar(Math.cos(incl)).addScaledVector(rumbo, -Math.sin(incl)).multiplyScalar(st.d).add(Fpl);
    // que no se meta bajo el suelo
    const lc = cam.length(); v.copy(cam).divideScalar(lc);
    const piso = R + P.superficie(v, 20) + Math.max(15, st.d * 0.05);
    if (lc < piso) cam.multiplyScalar(piso / lc);
    P.aColonia(cam, camara.position);
    P.dirAColonia(rumbo, camara.up);
    P.aColonia(Fpl, Fcol);
    camara.lookAt(Fcol);
    if (a && a.t >= 1) { st.anim = null; a.alTerminar?.(); }
  }

  // ---------- gestos ----------
  const punteros = new Map();
  let pellizco = 0, angulo = 0, medio = null;
  const metrosPorPx = () => (2 * st.d * Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2)) / Math.max(1, dom.clientHeight);
  function panear(dx, dy) {
    const a = Math.min(0.35, metrosPorPx() / R);
    w.copy(fObj).addScaledVector(der, -dx * a).addScaledVector(rumbo, dy * a).normalize();
    fObj.copy(w); f.copy(w); // el paneo es directo (sigue al dedo)
  }
  function girar(dx, dy) { st.az -= dx * 0.006; st.k = THREE.MathUtils.clamp(st.k + dy * 0.004, 0, 1); }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), o = new THREE.Vector3(), dir = new THREE.Vector3();
  // hacia dónde apunta el cursor sobre la esfera (o null si apunta al espacio)
  function bajoCursor(cx, cy) {
    const r = dom.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camara);
    P.aPlaneta(ray.ray.origin, o); P.dirAPlaneta(ray.ray.direction, dir);
    const rs = Fpl.length(), b = o.dot(dir), c = o.lengthSq() - rs * rs, disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc); if (t < 0) return null;
    return o.addScaledVector(dir, t).normalize();
  }
  function zoom(factor, cx, cy) {
    st.anim = null;
    const d0 = st.dObj;
    st.dObj = THREE.MathUtils.clamp(st.dObj * factor, dMin(), D_MAX);
    // (solo con el planeta grande en pantalla: desde muy lejos el rayo pierde precisión y el blanco se iría a la deriva)
    if (factor < 1 && cx != null && d0 < R * 10) {
      const g = bajoCursor(cx, cy);
      // con el cursor casi en el centro se baja derecho (si no, el error del rayo se acumula y uno no llega a la base)
      if (g && ndc.lengthSq() > 0.03 * 0.03) slerp(fObj, g, 1 - st.dObj / d0, fObj);
    }
  }
  dom.addEventListener('wheel', (e) => {
    if (!st.activo) return;
    e.preventDefault();
    zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY, -160, 160) * 0.0022), e.clientX, e.clientY);
  }, { passive: false });
  dom.addEventListener('pointerdown', (e) => {
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, girar: e.button === 2 || e.ctrlKey || e.shiftKey });
    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      pellizco = Math.hypot(a.x - b.x, a.y - b.y); angulo = Math.atan2(b.y - a.y, b.x - a.x); medio = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    }
  });
  addEventListener('pointermove', (e) => {
    const p = punteros.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (!st.activo) return;
    st.anim = null;
    if (punteros.size === 1) { if (p.girar) girar(dx, dy); else panear(dx, dy); }
    else if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const dd = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), an = Math.atan2(b.y - a.y, b.x - a.x), m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      if (pellizco > 0) st.dObj = THREE.MathUtils.clamp(st.dObj * (pellizco / dd), dMin(), D_MAX);
      if (medio) panear(m[0] - medio[0], m[1] - medio[1]);
      let da = an - angulo; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      st.az -= da;
      pellizco = dd; angulo = an; medio = m;
    }
  });
  const fin = (e) => { punteros.delete(e.pointerId); pellizco = 0; medio = null; };
  addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  dom.addEventListener('contextmenu', (e) => { if (st.activo) e.preventDefault(); });

  return {
    st, f, desdeCamara, volar, poner, zoom,
    punteros, // los usa la colonia para saber si hay un pellizco en curso
    distancia: () => st.d,
    objetivoColonia: (out) => P.aColonia(Fpl, out),
    cancelar: () => { st.anim = null; },
  };
}
