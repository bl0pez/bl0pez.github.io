// Monumento a los Pioneros de Marte: plaza circular de losas oscuras, obelisco pulido con franja naranja
// y luz cálida en la punta, y 3 muros curvos concéntricos tipo anfiteatro con todos los @ de monumento.json
// grabados en letras doradas. Las texturas de nombres se generan solo al acercar la cámara (LRU acotado).
import * as THREE from 'three';
import { SITIOS, PAL, mat } from './mundo.js';

const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^[@＠]+/, '').trim();

const TIERS = [
  { r: 7.4,  y0: 0.32, h: 2.35, n: 8,  arco: Math.PI * 0.94 },
  { r: 10.4, y0: 0.72, h: 2.90, n: 11, arco: Math.PI * 1.04 },
  { r: 13.5, y0: 1.18, h: 3.45, n: 15, arco: Math.PI * 1.12 },
];
const PAD_X = 0.036, PAD_Y = 0.038;

// Textura procedural de losas oscuras radiales para la plaza circular.
function texturaLosas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const ctx = cv.getContext('2d'), cx = 256, cy = 256;
  ctx.fillStyle = '#232128'; ctx.fillRect(0, 0, 512, 512);
  const anillos = [36, 78, 124, 174, 224, 254];
  anillos.forEach((r, idx) => {
    const r0 = idx ? anillos[idx - 1] : 0;
    const segs = 8 + idx * 6;
    for (let j = 0; j < segs; j++) {
      const a0 = (j / segs) * Math.PI * 2, a1 = ((j + 1) / segs) * Math.PI * 2;
      const v = 30 + ((idx * 13 + j * 7) % 14);
      ctx.fillStyle = `rgb(${v + 2},${v},${v + 6})`;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.arc(cx, cy, r0, a1, a0, true); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#141319'; ctx.lineWidth = 2; ctx.stroke();
    }
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Textura compartida de lejos: basalto oscuro con hileras suaves de brillo dorado (1 sola textura al cargar).
function texturaMuroLejos() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const gr = ctx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#16151C'); gr.addColorStop(1, '#1E1B24');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(236, 188, 78, 0.35)'; ctx.lineWidth = 2; ctx.strokeRect(5, 5, 246, 246);
  // hileras de «luz dorada» que de lejos insinúan los miles de nombres grabados
  for (let col = 0; col < 4; col++) {
    const x0 = 14 + col * 58;
    for (let row = 0; row < 38; row++) {
      const y = 14 + row * 6.1;
      const w = 22 + ((col * 17 + row * 29) % 24);
      const a = 0.28 + ((col * 11 + row * 7) % 10) * 0.032;
      ctx.fillStyle = `rgba(246, 206, 102, ${a.toFixed(2)})`;
      ctx.fillRect(x0 + (48 - w) * 0.5, y, w, 1.8);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Placa al pie del obelisco: «A LOS PIONEROS DE MARTE».
function texturaPlaca() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#15141A'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#E8B84B'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 496, 112);
  ctx.strokeStyle = 'rgba(232, 184, 75, 0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(16, 16, 480, 96);
  ctx.fillStyle = '#FFE28A'; ctx.font = '900 28px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('A LOS PIONEROS DE MARTE', 256, 56);
  ctx.fillStyle = '#D9A74A'; ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('GRABADOS PARA SIEMPRE EN ARCADIA PLANITIA', 256, 88);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Halo radial cálido (sirve tanto para la punta del obelisco como para el resplandor de un nombre resaltado).
function texturaHalo(r0 = 'rgba(255,248,210,1)', r1 = 'rgba(255,204,76,0.55)', r2 = 'rgba(255,160,36,0)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, r0); gr.addColorStop(0.35, r1); gr.addColorStop(1, r2);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

export function crearMonumento(escena, suelo, { bajo = false, movil = false } = {}) {
  const s = SITIOS.monumento;
  const g = new THREE.Group();
  const baseY = suelo(s.x, s.z);
  g.position.set(s.x, baseY, s.z);
  g.rotation.y = s.giro;
  escena.add(g);

  const centroMundo = new THREE.Vector3(s.x, baseY + 2, s.z);
  const matBasalto = mat('#1C1B22', { roughness: 0.78, metalness: 0.16 });
  const matPulido = mat('#17161D', { roughness: 0.24, metalness: 0.28 });
  const matDorado = mat('#D4A33E', { roughness: 0.35, metalness: 0.65, emissive: '#9A6E1C', emissiveIntensity: 0.25 });

  // ---------- plaza circular de losas de piedra oscura ----------
  const borde = new THREE.Mesh(new THREE.CylinderGeometry(15.6, 16.2, 0.36, 48), mat('#1D1C22', { roughness: 0.9 }));
  borde.position.y = 0.06; borde.receiveShadow = true; g.add(borde);
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(15.1, 15.2, 0.22, 48),
    new THREE.MeshStandardMaterial({ map: texturaLosas(), roughness: 0.84, metalness: 0.08 })
  );
  plaza.position.y = 0.21; plaza.receiveShadow = true; g.add(plaza);

  // ---------- obelisco central de piedra oscura pulida + franja naranja + luz cálida ----------
  const ped1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.38, 3.5), matPulido);
  ped1.position.y = 0.48; ped1.castShadow = ped1.receiveShadow = true; g.add(ped1);
  const ped2 = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.56, 2.35), matPulido);
  ped2.position.y = 0.94; ped2.castShadow = ped2.receiveShadow = true; g.add(ped2);

  const fuste = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.88, 11.4, 4), matPulido);
  fuste.rotation.y = Math.PI / 4; fuste.position.y = 6.9; fuste.castShadow = fuste.receiveShadow = true; g.add(fuste);

  const franja = new THREE.Mesh(
    new THREE.CylinderGeometry(0.70, 0.74, 0.78, 4),
    mat(PAL.naranja, { roughness: 0.35, emissive: '#FF6A00', emissiveIntensity: 0.4 })
  );
  franja.rotation.y = Math.PI / 4; franja.position.y = 4.95; g.add(franja);

  const punta = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.35, 4), mat('#24222C', { roughness: 0.22, metalness: 0.35 }));
  punta.rotation.y = Math.PI / 4; punta.position.y = 13.26; punta.castShadow = true; g.add(punta);

  // baliza cálida en la punta
  const faro = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#FFF5CC', emissive: '#FFB938', emissiveIntensity: 3.0, roughness: 0.1 })
  );
  faro.position.y = 14.02; g.add(faro);
  const haloPunta = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texturaHalo(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })
  );
  haloPunta.position.y = 14.02; haloPunta.scale.setScalar(3.4); g.add(haloPunta);
  let luzPunta = null;
  if (!bajo) {
    luzPunta = new THREE.PointLight('#FFBC58', 2.4, 30, 1.6);
    luzPunta.position.set(0, 13.8, 0); g.add(luzPunta);
  }

  // placa al pie del obelisco mirando al atardecer (+Z)
  const atr = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.78, 0.42), matPulido);
  atr.position.set(0, 0.74, 1.66); atr.rotation.x = -0.48; atr.castShadow = atr.receiveShadow = true; g.add(atr);
  const tPlaca = texturaPlaca();
  const placa = new THREE.Mesh(
    new THREE.PlaneGeometry(2.38, 0.60),
    new THREE.MeshStandardMaterial({ map: tPlaca, emissive: '#FFD060', emissiveMap: tPlaca, emissiveIntensity: 0.85, roughness: 0.35 })
  );
  placa.position.set(0, 0.84, 1.84); placa.rotation.x = -0.48; g.add(placa);

  // ---------- 3 muros curvos concéntricos (34 paneles) ----------
  const totalPaneles = TIERS.reduce((acc, t) => acc + t.n, 0);
  const imMuro = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.46), matBasalto, totalPaneles);
  const imGrada = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1.4), mat('#24222A', { roughness: 0.88 }), totalPaneles);
  const imRemate = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 0.54), matDorado, totalPaneles);

  const texLejos = texturaMuroLejos();
  const matLejos = new THREE.MeshStandardMaterial({
    map: texLejos, emissive: '#F2C14E', emissiveMap: texLejos, emissiveIntensity: 0.78, roughness: 0.48, metalness: 0.22,
  });

  const paneles = [];
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  let idx = 0;
  for (let ti = 0; ti < TIERS.length; ti++) {
    const T = TIERS[ti], dPhi = T.arco / T.n;
    const slabW = 2 * T.r * Math.sin(dPhi / 2) + 0.08;
    const rCara = T.r - 0.246;
    const panelW = 2 * rCara * Math.sin(dPhi / 2) - 0.14;
    const panelH = T.h - 0.22;

    for (let j = 0; j < T.n; j++, idx++) {
      const phi = -T.arco / 2 + (j + 0.5) * dPhi;
      const sinP = Math.sin(phi), cosP = Math.cos(phi);
      e.set(0, -phi, 0); q.setFromEuler(e);

      // bloque de basalto del muro
      p.set(T.r * sinP, T.y0 + T.h / 2, -T.r * cosP); sc.set(slabW, T.h, 1);
      M.compose(p, q, sc); imMuro.setMatrixAt(idx, M);

      // grada / terraza inferior
      p.set((T.r + 0.15) * sinP, T.y0 / 2, -(T.r + 0.15) * cosP); sc.set(slabW + 0.18, Math.max(0.18, T.y0), 1);
      M.compose(p, q, sc); imGrada.setMatrixAt(idx, M);

      // remate superior dorado sutil
      p.set(T.r * sinP, T.y0 + T.h + 0.04, -T.r * cosP); sc.set(slabW + 0.04, 1, 1);
      M.compose(p, q, sc); imRemate.setMatrixAt(idx, M);

      // cara frontal grabada (plana, mirando al obelisco y al atardecer)
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), matLejos);
      mesh.position.set(rCara * sinP, T.y0 + T.h / 2, -rCara * cosP);
      mesh.rotation.y = -phi;
      g.add(mesh);

      paneles.push({
        idx, tier: ti, w: panelW, h: panelH, mesh,
        cols: 4, rows: 45, items: [],
        tex: null, matDetalle: null, focoRes: false, resaltadoEnCanvas: null,
        centroMundo: new THREE.Vector3(),
      });
    }
  }
  imMuro.castShadow = !bajo; imMuro.receiveShadow = true;
  imGrada.receiveShadow = true;
  g.add(imMuro, imGrada, imRemate);

  g.updateMatrixWorld(true);
  for (const pan of paneles) pan.mesh.getWorldPosition(pan.centroMundo);

  // ---------- marco + resplandor dorado animado para el nombre buscado ----------
  const marcoGrupo = new THREE.Group(); marcoGrupo.visible = false;
  const matHaloNom = new THREE.MeshBasicMaterial({
    map: texturaHalo('rgba(255,244,180,0.85)', 'rgba(255,204,64,0.45)', 'rgba(255,160,20,0)'),
    transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloNom = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matHaloNom);
  marcoGrupo.add(haloNom);
  const matBorde = new THREE.MeshBasicMaterial({ color: '#FFF0A0', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const barras = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matBorde); marcoGrupo.add(m); return m; });

  function ajustarMarco(w, h) {
    const bw = w * 1.06, bh = Math.max(h * 1.42, 0.075), gro = Math.max(0.011, bh * 0.12);
    haloNom.scale.set(bw * 1.35, bh * 2.2, 1);
    // arriba, abajo, izq, der
    barras[0].scale.set(bw + gro, gro, 1); barras[0].position.set(0, bh / 2, 0.005);
    barras[1].scale.set(bw + gro, gro, 1); barras[1].position.set(0, -bh / 2, 0.005);
    barras[2].scale.set(gro, bh, 1);       barras[2].position.set(-bw / 2, 0, 0.005);
    barras[3].scale.set(gro, bh, 1);       barras[3].position.set(bw / 2, 0, 0.005);
  }

  // ---------- reparto de nombres en los 34 paneles (solo aritmética, sin canvas todavía) ----------
  const indice = new Map(); // norm(at) -> { at, grupo, panelIdx, u, v, uw, vh }
  let datosCargados = false;

  function repartir(flujo, ch) {
    const targetColW = ch * 12.2;
    for (const pan of paneles) {
      pan.cols = Math.max(2, Math.round((pan.w * (1 - 2 * PAD_X)) / targetColW));
      pan.rows = Math.max(12, Math.floor((pan.h * (1 - 2 * PAD_Y)) / ch));
      pan.items = [];
    }
    let pi = 0, col = 0, row = 0;
    const avanzarCol = () => {
      row = 0; col++;
      if (col >= paneles[pi].cols) { col = 0; pi++; }
      return pi < paneles.length;
    };

    for (let i = 0; i < flujo.length; i++) {
      const it = flujo[i];
      const alto = it.tipo === 'grupo' ? 2 : 1;
      if (pi >= paneles.length) return false;
      // que un encabezado no quede huérfano al final de una columna
      if (it.tipo === 'grupo' && row + 3 > paneles[pi].rows && (row > 0)) {
        if (!avanzarCol()) return false;
      } else if (row + alto > paneles[pi].rows) {
        if (!avanzarCol()) return false;
      }
      const pan = paneles[pi];
      const uw = (1 - 2 * PAD_X) / pan.cols;
      const vh = (1 - 2 * PAD_Y) / pan.rows;
      const u = PAD_X + (col + 0.5) * uw;
      const v = PAD_Y + (row + (it.tipo === 'grupo' ? 1.0 : 0.5)) * vh;
      pan.items.push({ tipo: it.tipo, texto: it.texto, grupo: it.grupo, u, v, uw, vh });
      row += alto;
    }
    return true;
  }

  function cargarDatos(datos) {
    if (!datos || !Array.isArray(datos.grupos)) return;
    liberarTodas();
    indice.clear();
    const flujo = [];
    for (const gr of datos.grupos) {
      if (!gr || !Array.isArray(gr.nombres) || !gr.nombres.length) continue;
      flujo.push({ tipo: 'grupo', texto: String(gr.etiqueta || '').toUpperCase(), grupo: gr.etiqueta || '' });
      for (const nombre of gr.nombres) flujo.push({ tipo: 'nombre', texto: String(nombre), grupo: gr.etiqueta || '' });
    }
    if (!flujo.length) return;

    // buscar el tamaño de fila más grande posible donde quepan todos sin cortar ninguno
    let ok = false;
    for (let ch = 0.11; ch >= 0.018; ch *= 0.94) {
      if (repartir(flujo, ch)) { ok = true; break; }
    }
    if (!ok) repartir(flujo, 0.014);

    for (const pan of paneles) {
      for (const it of pan.items) {
        if (it.tipo !== 'nombre') continue;
        const k = norm(it.texto);
        if (k && !indice.has(k)) {
          indice.set(k, { at: it.texto, grupo: it.grupo, panelIdx: pan.idx, u: it.u, v: it.v, uw: it.uw, vh: it.vh });
        }
      }
    }
    datosCargados = true;
  }

  // ---------- generación perezosa de texturas canvas + caché LRU ----------
  const MAX_TEX = bajo ? 4 : movil ? 6 : 12;
  const RES_BASE = bajo ? 512 : movil ? 768 : 1024;
  const RES_FOCO = bajo ? 768 : 1024;
  const cargados = new Map(); // panelIdx -> true (orden de inserción = LRU)

  let resaltadoPanel = -1, resaltadoNorm = null, resaltadoInicio = -999, resaltadoActivo = false, ultimoT = 0;

  function soltarPanel(pi) {
    const pan = paneles[pi];
    if (!pan || !pan.tex) return;
    pan.mesh.material = matLejos;
    pan.tex.dispose(); pan.matDetalle.dispose();
    pan.tex = null; pan.matDetalle = null; pan.focoRes = false; pan.resaltadoEnCanvas = null;
    cargados.delete(pi);
  }
  function liberarTodas() {
    for (const pi of [...cargados.keys()]) soltarPanel(pi);
  }

  function generarPanel(pi, { foco = false, resaltar = null } = {}) {
    const pan = paneles[pi];
    if (!pan || !pan.items.length) return;
    const res = foco ? RES_FOCO : RES_BASE;
    if (pan.tex && pan.resaltadoEnCanvas === resaltar && (!foco || pan.focoRes)) {
      cargados.delete(pi); cargados.set(pi, true);
      return;
    }
    if (pan.tex) soltarPanel(pi);

    const W = res, H = Math.round(res * (pan.h / pan.w));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // fondo basalto oscuro + marco dorado sutil
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#131218'); gr.addColorStop(1, '#1A1821');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(232, 184, 75, 0.32)'; ctx.lineWidth = Math.max(2, W * 0.0025);
    const m = Math.round(W * 0.015);
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);

    // líneas divisorias suaves entre columnas
    ctx.strokeStyle = 'rgba(232, 184, 75, 0.11)'; ctx.lineWidth = 1;
    for (let c = 1; c < pan.cols; c++) {
      const lx = (PAD_X + (c / pan.cols) * (1 - 2 * PAD_X)) * W;
      ctx.beginPath(); ctx.moveTo(lx, H * PAD_Y); ctx.lineTo(lx, H * (1 - PAD_Y)); ctx.stroke();
    }

    const rowPx = ((1 - 2 * PAD_Y) * H) / pan.rows;
    const colPx = ((1 - 2 * PAD_X) * W) / pan.cols;
    const fuenteNom = `700 ${Math.max(8, Math.floor(rowPx * 0.68))}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    const fuenteGrp = `900 ${Math.max(10, Math.floor(rowPx * 1.05))}px system-ui, -apple-system, "Segoe UI", sans-serif`;

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const it of pan.items) {
      const x = it.u * W, y = it.v * H;
      if (it.tipo === 'grupo') {
        ctx.fillStyle = 'rgba(255, 210, 80, 0.14)';
        ctx.fillRect(x - colPx * 0.45, y - rowPx * 0.72, colPx * 0.9, rowPx * 1.44);
        ctx.fillStyle = '#FFE48E';
        ctx.font = fuenteGrp;
        ctx.fillText(it.texto, x, y, colPx - 10);
      } else {
        const esRes = resaltar && norm(it.texto) === resaltar;
        if (esRes) {
          ctx.save();
          ctx.fillStyle = 'rgba(255, 212, 72, 0.34)';
          ctx.fillRect(x - colPx * 0.47, y - rowPx * 0.56, colPx * 0.94, rowPx * 1.12);
          ctx.strokeStyle = '#FFF5B8'; ctx.lineWidth = Math.max(2, rowPx * 0.12);
          ctx.strokeRect(x - colPx * 0.47, y - rowPx * 0.56, colPx * 0.94, rowPx * 1.12);
          ctx.shadowColor = '#FFD23F'; ctx.shadowBlur = 12;
          ctx.fillStyle = '#FFFFFF';
          ctx.font = fuenteNom;
          ctx.fillText(it.texto, x, y, colPx - 10);
          ctx.restore();
        } else {
          ctx.fillStyle = '#E8C268';
          ctx.font = fuenteNom;
          ctx.fillText(it.texto, x, y, colPx - 10);
        }
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = bajo ? 1 : 4;
    const matD = new THREE.MeshStandardMaterial({
      map: tex, emissive: '#FFD25A', emissiveMap: tex, emissiveIntensity: 0.86, roughness: 0.44, metalness: 0.2,
    });
    pan.tex = tex; pan.matDetalle = matD; pan.focoRes = foco; pan.resaltadoEnCanvas = resaltar;
    pan.mesh.material = matD;
    cargados.set(pi, true);

    while (cargados.size > MAX_TEX) {
      let evict = -1;
      for (const k of cargados.keys()) { if (k !== resaltadoPanel && k !== pi) { evict = k; break; } }
      if (evict < 0) break;
      soltarPanel(evict);
    }
  }

  function limpiarResaltado() {
    const prev = resaltadoPanel;
    resaltadoPanel = -1; resaltadoNorm = null; resaltadoActivo = false;
    marcoGrupo.visible = false;
    if (marcoGrupo.parent) marcoGrupo.parent.remove(marcoGrupo);
    if (prev >= 0 && paneles[prev]?.tex) generarPanel(prev, { foco: false, resaltar: null });
  }

  function buscarPosicion(at, { vertical = false } = {}) {
    const key = norm(at);
    const entry = indice.get(key);
    if (!entry) return null;

    if (resaltadoPanel >= 0 && resaltadoPanel !== entry.panelIdx && paneles[resaltadoPanel]?.tex) {
      generarPanel(resaltadoPanel, { foco: false, resaltar: null });
    }
    resaltadoPanel = entry.panelIdx;
    resaltadoNorm = key;
    resaltadoActivo = true;
    resaltadoInicio = ultimoT;

    generarPanel(entry.panelIdx, { foco: true, resaltar: key });

    const pan = paneles[entry.panelIdx];
    const lx = (entry.u - 0.5) * pan.w;
    const ly = (0.5 - entry.v) * pan.h;

    ajustarMarco(entry.uw * pan.w, entry.vh * pan.h);
    marcoGrupo.position.set(lx, ly, 0.022);
    marcoGrupo.visible = true;
    pan.mesh.add(marcoGrupo);

    g.updateMatrixWorld(true);
    const pos = pan.mesh.localToWorld(new THREE.Vector3(lx, ly, 0.02));
    const frente = pan.mesh.localToWorld(new THREE.Vector3(lx, ly, 1.02));
    const normal = frente.sub(pos).normalize();
    // distancia < 2,5 m para quedar siempre dentro del pasillo entre muros, de frente y legible
    const dist = vertical ? 2.35 : 1.9;
    const cam = pos.clone().addScaledVector(normal, dist);
    cam.y = Math.max(cam.y + 0.03, suelo(cam.x, cam.z) + 0.65);

    return { pos, cam, entry };
  }

  // ---------- actualización por cuadro (pulso + carga perezosa 1 panel cada 4 cuadros) ----------
  let tick = 0;
  function actualizar(camara, t) {
    ultimoT = t;
    if (!g.visible) return;

    // pulso cálido suave en la punta del obelisco
    const pFaro = 0.85 + Math.sin(t * 2.1) * 0.15;
    haloPunta.scale.setScalar(3.1 + pFaro * 0.45);
    if (luzPunta) luzPunta.intensity = 1.9 + pFaro * 0.7;

    // pulso brillante del marco y halo del nombre buscado (8 s intensos, luego brillo suave constante)
    if (resaltadoActivo && marcoGrupo.visible) {
      const dtR = Math.max(0, t - resaltadoInicio);
      const fuerza = dtR < 8 ? 1 : Math.max(0.35, 1 - (dtR - 8) * 0.3);
      const pulso = 0.5 + 0.5 * Math.sin(t * 7.5);
      matBorde.opacity = (0.45 + pulso * 0.55) * fuerza;
      matHaloNom.opacity = (0.35 + pulso * 0.55) * fuerza;
      const sP = 1 + pulso * 0.05 * fuerza;
      marcoGrupo.scale.set(sP, sP, 1);
    }

    if (!datosCargados) return;
    tick++;
    if (tick % 4 !== 0) return;

    const cp = camara.position;
    const dCentro = cp.distanceTo(centroMundo);
    if (dCentro > 54 && !resaltadoActivo) {
      if (cargados.size) liberarTodas();
      return;
    }
    if (dCentro > 44 && !resaltadoActivo) return;

    // liberar paneles que quedaron lejos
    for (const pi of [...cargados.keys()]) {
      if (pi === resaltadoPanel) continue;
      if (cp.distanceTo(paneles[pi].centroMundo) > 30) soltarPanel(pi);
    }

    // generar como máximo 1 panel cercano por ciclo (sin tirones)
    let mejor = -1, md = 23;
    for (const pan of paneles) {
      if (pan.tex || !pan.items.length) continue;
      const d = cp.distanceTo(pan.centroMundo);
      if (d < md) { md = d; mejor = pan.idx; }
    }
    if (mejor >= 0) generarPanel(mejor);
  }

  return {
    grupo: g,
    cargarDatos,
    actualizar,
    buscarPosicion,
    limpiarResaltado,
    estaCargado: () => datosCargados,
    tiene: (at) => indice.has(norm(at)),
  };
}
