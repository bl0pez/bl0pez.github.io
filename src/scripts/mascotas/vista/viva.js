// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Vista en vivo para la web: recibe instantáneas de la API, sigue la vida de cada mascota en el navegador y la dibuja.
// Lo que pasa aquí no se guarda: la memoria oficial la lleva el servidor.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { crearPerro } from './perro.js';
import { Animador, aplicarPose } from './animador.js';
import { crearMundo } from './mundo3d.js';
import { PaseCine } from './cine.js';
import * as N from '../nucleo/index.js';

const NIVELES = {
  alta: { calidad: 0.5, capas: 13, paso: 0.016, dpr: 1.25, cine: true, mascotas: 3 },
  ligera: { calidad: 0.28, capas: 8, paso: 0.018, dpr: 1.5, cine: false, mascotas: 2 },
};
const COLLARES = ['#c8372d', '#2f6fb5', '#6a3f9c', '#e0a52e'];
const VISTAS = [{ dist: 2.6, alza: 0.16 }, { dist: 1.25, alza: 0.1, cara: true }, { dist: 5.5, alza: 0.42 }];
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const respiro = () => new Promise((ok) => setTimeout(ok)); // deja que la página pinte y responda entre dos trabajos largos

/** Un teléfono recibe menos pasto y sin efectos de cámara. */
export const nivelSugerido = () => (matchMedia('(pointer: coarse)').matches || innerWidth < 800 || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'ligera' : 'alta');
export const cuantasCaben = (nivel) => NIVELES[nivel].mascotas;

/**
 * @param animales [{ apariencia, estado }]: la primera es la protagonista.
 * @param margen () => ({ derecha, abajo }): píxeles tapados por la interfaz, para centrar a la mascota en lo que queda libre.
 */
export async function crearVista({ lienzo, animales, nivel = nivelSugerido(), hora, ritmo = 1, semilla = Date.now() % 1e9, margen = () => ({}), alAvanzar = () => {}, senal, captura = false }) {
  const cfg = NIVELES[nivel], ahora = Date.now(), huso = -new Date().getTimezoneOffset() / 60;
  const inicio = hora === undefined ? ahora : new Date(ahora).setHours(Math.floor(hora), Math.round((hora % 1) * 60), 0, 0);
  const cortar = () => { if (senal?.aborted) throw new DOMException('Vista cancelada', 'AbortError'); };
  const lugar = animales[0].estado.escenario, camas = N.crearEscenario(lugar).objetos.filter((o) => o.tipo === 'cama');
  const venia = new Map();
  const estados = animales.map(({ estado }, i) => {
    const e = structuredClone(estado), yo = animales[0].estado.posicion;
    if (e.actividad && e.actividad.fin > ahora) venia.set(e.id, e.actividad);
    // Si dormía, aparece ya en su cama; las visitas llegan cerca de la protagonista.
    if (venia.get(e.id)?.accion === 'dormir') { const c = camas.sort((a, b) => Math.hypot(a.x - e.posicion.x, a.z - e.posicion.z) - Math.hypot(b.x - e.posicion.x, b.z - e.posicion.z))[i % Math.max(1, camas.length)]; if (c) Object.assign(e.posicion, { x: c.x, z: c.z }); }
    else if (i && Math.hypot(e.posicion.x - yo.x, e.posicion.z - yo.z) > 6) Object.assign(e.posicion, { x: yo.x + Math.sin(i * 2.4) * 3.2, z: yo.z + Math.cos(i * 2.4) * 3.2 });
    return e;
  });
  const sim = new N.Simulacion({ escenario: lugar, estados, semilla, ahora: inicio, ritmo, huso }), esc = sim.mundo.escenario, suelo = (x, z) => N.alturaSuelo(esc, x, z);
  for (const m of sim.mascotas) { const a = venia.get(m.id); if (a) m.retomar(a.accion, a.con); m.estado.actividad = null; }
  const reloj = () => ((((inicio + sim.mundo.t * 1000 * ritmo) / 3.6e6 + huso) % 24) + 24) % 24;

  alAvanzar('Preparando el lugar'); await respiro(); cortar();
  const r = new THREE.WebGLRenderer({ canvas: lienzo, powerPreference: 'high-performance', antialias: !cfg.cine, preserveDrawingBuffer: captura });
  const vistas = {}; let co, cine, vivo = true, pedido = 0, observador;
  const cerrar = () => {
    if (!vivo) return; vivo = false; cancelAnimationFrame(pedido); observador?.disconnect(); document.removeEventListener('visibilitychange', alternar);
    mundo?.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); }); co?.dispose(); r.dispose(); r.forceContextLoss();
  };
  let mundo;
  try {
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.68; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    mundo = crearMundo({ escenario: esc, altura: suelo, renderer: r, calidad: cfg.calidad, hora: reloj() });
    if (!cfg.cine) mundo.scene.fog = new THREE.FogExp2(mundo.niebla.color, mundo.niebla.densidad * 0.8);
    for (const [i, m] of sim.mascotas.entries()) {
      alAvanzar(i ? `Llega ${m.nombre}` : `Despertando a ${m.nombre}`); await respiro(); cortar();
      const p = crearPerro(animales[i].apariencia, { capas: cfg.capas, paso: cfg.paso, collar: COLLARES[i % 4] });
      mundo.scene.add(p.grupo); vistas[m.id] = { p, an: new Animador(p, suelo, i + 3) };
    }
  } catch (e) { cerrar(); throw e; }

  const cam = new THREE.PerspectiveCamera(34, 1, 0.06, 1500);
  if (cfg.cine) { cine = new PaseCine(mundo.scene, cam, mundo); co = new EffectComposer(r); co.addPass(cine); co.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.1, 0.5, 1.35)); co.addPass(new OutputPass()); }
  let sigue = sim.mascotas[0], modo = 0, giro = sigue.mov.rumbo + 0.7, alza = VISTAS[0].alza, dist = VISTAS[0].dist, distS = 3.4, dpr = Math.min(devicePixelRatio, cfg.dpr), ancho = 0, alto = 0, desvio = null;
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

  let arrastra = null;
  lienzo.onpointerdown = (v) => { arrastra = [v.clientX, v.clientY]; lienzo.setPointerCapture(v.pointerId); };
  lienzo.onpointermove = (v) => { if (!arrastra) return; giro -= (v.clientX - arrastra[0]) * 0.006; alza = lim(alza + (v.clientY - arrastra[1]) * 0.004, 0.03, 1.3); arrastra = [v.clientX, v.clientY]; };
  lienzo.onpointerup = lienzo.onpointercancel = () => (arrastra = null);
  lienzo.onwheel = (v) => { v.preventDefault(); dist = lim(dist * Math.exp(v.deltaY * 0.001), 0.8, 12); };

  let resto = 0, tareas = [];
  const paso = (seg) => {
    resto += seg; let hubo = false;
    while (resto >= N.PASO) { sim.paso(); resto -= N.PASO; hubo = true; for (const m of sim.mascotas) poses[m.id] = vistas[m.id].an.paso(m.foto(), N.PASO); }
    if (hubo) for (const k in poses) aplicarPose(vistas[k].p, poses[k]);
    const listas = tareas.filter((t) => t.en <= sim.mundo.t); if (listas.length) { tareas = tareas.filter((t) => t.en > sim.mundo.t); for (const t of listas) t.hacer(); }
  };
  const luego = (seg, hacer) => tareas.push({ en: sim.mundo.t + seg, hacer });
  let horaPuesta = 0;
  function dibujar(dt) {
    if (!ancho) return; encuadrar();
    if (sim.mundo.t - horaPuesta > 20) { horaPuesta = sim.mundo.t; mundo.ponerHora(reloj()); }
    const c = sim.cuadro(), f = c.mascotas[sigue.id], y = suelo(f.x, f.z), k = 1 - Math.exp(-dt * 5); mundo.scene.updateMatrixWorld(true); vistas[sigue.id].p.huesos.cabeza.getWorldPosition(cab);
    objetivo.lerp(VISTAS[modo].cara ? cab : meta.set(f.x + Math.sin(f.rumbo) * f.vel * 0.2, y + 0.24, f.z + Math.cos(f.rumbo) * f.vel * 0.2), k); distS += (dist * lejania() - distS) * k; if (!arrastra && f.vel > 0.3) giro += Math.sin(f.rumbo + 1.1 - giro) * dt * 0.35; esquivar(dt, f);
    cam.position.set(objetivo.x + Math.sin(giro) * distV * Math.cos(alza), objetivo.y + Math.sin(alza) * distV, objetivo.z + Math.cos(giro) * distV * Math.cos(alza)); cam.position.y = Math.max(cam.position.y, mundo.alt(cam.position.x, cam.position.z) + 0.12); cam.lookAt(objetivo); cam.updateMatrixWorld();
    mundo.actualizar(sim.mundo.t, c, pies.set(f.x, y, f.z), Object.fromEntries(Object.entries(vistas).map(([i, v]) => [i, v.p.boca])));
    if (co) { cine.foco = cam.position.distanceTo(cab); cine.apertura = 0.008; co.render(); } else r.render(mundo.scene, cam);
  }

  // Si el equipo no llega, baja la resolución antes que la fluidez.
  let antes = performance.now(), tramo = antes, cuadros = 0, fps = 0;
  function bucle(n) {
    if (!vivo) return; const dt = lim((n - antes) / 1000, 0, 0.1); antes = n; paso(dt); dibujar(dt); cuadros++;
    if (n - tramo > 2500) { fps = (cuadros * 1000) / (n - tramo); tramo = n; cuadros = 0; if (fps < 27 && dpr > 0.6) { dpr = Math.max(0.6, dpr * 0.82); medir(); } }
    pedido = requestAnimationFrame(bucle);
  }
  const reanudar = () => { if (!vivo || pedido) return; antes = tramo = performance.now(); cuadros = 0; pedido = requestAnimationFrame(bucle); };
  const pausar = () => { cancelAnimationFrame(pedido); pedido = 0; };
  let visible = true; const alternar = () => (visible && !document.hidden ? reanudar() : pausar()); document.addEventListener('visibilitychange', alternar);

  const lado = () => Math.atan2(cam.position.x - sigue.x, cam.position.z - sigue.z);
  const lanzar = () => { if (sim.mundo.pelota.en) return; const a = lado(); sim.mundo.lanzar({ x: sigue.x + Math.sin(a), y: 0.7, z: sigue.z + Math.cos(a) }, a + 2.4, 4.2); };
  const llamar = () => sim.mundo.sonar({ x: cam.position.x, z: cam.position.z, fuerza: 0.95, clase: 'llamado' });
  const vista = {
    sim, mundo, vistas, nivel, cerrar, pausar, reanudar, lanzar, llamar,
    /** Apaga el dibujo cuando el lienzo sale de la pantalla. */
    mostrar(si) { visible = si; alternar(); },
    cambiarCamara() { modo = (modo + 1) % VISTAS.length; ({ dist, alza } = VISTAS[modo]); },
    apuntar(o) { if (o.giro !== undefined) giro = o.giro; if (o.alza !== undefined) alza = o.alza; if (o.dist !== undefined) { dist = o.dist; distS = distV = o.dist * lejania(); } },
    /** Metros entre la cámara y la mascota que sigue. */
    camara: () => cam.position.distanceTo(objetivo),
    posicion: () => cam.position,
    seguir(id) { sigue = sim.mascotas.find((m) => m.id === id) ?? sigue; },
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
  paso(N.PASO); dibujar(1); if (!captura) alternar();
  return vista;
}
