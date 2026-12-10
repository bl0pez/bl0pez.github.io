// Vista de órbita: al alejarse más allá de ~1 millón de km, sobre la misma imagen (Marte y las estrellas siguen
// siendo los de la escena principal) aparecen el Sol, las órbitas de la Tierra y de Marte con su posición del día y
// la distancia Tierra–Marte de hoy. No hay corte: la cámara sigue siendo la del vuelo sobre Marte; aquí solo se la
// traslada al sistema solar (eclíptica J2000) con la rotación real del eje de Marte.
// Unidades de esta escena: 1 = 1 millón de km (el sistema solar interior cabe sin problemas en float32).
import * as THREE from 'three';
import { posicionOrbital, MARTE } from './planeta.js';

const U = 1e9; // m por unidad
const rad = THREE.MathUtils.degToRad;
// eclíptica (x, y en el plano, z al norte) → three (y arriba)
const aTres = (p, out = new THREE.Vector3()) => out.set(p.x / 1e6, p.z / 1e6, -p.y / 1e6);

// polo norte de Marte (IAU: α = 317,681°, δ = 52,887°, ecuatorial J2000) en la eclíptica, ya en ejes three
const POLO = (() => {
  const a = rad(317.68143), d = rad(52.8865), e = rad(23.4392911);
  const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  return aTres({ x: x * 1e6, y: (y * Math.cos(e) + z * Math.sin(e)) * 1e6, z: (-y * Math.sin(e) + z * Math.cos(e)) * 1e6 }).normalize();
})();

function cartel(texto, color = '#FFFFFF') {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), f = 44;
  g.font = `700 ${f}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const w = Math.ceil(g.measureText(texto).width) + 24;
  cv.width = w; cv.height = f + 20;
  g.font = `700 ${f}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillStyle = color; g.fillText(texto, 12, cv.height / 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, transparent: true, toneMapped: false }));
  s.userData.aspecto = w / cv.height; s.center.set(0, 0.5); s.renderOrder = 10;
  return s;
}
function punto(color, tam) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.setScalar(tam); s.renderOrder = 9;
  return s;
}

export function crearOrbita({ movil = false } = {}) {
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(50, 1, 0.05, 5000);
  const mats = [];
  const reg = (o) => { o.traverse((x) => { if (x.material) { mats.push(x.material); x.material.userData.opac = x.material.opacity; } }); return o; };

  // Sol: esfera a escala (696 000 km) + brillo de tamaño fijo en pantalla
  const sol = reg(new THREE.Mesh(new THREE.SphereGeometry(0.696, 32, 16), new THREE.MeshBasicMaterial({ color: '#FFF4D6', transparent: true, toneMapped: false })));
  const brillo = reg(punto('#FFC34A', 0.16)); escena.add(sol, brillo);

  // órbitas: una vuelta completa muestreada con posicionOrbital
  function orbita(cual, dias, color) {
    const n = movil ? 180 : 360, pts = [], t0 = Date.now();
    for (let i = 0; i <= n; i++) pts.push(aTres(posicionOrbital(cual, t0 + (i / n) * dias * 86_400_000)));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75, depthTest: false, toneMapped: false }));
    l.renderOrder = 5; l.frustumCulled = false;
    return reg(l);
  }
  escena.add(orbita('tierra', 365.256, '#5EA8FF'), orbita('marte', MARTE.periodoDias, '#FF8A4C'));

  const tierra = reg(punto('#6FB8FF', 0.05)), marte = reg(punto('#FF7A3A', 0.05));
  const lTierra = reg(cartel('Tierra', '#BFE0FF')), lMarte = reg(cartel('Marte', '#FFD0B0')), lSol = reg(cartel('Sol', '#FFE9B0'));
  const lDist = reg(cartel('—', '#FFFFFF'));
  escena.add(tierra, marte, lTierra, lMarte, lSol, lDist);
  // la línea Tierra–Marte de hoy
  const geoL = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const linea = new THREE.Line(geoL, new THREE.LineDashedMaterial({ color: '#FFFFFF', dashSize: 2, gapSize: 1.5, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false }));
  linea.renderOrder = 6; linea.frustumCulled = false; reg(linea);
  escena.add(linea);

  const pM = new THREE.Vector3(), pT = new THREE.Vector3(), q = new THREE.Quaternion(), m3 = new THREE.Matrix4();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), a2 = new THREE.Vector3(), b2 = new THREE.Vector3(), c2 = new THREE.Vector3();
  const centro = new THREE.Vector3(), off = new THREE.Vector3(), up = new THREE.Vector3(), mira = new THREE.Vector3();
  let textoDist = '', ultimoCalculo = 0;
  const Y = new THREE.Vector3(0, 1, 0), ELEV = rad(50);

  // Rotación del espacio del planeta (fijo a Marte, y = norte) a la eclíptica en ejes three: el polo va al polo
  // real y la dirección al Sol que usa la escena (solPl) va a la dirección real Marte → Sol de hoy.
  function rotacion(solPl) {
    a.set(0, 1, 0); b.copy(solPl).addScaledVector(a, -solPl.dot(a)).normalize(); c.crossVectors(a, b);
    const haciaSol = b2.copy(pM).multiplyScalar(-1).normalize();
    a2.copy(POLO); b2.copy(haciaSol).addScaledVector(a2, -haciaSol.dot(a2)).normalize(); c2.crossVectors(a2, b2);
    const Bp = new THREE.Matrix4().makeBasis(a, b, c), Be = new THREE.Matrix4().makeBasis(a2, b2, c2);
    m3.multiplyMatrices(Be, Bp.transpose());
    return q.setFromRotationMatrix(m3);
  }

  // fuerza: 0..1 (fundido por distancia); camPl, upPl, miraPl: cámara, su «arriba» y el punto mirado en el
  // espacio del planeta (m); solPl: dirección al Sol en ese espacio; aspecto: ancho/alto; fov: el de la cámara
  function actualizar({ fuerza, camPl, upPl, miraPl, solPl, aspecto, fov, az = 0, ms = Date.now() }) {
    if (ms - ultimoCalculo > 60_000 || !textoDist) {
      ultimoCalculo = ms;
      const m = posicionOrbital('marte', ms), t = posicionOrbital('tierra', ms);
      aTres(m, pM); aTres(t, pT);
      const dkm = Math.hypot(m.x - t.x, m.y - t.y, m.z - t.z);
      const txt = `Tierra–Marte hoy: ${(dkm / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} millones de km`;
      if (txt !== textoDist) {
        textoDist = txt;
        const nuevo = cartel(txt); lDist.material.map.dispose(); lDist.material.map = nuevo.material.map; lDist.userData.aspecto = nuevo.userData.aspecto;
        nuevo.material.dispose();
      }
      tierra.position.copy(pT); marte.position.copy(pM);
      geoL.attributes.position.setXYZ(0, pT.x, pT.y, pT.z); geoL.attributes.position.setXYZ(1, pM.x, pM.y, pM.z);
      geoL.attributes.position.needsUpdate = true; linea.computeLineDistances();
    }
    rotacion(solPl);
    // De lejos la cámara del vuelo mira a Marte casi desde su ecuador, o sea, de canto a las órbitas. A medida que
    // aparece el sistema solar se la sube a ~50° sobre la eclíptica (el giro de la rueda/dedos la hace dar la vuelta).
    // Marte sigue en el centro para las dos cámaras, así que la imagen de abajo y esta encajan.
    off.copy(camPl).applyQuaternion(q); const dist = off.length() / U; off.normalize();
    a.copy(off).addScaledVector(Y, -off.y); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize().applyAxisAngle(Y, az);
    b.copy(a).multiplyScalar(Math.cos(ELEV)).addScaledVector(Y, Math.sin(ELEV));
    off.lerp(b, fuerza).normalize();
    // bien lejos el encuadre se corre al medio entre el Sol y Marte (ahí Marte ya es solo su marca)
    centro.copy(pM).multiplyScalar(1 - 0.5 * fuerza ** 3);
    camara.position.copy(off).multiplyScalar(dist).add(centro);
    up.copy(upPl).applyQuaternion(q).lerp(Y, fuerza);
    if (Math.abs(up.clone().normalize().dot(off)) > 0.98) up.copy(a).negate();
    camara.up.copy(up.normalize());
    mira.copy(miraPl).applyQuaternion(q).divideScalar(U).add(pM);
    camara.lookAt(mira.lerp(pM, fuerza).add(centro).sub(pM));
    camara.fov = fov; camara.aspect = aspecto; camara.near = Math.max(0.01, dist * 0.02); camara.far = 5000;
    camara.updateProjectionMatrix();
    // carteles: tamaño fijo en pantalla, al lado de cada cosa
    const h = 0.034;
    for (const [s, p] of [[lTierra, pT], [lMarte, pM], [lSol, sol.position]]) { s.position.copy(p); s.scale.set(h * s.userData.aspecto, h, 1); s.center.set(-0.25, 0.5); }
    lDist.position.copy(pT).lerp(pM, 0.5); lDist.scale.set(h * 0.85 * lDist.userData.aspecto, h * 0.85, 1); lDist.center.set(0.5, 1.6); // debajo de la línea, para no tapar las marcas
    for (const mt of mats) mt.opacity = mt.userData.opac * fuerza;
  }

  function render(renderer) {
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.clearDepth(); renderer.render(escena, camara);
    renderer.autoClear = ac;
  }

  function dispose() {
    escena.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  }
  return { escena, camara, actualizar, render, dispose };
}
