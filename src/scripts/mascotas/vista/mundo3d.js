// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Construye el escenario 3D con los mismos datos que usa la simulación: lo que se ve es lo que la mascota percibe.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { arbol, arbusto, helecho, MANCHAS, materialHoja, palmera, pasto, piedra, pino, rng, textura, tinte, viento } from './plantas.js';

const AREA = 32, NIVEL = -0.07, lim01 = (x) => Math.min(1, Math.max(0, x)), suave = (a, b, x) => { const t = lim01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const C = (h) => new THREE.Color(h);

// Aspecto de cada lugar. sol: [azimut, elevación] en grados. pasto: base, punta y tono seco.
const ASPECTO = {
  parque: { sol: [215, 27], pasto: ['#1f3a12', '#6f9a35', '#b9ad5a'], alto: 0.105, cubre: 1, suelo: '#4b4a26', suelta: '#7a5b3c', niebla: ['#a3c6e0', 0.009], hojas: 95, lejos: 'arbol', nubes: 0.42, calido: '#ffe2b8', silvestres: 260 },
  bosque: { sol: [205, 34], pasto: ['#1b3012', '#5d8a35', '#8d8a48'], alto: 0.12, cubre: 0.42, suelo: '#4a3622', suelta: '#5a3f28', niebla: ['#a9bfae', 0.03], hojas: 102, lejos: 'pino', nubes: 0.3, calido: '#ffe0ac', helechos: 150 },
  playa: { sol: [150, 24], pasto: ['#5a6a2c', '#a9ab5c', '#d6c27c'], alto: 0.2, cubre: 0, suelo: '#dcc394', suelta: '#c9a874', niebla: ['#cfe0e6', 0.007], hojas: 95, lejos: 'palmera', nubes: 0.35, calido: '#ffe3bd', arena: true },
  pradera: { sol: [230, 22], pasto: ['#2c4a18', '#8fae45', '#d8bf6a'], alto: 0.17, cubre: 1, suelo: '#5d5a2c', suelta: '#80603c', niebla: ['#c6d4dc', 0.008], hojas: 88, lejos: 'arbol', pocosLejos: true, nubes: 0.5, calido: '#ffdcaa', silvestres: 420 },
  jardin: { sol: [210, 32], pasto: ['#1e4014', '#69a03a', '#a5b05a'], alto: 0.075, cubre: 1, suelo: '#4c4a27', suelta: '#5b412b', niebla: ['#bfd0d8', 0.012], hojas: 104, lejos: 'arbol', nubes: 0.35, calido: '#ffe6c2', silvestres: 60 },
  montana: { sol: [235, 26], pasto: ['#33451d', '#7f9447', '#b8a765'], alto: 0.1, cubre: 0.6, suelo: '#6b6350', suelta: '#8a8172', niebla: ['#c0d2e2', 0.009], hojas: 95, lejos: 'pino', nubes: 0.5, calido: '#ffe4c4', cumbres: true, silvestres: 90 },
  isla: { sol: [160, 33], pasto: ['#21450f', '#6fa83a', '#b7b757'], alto: 0.13, cubre: 0.9, suelo: '#dcc598', suelta: '#cbaa78', niebla: ['#cbe2e8', 0.007], hojas: 110, lejos: 'palmera', nubes: 0.4, calido: '#ffe8c6', arena: 'orilla', helechos: 60 },
};

// La luz según la altura del sol, en grados; entre dos filas se mezcla. sol y luz: fuerza y color del sol. cubre: cuánto tapa la bóveda al cielo físico; cenit, horiz, brillo (hacia el sol) y nube, sus colores, por k.
// r y rf: luz de relleno. frio: cuánto se enfría la que rebota en el suelo. tinte: de las plantas. nie y mez: color de la niebla y cuánto reemplaza a la del lugar. amb: luz del entorno. cl: lo claro que es el cielo físico a esa altura.
const LUZ = [
  { el: 30, sol: 6.4, cubre: 1, k: 2, cenit: '#1f6fc4', horiz: '#a3d0f0', brillo: '#3a3018', nube: '#ffffff', r: '#fff0dc', rf: 0.95, frio: 0, tinte: [1, 1, 1], mez: 0, amb: 0.62, cl: 0.62 },
  { el: 14, sol: 5.7, luz: '#ffcf96', cubre: 1, k: 1.7, cenit: '#2a72cc', horiz: '#d3deda', brillo: '#8a5a20', nube: '#ffe6c8', r: '#ffe9cf', rf: 1, frio: 0, tinte: [1, 0.98, 0.95], nie: '#f0cf9f', mez: 0.45, amb: 0.5, cl: 0.4 },
  { el: 5, sol: 4.8, luz: '#ffb070', cubre: 1, k: 1.7, cenit: '#466cb4', horiz: '#ff9850', brillo: '#d9712a', nube: '#ff9a86', r: '#ffd6b8', rf: 1.1, frio: 0.1, tinte: [1, 0.93, 0.88], nie: '#eea873', mez: 0.75, amb: 0.55, cl: 0.2 },
  { el: 0, sol: 2.9, luz: '#ff7a40', cubre: 1, k: 1.7, cenit: '#3f4fa0', horiz: '#f57a4a', brillo: '#e25f2c', nube: '#d9708a', r: '#e6bdb4', rf: 2.3, frio: 0.35, tinte: [0.96, 0.9, 0.92], nie: '#c98a78', mez: 0.85, amb: 0.72, cl: 0.1 },
  { el: -5, sol: 0, luz: '#ff6a3a', cubre: 1, k: 1.25, cenit: '#2a3a74', horiz: '#8f789f', brillo: '#9a4c3c', nube: '#6f5a8c', r: '#a9a3d6', rf: 3.4, frio: 0.75, tinte: [0.76, 0.76, 0.92], nie: '#54598c', mez: 0.95, amb: 0.6, cl: 0.05 },
  { el: -13, sol: 0, luz: '#ff6a3a', cubre: 1, k: 1, cenit: '#1f3052', horiz: '#526c8e', brillo: '#000000', nube: '#2c3f62', r: '#7f9bd6', rf: 2.7, frio: 1, tinte: [0.41, 0.4, 0.7], nie: '#1b2c4a', mez: 1, amb: 0.8, cl: 0.02 },
];

export function crearMundo({ escenario: e, altura, renderer, calidad = 1, sol: solPedido, hora }) {
  const A = ASPECTO[e.id], aguas = [], scene = new THREE.Scene(), cosas = {}, foco = { value: new THREE.Vector3() }, mascotas = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(999, 999, 0.001, 0)) };
  const mar = e.mar?.z ?? null, R = rng(e.semilla * 7 + 1);
  const orillaMar = (z) => (mar === null ? 99 : mar - z);

  // ---------- luz y cielo
  const luma = (c) => 0.21 * c.r + 0.72 * c.g + 0.07 * c.b, brillo3 = (a, b, c) => 0.5 * luma(a) + 0.5 * luma(b) + 0.06 * luma(c), vec = new THREE.Vector3(), esfera = (v, az, el) => v.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - el), THREE.MathUtils.degToRad(az)), dirSol = esfera(new THREE.Vector3(), ...(solPedido ?? A.sol));
  const cielo = new Sky(); cielo.scale.setScalar(900); const cu = cielo.material.uniforms;
  cu.turbidity.value = 3.2; cu.rayleigh.value = 1.35; cu.mieCoefficient.value = 0.004; cu.mieDirectionalG.value = 0.86; cu.sunPosition.value.copy(dirSol); cu.cloudCoverage.value = A.nubes; cu.cloudDensity.value = 0.45; cu.showSunDisc.value = 0;
  const pm = new THREE.PMREMGenerator(renderer), tmp = new THREE.Scene(); tmp.add(cielo);
  const pisoAmb = new THREE.Mesh(new THREE.CircleGeometry(400, 32).rotateX(-Math.PI / 2).translate(0, -12, 0), new THREE.MeshBasicMaterial({ color: C(A.arena ? A.suelo : A.pasto[1]).multiplyScalar(0.35) })); tmp.add(pisoAmb);
  scene.add(cielo);
  // El cielo físico no sabe de crepúsculos: lo cubre una bóveda con los colores del atardecer, y de noche con estrellas y luna.
  const uCielo = { uCubre: { value: 0 }, uCenit: { value: C('#000') }, uHoriz: { value: C('#000') }, uBrillo: { value: C('#000') }, uNube: { value: C('#000') }, uSol: { value: new THREE.Vector3() }, uLuna: { value: new THREE.Vector3(0, 1, 0) }, uEstrellas: { value: 0 }, uNubes: { value: A.nubes } }, uNoche = { value: 0 };
  const boveda = new THREE.Mesh(new THREE.SphereGeometry(880, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { ...uCielo, uT: viento.uT },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `varying vec3 vDir; uniform float uCubre, uEstrellas, uT, uNubes; uniform vec3 uCenit, uHoriz, uBrillo, uNube, uSol, uLuna;
      float azar(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      float az2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ru(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(az2(i), az2(i + vec2(1, 0)), f.x), mix(az2(i + vec2(0, 1)), az2(i + vec2(1, 1)), f.x), f.y); }
      float cumulo(vec2 p) { p += 0.35 * vec2(ru(p * 1.3 + 2.0), ru(p * 1.3 + 8.0)); return ru(p) * 0.5 + ru(p * 2.1 + 5.0) * 0.26 + ru(p * 4.3 + 9.0) * 0.15 + ru(p * 8.9 + 1.0) * 0.09; }
      void main() { vec3 d = normalize(vDir); float h = max(d.y, 0.0), lado = max(dot(normalize(d.xz + 1e-5), normalize(uSol.xz + 1e-5)), 0.0);
        vec3 col = mix(uHoriz, uCenit, pow(h, 0.45)); col += uBrillo * (pow(lado, 3.0) * exp(-h * 4.5) + 0.7 * pow(max(dot(d, normalize(uSol)), 0.0), 22.0));
        vec2 p = d.xz / (h + 0.16) * vec2(1.1, 2.0) + uT * 0.006; float n = cumulo(p), borde = 0.66 - 0.36 * uNubes, masa = smoothstep(borde, borde + 0.16, n);
        // La luz entra por el lado del sol: ese borde queda claro y la panza de la nube, con el azul del cielo
        float sombra = clamp((cumulo(p + normalize(uSol.xz + 1e-5) * 0.22) - n) * 2.6 + 0.45 * smoothstep(borde + 0.08, borde + 0.4, n), 0.0, 1.0);
        col = mix(col, mix(uNube * (0.8 + 0.4 * lado), mix(uNube, uCenit, 0.35) * 0.74, sombra), masa * smoothstep(0.015, 0.12, h) * 0.92);
        if (uEstrellas > 0.0) { vec3 q = d * 130.0, c = floor(q); float a = azar(c), luz = 0.35 + 1.4 * azar(c + 7.0); luz *= 0.8 + 0.2 * sin(uT * (1.5 + 4.0 * azar(c + 3.0)) + a * 900.0);
          col += uEstrellas * vec3(0.75, 0.85, 1.0) * step(0.9875, a) * smoothstep(0.34, 0.05, length(fract(q) - 0.5)) * smoothstep(0.03, 0.25, h) * luz * (1.0 - 0.8 * smoothstep(0.5, 0.75, n));
          float m = dot(d, uLuna); vec3 e1 = normalize(cross(uLuna, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, uLuna); vec2 l = vec2(dot(d, e1), dot(d, e2)) / 0.034; float r = length(l), mar = ru(l * 1.6 + 3.0) * 0.6 + ru(l * 4.0) * 0.4;
          col += uEstrellas * vec3(0.55, 0.68, 1.0) * (0.5 * pow(max(m, 0.0), 420.0) + 0.1 * pow(max(m, 0.0), 40.0)); if (m > 0.0) col = mix(col, vec3(1.0, 0.97, 0.88) * (2.3 - 1.1 * smoothstep(0.42, 0.7, mar)), uEstrellas * smoothstep(1.0, 0.93, r)); }
        gl_FragColor = vec4(col, uCubre);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); boveda.renderOrder = 1; scene.add(boveda);
  const sol = new THREE.DirectionalLight(A.calido, 6.4); sol.castShadow = true; const S = 11; Object.assign(sol.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 70 }); sol.shadow.mapSize.setScalar(calidad >= 1 ? 4096 : 2048); sol.shadow.normalBias = 0.02; sol.shadow.bias = -0.0002; sol.shadow.radius = 2.5; const relleno = new THREE.HemisphereLight('#fff0dc', A.arena ? '#c9a874' : '#6d6a3a', 0.95); scene.add(sol, sol.target, relleno);
  const niebla = { color: C(A.niebla[0]), densidad: A.niebla[1] * 0.75, sol: C(A.calido) }; let entorno = null, elReflejo = null, azReflejo = 0, claroReflejo = 1, primeras = 3;
  const filas = LUZ.map((f) => ({ ...f, luz: C(f.luz ?? A.calido), nie: C(f.nie ?? A.niebla[0]), piso: C(A.arena ? '#c9a874' : '#6d6a3a').lerp(C('#3a4a6e'), f.frio), ...Object.fromEntries(['cenit', 'horiz', 'brillo', 'nube'].map((k) => [k, C(f[k]).multiplyScalar(f.k)])), r: C(f.r) })), base = C(A.niebla[0]), plata = C('#8fb0e6'), pisoDia = C(A.arena ? A.suelo : A.pasto[1]);
  /** Luz según la hora (0..24). Sin hora queda la luz elegida para el escenario. Se puede llamar en cada cuadro: solo rehace los reflejos cuando la luz cambió de verdad. */
  function ponerHora(h) {
    let el = 99, az = 0; if (h !== undefined) { el = 58 * Math.sin((Math.PI * (h - 6)) / 13.5); if (h > 19.5 || h < 6) el = Math.max(el, -58 * Math.min(1, (h > 12 ? h - 19.5 : 6 - h) / 3)); az = 95 + (h - 6) * 13; esfera(cu.sunPosition.value, az, el); } else cu.sunPosition.value.copy(dirSol);
    let i = filas.length - 2; while (i > 0 && el > filas[i].el) i--; const a = filas[i], b = filas[i + 1], u = lim01((a.el - el) / (a.el - b.el)), n = (k) => a[k] + (b[k] - a[k]) * u, noche = 1 - suave(-9, 3, el), deDia = el > -5.5; uNoche.value = noche;
    // El sol se apaga antes de que aparezca la luna: cambiar de una a otro no se ve porque en ese momento no alumbra ninguno
    if (h !== undefined) { const p = ((h - 19.5 + 24) % 24) / 10.5; esfera(uCielo.uLuna.value, 130 + 100 * lim01(p), 22 + 26 * Math.sin(Math.PI * lim01(p))); if (deDia) esfera(dirSol, az, Math.max(el, 6)); else dirSol.copy(uCielo.uLuna.value); }
    const luna = suave(-5.5, -13, el); if (deDia) { sol.color.lerpColors(a.luz, b.luz, u); sol.intensity = n('sol'); niebla.sol.copy(sol.color).multiplyScalar(sol.intensity / 6.4); } else { sol.color.copy(plata); sol.intensity = 5.2 * luna; niebla.sol.copy(sol.color).multiplyScalar(0.12 * luna); }
    uCielo.uCubre.value = n('cubre'); for (const [k, x] of [['uCenit', 'cenit'], ['uHoriz', 'horiz'], ['uBrillo', 'brillo'], ['uNube', 'nube']]) uCielo[k].value.lerpColors(a[x], b[x], u); uCielo.uSol.value.copy(cu.sunPosition.value); uCielo.uEstrellas.value = suave(-3.5, -11, el); boveda.visible = uCielo.uCubre.value > 0.005; cielo.visible = uCielo.uCubre.value < 0.995;
    relleno.color.lerpColors(a.r, b.r, u); relleno.groundColor.lerpColors(a.piso, b.piso, u); relleno.intensity = n('rf'); tinte.value.fromArray(a.tinte).lerp(vec.fromArray(b.tinte), u); niebla.color.lerpColors(a.nie, b.nie, u).lerp(base, 1 - n('mez')); if (scene.fog) scene.fog.color.copy(niebla.color);
    pisoAmb.material.color.copy(pisoDia).multiplyScalar(0.35 * (1 - noche) + 0.02); for (const w of aguas) w.material.uniforms.sunColor.value.copy(sol.color).multiplyScalar(0.1 * sol.intensity); if (primeras-- > 0) boveda.visible = cielo.visible = true; // los primeros cuadros dibujan los dos cielos: así ninguno da un tirón cuando le toca aparecer
    // El reflejo del cielo se rehace de a pasos; entre uno y otro se le ajusta la fuerza según cuánto aclaró u oscureció, para que no se note el escalón
    const claro = 0.02 + (1 - n('cubre')) * n('cl') + n('cubre') * brillo3(uCielo.uCenit.value, uCielo.uHoriz.value, uCielo.uBrillo.value); scene.environmentIntensity = (n('amb') * claro) / claroReflejo;
    if (elReflejo !== null && Math.abs(az - azReflejo) < 26 && Math.abs(Math.max(el, -14) - elReflejo) < (el > 42 ? 5 : el > 24 ? 1.8 : 1.1)) return; elReflejo = Math.max(el, -14); azReflejo = az; claroReflejo = claro; scene.environmentIntensity = n('amb');
    tmp.add(cielo, boveda); const nuevo = pm.fromScene(tmp, 0, 0.1, 1000, { size: 128 }); scene.add(cielo, boveda); entorno?.dispose(); entorno = nuevo; scene.environment = nuevo.texture;
  }

  // ---------- terreno
  const fuera = (x, z) => { const r = Math.hypot(x, z); return suave(15, 46, r) * (A.cumbres ? 7 : e.id === 'pradera' ? 4.5 : 2.2) * (0.55 + 0.45 * Math.sin(x * 0.09 + e.semilla) * Math.cos(z * 0.11)); };
  const alt = (x, z) => altura(x, z) + (mar !== null && orillaMar(z) < 6 ? fuera(x, z) * suave(0, 6, orillaMar(z)) : fuera(x, z));
  const N = 512, datos = new Float32Array(N * N * 4), obj = (t) => e.objetos.filter((o) => o.tipo === t);
  const ruido = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.8 + 1.7 * Math.sin(z * 0.6 + e.semilla)) + 0.25 * Math.sin(z * 1.1 - 1.3 * Math.sin(x * 0.7));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * 2 * AREA, z = ((j + 0.5) / N - 0.5) * 2 * AREA, h = alt(x, z); let g = A.cubre, su = 0;
    if (A.arena === true) g = 0.4 * suave(6, 11, -z + 4 * (ruido(x, z) - 0.5)) * suave(0.45, 0.7, ruido(x * 1.6, z * 1.3)); else if (A.arena === 'orilla') g *= suave(2.2, 5, orillaMar(z) + 2.5 * (ruido(x, z) - 0.5));
    if (A.cubre < 0.8 && !A.arena) g = A.cubre * 1.5 * suave(0.32, 0.72, ruido(x * 1.3, z * 1.2));
    for (const a of e.aguas) g *= suave(0.0, 0.5, Math.hypot(x - a.x, z - a.z) - a.radio);
    for (const o of e.objetos) { const d = Math.hypot(x - o.x, z - o.z); if (o.tipo === 'comida') g *= suave(0.18, 0.4, d); if (o.tipo === 'cama') g *= suave(o.radio * 0.75, o.radio * 0.95, d); if (o.tipo === 'tierra') { const k = 1 - suave(o.radio * 0.65, o.radio * 1.15, d + 0.25 * (ruido(x * 4, z * 4) - 0.5)); g *= 1 - k; su = Math.max(su, k); } if (o.tipo === 'arbusto') g *= suave(o.radio * 0.6, o.radio, d); }
    for (const o of e.obstaculos) { const d = Math.hypot(x - o.x, z - o.z) / o.radio; if (d < 3) { g *= suave(0.9, 1.9, d); su = Math.max(su, (1 - suave(1, 2.6, d)) * 0.6); } }
    let orilla = mar !== null ? 1 - suave(2.5, 4.5, orillaMar(z)) : 0; for (const a of e.aguas) orilla = Math.max(orilla, 1 - suave(0.4, 1.2, Math.hypot(x - a.x, z - a.z) - a.radio)); // solo se moja cerca del agua
    datos.set([h, g, su, orilla], (j * N + i) * 4);
  }
  const mapa = new THREE.DataTexture(datos, N, N, THREE.RGBAFormat, THREE.FloatType); mapa.magFilter = mapa.minFilter = THREE.LinearFilter; mapa.needsUpdate = true;
  const gt = new THREE.PlaneGeometry(2, 2, 300, 300).rotateX(-Math.PI / 2), pt = gt.attributes.position; // más detalle en el centro
  for (let i = 0; i < pt.count; i++) { const f = (u) => Math.sign(u) * (Math.abs(u) * 18 + Math.abs(u) ** 4 * 92), x = f(pt.getX(i)), z = f(pt.getZ(i)); pt.setXYZ(i, x, alt(x, z), z); } gt.computeVertexNormals();
  const mt = new THREE.MeshStandardMaterial({ roughness: 0.96, envMapIntensity: 0.7 });
  mt.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, viento, { uMapa: { value: mapa }, uPasto: { value: C(A.pasto[0]).lerp(C(A.pasto[1]), 0.42) }, uSeca: { value: C(A.pasto[2]) }, uSuelo: { value: C(A.suelo) }, uSuelta: { value: C(A.suelta) }, uMar: { value: mar === null ? 0 : 1 }, uArena: { value: A.arena ? 1 : 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec3 vM; uniform sampler2D uMapa; uniform vec3 uPasto, uSeca, uSuelo, uSuelta; uniform float uT, uMar, uArena;
      ${MANCHAS}
      float hz(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float rz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hz(i), hz(i + vec2(1, 0)), f.x), mix(hz(i + vec2(0, 1)), hz(i + vec2(1, 1)), f.x), f.y); }
      float fz(vec2 p) { return rz(p) * 0.5 + rz(p * 2.03 + 7.1) * 0.27 + rz(p * 4.1 + 3.3) * 0.15 + rz(p * 8.3) * 0.08; }`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec2 uvM = vM.xz / ${(2 * AREA).toFixed(1)} + 0.5; vec4 mz = texture2D(uMapa, clamp(uvM, 0.002, 0.998));
        float n1 = fz(vM.xz * 1.3), n2 = fz(vM.xz * 9.0), n3 = mix(rz(vM.xz * 70.0), 0.5, smoothstep(0.25, 0.9, length(fwidth(vM.xz)) * 70.0));
        vec3 tierra = mix(uSuelo * 0.72, uSuelo * 1.18, n2) * (0.84 + 0.32 * n3);
        tierra = mix(tierra, mix(uSuelta * 0.6, uSuelta * 1.15, n2) * (0.8 + 0.4 * n3), mz.b);
        vec2 man = manchas(vM.xz); vec3 verde = tonoPasto(mix(uPasto * 0.75, uPasto * 1.25, n1), man) * (0.72 + 0.56 * rz(vM.xz * vec2(46.0, 60.0))); verde = mix(verde, uSeca * 0.75, smoothstep(0.55, 0.85, n1) * 0.35);
        float cubre = smoothstep(0.18, 0.62, mz.g + (n2 - 0.5) * 0.5);
        vec3 colS = mix(tierra, verde, cubre);
        float alturaAgua = vM.y - (${NIVEL.toFixed(2)}), ola = uMar * (0.028 * sin(uT * 0.7 + rz(vM.xz * 0.35) * 5.0) + 0.02);
        float moja = 1.0 - smoothstep(0.0, 0.05 + 0.05 * uMar, alturaAgua - max(0.0, ola) + (n1 - 0.5) * 0.03); moja *= mz.a;
        colS *= mix(1.0, 0.5, moja);
        float espuma = uMar * smoothstep(0.012, 0.0, abs(alturaAgua - ola + (n2 - 0.5) * 0.014)) * smoothstep(0.35, 0.6, n2 + 0.25 * n3) * step(4.0, vM.z);
        diffuseColor.rgb = mix(colS, vec3(0.92), espuma * 0.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, moja);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        float alB = (n2 * 0.026 + n3 * 0.003 + uArena * 0.012 * sin(vM.x * 9.0 + vM.z * 26.0 + n1 * 12.0) * (1.0 - cubre)) * (1.0 - moja * 0.7);
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(alB), dhy = dFdy(alB); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1);
        normal = normalize(abs(dt) * normal - sign(dt) * (dhx * r1 + dhy * r2) * 1.0 * (1.0 - smoothstep(4.0, 14.0, length(vViewPosition))));`);
  };
  const terreno = new THREE.Mesh(gt, mt); terreno.receiveShadow = true; terreno.frustumCulled = false; scene.add(terreno);

  // ---------- agua con reflejo real
  const normalAgua = (() => { const n = 256, d = new Uint8Array(n * n * 4), h = (x, y) => { let s = 0; for (const [a, b, f] of [[3, 2, 0.3], [-5, 4, 1.7], [7, -6, 2.9], [11, 9, 0.7], [-13, 12, 4.1], [17, -19, 2.2]]) s += Math.sin(((x * a + y * b) / n) * 6.283 + f) / (Math.abs(a) + Math.abs(b)); return s; }; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * 9, dy = (h(x, y + 1) - h(x, y - 1)) * 9, l = Math.hypot(dx, dy, 1); d.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * n + x) * 4); } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  const poner = (geo, x, z, tam, color, dist) => { const w = new Water(geo, { textureWidth: 768, textureHeight: 768, waterNormals: normalAgua, sunDirection: dirSol, sunColor: C(A.calido).multiplyScalar(0.6), waterColor: C(color), distortionScale: dist, fog: false }); w.material.uniforms.sunDirection.value = dirSol; w.rotation.x = -Math.PI / 2; w.position.set(x, NIVEL, z); w.material.uniforms.size.value = tam; scene.add(w); aguas.push(w); return w; };
  e.aguas.forEach((a) => poner(new THREE.CircleGeometry(e.id === 'jardin' ? a.radio + 0.02 : a.radio + 0.4, 64), a.x, a.z, 9, A.arena ? '#1d6f78' : '#1e3a34', 0.55));
  if (e.id === 'jardin') aguas[0].position.y = 0.05;
  if (mar !== null) poner(new THREE.PlaneGeometry(700, 340), 0, mar + 168, 3.2, '#0f6d80', 2.2);

  // ---------- plantas y piedras
  const poner3 = (geo, mat, lista, prof, sombra = true) => { if (!lista.length) return; const im = new THREE.InstancedMesh(geo, mat, lista.length); lista.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = sombra; im.receiveShadow = true; im.frustumCulled = false; if (prof) im.customDepthMaterial = prof; scene.add(im); return im; };
  const M = (x, z, s, giro = R() * 6.28, dy = 0, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, alt(x, z) + dy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro), new THREE.Vector3(s, sy, s));
  const especies = { arbol: [arbol, 'hojas', 0.3, '#6b5643'], pino: [pino, 'aguja', 0.27, '#5b4030'], palmera: [palmera, 'fronda', 0.2, '#8d7759'] };
  const lejos = []; if (A.lejos) { const q = Math.round((A.pocosLejos ? 26 : e.id === 'bosque' ? 150 : A.arena ? 34 : 80) * Math.min(1, calidad + 0.2)); for (let i = 0; i < q; i++) { const a = R() * 6.28, d = 17.5 + R() ** 0.8 * 34, x = Math.cos(a) * d, z = Math.sin(a) * d; if (orillaMar(z) < 3.5) continue; lejos.push([x, z, 0.85 + R() * 0.55]); } }
  for (const [clase, [f, tex, radio, cor]] of Object.entries(especies)) {
    const mios = e.obstaculos.filter((o) => o.clase === clase), l = A.lejos === clase ? lejos : []; if (!mios.length && !l.length) continue;
    const map = tex === 'aguja' ? textura(tex) : textura(tex, A.hojas), hoja = materialHoja(map, { fuerza: 1, brillo: 0.9 }), cort = textura('corteza', cor), mad = materialHoja(cort, { corte: 0, brillo: 0 }); mad.alphaToCoverage = false; mad.side = THREE.FrontSide; mad.roughness = 0.95;
    for (let v = 0; v < 3; v++) { const g = f(v * 13 + 5), li = mios.filter((_, i) => i % 3 === v).map((o) => M(o.x, o.z, o.radio / radio)); poner3(g.madera, mad, li, mad.userData.prof); poner3(g.hoja, hoja, li, hoja.userData.prof); }
    if (l.length) { const g = f(77, clase === 'palmera' ? undefined : 0.34), li = l.map(([x, z, s]) => M(x, z, s)); poner3(g.madera, mad, li, null, false); poner3(g.hoja, hoja, li, null, false); }
  }
  const mr = new THREE.MeshStandardMaterial({ color: A.arena ? '#9a8a76' : '#8b8880', roughness: 0.93 });
  mr.onBeforeCompile = (s) => { s.uniforms.uMusgo = { value: A.arena ? 0 : e.id === 'bosque' ? 1 : 0.55 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying vec3 vRn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position + instanceMatrix[3].xyz; vRn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR, vRn; uniform float uMusgo; float hr(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float rr(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hr(i), hr(i + vec3(1,0,0)), f.x), mix(hr(i + vec3(0,1,0)), hr(i + vec3(1,1,0)), f.x), f.y), mix(mix(hr(i + vec3(0,0,1)), hr(i + vec3(1,0,1)), f.x), mix(hr(i + vec3(0,1,1)), hr(i + vec3(1,1,1)), f.x), f.y), f.z); }')
      .replace('#include <color_fragment>', 'float a1 = rr(vR * 5.0), a2 = rr(vR * 22.0), a3 = rr(vR * 80.0); diffuseColor.rgb *= 0.55 + 0.5 * a1 + 0.3 * a2 + 0.15 * a3; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.15, 0.03) * (0.7 + a2), uMusgo * smoothstep(0.35, 0.8, vRn.y + (a1 - 0.5) * 0.9));'); };
  const piedras = [...e.obstaculos.filter((o) => o.clase === 'roca').map((o) => [o.x, o.z, o.radio]), ...e.objetos.filter((o) => o.tipo === 'roca').map((o) => [o.x, o.z, o.radio * 0.85])];
  for (let i = 0; i < (A.cumbres ? 160 : 60); i++) { const a = R() * 6.28, d = R() ** 0.5 * 22, x = Math.cos(a) * d, z = Math.sin(a) * d; if (orillaMar(z) > 0.5 && !e.aguas.some((w) => Math.hypot(x - w.x, z - w.z) < w.radio - 0.4)) piedras.push([x, z, 0.03 + R() ** 3 * 0.1]); }
  for (const a of e.aguas) for (let i = 0; i < 22; i++) { const t = R() * 6.28, d = a.radio - 0.42 + R() * 0.3; piedras.push([a.x + Math.cos(t) * d, a.z + Math.sin(t) * d, 0.04 + R() ** 2 * 0.09]); }
  for (let v = 0; v < 3; v++) poner3(piedra(v + 3), mr, piedras.filter((_, i) => i % 3 === v).map(([x, z, s]) => M(x, z, s, undefined, s * 0.12, s * (0.75 + R() * 0.4))));
  if (A.helechos) { const l = []; for (let i = 0; i < A.helechos * 3 && l.length < A.helechos; i++) { const a = R() * 6.28, d = 3.5 + R() * 15, x = Math.cos(a) * d, z = Math.sin(a) * d; if (orillaMar(z) < 4 || e.objetos.some((o) => Math.hypot(o.x - x, o.z - z) < o.radio + 0.5) || !e.obstaculos.some((o) => Math.hypot(o.x - x, o.z - z) < 1.6)) continue; l.push(M(x, z, 0.75 + R() * 0.7)); } const h = materialHoja(textura('fronda', 95), { fuerza: 1.4 }); poner3(helecho(3), h, l, h.userData.prof); }
  const hArb = materialHoja(textura('hojas', A.hojas + 6), { fuerza: 0.6 }); obj('arbusto').forEach((o, i) => poner3(e.id === 'bosque' ? helecho(i + 9) : arbusto(i + 2, o.radio), hArb.userData.b ??= e.id === 'bosque' ? materialHoja(textura('fronda', 95)) : hArb, e.id === 'bosque' ? Array.from({ length: 14 }, () => { const a = R() * 6.28, d = R() ** 0.5 * o.radio * 0.8; return M(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, 1.3 + R() * 0.7); }) : [M(o.x, o.z, 1)], hArb.userData.prof));
  // Flores
  const matas = [['#f7f4ee', '#e8b530', 13], ['#d6382b', '#1c1410', 5], ['#8d6fd1', '#e9c84f', 6], ['#f08fb0', '#f3d25a', 5]], porFlor = [[], [], [], []];
  const flor = (x, z, t, s = 1) => { if (orillaMar(z) > 2 && !e.aguas.some((w) => Math.hypot(x - w.x, z - w.z) < w.radio + 0.25)) porFlor[t].push([x, z, s]); };
  obj('flores').forEach((o, k) => { const t = /amapola/.test(o.nombre) ? 1 : /margarita/.test(o.nombre) ? 0 : /lavanda|altura/.test(o.nombre) ? 2 : /rosal|hibisco/.test(o.nombre) ? 3 : k % 4; for (let i = 0; i < 95; i++) { const a = R() * 6.28, d = R() ** 0.6 * o.radio * 1.25; flor(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, R() < 0.85 ? t : (t + 1) % 4, 1 + R() * 0.35); } });
  for (let i = 0; i < (A.silvestres ?? 40); i++) { const a = R() * 6.28, d = 2 + R() ** 0.5 * 15; if (!A.arena) flor(Math.cos(a) * d, Math.sin(a) * d, R() < 0.6 ? 0 : 1 + Math.floor(R() * 3), 0.6 + R() * 0.4); }
  porFlor.forEach((l, t) => { if (!l.length) return; const h = A.alto * 1.25 + 0.05, cab = new THREE.PlaneGeometry(0.075, 0.075).rotateX(-1.05).translate(0, h, 0), tallo = new THREE.PlaneGeometry(0.006, h).translate(0, h / 2, 0), pon = (g, f) => g.setAttribute('aFlex', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).map((_, i) => g.attributes.position.getY(i) * f), 1)) && g;
    const ms = l.map(([x, z, s]) => M(x, z, s)); const mf = materialHoja(textura('flor', ...matas[t]), { fuerza: 2.4, brillo: 1.2 }); poner3(pon(cab, 1), mf, ms, null, false); const mv = materialHoja(null, { fuerza: 2.4, corte: 0, color: '#4f7a2c' }); mv.alphaToCoverage = false; poner3(pon(tallo, 1), mv, ms, null, false); });
  // Pasto cercano denso y lejano más ralo
  if (A.cubre > 0 || A.arena) { const op = { mapa, area: AREA, foco, mascotas, colores: A.pasto }; scene.add(pasto({ ...op, n: Math.round(300_000 * calidad), lado: 15, ancho: 0.0135, alto: A.alto })); scene.add(pasto({ ...op, n: Math.round(130_000 * calidad), lado: 50, ancho: 0.034, alto: A.alto * 1.12, cerca: 5.2 })); }
  // Cumbres nevadas al fondo
  if (A.cumbres) { const g = new THREE.PlaneGeometry(1, 1, 260, 40), p = g.attributes.position, n = (a, k) => Math.abs(Math.sin(a * 3.1 + k) * 0.5 + Math.sin(a * 7.3 + k * 2.1) * 0.28 + Math.sin(a * 15.7 + k) * 0.14 + Math.sin(a * 37 + k * 5) * 0.06); for (let i = 0; i < p.count; i++) { const a = (p.getX(i) + 0.5) * 6.283, k = p.getY(i) + 0.5, d = 120 + k * 190; p.setXYZ(i, Math.cos(a) * d, -4 + 105 * Math.sin(Math.min(1, k * 1.25) * 1.57) * (0.25 + 0.85 * n(a + k * 0.5, 1.3)) * (0.6 + 0.4 * n(a * 2 + k * 4, k * 3)), Math.sin(a) * d); } g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM, vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position; vNm = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM, vNm;').replace('#include <color_fragment>', 'float q = sin(vM.x * 0.31) * sin(vM.z * 0.27) * 5.0 + sin(vM.x * 1.1 + vM.y) * 2.0; diffuseColor.rgb = mix(vec3(0.05, 0.09, 0.045), mix(vec3(0.24, 0.23, 0.23), vec3(0.88, 0.92, 0.98), smoothstep(38.0, 52.0, vM.y + q) * smoothstep(0.25, 0.6, abs(normalize(vNm).y) + 0.1)), smoothstep(9.0, 24.0, vM.y + q));'); }; const c = new THREE.Mesh(g, m); c.frustumCulled = false; scene.add(c); }

  // ---------- objetos con los que se vive
  const mat = (color, roughness = 0.7, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...x }), sombra = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; };
  const grupoEn = (o, ...h) => { const g = new THREE.Group(); g.add(...h); g.position.set(o.x, alt(o.x, o.z), o.z); scene.add(sombra(g)); return g; };
  obj('comida').forEach((o) => { const perfil = [[0.05, 0], [0.135, 0], [0.12, 0.055], [0.108, 0.06], [0.1, 0.03], [0, 0.024]].map((p) => new THREE.Vector2(...p)); const com = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 8, 6), mat('#7a4a26', 0.9), 90), r = rng(4), m = new THREE.Matrix4(); for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.085; com.setMatrixAt(i, m.makeTranslation(Math.cos(a) * d, 0.032 + r() * 0.016 * (1 - d * 8), Math.sin(a) * d)); } cosas.comida = grupoEn(o, new THREE.Mesh(new THREE.LatheGeometry(perfil, 40), new THREE.MeshPhysicalMaterial({ color: '#d9553c', roughness: 0.3, clearcoat: 0.6 })), com); });
  obj('cama').forEach((o) => { const g = new THREE.PlaneGeometry(o.radio * 1.9, o.radio * 1.5, 40, 32).rotateX(-Math.PI / 2), p = g.attributes.position, m = alt(o.x, o.z); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, alt(o.x + x, o.z + z) - m + 0.018 + 0.008 * Math.sin(x * 11 + z * 5) * Math.sin(z * 9)); } g.computeVertexNormals(); const t = document.createElement('canvas'); t.width = t.height = 256; const c = t.getContext('2d'), [a, b] = A.arena ? ['#e9e3d2', '#2f7f93'] : ['#b8473a', '#e9dcc0']; c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.globalAlpha = 0.55; c.fillStyle = b; for (let i = 0; i < 8; i++) { c.fillRect(i * 32, 0, 15, 256); if (!A.arena) c.fillRect(0, i * 32, 256, 15); } const tx = new THREE.CanvasTexture(t); tx.colorSpace = THREE.SRGBColorSpace; const musgo = /musgo|refugio|sombra/.test(o.nombre); grupoEn(o, new THREE.Mesh(g, musgo ? mat(A.arena ? '#c9b07e' : '#46602a', 1) : mat('#ffffff', 0.95, { map: tx, side: THREE.DoubleSide }))); });
  obj('tronco').forEach((o) => { if (e.id === 'parque') { const w = mat('#8a5a34', 0.7), f = mat('#2b2d2f', 0.45, { metalness: 0.6 }), g = []; for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.035, 0.095), w); t.position.set(0, 0.42, -0.17 + i * 0.112); g.push(t); } for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.095, 0.03), w); t.position.set(0, 0.56 + i * 0.115, -0.25 - i * 0.025); g.push(t); } for (const x of [-0.62, 0.62]) for (const z of [-0.22, 0.18]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.44, 10), f); t.position.set(x, 0.2, z); g.push(t); } grupoEn(o, ...g).rotation.y = 0.5; } else { const g = new THREE.CylinderGeometry(0.2, 0.25, o.radio * 2, 22, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.06 * Math.sin(a * 5 + p.getY(i) * 3) + 0.03 * Math.sin(a * 11); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); g.rotateZ(Math.PI / 2).translate(0, 0.17, 0); const co = textura('corteza', A.arena ? '#b3a48e' : '#6d5540'); const cap = mat('#b48a5a', 0.9); grupoEn(o, new THREE.Mesh(g, [mat('#ffffff', 0.95, { map: co }), cap, cap])).rotation.y = 0.6; } });
  if (e.id === 'jardin') { const a = e.aguas[0], perfil = [[a.radio - 0.02, 0], [a.radio + 0.2, 0], [a.radio + 0.2, 0.16], [a.radio + 0.02, 0.18], [a.radio - 0.02, 0.0]].map((p) => new THREE.Vector2(...p)); grupoEn({ x: a.x, z: a.z }, new THREE.Mesh(new THREE.LatheGeometry(perfil, 64), mat('#b9b2a4', 0.85))).position.y = NIVEL; }

  // Pelota y mariposa
  const pelota = new THREE.Group(), tp = document.createElement('canvas'); tp.width = 512; tp.height = 256; { const c = tp.getContext('2d'); c.fillStyle = '#c9dd2f'; c.fillRect(0, 0, 512, 256); const r = rng(2); for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.5 ? '#b4c825' : '#dcec58'; c.fillRect(r() * 512, r() * 256, 2, 2); } c.strokeStyle = '#f4f4ea'; c.lineWidth = 11; c.beginPath(); for (let x = 0; x <= 512; x += 4) c.lineTo(x, 128 + 62 * Math.sin((x / 512) * 12.566)); c.stroke(); }
  const txp = new THREE.CanvasTexture(tp); txp.colorSpace = THREE.SRGBColorSpace; const bola = new THREE.Mesh(new THREE.SphereGeometry(0.06, 40, 28), mat('#ffffff', 0.95, { map: txp })); pelota.add(bola); scene.add(sombra(pelota));
  const ala = document.createElement('canvas'); ala.width = ala.height = 128; { const c = ala.getContext('2d'); const d = (x, y, rx, ry, g) => { c.fillStyle = '#1a120c'; c.beginPath(); c.ellipse(x, y, rx, ry, g, 0, 7); c.fill(); c.fillStyle = '#f59a23'; c.beginPath(); c.ellipse(x - 3, y, rx * 0.8, ry * 0.76, g, 0, 7); c.fill(); }; d(66, 42, 60, 33, -0.4); d(50, 92, 42, 28, 0.5); c.fillStyle = '#fff'; for (const [x, y] of [[112, 20], [116, 34], [104, 12]]) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); } }
  const tal = new THREE.CanvasTexture(ala); tal.colorSpace = THREE.SRGBColorSpace; const mal = new THREE.MeshStandardMaterial({ map: tal, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.6 }), mariposa = new THREE.Group(), alas = [1, -1].map((s) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.075).translate(0.03, 0, 0).rotateX(-Math.PI / 2), mal); if (s < 0) g.scale.x = -1; g.add(m); mariposa.add(g); return g; }); mariposa.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.035, 4, 8).rotateX(Math.PI / 2), mat('#1a120c'))); scene.add(sombra(mariposa));
  // Polvo y polen a contraluz
  const np = 260, gp = new THREE.BufferGeometry(), dp = new Float32Array(np * 3); for (let i = 0; i < np; i++) dp.set([R() * 12, R() * 2.4, R() * 12], i * 3); gp.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const mpv = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...viento, uFoco: foco, uAlto: { value: 1000 }, uNoche, uBichos: { value: A.arena === true ? 0 : 1 } }, vertexShader: 'uniform float uT, uAlto, uNoche, uBichos; uniform vec3 uFoco; varying float vA, vN; void main() { vec3 p = position; float az = fract(position.x * 7.13 + position.z * 3.71), lu = uNoche * uBichos; vN = lu; p += lu * vec3(0.5 * sin(uT * 0.31 + az * 40.0), -0.35 * position.y + 0.2 * sin(uT * 0.47 + az * 17.0), 0.5 * cos(uT * 0.27 + az * 23.0)); p.x += uT * 0.11 + 0.15 * sin(uT * 0.7 + p.z * 3.0); p.y += 0.12 * sin(uT * 0.5 + p.x * 2.0); p.xz += 12.0 * floor((uFoco.xz - p.xz) / 12.0 + 0.5); p.y += uFoco.y + 0.05; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uAlto * mix(0.0055, 0.03, lu) / -m.z, 1.0, 9.0 + 16.0 * lu); vA = mix(0.35 + 0.35 * sin(uT * 1.3 + position.x * 9.0), step(az, 0.3) * 1.5 * pow(max(0.0, sin(uT * (0.7 + az) + az * 60.0)), 5.0), lu) * (1.0 - uNoche * (1.0 - uBichos)); vA *= smoothstep(0.4, 1.4, -m.z); }', fragmentShader: 'varying float vA, vN; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.6) * smoothstep(0.5, 0.0, d), vec3(0.75, 1.0, 0.22) * (pow(smoothstep(0.5, 0.0, d), 2.5) + 3.0 * smoothstep(0.12, 0.02, d)), vN) * vA * 0.5, 1.0); }' });
  const polvo = new THREE.Points(gp, mpv); polvo.frustumCulled = false; scene.add(polvo);

  const previa = new THREE.Vector3(), eje = new THREE.Vector3(), q = new THREE.Quaternion(); let cesped = null;
  ponerHora(hora);
  return {
    scene, sol, cielo, dirSol, ponerHora, noche: () => uNoche.value,
    /** El reflejo del agua dibuja el mundo otra vez: se hace sin pasto ni pelo y uno de cada `cada` cuadros. */
    reflejos(cada) { aguas.forEach((w) => { const pintar = (w.userData.pintar ??= w.onBeforeRender); let n = 0; w.onBeforeRender = (...a) => { if (n++ % cada) return; const quitar = []; scene.traverse((o) => { if (o.visible && ((o.isSkinnedMesh && o.renderOrder > 0) || o.geometry?.attributes.aRaiz)) { o.visible = false; quitar.push(o); } }); pintar.apply(w, a); for (const o of quitar) o.visible = true; }; }); },
    /** Parte del pasto que se dibuja, de 0 a 1. */
    pasto(parte) { if (!cesped) { cesped = []; scene.traverse((o) => { const g = o.geometry; if (g?.isInstancedBufferGeometry && g.attributes.aRaiz) cesped.push(g); }); } for (const g of cesped) g.instanceCount = Math.round(g.attributes.aRaiz.count * parte); },
    aspecto: A, alt, pelota, mariposa, niebla,
    /** @param c cuadro de la simulación  @param f punto que interesa  @param bocas id -> Object3D de la boca */
    actualizar(t, c, f, bocas = {}) {
      viento.uT.value = t; cu.time.value = t; foco.value.copy(f); aguas.forEach((w) => { w.material.uniforms.time.value = t * 0.35; });
      const paso = 22 / sol.shadow.mapSize.x * 8, cx = Math.round(f.x / paso) * paso, cz = Math.round(f.z / paso) * paso; sol.target.position.set(cx, 0, cz); sol.position.set(cx, 0, cz).addScaledVector(dirSol, 34);
      const ids = Object.keys(c.mascotas), aMano = (k) => (c.mascotas[k].x - f.x) ** 2 + (c.mascotas[k].z - f.z) ** 2, cerca = ids.length > 4 ? [...ids].sort((a, b) => aMano(a) - aMano(b)) : ids; // el pasto se aplasta bajo las cuatro más cercanas
      mascotas.value.forEach((v, i) => { const m = c.mascotas[cerca[i]]; if (m) v.set(m.x, m.z, /echado|dormido/.test(m.postura) ? 0.42 : 0.24, 0); else v.set(999, 999, 0.001, 0); });
      const quien = ids.find((k) => c.mascotas[k].pelota);
      if (quien && bocas[quien]) { bocas[quien].getWorldPosition(pelota.position); } else {
        pelota.position.set(c.pelota[0], c.pelota[1] - 0.015, c.pelota[2]); eje.subVectors(pelota.position, previa); const d = Math.hypot(eje.x, eje.z); if (d > 1e-5 && d < 0.5) bola.quaternion.premultiply(q.setFromAxisAngle(eje.set(eje.z, 0, -eje.x).normalize(), d / 0.06)); }
      previa.copy(pelota.position);
      const [bx, by, bz] = c.bicho, dx = bx - mariposa.position.x, dz = bz - mariposa.position.z; if (Math.hypot(dx, dz) > 1e-4) mariposa.rotation.y = Math.atan2(dx, dz); mariposa.position.set(bx, by, bz); const al = 0.25 + 0.95 * Math.abs(Math.sin(t * 21)); alas.forEach((a, i) => { a.rotation.z = i ? -al : al; });
    },
  };
}
