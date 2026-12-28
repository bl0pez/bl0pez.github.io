// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Vista en vivo para la web: recibe instantáneas de la API, sigue la vida de cada mascota en el navegador y la dibuja.
// Lo que pasa aquí no se guarda: la memoria oficial la lleva el servidor.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { crearPerro } from './perro.js';
import { Animador, aplicarPose, mezclarPose } from './animador.js';
import { crearMundo } from './mundo3d.js';
import { PaseCine } from './cine.js';
import { Sonido } from './sonido.js';
import * as N from '../nucleo/index.js';

const NIVELES = {
  alta: { calidad: 0.5, capas: 13, paso: 0.0175, dpr: 1.25, cine: true, mascotas: 3 },
  ligera: { calidad: 0.28, capas: 8, paso: 0.0205, dpr: 1.5, cine: false, mascotas: 2 },
};
const COLLARES = ['#c8372d', '#2f6fb5', '#6a3f9c', '#e0a52e'];
const VISTAS = [{ dist: 2.6, alza: 0.16 }, { dist: 1.25, alza: 0.1, cara: true }, { dist: 5.5, alza: 0.42 }];
// Si el equipo no llega a 52 cuadros por segundo se alivia de a un paso, empezando por lo que menos se nota. Cada valor es la parte que queda.
const ALIVIOS = [{ dpr: 0.86 }, { pasto: 0.7 }, { capas: 0.65 }, { dpr: 0.74 }, { sombra: 2 }, { pasto: 0.45 }, { capas: 0.4 }, { dpr: 0.6 }];
const LENTO = 19; // milisegundos por cuadro
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const respiro = () => new Promise((ok) => setTimeout(ok)); // deja que la página pinte y responda entre dos trabajos largos

/** Un teléfono recibe menos pasto y sin efectos de cámara. */
export const nivelSugerido = () => (matchMedia('(pointer: coarse)').matches || innerWidth < 800 || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'ligera' : 'alta');
export const cuantasCaben = (nivel) => NIVELES[nivel].mascotas;

/**
 * @param animales [{ apariencia, estado, numero }]: la primera es la protagonista. `numero` le fija el color del collar.
 * @param alivio cuántos pasos de alivio trae de entrada (lo que devolvió `alivio()` en otra vista).
 * @param alDibujar recibe en cada cuadro dónde va el nombre de cada mascota: [{ id, nombre, x, y, visible, dist }].
 * @param dia minutos que dura un día entero, para ver pasar la mañana, el atardecer y la noche. 0: la hora de verdad.
 * @param margen () => ({ derecha, abajo }): píxeles tapados por la interfaz, para centrar a la mascota en lo que queda libre.
 */
/** Un día entero en pocos minutos. Cada tramo empieza a una hora y ocupa una parte del ciclo: el amanecer y el atardecer pasan despacio y la noche más rápido. */
const TRAMOS = [[5, 0.15], [7.5, 0.35], [16.5, 0.27], [20.5, 0.23], [29, 0]];
function horaDelCiclo(desde, parte) {
  let u = 0; const h = desde < 5 ? desde + 24 : desde; for (let i = 0; i < 4; i++) { const [a, p] = TRAMOS[i], b = TRAMOS[i + 1][0]; if (h >= b) u += p; else { u += (p * (h - a)) / (b - a); break; } }
  u = (u + parte) % 1; for (let i = 0; i < 4; i++) { const [a, p] = TRAMOS[i]; if (u < p || i === 3) return (a + ((TRAMOS[i + 1][0] - a) * u) / p) % 24; u -= p; }
}

export async function crearVista({ lienzo, animales, nivel = nivelSugerido(), hora, dia = 0, ritmo = 1, semilla = Date.now() % 1e9, margen = () => ({}), alAvanzar = () => {}, alDibujar, alivio = 0, senal, captura = false }) {
  const cfg = NIVELES[nivel], ahora = Date.now(), huso = -new Date().getTimezoneOffset() / 60;
  const inicio = hora === undefined ? ahora : new Date(ahora).setHours(Math.floor(hora), Math.round((hora % 1) * 60), 0, 0);
  const cortar = () => { if (senal?.aborted) throw new DOMException('Vista cancelada', 'AbortError'); };
  const lugar = animales[0].estado.escenario, camas = N.crearEscenario(lugar).objetos.filter((o) => o.tipo === 'cama');
  const venia = new Map(), ocupados = new Map();
  const estados = animales.map(({ estado }, i) => {
    const e = structuredClone(estado), yo = animales[0].estado.posicion;
    if (e.actividad && e.actividad.fin > ahora) venia.set(e.id, e.actividad);
    // Si dormía, aparece ya en su cama; las visitas llegan cerca de la protagonista.
    if (venia.get(e.id)?.accion === 'dormir') { const c = camas.sort((a, b) => Math.hypot(a.x - e.posicion.x, a.z - e.posicion.z) - Math.hypot(b.x - e.posicion.x, b.z - e.posicion.z))[i % Math.max(1, camas.length)]; if (c) { const n = ocupados.get(c) ?? 0, [x, z] = N.SITIOS_CAMA[n % N.SITIOS_CAMA.length]; ocupados.set(c, n + 1); Object.assign(e.posicion, { x: c.x + x, z: c.z + z, rumbo: yo.rumbo + n * 0.25 }); } }
    else if (i && Math.hypot(e.posicion.x - yo.x, e.posicion.z - yo.z) > 6) Object.assign(e.posicion, { x: yo.x + Math.sin(i * 2.4) * 3.2, z: yo.z + Math.cos(i * 2.4) * 3.2 });
    return e;
  });
  const horaInicio = (((inicio / 3.6e6 + huso) % 24) + 24) % 24; let sim = null;
  const reloj = () => { const t = sim?.mundo.t ?? 0; return dia ? horaDelCiclo(horaInicio, t / (dia * 60)) : (horaInicio + (t * ritmo) / 3600) % 24; };
  sim = new N.Simulacion({ escenario: lugar, estados, semilla, ahora: inicio, ritmo, huso, noche: dia ? () => N.noche(reloj() * 3.6e6, 0) : undefined }); const esc = sim.mundo.escenario, suelo = (x, z) => N.alturaSuelo(esc, x, z);
  for (const m of sim.mascotas) { const a = venia.get(m.id); if (a) m.retomar(a.accion, a.con); m.estado.actividad = null; }

  alAvanzar('Preparando el lugar'); await respiro(); cortar();
  const r = new THREE.WebGLRenderer({ canvas: lienzo, powerPreference: 'high-performance', antialias: !cfg.cine, preserveDrawingBuffer: captura });
  const vistas = {}; let co, cine, vivo = true, pedido = 0, observador, son = null;
  const cerrar = () => {
    if (!vivo) return; vivo = false; sonar(null); cancelAnimationFrame(pedido); observador?.disconnect(); document.removeEventListener('visibilitychange', alternar);
    mundo?.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); }); co?.dispose(); r.dispose(); r.forceContextLoss();
  };
  let mundo;
  try {
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.68; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    mundo = crearMundo({ escenario: esc, altura: suelo, renderer: r, calidad: cfg.calidad, hora: reloj() });
    mundo.reflejos(cfg.cine ? 1 : 2);
    if (!cfg.cine) mundo.scene.fog = new THREE.FogExp2(mundo.niebla.color, mundo.niebla.densidad * 0.8);
    for (const [i, m] of sim.mascotas.entries()) {
      alAvanzar(i ? `Llega ${m.nombre}` : `Despertando a ${m.nombre}`); await respiro(); cortar();
      const p = crearPerro(animales[i].apariencia, { capas: cfg.capas, paso: cfg.paso, collar: COLLARES[(animales[i].numero ?? i) % COLLARES.length] });
      mundo.scene.add(p.grupo); vistas[m.id] = { p, an: new Animador(p, suelo, i + 3), pelo: p.grupo.children.filter((o) => o.isSkinnedMesh && o.renderOrder > 0), parte: 0, alto: null };
    }
  } catch (e) { cerrar(); throw e; }

  const cam = new THREE.PerspectiveCamera(34, 1, 0.06, 1500);
  if (cfg.cine) { cine = new PaseCine(mundo.scene, cam, mundo); co = new EffectComposer(r); co.addPass(cine); co.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.1, 0.5, 1.35)); co.addPass(new OutputPass()); }
  let sigue = sim.mascotas[0], modo = 0, giro = sigue.mov.rumbo + 0.7, alza = VISTAS[0].alza, dist = VISTAS[0].dist, distS = 3.4, ancho = 0, alto = 0, desvio = null;
  const objetivo = new THREE.Vector3(sigue.x, suelo(sigue.x, sigue.z) + 0.25, sigue.z), cab = new THREE.Vector3(), pies = new THREE.Vector3(), meta = new THREE.Vector3(), poses = {};
  // La cámara no atraviesa troncos, rocas ni arbustos: busca el ángulo libre más cercano y, mientras gira, se acerca.
  // Un tronco fino pegado a la mascota apenas se nota; si está más cerca de la cámara, la cámara se pone delante.
  const bultos = [...esc.obstaculos, ...esc.objetos.filter((o) => ['arbusto', 'roca', 'tronco'].includes(o.tipo))]; let distV = 3.4;
  const libre = (g, hasta, finos = true, dx = 0, dz = 0) => bultos.reduce((d, b) => { const x = b.x - objetivo.x - dx, z = b.z - objetivo.z - dz, a = x * Math.sin(g) + z * Math.cos(g), l = Math.abs(x * Math.cos(g) - z * Math.sin(g)), R = b.radio + 0.3; if (a <= 0 || l >= R) return d; const s = Math.sqrt(R * R - l * l); return !finos && b.radio < 0.55 && hasta > a + s && a - s < 1.1 ? d : Math.min(d, Math.max(0, a - s)); }, hasta);
  function esquivar(dt, f) {
    const largo = distS * Math.cos(alza); // Mira también dónde estará en medio segundo y en uno: si corre hacia un árbol, la cámara empieza a girar antes.
    const vx = Math.sin(f.rumbo) * f.vel, vz = Math.cos(f.rumbo) * f.vel, nota = (g) => Math.min(...[0, 0.5, 1].map((t) => libre(g, largo, true, vx * t, vz * t) + t * 0.4));
    if (!arrastra) { let mejor = 0, n = nota(giro); if (n < largo) for (let g = 0.15; g < 3.2; g += 0.15) for (const o of [g, -g]) { const k = nota(giro + o) - 0.2 * g; if (k > n) { n = k; mejor = o; } } giro += Math.max(-1, Math.min(1, mejor)) * (1 - Math.exp(-dt * 4)); }
    const cabe = Math.min(distS, Math.max(1, libre(giro, largo, false) - 0.1) / Math.cos(alza)); distV += (cabe - distV) * (1 - Math.exp(-dt * (cabe < distV ? 14 : 3)));
  }
  // Lo que se puede aliviar: resolución, pasto, capas de pelo y cada cuántos cuadros se rehacen las sombras.
  const dprBase = Math.min(devicePixelRatio, cfg.dpr); let aliviado = 0, dpr = dprBase, partePelo = 1, cadaSombra = 1;
  function aliviar(n) {
    aliviado = lim(n, 0, ALIVIOS.length); const a = Object.assign({ dpr: 1, pasto: 1, capas: 1, sombra: 1 }, ...ALIVIOS.slice(0, aliviado)), nuevo = dprBase * a.dpr;
    mundo.pasto(a.pasto); partePelo = a.capas; cadaSombra = a.sombra; if (nuevo !== dpr) { dpr = nuevo; medir(); }
  }
  // De lejos sobran la mitad de las capas de pelo: no se distinguen y cuestan lo mismo.
  function peinar(v, d) { const lejos = v.lejos ? d > 4 : d > 4.6, parte = partePelo * (lejos ? 0.5 : 1); if (parte === v.parte) return; v.lejos = lejos; v.parte = parte; v.pelo.forEach((o, i) => (o.visible = Math.floor((i + 1) * parte) !== Math.floor(i * parte))); }
  const lejania = () => (ancho < alto ? 1.45 : 1);
  function medir() {
    const c = lienzo.parentElement.getBoundingClientRect(); if (!c.width || !c.height) return;
    ancho = c.width; alto = c.height; r.setPixelRatio(dpr); r.setSize(ancho, alto, false); co?.setPixelRatio(dpr); co?.setSize(ancho, alto); cam.aspect = ancho / alto; desvio = null;
  }
  function encuadrar() {
    const { derecha = 0, abajo = 0 } = margen(), k = `${derecha}/${abajo}`; if (k === desvio) return; desvio = k;
    cam.setViewOffset(ancho, alto, derecha / 2, abajo / 2, ancho, alto); // también recalcula la proyección
  }
  medir(); observador = new ResizeObserver(medir); observador.observe(lienzo.parentElement);

  // Un dedo gira, dos acercan. Lo arrastrado se gasta a lo largo de unos cuadros: así el giro no va a saltos y se desliza al soltar.
  const dedos = new Map(), falta = { x: 0, y: 0 }; let arrastra = false, pellizco = 0, empuje = 0;
  const separacion = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const acercar = (k, metros) => { if (suelta) empuje = lim(empuje + metros * 6, -9, 9); else dist = lim(dist * k, 0.8, 12); };
  lienzo.onpointerdown = (v) => { dedos.set(v.pointerId, [v.clientX, v.clientY]); arrastra = true; if (dedos.size === 2) pellizco = separacion(); lienzo.setPointerCapture(v.pointerId); };
  lienzo.onpointermove = (v) => {
    const d = dedos.get(v.pointerId); if (!d) return; const dx = v.clientX - d[0], dy = v.clientY - d[1]; d[0] = v.clientX; d[1] = v.clientY;
    if (dedos.size === 1) { falta.x += dx; falta.y += dy; } else if (dedos.size === 2) { const s = separacion(); if (pellizco > 0 && s > 0) acercar(pellizco / s, (s - pellizco) * 0.008); pellizco = s; }
  };
  lienzo.onpointerup = lienzo.onpointercancel = (v) => { dedos.delete(v.pointerId); arrastra = dedos.size > 0; };
  lienzo.onwheel = (v) => { v.preventDefault(); acercar(Math.exp(v.deltaY * 0.001), -v.deltaY * 0.004); };

  // Cámara libre: vuela hacia donde mira. No atraviesa el suelo, los troncos ni las rocas y no sale del lugar.
  const mando = { x: 0, y: 0, prisa: false }, ade = new THREE.Vector3(), der = new THREE.Vector3(), quiere = new THREE.Vector3(), vel = new THREE.Vector3(), foco = new THREE.Vector3(); let suelta = null, paseo = null;
  const pasear = () => { paseo = { pos: cam.position.clone(), giro: cam.quaternion.clone(), u: 0 }; }; // cambia de una cámara a otra viajando, sin corte
  function mirar(dt) {
    const k = 1 - Math.exp(-dt * 20), x = falta.x * k, y = falta.y * k; falta.x -= x; falta.y -= y;
    if (suelta) { suelta.rumbo += x * 0.0042; suelta.cabeceo = lim(suelta.cabeceo + y * 0.0036, -1.25, 1.1); } else { giro -= x * 0.006; alza = lim(alza + y * 0.004, 0.03, 1.3); }
  }
  function volar(dt) {
    const { pos, rumbo, cabeceo } = suelta, rapidez = mando.prisa ? 5 : 2.3;
    ade.set(Math.sin(rumbo) * Math.cos(cabeceo), Math.sin(cabeceo), Math.cos(rumbo) * Math.cos(cabeceo)); der.set(-Math.cos(rumbo), 0, Math.sin(rumbo));
    quiere.set(0, 0, 0).addScaledVector(ade, mando.y * rapidez + empuje).addScaledVector(der, mando.x * rapidez); empuje *= Math.exp(-dt * 6);
    vel.lerp(quiere, 1 - Math.exp(-dt * 7)); pos.addScaledVector(vel, dt);
    for (const b of bultos) { const alta = b.clase && b.clase !== 'roca'; if (!alta && pos.y > suelo(b.x, b.z) + b.radio * 1.3 + 0.2) continue; const x = pos.x - b.x, z = pos.z - b.z, d = Math.hypot(x, z) || 1e-3, R = b.radio + 0.28; if (d < R) { pos.x += (x / d) * (R - d); pos.z += (z / d) * (R - d); } }
    const r = Math.hypot(pos.x, pos.z); if (r > 20) { pos.x *= 20 / r; pos.z *= 20 / r; }
    const piso = Math.max(mundo.alt(pos.x, pos.z), -0.07) + 0.17; pos.y = lim(pos.y, piso, piso + 9);
    cam.position.copy(pos); cam.lookAt(quiere.copy(pos).add(ade));
  }

  // La vida avanza a pasos fijos y la pantalla dibuja cuando puede (60, 90, 144 veces por segundo): se muestra el punto intermedio entre los dos últimos pasos.
  let resto = 0, tareas = [], ahoraC = sim.cuadro(), antesC = ahoraC, cae = 0, bote = 0, yPelota = ahoraC.pelota[1]; const antesP = {}, media = {}, pisadas = [];
  const paso = (seg) => {
    resto += seg;
    while (resto >= N.PASO) {
      sim.paso(); resto -= N.PASO; antesC = ahoraC; ahoraC = sim.cuadro();
      for (const m of sim.mascotas) {
        const { an } = vistas[m.id], pisaba = son && an.patas.map((p) => p.apoyo); antesP[m.id] = poses[m.id]; poses[m.id] = an.paso(ahoraC.mascotas[m.id], N.PASO);
        if (son && m.mov.vel > 0.1) an.patas.forEach((p, i) => { if (p.apoyo && !pisaba[i]) pisadas.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, vel: m.mov.vel, talla: vistas[m.id].p.talla }); });
      }
      const y = ahoraC.pelota[1], sube = (y - yPelota) / N.PASO; if (cae < -0.5 && sube > -0.05 && !sim.mundo.pelota.en) bote = Math.max(bote, -cae); cae = sube; yPelota = y;
    }
    const u = resto / N.PASO; for (const k in poses) aplicarPose(vistas[k].p, (media[k] = mezclarPose(antesP[k] ?? poses[k], poses[k], u, media[k])));
    const listas = tareas.filter((t) => t.en <= sim.mundo.t); if (listas.length) { tareas = tareas.filter((t) => t.en > sim.mundo.t); for (const t of listas) t.hacer(); }
  };
  const entre = (a, b, u) => a + (b - a) * u, punto = (a, b, u) => (Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.6 ? b : b.map((v, i) => entre(a[i], v, u))); // un salto grande no es un movimiento
  function cuadroMedio() {
    const u = resto / N.PASO, A = antesC, B = ahoraC, mascotas = {};
    for (const k in B.mascotas) { const a = A.mascotas[k], b = B.mascotas[k], g = b.rumbo - a.rumbo; mascotas[k] = { ...b, x: entre(a.x, b.x, u), z: entre(a.z, b.z, u), vel: entre(a.vel, b.vel, u), rumbo: a.rumbo + (g - 2 * Math.PI * Math.round(g / (2 * Math.PI))) * u }; }
    return { t: entre(A.t, B.t, u), pelota: punto(A.pelota, B.pelota, u), bicho: punto(A.bicho, B.bicho, u), mascotas };
  }
  const luego = (seg, hacer) => tareas.push({ en: sim.mundo.t + seg, hacer });
  const lugarNombre = new THREE.Vector3();
  function nombrar(c, dt) {
    const w = ancho / 2, h = alto / 2;
    return sim.mascotas.map((m) => {
      const v = vistas[m.id], f = c.mascotas[m.id], T = v.p.talla, y = v.p.huesos.cabeza.matrixWorld.elements[13] + 0.46 * T; v.alto = v.alto === null ? y : v.alto + (y - v.alto) * (1 - Math.exp(-dt * 7)); // sigue a la cabeza sin rebotar en cada paso
      lugarNombre.set(f.x + Math.sin(f.rumbo) * 0.45 * T, v.alto, f.z + Math.cos(f.rumbo) * 0.45 * T); const dist = lugarNombre.distanceTo(cam.position); lugarNombre.project(cam);
      return { id: m.id, nombre: m.nombre, x: (lugarNombre.x + 1) * w, y: (1 - lugarNombre.y) * h, dist, visible: lugarNombre.z < 1 && Math.abs(lugarNombre.x) < 1.15 && Math.abs(lugarNombre.y) < 1.3 };
    });
  }
  /** Lo que se oye desde la cámara: distancia y lado de cada cosa. */
  function oir(c, dt) {
    if (son.ctx.state !== 'running' && !son.prueba) return; const e = cam.matrixWorld.elements, p = cam.position, de = (x, y, z) => { const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.hypot(dx, dy, dz); return { d, pan: ((dx * e[0] + dy * e[1] + dz * e[2]) / (d || 1)) * 0.8 }; };
    son.cuadro(son.prueba?.() ?? son.ctx.currentTime, dt, {
      noche: mundo.noche(), hora: reloj(), derecha: [e[0], e[2]], mar: esc.mar ? esc.mar.z - p.z : 99, orilla: esc.aguas.reduce((d, a) => Math.min(d, Math.max(0, Math.hypot(p.x - a.x, p.z - a.z) - a.radio)), 99),
      pisadas: pisadas.map((q) => ({ ...de(q.x, q.y, q.z), vel: q.vel, talla: q.talla })), bote: bote > 0.5 ? { ...de(...c.pelota), fuerza: bote } : null,
      mascotas: Object.entries(c.mascotas).map(([id, f]) => ({ id, talla: vistas[id].p.talla, ...de(f.x, suelo(f.x, f.z) + 0.2, f.z), gesto: f.gesto, dormida: f.postura === 'dormido' })),
    });
  }
  function sonar(ctx) { if (son) { const s = son; s.volumen(0, 0.4); setTimeout(() => s.salida.disconnect(), 900); } son = ctx ? new Sonido(ctx, { lugar, mar: !!esc.mar }) : null; son?.volumen(2.7, 1.6); return son; }

  let cuadro = 0;
  function dibujar(dt) {
    if (!ancho) return; encuadrar(); mirar(dt);
    mundo.ponerHora(reloj());
    const c = cuadroMedio(), f = c.mascotas[sigue.id], y = suelo(f.x, f.z), k = 1 - Math.exp(-dt * 5); for (const i in vistas) vistas[i].p.grupo.updateMatrixWorld(true); vistas[sigue.id].p.huesos.cabeza.getWorldPosition(cab);
    objetivo.lerp(VISTAS[modo].cara ? cab : meta.set(f.x + Math.sin(f.rumbo) * f.vel * 0.2, y + 0.24, f.z + Math.cos(f.rumbo) * f.vel * 0.2), k); distS += (dist * lejania() - distS) * k; if (!arrastra && f.vel > 0.3) giro += Math.sin(f.rumbo + 1.1 - giro) * dt * 0.35; esquivar(dt, f);
    cam.position.set(objetivo.x + Math.sin(giro) * distV * Math.cos(alza), objetivo.y + Math.sin(alza) * distV, objetivo.z + Math.cos(giro) * distV * Math.cos(alza)); cam.position.y = Math.max(cam.position.y, mundo.alt(cam.position.x, cam.position.z) + 0.12); cam.lookAt(objetivo);
    if (suelta) volar(dt);
    if (paseo) { paseo.u = Math.min(1, paseo.u + dt / 1.35); const suave = (x) => x * x * (3 - 2 * x), llega = cam.quaternion.clone(); cam.position.lerpVectors(paseo.pos, cam.position, suave(paseo.u)); cam.position.y = Math.max(cam.position.y, mundo.alt(cam.position.x, cam.position.z) + 0.12);
      cam.lookAt(objetivo); llega.slerpQuaternions(cam.quaternion.clone(), llega.clone(), paseo.u ** 4); cam.quaternion.copy(paseo.giro).slerp(llega, suave(Math.min(1, paseo.u * 1.9))); if (paseo.u === 1) paseo = null; } // primero mira a la mascota y después se acerca
    const angular = suelta ? (ancho < alto ? 60 : 50) : 34; if (Math.abs(cam.fov - angular) > 0.02) { cam.fov += (angular - cam.fov) * (dt >= 1 ? 1 : 1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(); for (const i in vistas) peinar(vistas[i], cam.position.distanceTo(quiere.set(c.mascotas[i].x, y, c.mascotas[i].z)));
    // El pasto denso y las sombras finas van alrededor de lo que se mira: la mascota o, en cámara libre, lo que hay delante.
    if (suelta) { quiere.set(cam.position.x + Math.sin(suelta.rumbo) * 1.8, 0, cam.position.z + Math.cos(suelta.rumbo) * 1.8); quiere.y = mundo.alt(quiere.x, quiere.z); foco.lerp(quiere, 1 - Math.exp(-dt * 8)); } else if (paseo) foco.lerp(pies.set(f.x, y, f.z), 1 - Math.exp(-dt * 6)); else foco.set(f.x, y, f.z);
    r.shadowMap.autoUpdate = cadaSombra === 1; if (cadaSombra > 1 && cuadro % cadaSombra === 0) r.shadowMap.needsUpdate = true; cuadro++;
    mundo.actualizar(c.t, c, pies.copy(foco), Object.fromEntries(Object.entries(vistas).map(([i, v]) => [i, v.p.boca])));
    alDibujar?.(nombrar(c, dt)); if (son) oir(c, dt); pisadas.length = 0; bote = 0;
    if (co) { cine.foco = cam.position.distanceTo(cab); cine.apertura = suelta ? 0.0012 : 0.008; co.render(); } else r.render(mundo.scene, cam);
  }

  // Primero la fluidez: si los cuadros tardan, se alivia un paso cada 0,8 s. Si ni con todos mejora (un teléfono en ahorro de batería dibuja a 30 y ya), se devuelve la calidad.
  let antes = performance.now(), tramo = antes, cuadros = 0, fps = 0, calma = 2, peor = 0, firme = false;
  function vigilar(ms) {
    if (firme || calma-- > 0) return; if (ms < LENTO) { peor = 0; return; }
    peor ||= ms; if (aliviado < ALIVIOS.length) return aliviar(aliviado + 1);
    firme = true; if (ms > peor * 0.9) aliviar(0);
  }
  function bucle(n) {
    if (!vivo) return; const dt = lim((n - antes) / 1000, 0, 0.1); antes = n; paso(dt); dibujar(dt); cuadros++;
    if (n - tramo > 800) { fps = (cuadros * 1000) / (n - tramo); tramo = n; cuadros = 0; vigilar(1000 / fps); }
    pedido = requestAnimationFrame(bucle);
  }
  const reanudar = () => { if (!vivo || pedido) return; antes = tramo = performance.now(); cuadros = 0; calma = 2; pedido = requestAnimationFrame(bucle); };
  const pausar = () => { cancelAnimationFrame(pedido); pedido = 0; };
  let visible = true; const alternar = () => (visible && !document.hidden ? reanudar() : pausar()); document.addEventListener('visibilitychange', alternar);

  const lado = () => Math.atan2(cam.position.x - sigue.x, cam.position.z - sigue.z);
  const lanzar = () => { if (sim.mundo.pelota.en) return; const a = lado(); sim.mundo.lanzar({ x: sigue.x + Math.sin(a), y: 0.7, z: sigue.z + Math.cos(a) }, a + 2.4, 4.2); };
  const llamar = () => sim.mundo.sonar({ x: cam.position.x, z: cam.position.z, fuerza: 0.95, clase: 'llamado' });
  const vista = {
    sim, mundo, vistas, nivel, hora: reloj, cerrar, pausar, reanudar, lanzar, llamar,
    /** Apaga el dibujo cuando el lienzo sale de la pantalla. */
    mostrar(si) { visible = si; alternar(); },
    cambiarCamara() { modo = (modo + 1) % VISTAS.length; ({ dist, alza } = VISTAS[modo]); },
    apuntar(o) { if (o.giro !== undefined) giro = o.giro; if (o.alza !== undefined) alza = o.alza; if (o.dist !== undefined) { dist = o.dist; distS = distV = o.dist * lejania(); } },
    /** Metros entre la cámara y la mascota que sigue. */
    camara: () => cam.position.distanceTo(objetivo),
    posicion: () => cam.position, mirada: () => cam.getWorldDirection(new THREE.Vector3()).toArray(),
    seguir(id) {
      const m = sim.mascotas.find((o) => o.id === id) ?? sigue; if (m === sigue && !suelta) return; pasear(); suelta = null; mando.x = mando.y = empuje = 0;
      if (m !== sigue) { sigue = m; objetivo.set(m.x, suelo(m.x, m.z) + 0.24, m.z); giro = m.mov.rumbo + 0.7; } else giro = lado(); // vuelve por el lado en el que estaba
    },
    /** Suelta la cámara para recorrer el lugar o la devuelve a la mascota. */
    camaraLibre(si) {
      if (!si) return this.seguir(sigue.id); if (suelta) return; cam.getWorldDirection(ade); paseo = null; vel.set(0, 0, 0); falta.x = falta.y = 0;
      suelta = { pos: cam.position.clone(), rumbo: Math.atan2(ade.x, ade.z), cabeceo: Math.asin(lim(ade.y, -1, 1)) };
    },
    /** x: derecha, y: adelante, de -1 a 1. */
    mover(x, y, prisa = false) { Object.assign(mando, { x, y, prisa }); },
    /** Con un AudioContext empieza el sonido del lugar; con null se apaga. */
    sonar, alivio: () => aliviado, aliviar, get fps() { return fps; }, get libre() { return !!suelta; },
    /** Representa lo que el servidor dijo que la mascota aceptó hacer con su dueño. */
    actuar(tipo) {
      const m = sigue;
      if (tipo === 'jugar') { lanzar(); luego(0.7, () => m.retomar('jugar_pelota')); }
      else if (tipo === 'alimentar') m.retomar('comer');
      else { llamar(); luego(0.6, () => { if (m.accion?.accion !== 'atender_llamado') m.retomar('atender_llamado'); m.animo.alegria = 1; }); if (tipo === 'acariciar') m.estado.necesidades.soledad = Math.max(0, m.estado.necesidades.soledad - 0.25); }
    },
    ahora() {
      const m = sigue, vistos = new Set();
      return {
        id: m.id, nombre: m.nombre, accion: m.accion?.accion ?? null, dormida: m.cuerpo.actual === 'dormido', con: m.accion?.con ? m.nombreDe(m.accion.con) : null, bienestar: N.bienestar(m.estado.necesidades), fps,
        ganas: [...m.opciones].sort((a, b) => b.puntaje - a.puntaje).filter((o) => o.puntaje > 0.02 && !vistos.has(o.accion) && vistos.add(o.accion)).slice(0, 4).map((o) => ({ accion: o.accion, puntaje: o.puntaje, con: o.con ? m.nombreDe(o.con) : null })),
        visita: sim.sucesos.filter((s) => s.tipo === 'recuerdo' && s.id === m.id).slice(-4).reverse().map((s) => s.texto),
      };
    },
    /** Para pruebas y capturas: avanza sin esperar al reloj. */
    adelantar(seg) { for (let i = 0; i < Math.round(seg / N.PASO); i++) paso(N.PASO); dibujar(1); },
  };
  if (alivio) aliviar(alivio);
  // El primer cuadro dibuja todo, también lo que queda fuera de la vista (el reflejo del lago, la pelota, la mariposa): si no, cada cosa da un tirón la primera vez que aparece.
  const escondidos = []; mundo.scene.traverse((o) => { if (o.frustumCulled && o.isMesh) { o.frustumCulled = false; escondidos.push(o); } });
  paso(N.PASO); dibujar(1); for (const o of escondidos) o.frustumCulled = true; dibujar(1); await respiro();
  if (senal?.aborted) { cerrar(); cortar(); }
  if (!captura) alternar();
  return vista;
}
