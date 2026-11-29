// Escena 3D de /marte. Se carga con import() solo después de leer estado.json y comprobar WebGL,
// así el resto del sitio no descarga three.js.
import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { gsap } from 'gsap';
import { Text } from 'troika-three-text';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { terreno, pieza, pila, LUZ, SITIOS, PAL, rng } from './mundo.js';
import { crearCielo, dirSol } from './cielo.js';
import { crearMultitud } from './multitud.js';
import { crearIA } from './ia.js';
import { horaMarte, alturaSol } from './reloj.js';

CameraControls.install({ THREE });

const FUENTE = '/marte/geist-800.woff';

export async function crearEscena(contenedor, estado, { alElegir, alCambiarHora, fotos = new Set() } = {}) {
  const movil = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- render ----------
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
  let dpr = Math.min(devicePixelRatio || 1, movil ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'marte-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(renderer.domElement);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(50, 1, 0.3, 2600);

  // ---------- mundo ----------
  const { suelo } = terreno(escena, { seg: movil ? 200 : 300, piedras: movil ? 600 : 1100 });
  const modelos = estado.modelos || {};
  pieza(escena, 'cohete', suelo, { modelos });
  pieza(escena, 'rover', suelo, { modelos });
  pila(escena, suelo);
  const completadas = (estado.completadas || []).filter((id) => SITIOS[id]);
  const hechas = {};
  for (const id of completadas) if (id !== estado.estacion.id) hechas[id] = pieza(escena, id, suelo, { modelos, ...(id === 'refugio' ? { piezas: 20, meta: 20 } : {}) });
  const est = estado.estacion;
  const obra = pieza(escena, est.id, suelo, { modelos, avance: Math.min(1, est.piezas / est.meta), piezas: est.piezas, meta: est.meta });
  // cohetes que llegaron hoy (en la Emergencia fueron 3: el original ya estaba, se suman 2)
  const llegados = Math.max(0, Math.min(2, (estado.cohetes || 1) - 1));
  const cohetesNuevos = ['cohete2', 'cohete3'].slice(0, llegados).map((id) => pieza(escena, id, suelo, { modelos }).grupo);

  const cielo = crearCielo(escena, { movil });

  // ---------- astronautas ----------
  const lista = estado.astronautas.slice();
  const extra = Math.min(800, Number(new URLSearchParams(location.search).get('multitud')) || 0); // prueba de carga
  for (let k = 0; k < extra; k++) lista.push({ at: `prueba_${k + 1}`, rol: ['constructor', 'carga', 'tecnico', 'explorador'][k % 4], color: ['#2EC4B6', '#FFD23F', '#8E7DFF', '#4CC9F0', '#FF5D8F', '#9BE564'][k % 6], llegada: estado.dia, prueba: true });
  const multitud = crearMultitud(escena, lista.length, { movil, skins: lista.map((a) => (a.skin || a.accesorios ? { skin: a.skin, color: a.color, accesorios: a.accesorios } : null)) });
  lista.forEach((a, i) => multitud.pintarAcento(i, a.color));

  // ---------- la multitud: los habitantes sin cartel, quietos alrededor de los cohetes que llegaron hoy ----------
  const conCartel = estado.astronautas.length;
  const sinCartel = Math.max(0, (estado.habitantes ?? conCartel) - conCartel);
  const nAnon = Math.min(sinCartel, movil ? 700 : 1100);
  const anon = [];
  if (nAnon > 0) {
    const r = rng(estado.dia * 31 + 7), centros = cohetesNuevos.length ? cohetesNuevos.map((g) => g.position) : [new THREE.Vector3(SITIOS.cohete.x, 0, SITIOS.cohete.z - 40)];
    const libre = (x, z) => z < -44 && Object.values(SITIOS).every((s) => Math.hypot(x - s.x, z - s.z) > s.r + 1.6) && anon.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > 0.75);
    for (let k = 0, intentos = 0; k < nAnon && intentos < nAnon * 40; intentos++) {
      // la mitad cerca de cada cohete, el resto en el llano entre los dos
      const c = r() < 0.75 ? centros[k % centros.length] : { x: (r() - 0.5) * 70, z: -50 - r() * 14 };
      const ang = r() * Math.PI * 2, d = 5.5 + Math.sqrt(r()) * 20, x = c.x + Math.cos(ang) * d, z = c.z + Math.sin(ang) * d * 0.8;
      if (!libre(x, z)) continue;
      const yaw = Math.atan2(0 - x, -3 - z) + (r() - 0.5) * 0.9; // miran hacia la base
      anon.push({ x, z, y: suelo(x, z), yaw, saluda: r() < 0.14, fase: r() * 6 }); k++;
    }
  }
  const multitudAnon = anon.length ? crearMultitud(escena, anon.length, { movil }) : null;
  anon.forEach((o, i) => multitudAnon.pintarAcento(i, PAL.acentos[Math.floor(rng(i * 13 + 5)() * PAL.acentos.length)]));
  const estAnon = { x: 0, y: 0, z: 0, yaw: 0, visible: true, paso: 0, andar: 0, trabajo: 0, saludo: 0, cargando: false };
  const ponerAnon = (i, t, cp, vis) => {
    const o = anon[i];
    estAnon.x = o.x; estAnon.y = o.y; estAnon.z = o.z; estAnon.yaw = o.yaw; estAnon.visible = vis;
    estAnon.saludo = o.saluda ? (Math.sin(t * 0.7 + o.fase) > 0 ? 1 : 0) : 0;
    multitudAnon.poner(i, estAnon, t + o.fase, Math.hypot(cp.x - o.x, cp.z - o.z));
  };
  const ia = crearIA(lista, { dia: estado.dia, estacion: est, completadas });
  const tormenta = estado.evento?.tipo === 'tormenta' || new URLSearchParams(location.search).has('tormenta'); // ?tormenta: solo para revisar
  let diaVisible = estado.dia; // la línea de tiempo puede mostrar días anteriores

  // ---------- etiquetas (troika) ----------
  const etiquetas = new Map();
  const cargaFotos = new THREE.TextureLoader();
  const matEtiqueta = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true });
  const geoPunto = new THREE.CircleGeometry(0.1, 20), geoBorde = new THREE.CircleGeometry(0.135, 20);
  const matBorde = new THREE.MeshBasicMaterial({ color: '#0C0A16', depthTest: false, depthWrite: false, transparent: true, opacity: 0.85 });
  function etiqueta(i) {
    let t = etiquetas.get(i);
    if (t) return t;
    const a = lista[i], usuario = a.at.replace(/^[@＠]+/, '').toLowerCase();
    t = new Text();
    t.text = a.at; t.font = FUENTE; t.fontSize = 0.3; t.anchorX = 'center'; t.anchorY = 'bottom';
    t.color = '#FFFFFF'; t.outlineWidth = 0.045; t.outlineColor = '#0C0A16'; t.outlineOpacity = 0.85;
    t.material = matEtiqueta; t.renderOrder = 20; t.frustumCulled = false;
    // punto con el color de acento a la izquierda del nombre
    const punto = new THREE.Mesh(geoPunto, new THREE.MeshBasicMaterial({ color: a.color, depthTest: false, depthWrite: false, transparent: true }));
    punto.renderOrder = 21; punto.visible = false; t.add(punto);
    // foto de perfil: el punto es el hueco; si la foto existe (fotos/indice.json), la toma
    if (fotos.has(usuario)) {
      cargaFotos.load(`/marte/fotos/${encodeURIComponent(usuario)}.webp`, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace; punto.material.map = tex; punto.material.color.set('#ffffff'); punto.material.needsUpdate = true; punto.scale.setScalar(1.6);
      });
    }
    const borde = new THREE.Mesh(geoBorde, matBorde); borde.renderOrder = 20; borde.position.z = -0.001; punto.add(borde);
    t.sync(() => { const b = t.textRenderInfo?.blockBounds; if (b) { punto.position.set(b[0] - 0.16, (b[1] + b[3]) / 2, 0); punto.visible = true; } });
    escena.add(t); etiquetas.set(i, t);
    return t;
  }

  // ---------- el próximo cohete, acercándose en el cielo (lo mueve la cuenta regresiva) ----------
  const nave = new THREE.Group(); nave.visible = false; escena.add(nave);
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,214,140,0.95)'); gr.addColorStop(0.45, 'rgba(255,122,26,0.35)'); gr.addColorStop(1, 'rgba(255,122,26,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    brillo.scale.setScalar(9); nave.add(brillo); nave.userData.brillo = brillo;
    const t = new Text();
    t.text = 'PRÓXIMO COHETE'; t.font = FUENTE; t.fontSize = 1.8; t.anchorX = 'center'; t.anchorY = 'bottom'; t.position.y = 4;
    t.color = '#FFD23F'; t.outlineWidth = 0.3; t.outlineColor = '#0C0A16'; t.material = matEtiqueta; t.renderOrder = 20; t.sync();
    nave.add(t); nave.userData.texto = t;
  }
  // baja desde el horizonte hasta quedar sobre el cohete, dentro del plano general
  const naveDesde = new THREE.Vector3(-222, 34, -371), naveHasta = new THREE.Vector3(-40, 26, -110);
  let naveFaltan = null;

  // ---------- cámara ----------
  const controles = new CameraControls(camara, renderer.domElement);
  controles.minDistance = 3; controles.maxDistance = 150; controles.maxPolarAngle = 1.48; controles.minPolarAngle = 0.15;
  controles.smoothTime = 0.3; controles.draggingSmoothTime = 0.12; controles.dollyToCursor = true;
  controles.setBoundary(new THREE.Box3(new THREE.Vector3(-90, -10, -110), new THREE.Vector3(90, 40, 70)));
  controles.mouseButtons.wheel = CameraControls.ACTION.DOLLY;
  controles.touches.two = CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
  const vertical = () => contenedor.clientHeight > contenedor.clientWidth;
  // Plano general. Cerca del amanecer o del atardecer la cámara mira hacia el Sol, para ver el halo azul.
  const planoGeneral = (anim) => {
    const fase = horaMarte().fase, e = alturaSol(fase), d = vertical() ? 46 : 36, alto = vertical() ? 15 : 9;
    let ang = Math.atan2(18, 30); // desde el frente-derecha, como el video
    if (Math.abs(e) < 0.3) { const s = dirSol(fase); const lado = vertical() ? 0.1 : 0.32; ang = Math.atan2(-s.x, -s.z) + (s.x < 0 ? -lado : lado); }
    const tx = 0, tz = -3;
    controles.setLookAt(tx + Math.sin(ang) * d, suelo(tx + Math.sin(ang) * d, tz + Math.cos(ang) * d) + alto, tz + Math.cos(ang) * d, tx, 2, tz, anim);
  };
  planoGeneral(false);

  // ---------- postproceso (con medida) ----------
  let calidad = movil ? 1 : 2; // 2 = bloom + viñeta + MSAA; 1 = viñeta; 0 = sin postproceso ni sombras suaves
  let compositor = null;
  function armarPost() {
    compositor?.dispose(); compositor = null;
    if (calidad === 0) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; return; }
    renderer.toneMapping = THREE.NoToneMapping;
    const gl2 = renderer.capabilities.isWebGL2;
    compositor = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: calidad === 2 && gl2 ? 4 : 0 });
    compositor.addPass(new RenderPass(escena, camara));
    const efectos = [];
    if (calidad === 2) efectos.push(new BloomEffect({ intensity: 0.55, luminanceThreshold: 0.82, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.6 }));
    efectos.push(new VignetteEffect({ offset: 0.3, darkness: 0.5 }));
    efectos.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
    compositor.addPass(new EffectPass(camara, ...efectos));
    medir();
  }

  function medir() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    renderer.setSize(w, h, false); compositor?.setSize(w, h, false);
    camara.aspect = w / h; camara.fov = vertical() ? 62 : 48; camara.updateProjectionMatrix();
  }
  armarPost();
  const ro = new ResizeObserver(() => medir()); ro.observe(contenedor);

  // ---------- selección ----------
  let elegido = -1, seguir = false, tween = null;
  const v = new THREE.Vector3(), objetivo = new THREE.Vector3(), desde = new THREE.Vector3(), desdeCam = new THREE.Vector3();
  const posDe = (i, out) => { const a = ia.agentes[i]; const p = a.dentro ? ia.mundo.puerta : a.position; return out.set(p.x, suelo(p.x, p.z) + 1.1, p.z); };

  function seleccionar(i, { volar = true } = {}) {
    elegido = i; seguir = true;
    if (!volar) return;
    tween?.kill();
    controles.getTarget(desde); controles.getPosition(desdeCam);
    const ida = { k: 0 }, dist = vertical() ? 11 : 8, alto = vertical() ? 4.2 : 3.2;
    // en vertical la ficha tapa la mitad de abajo: el astronauta queda en la mitad de arriba
    controles.setFocalOffset(0, vertical() ? -1.4 : 0, 0, !reducido);
    tween = gsap.to(ida, {
      k: 1, duration: reducido ? 0 : 1.6, ease: 'power3.inOut',
      onUpdate: () => {
        posDe(elegido, objetivo);
        const dir = v.copy(desdeCam).sub(desde).setY(0).normalize();
        const camFin = objetivo.clone().addScaledVector(dir, dist); camFin.y = objetivo.y + alto;
        const t = desde.clone().lerp(objetivo, ida.k), c = desdeCam.clone().lerp(camFin, ida.k);
        controles.setLookAt(c.x, c.y, c.z, t.x, t.y, t.z, false);
      },
      onComplete: () => { tween = null; },
    });
  }
  function soltar() { elegido = -1; seguir = false; tween?.kill(); tween = null; controles.setFocalOffset(0, 0, 0, !reducido); }
  function verBase() { soltar(); planoGeneral(true); }

  // toque/clic: el astronauta más cercano en pantalla (los de 1,8 m se ven chicos en un celular)
  let abajo = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { abajo = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 8 || performance.now() - abajo.t > 500) return;
    const r = renderer.domElement.getBoundingClientRect();
    let mejor = -1, md = movil ? 42 : 30;
    ia.agentes.forEach((a, i) => {
      if (a.dentro || !visibleEnDia(i)) return;
      v.set(a.position.x, suelo(a.position.x, a.position.z) + 1.1, a.position.z).project(camara);
      if (v.z > 1) return;
      const d = Math.hypot((v.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - v.y) / 2 * r.height - (e.clientY - r.top));
      if (d < md) { md = d; mejor = i; }
    });
    if (mejor >= 0) { seleccionar(mejor); alElegir?.(mejor); }
  });

  const visibleEnDia = (i) => (lista[i].llegada ?? 1) <= diaVisible;

  // ---------- bucle ----------
  const reloj = new THREE.Timer(); reloj.connect?.(document);
  let cuadro = 0, acumulado = 0, muestras = 0, horaTexto = '', corriendo = true, raf = 0;
  const centro = new THREE.Vector3(), estadoA = { x: 0, y: 0, z: 0, yaw: 0, visible: true, paso: 0, andar: 0, trabajo: 0, saludo: 0, cargando: false };
  const orden = [];

  function bucle() {
    if (!corriendo) return;
    raf = requestAnimationFrame(bucle);
    reloj.update(); const dt = Math.min(0.1, reloj.getDelta()), t = reloj.getElapsed();
    cuadro++;

    const h = horaMarte();
    if (h.texto !== horaTexto) { horaTexto = h.texto; alCambiarHora?.(h); }
    controles.getTarget(centro);
    const noche = cielo.actualizar(h.fase, dt, centro, tormenta);
    LUZ.emissiveIntensity = 0.8 + noche * 2.2;

    ia.actualizar(dt, noche, tormenta);

    if (seguir && elegido >= 0 && !tween) { posDe(elegido, objetivo); controles.moveTo(objetivo.x, objetivo.y, objetivo.z, true); }
    controles.update(dt);
    // que la cámara no se meta bajo el suelo
    const cp = camara.position, piso = suelo(cp.x, cp.z) + 1.2;
    if (cp.y < piso) { controles.getPosition(v); controles.setPosition(v.x, piso + 0.01, v.z, false); }

    // astronautas
    for (let i = 0; i < ia.agentes.length; i++) {
      const a = ia.agentes[i], p = a.position;
      const dist = cp.distanceTo(v.set(p.x, 0, p.z));
      if (dist > 60 && (cuadro + i) % 3 !== 0 && !a.dentro) continue; // lejos: menos actualizaciones
      estadoA.x = p.x; estadoA.z = p.z; estadoA.y = suelo(p.x, p.z) + Math.abs(Math.sin(a.anim.paso * Math.PI * 2)) * 0.06 * a.anim.andar;
      estadoA.yaw = a.yaw; estadoA.visible = !a.dentro && visibleEnDia(i);
      estadoA.paso = a.anim.paso; estadoA.andar = a.anim.andar; estadoA.trabajo = a.anim.trabajo; estadoA.saludo = a.anim.saludo; estadoA.cargando = a.cargando;
      multitud.poner(i, estadoA, t, dist);
    }
    multitud.listo();
    if (multitudAnon) { // la multitud no camina: se actualiza por tandas (LOD y saludos)
      const vis = diaVisible >= estado.dia;
      for (let i = cuadro % 6; i < anon.length; i += 6) ponerAnon(i, t, cp, vis);
      multitudAnon.listo();
    }

    // etiquetas: las más cercanas (y la elegida), cada 10 cuadros se recalcula cuáles
    if (cuadro % 10 === 1) {
      orden.length = 0;
      ia.agentes.forEach((a, i) => { if (!a.dentro && visibleEnDia(i) && !lista[i].prueba) orden.push([cp.distanceTo(a.position), i]); });
      orden.sort((x, y) => x[0] - y[0]);
      const max = movil ? 14 : 30, mostrar = new Set(orden.filter(([d], k) => k < max && d < 90).map(([, i]) => i));
      if (elegido >= 0 && !ia.agentes[elegido].dentro) mostrar.add(elegido);
      for (const i of mostrar) etiqueta(i);
      etiquetas.forEach((tx, i) => { tx.visible = mostrar.has(i); });
    }
    etiquetas.forEach((tx, i) => {
      if (!tx.visible) return;
      const a = ia.agentes[i], p = a.position, d = cp.distanceTo(a.position);
      const k = Math.max(1, d / 12) * (i === elegido ? 1.25 : 1);
      tx.position.set(p.x, suelo(p.x, p.z) + 2.05 + (k - 1) * 0.15, p.z);
      tx.quaternion.copy(camara.quaternion); tx.scale.setScalar(k);
    });

    if (naveFaltan !== null && naveFaltan > 0) {
      const k = THREE.MathUtils.smoothstep(1 - naveFaltan / 86400, 0, 1); // se acerca durante las últimas 24 h
      nave.visible = true;
      nave.position.lerpVectors(naveDesde, naveHasta, k);
      nave.userData.brillo.material.opacity = 0.75 + Math.sin(t * 3) * 0.25;
      nave.userData.texto.quaternion.copy(camara.quaternion);
      const dn = cp.distanceTo(nave.position);
      nave.userData.texto.scale.setScalar(Math.max(1, dn / 120));
      nave.userData.brillo.scale.setScalar(Math.max(9, dn / 16));
    } else nave.visible = false;

    if (compositor) compositor.render(dt); else renderer.render(escena, camara);

    // calidad adaptable: si va lento, bajar postproceso y resolución
    if (cuadro > 90) {
      acumulado += dt; muestras++;
      if (muestras === 120) {
        const fps = muestras / acumulado; acumulado = 0; muestras = 0;
        if (fps < 40 && (calidad > 0 || dpr > 1)) {
          if (calidad > 0) { calidad--; armarPost(); } else { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); medir(); }
          if (calidad === 0) { cielo.sol.shadow.mapSize.set(1024, 1024); cielo.sol.shadow.map?.dispose(); cielo.sol.shadow.map = null; }
        }
      }
    }
  }
  bucle();

  // pausar cuando la pestaña no se ve
  const vis = () => { if (document.hidden) { corriendo = false; cancelAnimationFrame(raf); } else if (!corriendo) { corriendo = true; reloj.reset?.(); bucle(); } };
  document.addEventListener('visibilitychange', vis);

  return {
    agentes: ia.agentes,
    seleccionar, soltar, verBase,
    tarea: (i) => { const a = ia.agentes[i]; return a.dentro ? `Descansando en ${ia.mundo.dondeDuermen}` : a.tarea || 'En la base'; },
    mostrarDia(h) {
      diaVisible = h.dia;
      const hoy = h.dia === estado.dia;
      if (obra.mostrar && typeof h.piezas === 'number') obra.mostrar(hoy ? est.piezas : h.piezas);
      // días anteriores: la estación de hoy no existía, el refugio iba a medias y los cohetes nuevos no habían llegado
      if (!obra.mostrar) obra.grupo.visible = hoy;
      if (hechas.refugio?.mostrar) hechas.refugio.mostrar(hoy || h.piezas == null || (h.estacion && h.estacion !== 'Refugio') ? 20 : h.piezas);
      for (const g of cohetesNuevos) g.visible = hoy;
      if (multitudAnon) for (let i = 0; i < anon.length; i++) ponerAnon(i, 0, camara.position, hoy);
    },
    nave(segundos) { naveFaltan = segundos; },
    // posición en pantalla (px) de un astronauta: para pruebas
    aPantalla(i) {
      const a = ia.agentes[i], r = renderer.domElement.getBoundingClientRect();
      v.set(a.position.x, suelo(a.position.x, a.position.z) + 1.1, a.position.z).project(camara);
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    },
    estadoRender: () => ({ calidad, dpr, astronautas: lista.length, multitud: anon.length, llamadas: renderer.info.render.calls }),
  };
}
