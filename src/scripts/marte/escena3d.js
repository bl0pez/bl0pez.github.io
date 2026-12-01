// Escena 3D de /marte. Se carga con import() solo después de leer estado.json y comprobar WebGL,
// así el resto del sitio no descarga three.js.
import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { gsap } from 'gsap';
import { Text } from 'troika-three-text'; // solo para el cartel del próximo cohete
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { terreno, pieza, pila, crearBarrio, LUZ, SITIOS, PAL, rng } from './mundo.js';
import { crearMonumento } from './monumento.js';
import { crearCielo, dirSol } from './cielo.js';
import { crearMultitud } from './multitud.js';
import { crearIA } from './ia.js';
import { crearGentio } from './gentio.js';
import { horaMarte, alturaSol } from './reloj.js';
import { crearVistaPlaneta } from './planeta.js';

CameraControls.install({ THREE });

const FUENTE = '/marte/geist-800.woff';

export async function crearEscena(contenedor, estado, { alElegir, alPasar, alCambiarHora, alCambiarModo, alCambiarPanel, fotos = new Set() } = {}) {
  const movil = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- render ----------
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
  // Nivel del equipo antes de armar nada (así un PC o celular modesto no arranca con todo y espera a bajar):
  // GPU integrada/de software, poca memoria o pocos núcleos = 'bajo'; celular común = 'medio'; el resto 'alto'.
  // ?calidad=bajo|medio|alto lo fuerza (para revisar).
  const nivel = (() => {
    const forzado = new URLSearchParams(location.search).get('calidad');
    if (['bajo', 'medio', 'alto'].includes(forzado)) return forzado;
    let gpu = '';
    try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch {}
    const mem = navigator.deviceMemory || 8, nucleos = navigator.hardwareConcurrency || 8;
    const debil = /swiftshader|llvmpipe|software|basic render|mali-(4|t)|mali-g(31|51|52|57)|adreno \(tm\) [1-5]\d\d|powervr|intel.*(hd|uhd) graphics/i.test(gpu);
    if (debil || mem <= 3 || nucleos <= 4) return 'bajo';
    return movil || mem <= 4 ? 'medio' : 'alto';
  })();
  const bajo = nivel === 'bajo';
  let dpr = Math.min(devicePixelRatio || 1, bajo ? 1 : movil ? 1.25 : 1.75); // celular: 1.25 (la GPU se ahoga en píxeles, no se nota)
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = bajo ? THREE.BasicShadowMap : THREE.PCFShadowMap;
  // las sombras se recalculan cada 2 cuadros (cada cuadro en 'alto'): nadie nota el desfase y el pase de sombras cuesta la mitad
  renderer.shadowMap.autoUpdate = nivel === 'alto';
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'marte-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(renderer.domElement);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(50, 1, 0.3, 2600);

  // ---------- mundo ----------
  const { suelo } = terreno(escena, { seg: bajo ? 100 : movil ? 130 : 300, piedras: bajo ? 300 : movil ? 600 : 1100 });
  const modelos = estado.modelos || {};
  pieza(escena, 'cohete', suelo, { modelos });
  pieza(escena, 'rover', suelo, { modelos });
  pila(escena, suelo);
  const completadas = (estado.completadas || []).filter((id) => SITIOS[id]);
  const hechas = {};
  const especialesD4 = new Set(['barrio', 'oxxo', 'monumento']);
  for (const id of completadas) if (id !== estado.estacion.id && !especialesD4.has(id)) hechas[id] = pieza(escena, id, suelo, { modelos, ...(id === 'refugio' ? { piezas: 20, meta: 20 } : {}) });
  const est = estado.estacion;
  const obra = pieza(escena, est.id, suelo, { modelos, avance: Math.min(1, est.piezas / est.meta), piezas: est.piezas, meta: est.meta });
  // cohetes que llegaron hoy (en la Emergencia fueron 3: el original ya estaba, se suman 2)
  const llegados = Math.max(0, Math.min(2, (estado.cohetes || 1) - 1));
  const cohetesNuevos = ['cohete2', 'cohete3'].slice(0, llegados).map((id) => pieza(escena, id, suelo, { modelos }).grupo);
  // Día 4: Barrio Domo (InstancedMesh), Oxxo en la esquina y Monumento a los Pioneros en la loma
  const hayDia4 = (estado.dia ?? 1) >= 4;
  const barrio = hayDia4 ? crearBarrio(escena, suelo, { habitantes: estado.habitantes ?? estado.astronautas.length, bajo, movil }) : null;
  const oxxoObj = hayDia4 ? pieza(escena, 'oxxo', suelo, { modelos }).grupo : null;
  const monumento = hayDia4 ? crearMonumento(escena, suelo, { bajo, movil }) : null;
  if (oxxoObj) oxxoObj.updateMatrixWorld(true);
  const oxxoBox = oxxoObj ? new THREE.Box3().setFromObject(oxxoObj).expandByScalar(0.55) : null;

  // huerto junto al refugio (lo cuida quien llegó de agricultor): brotes en surcos
  {
    const R = SITIOS.refugio, hx = R.x + R.r + 3, hz = R.z + 2, rr = rng(77), k = 36;
    const brotes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.09, 0.28, 5).translate(0, 0.14, 0), new THREE.MeshStandardMaterial({ color: PAL.planta, roughness: 0.8 }), k);
    const M = new THREE.Matrix4();
    for (let j = 0; j < k; j++) { const x = hx - 1.6 + (j % 9) * 0.4, z = hz - 1.2 + Math.floor(j / 9) * 0.8 + rr() * 0.1; M.makeScale(1, 0.6 + rr() * 0.8, 1).setPosition(x, suelo(x, z), z); brotes.setMatrixAt(j, M); }
    escena.add(brotes);
  }
  const cielo = crearCielo(escena, { movil: movil || bajo });

  // ---------- astronautas ----------
  const lista = estado.astronautas.slice();
  const extra = Math.min(800, Number(new URLSearchParams(location.search).get('multitud')) || 0); // prueba de carga
  for (let k = 0; k < extra; k++) lista.push({ at: `prueba_${k + 1}`, rol: ['constructor', 'carga', 'tecnico', 'explorador'][k % 4], color: ['#2EC4B6', '#FFD23F', '#8E7DFF', '#4CC9F0', '#FF5D8F', '#9BE564'][k % 6], llegada: estado.dia, prueba: true });
  const multitud = crearMultitud(escena, lista.length, { renderer, movil: movil || bajo, sombras: !bajo && !movil, skins: lista.map((a) => (a.skin || a.accesorios ? { skin: a.skin, color: a.color, accesorios: a.accesorios } : null)) });
  lista.forEach((a, i) => multitud.pintarAcento(i, a.color));

  // ---------- el gentío: los habitantes sin ＠ conocido («por identificar», #0253…), con su propia IA barata ----------
  const conCartel = estado.astronautas.length;
  const sinCartel = Math.max(0, (estado.habitantes ?? conCartel) - conCartel);
  const nAnon = Math.min(sinCartel, bajo ? 350 : movil ? 650 : 1100);
  const maxMonGrupo = bajo || movil ? 3 : 6; // ≤ 6 en celular, ≤ 12 en escritorio entre yuka + gentío
  const gentio = nAnon > 0 ? crearGentio(nAnon, { dia: estado.dia, estacion: est, completadas, cohetes: estado.cohetes || 1, numero0: conCartel + 1, maxMonumento: maxMonGrupo }) : null;
  // el gentío no proyecta sombra (son cientos: duplicaría su costo) y usa la geometría liviana
  const multitudAnon = gentio ? crearMultitud(escena, nAnon, { renderer, movil: true, sombras: false, seg: bajo ? 5 : 6 }) : null;
  const colorAnon = Array.from({ length: nAnon }, (_, i) => PAL.acentos[Math.floor(rng(i * 13 + 5)() * PAL.acentos.length)]);
  colorAnon.forEach((c, i) => multitudAnon.pintarAcento(i, c));
  const estAnon = { x: 0, y: 0, z: 0, yaw: 0, visible: true, paso: 0, andar: 0, trabajo: 0, saludo: 0, cargando: false };
  let anonVisibles = true;
  const ocultosAnon = monumento && nAnon > 0 ? new Uint8Array(nAnon) : null;
  const ponerAnon = (i, t, dist) => {
    const g = gentio, x = g.px[i], z = g.pz[i];
    estAnon.x = x; estAnon.z = z; estAnon.y = suelo(x, z) + Math.abs(Math.sin(g.paso[i] * Math.PI * 2)) * 0.06 * g.andar[i];
    estAnon.yaw = g.yaw[i]; estAnon.visible = anonVisibles && !g.dentro[i] && !(modo === 'monumento' && ocultosAnon?.[i]);
    estAnon.paso = g.paso[i]; estAnon.andar = g.andar[i]; estAnon.trabajo = g.trabajo[i]; estAnon.saludo = g.gesto(i, t); estAnon.cargando = !!g.cargando[i];
    multitudAnon.poner(i, estAnon, t, dist);
  };
  // celular / equipo modesto: menos astronautas lejanos por cuadro (se nota menos que el lag)
  const ia = crearIA(lista, { dia: estado.dia, estacion: est, completadas, cohetes: estado.cohetes || 1, porCuadro: bajo ? 60 : movil ? 90 : 160, maxMonumento: maxMonGrupo });
  const N = lista.length; // índice único: 0..N-1 con ＠ (yuka), N..N+nAnon-1 por identificar (gentío)
  const ocultosIA = monumento ? new Uint8Array(N) : null;
  const esAnon = (i) => i >= N;
  const tormenta = estado.evento?.tipo === 'tormenta' || new URLSearchParams(location.search).has('tormenta'); // ?tormenta: solo para revisar
  let diaVisible = estado.dia; // la línea de tiempo puede mostrar días anteriores

  // ---------- carteles (HTML sobre el lienzo) ----------
  // Solo los cercanos a la cámara (o el elegido / el que está bajo el mouse), máximo MAXC a la vez, y sin pisarse:
  // se ubican de más cerca a más lejos y el que choca con uno ya puesto se salta (se ve en hover/toque).
  const capa = document.createElement('div'); capa.className = 'marte-carteles'; capa.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(capa);
  const MAXC = movil ? 10 : 18, LEJOS_AT = 70;
  // un cartel solo si el astronauta se ve de al menos MIN_PX de alto: al alejar la cámara los nombres se van con él
  // (antes quedaban flotando sobre puntitos)
  const MIN_PX = movil ? 22 : 18;
  const carteles = new Map(); // i -> { el, w, h }
  const libres = [];
  function cartel(i) {
    let c = carteles.get(i);
    if (c) return c;
    const el = libres.pop() || capa.appendChild(document.createElement('div'));
    el.textContent = ''; el.className = 'cartel';
    if (esAnon(i)) {
      const k = i - N, p = document.createElement('span'); p.className = 'pt'; p.style.setProperty('--c', colorAnon[k]);
      el.classList.add('anon'); el.append(p, gentio.numero(k));
    } else {
      const a = lista[i], u = a.at.replace(/^[@＠]+/, '').toLowerCase();
      if (fotos.has(u)) { const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.src = `/marte/fotos/${encodeURIComponent(u)}.webp`; img.style.setProperty('--c', a.color); el.append(img); }
      else { const p = document.createElement('span'); p.className = 'pt'; p.style.setProperty('--c', a.color); el.append(p); }
      el.append(a.at);
    }
    el.hidden = false; el.style.visibility = 'hidden';
    const m = medida(i, el);
    c = { el, w: m[0], h: m[1] };
    carteles.set(i, c);
    return c;
  }
  // Ancho de cada cartel SIN medir el DOM: leer offsetWidth obliga al navegador a recalcular la página y con
  // 1.256 astronautas eran ~1.200 lecturas cada pocos segundos (1 cuadro por segundo). Se mide UNA vez un cartel
  // real de cada tipo (relleno + punto/foto) y el texto con measureText de un canvas.
  const medidas = new Map(), calib = {}, lienzoM = document.createElement('canvas').getContext('2d');
  const textoDe = (i) => (esAnon(i) ? String(gentio.numero(i - N)) : lista[i].at);
  function medida(i, el) {
    let m = medidas.get(i); if (m) return m;
    const tipo = esAnon(i) ? 'anon' : 'at';
    let k = calib[tipo];
    if (!k) {
      if (!el) return [90, 22]; // estimación hasta tener el primer cartel real
      const cs = getComputedStyle(el), font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      lienzoM.font = font; lienzoM.letterSpacing = cs.letterSpacing;
      k = calib[tipo] = { font, ls: cs.letterSpacing, extra: el.offsetWidth - lienzoM.measureText(textoDe(i)).width, h: el.offsetHeight || 22 };
    }
    lienzoM.font = k.font; lienzoM.letterSpacing = k.ls;
    m = [Math.ceil(lienzoM.measureText(textoDe(i)).width + k.extra), k.h];
    medidas.set(i, m); return m;
  }
  // cuando termina de cargar la fuente el texto cambia de ancho: volver a calibrar para que no se encimen
  const remedir = () => {
    medidas.clear(); for (const t in calib) delete calib[t];
    for (const [i, c] of carteles) { const m = medida(i, c.el); c.w = m[0]; c.h = m[1]; }
    recalcular = true;
  };
  function soltarCartel(i) { const c = carteles.get(i); if (!c) return; c.el.hidden = true; c.el.style.visibility = 'hidden'; libres.push(c.el); carteles.delete(i); }
  const matEtiqueta = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true });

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
  const LIMITE_BASE = new THREE.Box3(new THREE.Vector3(-125, -10, -115), new THREE.Vector3(145, 50, 85));
  const LIMITE_MON = monumento
    ? (() => {
        const sm = SITIOS.monumento, ym = suelo(sm.x, sm.z);
        return new THREE.Box3(new THREE.Vector3(sm.x - 24, ym - 5, sm.z - 24), new THREE.Vector3(sm.x + 24, ym + 24, sm.z + 24));
      })()
    : null;
  const LIMITE_AMBOS = LIMITE_MON ? LIMITE_BASE.clone().union(LIMITE_MON) : LIMITE_BASE;
  controles.minDistance = 1.4; controles.maxDistance = 150; controles.maxPolarAngle = 1.48; controles.minPolarAngle = 0.15;
  controles.smoothTime = 0.3; controles.draggingSmoothTime = 0.12; controles.dollyToCursor = true;
  controles.setBoundary(LIMITE_BASE);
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
  let calidad = bajo ? 0 : movil ? 1 : 2; // 2 = bloom + viñeta + MSAA; 1 = viñeta; 0 = sin postproceso ni sombras suaves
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
  const posDe = (i, out) => {
    if (esAnon(i)) { const k = i - N; return out.set(gentio.px[k], suelo(gentio.px[k], gentio.pz[k]) + 1.1, gentio.pz[k]); }
    const a = ia.agentes[i]; const p = a.dentro ? ia.mundo.puerta : a.position; return out.set(p.x, suelo(p.x, p.z) + 1.1, p.z);
  };
  const afuera = (i) => (esAnon(i) ? anonVisibles && !gentio.dentro[i - N] : !ia.agentes[i].dentro && visibleEnDia(i));

  // el elegido sale del refugio (si dormía) y no vuelve a entrar mientras se lo sigue: antes la cámara
  // iba a la puerta y no se veía a nadie
  function llamar(i, si) {
    if (i < 0) return;
    if (esAnon(i)) gentio.fijar(si ? i - N : -1); else ia.agentes[i].llamado = si;
  }
  function seleccionar(i, { volar = true } = {}) {
    if (elegido !== i) llamar(elegido, false);
    if (modo === 'planeta') verColonia();
    else if (modo === 'monumento') salirMonumento({ notificar: true });
    monumento?.limpiarResaltado();
    elegido = i; seguir = true; llamar(i, true); recalcular = true;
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
  function volarA(camFin, objFin, { focalY = 0, dur = 1.7, onComplete = null, mantenerMonumento = false } = {}) {
    if (modo === 'planeta') verColonia();
    else if (modo === 'monumento' && !mantenerMonumento) salirMonumento({ notificar: true });
    llamar(elegido, false); elegido = -1; seguir = false; recalcular = true;
    tween?.kill();
    controles.getTarget(desde); controles.getPosition(desdeCam);
    controles.setFocalOffset(0, focalY, 0, !reducido);
    const ida = { k: 0 };
    tween = gsap.to(ida, {
      k: 1, duration: reducido ? 0 : dur, ease: 'power3.inOut',
      onUpdate: () => {
        const t = desde.clone().lerp(objFin, ida.k), c = desdeCam.clone().lerp(camFin, ida.k);
        controles.setLookAt(c.x, c.y, c.z, t.x, t.y, t.z, false);
      },
      onComplete: () => { tween = null; onComplete?.(); },
    });
  }

  // ---------- modo monumento: órbita curva centrada en la plaza (obelisco) + acercamiento hasta ~1,5 m ----------
  const MON_MIN_DIST = 1.45, MON_MAX_DIST = 4.6;
  const monWorldPos = new THREE.Vector3(), monWorldObj = new THREE.Vector3();
  const monCam = {
    panelIdx: 0, tier: 0, arco: Math.PI * 0.94,
    r: 7.154, tR: 7.154, phi: 0, tPhi: 0, y: 1.5, tY: 1.5, dist: 2.8, tDist: 2.8,
    yMin: 0.67, yMax: 2.42, prevTop: 0,
  };
  const monPtrs = new Map();
  let pinchDist0 = 0, pinchCamDist0 = 2.8, monOcultarDirty = false;

  // Distancia inicial por panel para que el muro ocupe casi todo el cuadro y los @ se lean sin acercarse más:
  // en Tier 1/2 queda dentro del pasillo (~2,3 m), de frente y sin que el muro inferior tape la lista.
  function distPanelMon(info) {
    if (info.prevTop > 0) return vertical() ? 2.3 : 2.34;
    return vertical() ? 2.75 : 2.8;
  }

  // Oculta astronautas a < 3,1 m de la cámara o dentro del cono cámara -> panel enfocado (solo cerca de la plaza).
  function actualizarOcultosMon(cp, obj) {
    if (!monumento) return;
    const sm = SITIOS.monumento, sx = sm.x, sz = sm.z;
    const segX = obj.x - cp.x, segZ = obj.z - cp.z;
    const segL = Math.hypot(segX, segZ);
    const invL = segL > 0.05 ? 1 / segL : 0;
    const dirX = segX * invL, dirZ = segZ * invL;
    const oc = (px, pz) => {
      const mx = px - sx, mz = pz - sz;
      if (mx * mx + mz * mz > 484) return 0; // > 22 m del centro de la plaza: ignorar
      const dx = px - cp.x, dz = pz - cp.z;
      if (dx * dx + dz * dz < 9.61) return 1; // < 3,1 m de la cámara
      if (!invL) return 0;
      const proj = dx * dirX + dz * dirZ;
      if (proj < -0.35 || proj > segL + 0.55) return 0;
      const perp = Math.abs(dx * dirZ - dz * dirX);
      const radio = Math.min(3.4, 0.95 + Math.max(0, proj) * 0.68);
      return perp < radio ? 1 : 0;
    };
    if (ocultosIA) {
      for (let i = 0; i < N; i++) {
        const a = ia.agentes[i];
        ocultosIA[i] = a.dentro ? 0 : oc(a.position.x, a.position.z);
      }
    }
    if (ocultosAnon && gentio) {
      const gx = gentio.px, gz = gentio.pz, gd = gentio.dentro;
      for (let i = 0; i < nAnon; i++) {
        ocultosAnon[i] = gd[i] ? 0 : oc(gx[i], gz[i]);
      }
    }
  }

  function calcularCamMonumento(r, phi, y, dist, prevTop, salto, outCam, outObj) {
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    outObj.set(r * sinP, y, -r * cosP);
    const rCam = Math.max(2.6, r - dist);
    let yCam = y;
    if (prevTop > 0 && dist > 2.42) {
      const k = THREE.MathUtils.smoothstep(dist, 2.42, 3.05);
      const minOver = prevTop + 0.85 + Math.max(0, dist - 3.05) * 0.35;
      yCam = THREE.MathUtils.lerp(y, Math.max(y + 1.5, minOver), k);
    }
    if (salto > 0.01) yCam += salto * 1.8;
    outCam.set(rCam * sinP, yCam, -rCam * cosP);
    monumento.grupo.updateMatrixWorld(true);
    monumento.grupo.localToWorld(outObj);
    monumento.grupo.localToWorld(outCam);
    const piso = suelo(outCam.x, outCam.z) + 0.65;
    if (outCam.y < piso) outCam.y = piso;
  }

  function salirMonumento({ notificar = false } = {}) {
    if (modo !== 'monumento') return;
    tween?.kill(); tween = null;
    monPtrs.clear();
    ocultosIA?.fill(0);
    ocultosAnon?.fill(0);
    monOcultarDirty = false;
    monumento?.establecerFoco(-1);
    controles.setBoundary(LIMITE_BASE);
    controles.enabled = true;
    capa.hidden = false;
    recalcular = true;
    renderer.domElement.style.cursor = '';
    modo = 'colonia';
    if (notificar) alCambiarModo?.(modo);
  }

  function verMonumento({ panelIdx = 0, anim = true, dist = null, phi = null, y = null, mantenerResaltado = false } = {}) {
    if (!monumento) return false;
    const desdeFuera = modo !== 'monumento';
    if (modo === 'planeta') { vista?.salir(); }
    monumento.grupo.visible = true;
    if (!mantenerResaltado) monumento.limpiarResaltado();
    llamar(elegido, false); elegido = -1; seguir = false;
    if (pasando >= 0 || pasandoSitio) { pasando = -1; pasandoSitio = null; alPasar?.(-1); }

    const info = monumento.infoPanel(panelIdx);
    const dIdeal = distPanelMon(info);
    const distDef = desdeFuera ? dIdeal : (info.tier !== monCam.tier ? Math.min(monCam.tDist, dIdeal) : monCam.tDist);
    const dFin = THREE.MathUtils.clamp(dist ?? distDef, MON_MIN_DIST, MON_MAX_DIST);
    const phiFin = THREE.MathUtils.clamp(phi ?? info.phi, -info.arco / 2, info.arco / 2);
    const yDef = info.yMid - (vertical() ? 0.14 : 0.08);
    const yFin = THREE.MathUtils.clamp(y ?? yDef, info.yMin, info.yMax);

    monCam.panelIdx = info.idx;
    monCam.tier = info.tier;
    monCam.arco = info.arco;
    monCam.yMin = info.yMin;
    monCam.yMax = info.yMax;
    monCam.prevTop = info.prevTop;
    monCam.tR = info.rCara;
    monCam.tPhi = phiFin;
    monCam.tY = yFin;
    monCam.tDist = dFin;

    modo = 'monumento';
    monOcultarDirty = true;
    empujes = 0;
    controles.enabled = false;
    capa.hidden = true;
    renderer.domElement.style.cursor = 'grab';
    monumento.establecerFoco(info.idx);
    if (desdeFuera) alCambiarModo?.(modo);
    alCambiarPanel?.(info);

    if (!anim || reducido || desdeFuera) {
      monCam.r = monCam.tR; monCam.phi = monCam.tPhi; monCam.y = monCam.tY; monCam.dist = monCam.tDist;
      calcularCamMonumento(monCam.r, monCam.phi, monCam.y, monCam.dist, monCam.prevTop, 0, monWorldPos, monWorldObj);
      if (!anim || reducido) {
        tween?.kill(); tween = null;
        controles.setBoundary(LIMITE_MON);
        controles.setFocalOffset(0, 0, 0, false);
        controles.setLookAt(monWorldPos.x, monWorldPos.y, monWorldPos.z, monWorldObj.x, monWorldObj.y, monWorldObj.z, false);
        controles.update(0);
      } else {
        controles.setBoundary(LIMITE_AMBOS);
        volarA(monWorldPos.clone(), monWorldObj.clone(), {
          focalY: 0, dur: 1.55, mantenerMonumento: true,
          onComplete: () => { if (modo === 'monumento') controles.setBoundary(LIMITE_MON); },
        });
      }
    } else {
      // ya dentro del monumento: cancelar vuelo inicial si seguía activo y deslizar por el arco
      tween?.kill(); tween = null;
      controles.setBoundary(LIMITE_MON);
    }
    return true;
  }

  function moverPanelMonumento(delta) {
    if (!monumento) return false;
    const totalP = monumento.totalConNombres();
    if (!totalP) return false;
    const actual = modo === 'monumento' ? monCam.panelIdx : 0;
    const siguiente = (actual + delta + totalP) % totalP;
    return verMonumento({ panelIdx: siguiente, anim: true });
  }

  function enfocarMonumento(at) {
    if (!monumento) return false;
    monumento.grupo.visible = true;
    const res = monumento.buscarPosicion(at, { vertical: vertical() });
    if (!res) return false;
    return verMonumento({
      panelIdx: res.panelIdx,
      phi: res.phi,
      y: res.localY - (vertical() ? 0.25 : 0),
      dist: res.dist,
      anim: true,
      mantenerResaltado: true,
    });
  }
  function soltar() { if (modo === 'planeta') return; llamar(elegido, false); elegido = -1; seguir = false; if (modo !== 'monumento') { tween?.kill(); tween = null; } monumento?.limpiarResaltado(); controles.setFocalOffset(0, 0, 0, !reducido); }
  function verBase() {
    if (modo === 'planeta') verColonia();
    else if (modo === 'monumento') salirMonumento({ notificar: true });
    soltar();
    planoGeneral(true);
  }

  // ---------- escalas: la colonia (metros), el monumento y el planeta entero (km, escena aparte) ----------
  let modo = 'colonia', vista = null, empujes = 0;
  function verPlaneta() {
    if (modo === 'planeta') return;
    if (modo === 'monumento') salirMonumento({ notificar: false });
    soltar(); vista ??= crearVistaPlaneta(renderer, { bajo });
    modo = 'planeta'; controles.enabled = false; capa.hidden = true; vista.entrar(horaMarte().fase); alCambiarModo?.(modo);
  }
  function verColonia() {
    if (modo === 'colonia') return;
    if (modo === 'monumento') { salirMonumento({ notificar: true }); planoGeneral(true); return; }
    modo = 'colonia'; vista?.salir(); controles.enabled = true; capa.hidden = false; recalcular = true;
    // baja desde lo alto hasta el plano general
    controles.setLookAt(60, 120, 90, 0, 2, -3, false); planoGeneral(true); alCambiarModo?.(modo);
  }
  // rueda: en monumento acerca/aleja hasta ~1,5 m; en colonia al tope (3 empujones) ve el planeta
  renderer.domElement.addEventListener('wheel', (e) => {
    if (modo === 'monumento') {
      if (!tween) {
        const factor = Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 140) * 0.0018);
        monCam.tDist = THREE.MathUtils.clamp(monCam.tDist * factor, MON_MIN_DIST, MON_MAX_DIST);
      }
      return;
    }
    if (modo === 'colonia') {
      empujes = e.deltaY > 0 && controles.distance >= controles.maxDistance - 1 ? empujes + 1 : 0;
      if (empujes >= 3) { empujes = 0; verPlaneta(); }
    } else if (modo === 'planeta') {
      empujes = e.deltaY < 0 && vista.cerca() ? empujes + 1 : 0;
      if (empujes >= 3) { empujes = 0; verColonia(); }
    }
  }, { passive: true });

  // toque/clic: el astronauta más cercano en pantalla (los de 1,8 m se ven chicos en un celular).
  // Los que tienen ＠ ganan un poco de ventaja frente al gentío.
  const total = () => N + (gentio ? nAnon : 0);
  function elegirEn(cx, cy, radio) {
    const r = renderer.domElement.getBoundingClientRect();
    let mejor = -1, md = radio;
    for (let i = 0, n = total(); i < n; i++) {
      if (!afuera(i)) continue;
      posDe(i, v).project(camara);
      if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) continue;
      const d = Math.hypot((v.x + 1) / 2 * r.width - (cx - r.left), (1 - v.y) / 2 * r.height - (cy - r.top)) * (esAnon(i) ? 1.6 : 1);
      if (d < md) { md = d; mejor = i; }
    }
    return mejor;
  }
  let abajo = null, pasando = -1, pasandoSitio = null, ultimoPaso = 0, recalcular = true;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function rayoEn(cx, cy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camara);
    return ray;
  }
  function sobreOxxo(cx, cy) {
    if (!oxxoBox || !oxxoObj?.visible) return false;
    return rayoEn(cx, cy).ray.intersectsBox(oxxoBox);
  }
  function sobreMonumento(cx, cy) {
    if (!monumento || !monumento.grupo.visible) return null;
    return monumento.detectar(rayoEn(cx, cy));
  }
  function soltarPunteroMon(id) {
    if (!monPtrs.delete(id)) return;
    if (modo === 'monumento' && monPtrs.size === 0) renderer.domElement.style.cursor = 'grab';
  }
  document.fonts?.ready.then(remedir);
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (modo === 'monumento') {
      monPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (monPtrs.size === 1) {
        abajo = { x: e.clientX, y: e.clientY, t: performance.now() };
        if (e.pointerType === 'mouse') renderer.domElement.style.cursor = 'grabbing';
      } else if (monPtrs.size === 2) {
        abajo = null;
        const [a, b] = [...monPtrs.values()];
        pinchDist0 = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
        pinchCamDist0 = monCam.tDist;
      }
      return;
    }
    abajo = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (pasando >= 0 || pasandoSitio) { pasando = -1; pasandoSitio = null; alPasar?.(-1); }
  });
  addEventListener('pointermove', (e) => {
    if (modo !== 'monumento' || !monPtrs.has(e.pointerId)) return;
    const prev = monPtrs.get(e.pointerId);
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    prev.x = e.clientX; prev.y = e.clientY;
    if (tween) return;
    if (monPtrs.size === 1) {
      const sensPhi = (0.0026 * (monCam.tDist / 4.2)) / (monCam.tR / 7.154);
      const sensY = 0.0028 * (monCam.tDist / 4.2);
      monCam.tPhi = THREE.MathUtils.clamp(monCam.tPhi - dx * sensPhi, -monCam.arco / 2, monCam.arco / 2);
      monCam.tY = THREE.MathUtils.clamp(monCam.tY + dy * sensY, monCam.yMin, monCam.yMax);
      const nuevo = monumento.panelCercano(monCam.tier, monCam.tPhi);
      if (nuevo !== monCam.panelIdx) {
        monCam.panelIdx = nuevo;
        monumento.establecerFoco(nuevo);
        alCambiarPanel?.(monumento.infoPanel(nuevo));
      }
    } else if (monPtrs.size === 2) {
      const [a, b] = [...monPtrs.values()];
      const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      monCam.tDist = THREE.MathUtils.clamp(pinchCamDist0 * (pinchDist0 / d), MON_MIN_DIST, MON_MAX_DIST);
    }
  });
  addEventListener('pointerup', (e) => soltarPunteroMon(e.pointerId));
  addEventListener('pointercancel', (e) => soltarPunteroMon(e.pointerId));
  addEventListener('blur', () => { monPtrs.clear(); });
  renderer.domElement.addEventListener('wheel', () => { if (pasando >= 0 || pasandoSitio) { pasando = -1; pasandoSitio = null; recalcular = true; alPasar?.(-1); } }, { passive: true });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 8 || performance.now() - abajo.t > 500) return;
    if (modo === 'monumento') {
      const hitMon = sobreMonumento(e.clientX, e.clientY);
      if (hitMon && hitMon.panelIdx >= 0) verMonumento({ panelIdx: hitMon.panelIdx, anim: true });
      return;
    }
    if (modo !== 'colonia') return;
    const mejor = elegirEn(e.clientX, e.clientY, movil || e.pointerType === 'touch' ? 42 : 30);
    if (mejor >= 0) { seleccionar(mejor); alElegir?.(mejor); return; }
    const hitMon = sobreMonumento(e.clientX, e.clientY);
    if (hitMon) {
      verMonumento({ panelIdx: hitMon.panelIdx >= 0 ? hitMon.panelIdx : 0, anim: true });
      return;
    }
    if (sobreOxxo(e.clientX, e.clientY)) {
      const s = SITIOS.oxxo, y0 = suelo(s.x, s.z);
      volarA(new THREE.Vector3(s.x - 10.5, y0 + 3.8, s.z + 3.2), new THREE.Vector3(s.x, y0 + 1.5, s.z), { dur: 1.5 });
      alPasar?.({ sitio: 'oxxo' }, e.clientX, e.clientY);
    }
  });
  // mouse encima: mini ficha (foto, ＠, skin, oficio) o cartel del monumento / Oxxo sin mover la cámara
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || modo !== 'colonia') return;
    const ahora = performance.now(); if (ahora - ultimoPaso < 70) return; ultimoPaso = ahora;
    const i = elegirEn(e.clientX, e.clientY, 22);
    if (i >= 0) {
      if (i !== pasando || pasandoSitio) { pasando = i; pasandoSitio = null; renderer.domElement.style.cursor = 'pointer'; recalcular = true; }
      alPasar?.(i, e.clientX, e.clientY);
      return;
    }
    if (sobreMonumento(e.clientX, e.clientY)) {
      if (pasando >= 0) { pasando = -1; recalcular = true; }
      if (pasandoSitio !== 'monumento') { pasandoSitio = 'monumento'; renderer.domElement.style.cursor = 'pointer'; }
      alPasar?.({ sitio: 'monumento' }, e.clientX, e.clientY);
      return;
    }
    if (sobreOxxo(e.clientX, e.clientY)) {
      if (pasando >= 0) { pasando = -1; recalcular = true; }
      if (pasandoSitio !== 'oxxo') { pasandoSitio = 'oxxo'; renderer.domElement.style.cursor = 'pointer'; }
      alPasar?.({ sitio: 'oxxo' }, e.clientX, e.clientY);
      return;
    }
    if (pasando >= 0 || pasandoSitio) { pasando = -1; pasandoSitio = null; renderer.domElement.style.cursor = ''; recalcular = true; alPasar?.(-1); }
  });
  renderer.domElement.addEventListener('pointerleave', () => { if (pasando >= 0 || pasandoSitio) { pasando = -1; pasandoSitio = null; recalcular = true; alPasar?.(-1); } });

  const visibleEnDia = (i) => (lista[i].llegada ?? 1) <= diaVisible;

  // ---------- bucle ----------
  const reloj = new THREE.Timer(); reloj.connect?.(document);
  let sombrasMultitud = !bajo, ultimoCuadro = 0, cuadro = 0, acumulado = 0, muestras = 0, horaTexto = '', corriendo = true, raf = 0;
  const centro = new THREE.Vector3(), estadoA = { x: 0, y: 0, z: 0, yaw: 0, visible: true, paso: 0, andar: 0, trabajo: 0, saludo: 0, cargando: false };
  const orden = [], puestos = [];
  let enOrden = [];
  const ms = { cuadro: 0, gentio: 0, ia: 0 }; // costo medio (ms) de cada parte, para revisar desde la consola

  function bucle() {
    if (!corriendo) return;
    raf = requestAnimationFrame(bucle);
    // equipo 'bajo': máximo ~30 cuadros por segundo (la mitad de trabajo y el celular no se calienta)
    if (bajo) { const ahora = performance.now(); if (ahora - ultimoCuadro < 31) return; ultimoCuadro = ahora; }
    reloj.update(); const dt = Math.min(0.1, reloj.getDelta()), t = reloj.getElapsed();
    cuadro++;

    const h = horaMarte();
    if (h.texto !== horaTexto) { horaTexto = h.texto; alCambiarHora?.(h); }
    controles.getTarget(centro);
    const noche = cielo.actualizar(h.fase, dt, centro, tormenta);
    LUZ.emissiveIntensity = 0.8 + noche * 2.2;
    multitud.luz(1 - noche * 0.78); multitudAnon?.luz(1 - noche * 0.78);

    { const ti = performance.now(); ia.actualizar(dt, noche, tormenta, camara.position); ms.ia += (performance.now() - ti - ms.ia) * 0.05; }
    // vista del planeta: la colonia sigue viviendo (IA) pero no se dibuja
    if (modo === 'planeta') { vista.render(dt, h.fase, contenedor.clientWidth, contenedor.clientHeight); return; }

    if (modo === 'monumento') {
      if (!tween) {
        const alpha = reducido ? 1 : 1 - Math.exp(-10 * dt);
        monCam.r += (monCam.tR - monCam.r) * alpha;
        monCam.phi += (monCam.tPhi - monCam.phi) * alpha;
        monCam.y += (monCam.tY - monCam.y) * alpha;
        monCam.dist += (monCam.tDist - monCam.dist) * alpha;
        const salto = Math.min(1, Math.abs(monCam.r - monCam.tR) / 2.2);
        calcularCamMonumento(monCam.r, monCam.phi, monCam.y, monCam.dist, monCam.prevTop, salto, monWorldPos, monWorldObj);
        controles.setLookAt(monWorldPos.x, monWorldPos.y, monWorldPos.z, monWorldObj.x, monWorldObj.y, monWorldObj.z, false);
        controles.update(0);
      } else {
        controles.update(dt);
      }
    } else {
      if (seguir && elegido >= 0 && !tween) { posDe(elegido, objetivo); controles.moveTo(objetivo.x, objetivo.y, objetivo.z, true); }
      controles.update(dt);
      // que la cámara no se meta bajo el suelo
      const cp0 = camara.position, piso = suelo(cp0.x, cp0.z) + 0.65;
      if (cp0.y < piso) { controles.getPosition(v); controles.setPosition(v.x, piso + 0.01, v.z, false); }
    }
    const cp = camara.position;
    if (modo === 'monumento' && (monOcultarDirty || cuadro % 3 === 0)) {
      monOcultarDirty = false;
      actualizarOcultosMon(cp, monWorldObj);
    }
    monumento?.actualizar(camara, t);

    const t0 = performance.now();
    // astronautas con ＠ (yuka)
    multitud.empezar(camara);
    for (let i = 0; i < ia.agentes.length; i++) {
      const a = ia.agentes[i], p = a.position;
      const dist = cp.distanceTo(v.set(p.x, 0, p.z));
      estadoA.x = p.x; estadoA.z = p.z; estadoA.y = suelo(p.x, p.z) + Math.abs(Math.sin(a.anim.paso * Math.PI * 2)) * 0.06 * a.anim.andar;
      estadoA.yaw = a.yaw; estadoA.visible = !a.dentro && visibleEnDia(i) && !(modo === 'monumento' && ocultosIA?.[i]);
      estadoA.paso = a.anim.paso; estadoA.andar = a.anim.andar; estadoA.trabajo = a.anim.trabajo; estadoA.saludo = a.anim.saludo; estadoA.cargando = a.cargando;
      multitud.poner(i, estadoA, t, dist);
    }
    multitud.listo();
    // el gentío: IA cada cuadro (arreglos planos), dibujo completo cerca y por tandas lejos
    if (gentio) {
      const tg = performance.now();
      gentio.actualizar(dt, noche, tormenta);
      ms.gentio += (performance.now() - tg - ms.gentio) * 0.05;
      multitudAnon.empezar(camara);
      for (let i = 0; i < nAnon; i++) {
        const dist = Math.hypot(cp.x - gentio.px[i], cp.z - gentio.pz[i]);
        ponerAnon(i, t, dist);
      }
      multitudAnon.listo();
    }

    // carteles: cada 3 cuadros se decide quiénes (cercanía, sin pisarse); cada cuadro se mueven (ocultos en modo monumento)
    if (modo === 'colonia') {
    const W = contenedor.clientWidth, H = contenedor.clientHeight;
    const pxM = H / (2 * Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2)); // px que mide 1 m a 1 m de distancia
    const grande = (d) => 1.8 * pxM / Math.max(d, 0.1) >= MIN_PX; // ¿el astronauta (1,8 m) se ve lo bastante grande?
    const aPx = (i) => { posDe(i, v); v.y += 1.0; v.project(camara); return v.z < 1 && v.x > -1.05 && v.x < 1.05 && v.y > -1.05 && v.y < 1.1 ? [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] : null; };
    if (recalcular || cuadro % 3 === 1) {
      recalcular = false;
      orden.length = 0;
      for (let i = 0; i < N; i++) {
        if (lista[i].prueba || !afuera(i)) continue;
        const p = ia.agentes[i].position, d = Math.hypot(cp.x - p.x, cp.y - 1, cp.z - p.z);
        if (d < LEJOS_AT && grande(d)) orden.push([d * (carteles.has(i) ? 0.8 : 1), i]);
      }
      // el gentío «por identificar» (#0253…) no lleva cartel fijo: solo en hover o al elegirlo, así los carteles
      // visibles son siempre los @ de verdad y no se llenan de números
      if (elegido >= 0 && afuera(elegido)) orden.push([-2, elegido]);
      if (pasando >= 0 && pasando !== elegido) orden.push([-1, pasando]);
      orden.sort((x, y) => x[0] - y[0]);
      puestos.length = 0;
      const quedan = new Set();
      for (const [, i] of orden) {
        if (quedan.size >= MAXC) break;
        if (quedan.has(i)) continue;
        const s = aPx(i); if (!s) continue;
        // primero el choque con la medida calculada; el elemento HTML solo se crea si el cartel entra
        const c0 = carteles.get(i), [w, hc] = c0 ? [c0.w, c0.h] : medida(i, null);
        const x0 = s[0] - w / 2 - 6, x1 = s[0] + w / 2 + 6, y1 = s[1] + 3, y0 = y1 - hc - 6;
        if (i !== elegido && i !== pasando && puestos.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])) continue;
        cartel(i); puestos.push([x0, y0, x1, y1]); quedan.add(i);
      }
      for (const i of [...carteles.keys()]) if (!quedan.has(i)) soltarCartel(i);
      enOrden = [...quedan];
    }
    // cada cuadro: se mueven y, si dos se cruzan caminando, el de menos prioridad se esconde hasta el próximo reparto
    puestos.length = 0;
    for (const i of enOrden) {
      const c = carteles.get(i); if (!c) continue;
      // al alejar la cámara (rueda/pellizco) el cartel se esconde en el mismo cuadro, sin esperar el próximo reparto
      if (i !== elegido && i !== pasando) { posDe(i, v); if (!grande(cp.distanceTo(v))) { c.el.style.visibility = 'hidden'; continue; } }
      const s = aPx(i);
      const x0 = s && s[0] - c.w / 2 - 2, x1 = s && s[0] + c.w / 2 + 2, y1 = s && s[1] + 1, y0 = s && y1 - c.h - 2;
      if (!s || (i !== elegido && i !== pasando && puestos.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]))) { c.el.style.visibility = 'hidden'; continue; }
      puestos.push([x0, y0, x1, y1]);
      c.el.style.visibility = '';
      c.el.style.transform = `translate3d(${Math.round(s[0] - c.w / 2)}px,${Math.round(s[1] - c.h)}px,0)`;
      c.el.classList.toggle('elegido', i === elegido);
      c.el.classList.toggle('pasando', i === pasando);
    }
    }

    ms.cuadro += (performance.now() - t0 - ms.cuadro) * 0.05;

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

    // en celular la multitud no proyecta sombra: solo los edificios (quietos) y el Sol, que se mueve lento.
    // El mapa de sombras se rehace 1 vez por segundo y no en cada cuadro (era otro dibujo entero de la escena).
    if (!renderer.shadowMap.autoUpdate) renderer.shadowMap.needsUpdate = cuadro % (sombrasMultitud && !movil ? 2 : 30) === 0;
    if (compositor) compositor.render(dt); else renderer.render(escena, camara);

    // calidad adaptable: si va lento, bajar postproceso y resolución
    if (cuadro > 40) {
      acumulado += dt; muestras++;
      if (muestras === 60) {
        const fps = muestras / acumulado; acumulado = 0; muestras = 0;
        if (fps < (bajo ? 24 : 40) && (calidad > 0 || dpr > 1 || sombrasMultitud)) {
          if (calidad > 0) { calidad--; armarPost(); }
          else if (dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); medir(); }
          else { sombrasMultitud = false; for (const m of multitud.mallas) m.castShadow = false; renderer.shadowMap.autoUpdate = false; } // último escalón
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
    seleccionar, soltar, verBase, verPlaneta, verColonia, verMonumento, moverPanelMonumento,
    tieneMonumento: () => !!monumento,
    modo: () => modo,
    cargarMonumento: (datos) => {
      monumento?.cargarDatos(datos);
      if (modo === 'monumento' && monumento) {
        const info = monumento.infoPanel(monCam.panelIdx);
        monCam.panelIdx = info.idx;
        alCambiarPanel?.(info);
      }
    },
    enfocarMonumento,
    limpiarMonumento: () => monumento?.limpiarResaltado(),
    altitudKm: () => (modo === 'planeta' ? Math.round(vista.altitud()) : null),
    _vista: () => vista, _escena: () => escena, _renderer: () => renderer, // para revisar desde la consola
    tarea: (i) => { if (esAnon(i)) return gentio.tarea(i - N); const a = ia.agentes[i]; return a.dentro ? `Descansando en ${ia.mundo.dondeDuermen}` : a.tarea || 'En la base'; },
    // los «por identificar»: número de astronauta y color de acento
    anon: (i) => (esAnon(i) ? { numero: gentio.numero(i - N), color: colorAnon[i - N] } : null),
    conCartel: N,
    mostrarDia(h) {
      diaVisible = h.dia;
      const hoy = h.dia === estado.dia;
      if (obra.mostrar && typeof h.piezas === 'number') obra.mostrar(hoy ? est.piezas : h.piezas);
      // días anteriores: la estación de hoy no existía, el refugio iba a medias y los cohetes nuevos no habían llegado
      if (!obra.mostrar) obra.grupo.visible = hoy;
      if (hechas.refugio?.mostrar) hechas.refugio.mostrar(hoy || h.piezas == null || (h.estacion && h.estacion !== 'Refugio') ? 20 : h.piezas);
      for (const g of cohetesNuevos) g.visible = hoy;
      const verD4 = h.dia >= 4;
      if (barrio) barrio.grupo.visible = verD4;
      if (oxxoObj) oxxoObj.visible = verD4;
      if (monumento) monumento.grupo.visible = verD4;
      if (!verD4 && modo === 'monumento') verBase();
      anonVisibles = hoy; recalcular = true;
    },
    nave(segundos) { naveFaltan = segundos; },
    // posición en pantalla (px) de un astronauta: para pruebas
    aPantalla(i) {
      const r = renderer.domElement.getBoundingClientRect();
      posDe(i, v).project(camara);
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    },
    estadoRender: () => ({ nivel, calidad, dpr, triangulos: renderer.info.render.triangles, astronautas: lista.length, multitud: nAnon, carteles: carteles.size, ms: Object.fromEntries(Object.entries(ms).map(([k, x]) => [k, +x.toFixed(2)])), llamadas: renderer.info.render.calls }),
  };
}
