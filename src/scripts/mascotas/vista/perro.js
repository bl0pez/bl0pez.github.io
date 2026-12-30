// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Modelo paramétrico de perro o de gato (`especie` en la ficha; sin ella, perro). La ficha de apariencia (medidas y colores sacados de la foto) construye siempre la
// misma malla con esqueleto, así la mascota conserva su identidad entre videos y visitas. Mira hacia +z; +x es su izquierda.
// Los números del cuerpo salen de cuerpo.js; aquí se visten: pelo, ojos, nariz, lengua, uñas y collar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { articulaciones, caraDe, construirCuerpo, DEDOS, mezclarFicha, rampa, TRAMOS_CORREA } from './cuerpo.js';

export { APARIENCIA_BASE, articulaciones } from './cuerpo.js';

const PELO_VERT = /* glsl */ `
  #ifdef CAPAS
    float capa = float(gl_InstanceID + 1) / (uCapas + 1.0); vCapa = capa;
  #else
    float capa = 0.0;
  #endif
  float lado = sign(aReposo.x), alt = aReposo.y - uSube;
  float enPata = 1.0 - smoothstep(0.46, 0.7, alt), enCara = smoothstep(1.02, 1.12, alt) * step(0.5, aReposo.z), enOreja = step(0.5, aParte);
  vec3 peine = normalize(vec3(lado * 0.12, -0.42, -1.0));
  peine = normalize(mix(peine, vec3(0.0, -1.0, -0.12), enPata));
  peine = normalize(mix(peine, vec3(lado * 0.45, -0.25, -0.86), enCara));
  peine = mix(peine, normalize(vec3(0.0, -1.0, 0.12)), enOreja);
  vMezcla = vec3(enPata, enCara, enOreja);
  peine -= objectNormal * dot(peine, objectNormal);
  transformed += objectNormal * uRespira * exp(-dot(vec2(aReposo.y - uSube - 0.72, aReposo.z - 0.02) * vec2(4.0, 3.4), vec2(aReposo.y - uSube - 0.72, aReposo.z - 0.02) * vec2(4.0, 3.4)));
  transformed += (objectNormal * (capa * 0.62 + uLiso * 0.3) + peine * capa * capa * 1.05) * uPelo * aPelo;
  vReposo = aReposo; vZona = aZona; vPelo = aPelo; vParte = aParte;`;
const PELO_FRAG = /* glsl */ `
  const mat3 GIRO_A = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
  const mat3 GIRO_B = mat3(0.6, 0.0, 0.8, 0.64, 0.6, -0.48, -0.48, 0.8, 0.36);
  float azar3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float ruidoS(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(azar3(i), azar3(i + vec3(1,0,0)), f.x), mix(azar3(i + vec3(0,1,0)), azar3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(azar3(i + vec3(0,0,1)), azar3(i + vec3(1,0,1)), f.x), mix(azar3(i + vec3(0,1,1)), azar3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  vec3 colorPelo(vec3 r, vec4 z, float azarHebra) {
    float borde = (ruidoS(r * vec3(60.0, 34.0, 34.0)) - 0.5) * 0.42 + (ruidoS(r * 150.0) - 0.5) * 0.2 + (azarHebra - 0.5) * 0.22;
    vec3 c = uBase * (0.82 + 0.36 * ruidoS(r * 9.0));
    c = mix(c, uBase * vec3(1.28, 1.24, 1.16), smoothstep(0.1, 0.45, z.y) * 0.45);
    c = mix(c, uOrejas * (0.8 + 0.4 * ruidoS(r * 14.0)), smoothstep(0.35, 0.65, z.z + borde * 0.6));
    c = mix(c, uManto, smoothstep(0.4, 0.6, z.x + borde));
    float claro = smoothstep(0.42, 0.58, z.y + borde * 0.8);
    float peca = smoothstep(0.70, 0.74, ruidoS(r * 30.0 + 3.7) * 0.8 + 0.2 * ruidoS(r * 60.0)) * uPecas * smoothstep(0.02, 0.05, abs(r.x)) * step(r.y - uSube, 0.62) ;
    c = mix(c, mix(uClaro, mix(uBase, uClaro, 0.25), peca), claro);
    return mix(c, uNariz, smoothstep(0.35, 0.65, z.w));
  }`;

function materialPelo(conPelo, comunes) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMapIntensity: 0.75 });
  if (conPelo) {
    // La cobertura no debe quedar escrita como transparencia: el fondo de la página se colaba por el pelo y aclaraba el negro.
    m.alphaToCoverage = true; m.transparent = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor;
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, comunes); if (conPelo) { s.vertexShader = '#define CAPAS\n' + s.vertexShader; s.fragmentShader = '#define CAPAS\n' + s.fragmentShader; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aReposo; attribute vec4 aZona;
      #ifdef CAPAS
        uniform float uCapas; flat varying float vCapa;
      #endif
      attribute float aPelo, aParte; uniform float uPelo, uRespira, uSube, uLiso; varying vec3 vReposo, vMezcla; varying vec4 vZona; varying float vPelo, vParte;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + PELO_VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      #ifdef CAPAS
        flat varying float vCapa;
        #define uCapa vCapa
      #else
        const float uCapa = 0.0;
      #endif
      uniform float uPieZ, uDensidad, uPecas, uSube, uLiso; float hebra = 0.5; uniform vec3 uBase, uManto, uClaro, uOrejas, uNariz; varying vec3 vReposo, vMezcla; varying vec4 vZona; varying float vPelo, vParte;` + PELO_FRAG)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 q = vReposo + (vec3(ruidoS(vReposo * 40.0), ruidoS(vReposo * 40.0 + 9.0), ruidoS(vReposo * 40.0 + 21.0)) - 0.5) * 0.012;
        // Hebras largas en el sentido del pelo. Entre zonas, unos mechones siguen a una y otros a la otra.
        float mecha = ruidoS(vReposo * 26.0) * 0.8 + 0.1, lado = vReposo.x < 0.0 ? -1.0 : 1.0; vec3 pn = normalize(vec3(lado * 0.12, -0.42, -1.0));
        if (mecha < vMezcla.x) pn = normalize(vec3(0.0, -1.0, -0.12));
        if (mecha < vMezcla.y) pn = normalize(vec3(lado * 0.45, -0.25, -0.86));
        if (vMezcla.z > 0.5) pn = normalize(vec3(0.0, -1.0, 0.12));
        q -= pn * dot(q, pn) * 0.88;
        vec3 cel = GIRO_A * q * uDensidad, celB = GIRO_B * q * uDensidad + 0.5;
        vec3 idc = floor(cel), idb = floor(celB) + 71.0; float azA = azar3(idc), azB = azar3(idb), az = azA;
        float cobertura = 1.0;
        if (uCapa > 0.0) {
          vec3 dA = fract(cel) - 0.5 + (vec3(azA, fract(azA * 7.3), fract(azA * 13.7)) - 0.5) * 0.45;
          vec3 dB = fract(celB) - 0.5 + (vec3(azB, fract(azB * 7.3), fract(azB * 13.7)) - 0.5) * 0.45;
          float gA = 0.6 * (1.0 - uCapa / (0.4 + 0.6 * fract(azA * 91.7))) - length(dA), gB = 0.6 * (1.0 - uCapa / (0.4 + 0.6 * fract(azB * 91.7))) - length(dB);
          if (gB > gA) az = azB;
          float px = max(length(fwidth(cel)) * 0.6, 0.05);
          cobertura = smoothstep(-px, px, max(gA, gB)) * step(0.02, vPelo);
          cobertura = mix(cobertura, pow(1.0 - uCapa, 2.2), smoothstep(0.6, 1.3, px));
          if (cobertura < 0.04) discard;
        }
        diffuseColor.rgb = colorPelo(vReposo, vZona, az) * mix(mix(0.55, 1.08, uCapa), 0.92, uLiso) * mix(0.78 + 0.44 * az, 1.0, smoothstep(0.6, 1.4, length(fwidth(cel)) * 0.6));
        { float pie = vReposo.z < -0.2 ? uPieZ : 0.235, cx = pie < 0.0 ? 0.125 : 0.122, dx = abs(vReposo.x) - cx, sep = min(abs(abs(dx) - 0.0245), abs(dx)), alP = vReposo.y;
          float raya = (1.0 - smoothstep(0.0012, 0.0055, sep)) * smoothstep(0.052, 0.034, alP) * smoothstep(0.052, 0.074, vReposo.z - pie); diffuseColor.rgb *= 1.0 - 0.55 * raya; }
        if (vParte < -0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.09, 0.09), smoothstep(0.45, 0.9, vZona.w) * smoothstep(0.052, 0.03, abs(vReposo.x)));
        diffuseColor.rgb += (0.006 + 0.016 * az) * uCapa * vec3(1.0, 0.93, 0.86); // luz que se cuela entre las hebras: el negro conserva el volumen
        hebra = az; diffuseColor.a = cobertura;`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float br = 0.35 + 1.5 * hebra * uCapa; material.specularColor *= br; material.specularColorBlended *= br; material.specularF90 = 0.9; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.8, 0.46, uCapa), 0.45, smoothstep(0.4, 0.7, vZona.w));');
  };
  m.customProgramCacheKey = () => (conPelo ? 'pelo5' : 'piel5');
  return m;
}

/** El pelo se ve menos saturado que un color liso con la misma luz: sin esto el párpado del gato resalta como un parche naranja. */
function apagado(c) { const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; return c.lerp(new THREE.Color(l, l, l), 0.55).multiplyScalar(0.27); }

function texturaOjo(color, gato) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), base = new THREE.Color(color);
  const css = (k) => '#' + base.clone().multiplyScalar(k).getHexString();
  g.fillStyle = '#2a1a14'; g.fillRect(0, 0, 256, 256); // borde: casi no se ve la esclera, como en un perro
  const r = g.createRadialGradient(128, 128, 20, 128, 128, 92);
  r.addColorStop(0, css(0.7)); r.addColorStop(0.7, css(1.7)); r.addColorStop(0.9, css(0.7)); r.addColorStop(1, '#0c0706');
  g.fillStyle = r; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill();
  g.globalAlpha = 0.25;
  for (let i = 0; i < 90; i++) { const t = (i / 90) * Math.PI * 2; g.strokeStyle = i % 2 ? css(3) : '#160b07'; g.beginPath(); g.moveTo(128 + Math.cos(t) * 54, 128 + Math.sin(t) * 54); g.lineTo(128 + Math.cos(t + 0.05) * 86, 128 + Math.sin(t + 0.05) * 86); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = '#050302'; g.beginPath(); if (gato) g.ellipse(128, 128, 24, 74, 0, 0, 7); else g.arc(128, 128, 64, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/**
 * @param cuerpo lo que devolvió construirCuerpo, si ya se armó en otro lado. Con `null` empieza solo con el de lejos y el fino se pone después con `ponerCuerpo`.
 * @param lejos cuerpo simple para cuando está a varios metros
 * @returns {{grupo: THREE.Group, huesos: Record<string, THREE.Bone>, reposo: Record<string, THREE.Vector3>, ...}}
 */
export function crearPerro(ficha = {}, { capas = 18, paso = 0.0135, collar = '#c8372d', cuerpo, lejos = null } = {}) {
  const a = mezclarFicha(ficha), T = a.talla, { J, y } = articulaciones(a), sube = y(0), nombres = Object.keys(J), gato = a.especie === 'gato', cara = caraDe(a);
  if (cuerpo === undefined) cuerpo = construirCuerpo(ficha, { paso });
  const geometria = (d) => {
    const g = new THREE.BufferGeometry(), pon = (k, v, n) => g.setAttribute(k, new THREE.BufferAttribute(v, n));
    pon('position', d.pos, 3); pon('normal', d.normal, 3); pon('aReposo', d.reposo, 3); pon('aZona', d.zona, 4); pon('aPelo', d.pelo, 1); pon('aParte', d.parte, 1); pon('skinIndex', d.hueso, 4); pon('skinWeight', d.peso, 4); g.setIndex(new THREE.BufferAttribute(d.ind, 1)); return g;
  };

  const grupo = new THREE.Group(), huesos = {}, rep = {};
  for (const n of nombres) { const b = new THREE.Bone(); b.name = n; huesos[n] = b; rep[n] = new THREE.Vector3(...J[n].slice(1)).multiplyScalar(T); }
  for (const n of nombres) { const padre = J[n][0]; if (padre) { huesos[padre].add(huesos[n]); huesos[n].position.copy(rep[n]).sub(rep[padre]); } else { grupo.add(huesos[n]); huesos[n].position.copy(rep[n]); } }
  grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(nombres.map((n) => huesos[n]));

  huesos.cabeza.scale.setScalar(a.cabeza); // después de fijar el esqueleto: agranda cabeza, orejas, ojos y mandíbula juntos

  const col = (h) => new THREE.Color(h);
  const comunes = { uPelo: { value: a.pelo }, uDensidad: { value: 380 }, uRespira: { value: 0 }, uSube: { value: sube }, uCapas: { value: capas }, uLiso: { value: 0 }, uPecas: { value: a.patron.pecas }, uPieZ: { value: J.dedosPI[3] },
    uBase: { value: col(a.colores.base) }, uManto: { value: col(a.colores.manto) }, uClaro: { value: col(a.colores.claro) }, uOrejas: { value: col(a.colores.orejas) }, uNariz: { value: col(a.colores.nariz) } };
  // Todo lo que va pegado al esqueleto comparte una esfera: quien dibuja muchas mascotas la mueve y las que no se ven no cuestan
  const esfera = new THREE.Sphere(new THREE.Vector3(), Infinity), vacia = new THREE.BufferGeometry();
  const conPiel = (g, mat, orden = 0) => { const m = new THREE.SkinnedMesh(g, mat); m.bind(esqueleto, new THREE.Matrix4()); m.boundingSphere = esfera; m.receiveShadow = true; m.renderOrder = orden; grupo.add(m); return m; };
  const piel = conPiel(vacia, materialPelo(false, comunes)), pelaje = conPiel(vacia, materialPelo(true, comunes), 1); piel.castShadow = true;
  let fina = null, gPelo = null; const simple = lejos && geometria(lejos);

  // Nariz, ojos con párpados, lengua, dientes no visibles y collar
  const en = (hue, obj, x, yy, z) => { obj.position.set(x * T, y(yy) * T, z * T).sub(rep[hue]); huesos[hue].add(obj); return obj; };
  const brillo = (c, r = 0.32) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const nariz = new THREE.Group(), mNariz = brillo(a.colores.nariz, 0.42);
  const bola = (rx, ry, rz, dx = 0, dy = 0, dz = 0) => new THREE.SphereGeometry(1, 24, 16).scale(rx * T, ry * T, rz * T).translate(dx * T, dy * T, dz * T);
  const pieza = (mat, ...gs) => { const m = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat); m.castShadow = true; return m; }; // una sola pieza por material
  nariz.add(pieza(mNariz, bola(0.0345, 0.022, 0.026, 0, 0.004, 0), bola(0.022, 0.021, 0.021, 0, -0.011, 0.002), ...[1, -1].map((s) => bola(0.014, 0.0155, 0.015, s * 0.021, -0.004, 0.006))),
    pieza(new THREE.MeshStandardMaterial({ color: '#020101', roughness: 1 }), ...[1, -1].map((s) => bola(0.0065, 0.006, 0.006, s * 0.0175, -0.005, 0.0185))));
  en('cabeza', nariz, 0, ...cara.nariz); nariz.scale.setScalar(cara.tamNariz);
  const tex = texturaOjo(a.colores.ojos, gato), mOjo = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.55 });
  // Párpado: pelo del color de la cara con un filo oscuro. Los dos casquetes se abren como una almendra.
  const mPar = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), filo = col(gato ? '#1d1512' : a.colores.nariz), pielOjo = gato ? apagado(col(a.patron.puntas > 0.5 ? a.colores.orejas : a.colores.base)) : a.patron.fuego > 0.5 ? col(a.colores.manto).multiplyScalar(1.6) : col(a.colores.base).multiplyScalar(0.5), lerpC = new THREE.Color();
  const ojos = [], parpados = [], cuencas = [], mBrillo = new THREE.MeshBasicMaterial({ color: '#f4f2ea', vertexColors: true, transparent: true, depthWrite: false });
  for (const s of [1, -1]) {
    const cuenca = new THREE.Group(); en('cabeza', cuenca, s * cara.ojo[0], cara.ojo[1], cara.ojo[2]); cuenca.rotation.set(cara.giroOjo[0], s * cara.giroOjo[1], s * cara.giroOjo[2]); cuenca.scale.setScalar(cara.tamOjo * (1 + 0.16 * a.ojosGrandes));
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.0292 * T, 32, 24, -Math.PI / 2, Math.PI * 2), mOjo);
    // UV planar por delante, para que el iris quede redondo
    const gp = globo.geometry.attributes.position, uv = globo.geometry.attributes.uv; for (let i = 0; i < gp.count; i++) uv.setXY(i, 0.5 + gp.getX(i) / (0.0292 * T) / 2 * 1.12, gp.getZ(i) > 0 ? 0.5 + gp.getY(i) / (0.0292 * T) / 2 * 1.12 : 0.02);
    const parp = (dy) => { const g = new THREE.SphereGeometry(0.0315 * T, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), n = g.attributes.position.count, cs = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) lerpC.lerpColors(filo, pielOjo, rampa(g.attributes.position.getY(i) / (0.0315 * T), 0.1, 0.26)).toArray(cs, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); const m = new THREE.Mesh(g, mPar); m.scale.y = dy; return m; };
    const sup = parp(1), inf = parp(-1);
    // Brillo fijo: acompaña a la luz, no a la mirada, y el párpado lo tapa al cerrarse
    const brillos = [[-0.3, 0.42, 0.0062], [0.26, -0.24, 0.0028]].map(([bx, by, r]) => { const n = new THREE.Vector3(bx, by, 0).setZ(Math.sqrt(1 - bx * bx - by * by)), g = new THREE.CircleGeometry(r * T, 20).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(n.x * 0.0298 * T, n.y * 0.0298 * T, n.z * 0.0298 * T); return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [1, 1, 1, r > 0.004 ? 0.92 : 0.4]).flat(), 4)); });
    cuencas.push(cuenca); cuenca.add(new THREE.Mesh(mergeGeometries(brillos), mBrillo), globo, sup, inf); ojos.push(globo); parpados.push([sup, inf]);
  }
  const lengua = new THREE.Group(); en('mandibula', lengua, 0, ...cara.lengua); const largoL = cara.largoLengua; if (gato) lengua.scale.set(0.7, 0.8, 1);
  const mLen = new THREE.MeshPhysicalMaterial({ color: '#d9707c', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const lenguaFija = pieza(mLen, bola(0.026, 0.008, 0.09 * largoL, 0, 0.004, 0.085 * largoL));
  const punta = new THREE.Group(); punta.position.set(0, 0.004 * T, 0.165 * largoL * T); punta.add(pieza(mLen, bola(0.0235, 0.0065, 0.05, 0, -0.001, 0.038)));
  lengua.add(lenguaFija, punta);
  // Uñas: una punta oscura en cada dedo. El gato las esconde; en su lugar lleva bigotes
  const mUna = new THREE.MeshStandardMaterial({ color: '#2a211c', roughness: 0.5 }), gUna = new THREE.ConeGeometry(0.0062 * T, 0.026 * T, 8).rotateX(Math.PI / 2 + 0.55), unas = [];
  if (gato) { const b = pieza(new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.9 }), ...[1, -1].flatMap((s) => [-0.3, -0.1, 0.1, 0.28].map((v, i) => new THREE.ConeGeometry(0.001 * T, (0.19 - 0.015 * Math.abs(i - 1)) * T, 4).translate(0, 0.09 * T, 0).rotateZ(s * (-Math.PI / 2 + v)).rotateY(s * (0.35 - 0.12 * i)).translate(s * 0.045 * T, (-0.022 + i * 0.006) * T, -0.02 * T)))); b.castShadow = false; en('cabeza', b, 0, ...cara.nariz); unas.push(b); }
  else for (const [par, z] of [['dedosM', 0.07], ['dedosP', 0.066]]) for (const [s, l] of [[1, 'I'], [-1, 'D']]) { const u = new THREE.Mesh(mergeGeometries(DEDOS.map(([dx, dz]) => gUna.clone().translate(s * dx * T, -0.029 * T, (z + dz + 0.035) * T))), mUna); huesos[par + l].add(u); unas.push(u); }
  // Una correa plana que sigue el contorno real del cuello, así le queda justa a cualquier mascota
  const mCorrea = new THREE.MeshStandardMaterial({ color: collar || '#000', roughness: 0.62, side: THREE.DoubleSide }), mOro = new THREE.MeshStandardMaterial({ color: '#e0b95a', metalness: 0.95, roughness: 0.28 }); let correa = null, chapa = null;
  function ponerCorrea({ radios, hueso, peso }) {
    for (const m of [correa, chapa]) if (m) { grupo.remove(m); m.geometry.dispose(); }
    const eje = new THREE.Vector3(...J.cabeza.slice(1)).sub(new THREE.Vector3(...J.cuello.slice(1))).normalize(), cen = new THREE.Vector3(0, y(cara.collar[0]), cara.collar[1]), arr = new THREE.Vector3(0, eje.z, -eje.y), nA = TRAMOS_CORREA, nB = 12, ps = [], is = [], dir = new THREE.Vector3(), q = new THREE.Vector3(), de = [];
    const vestir = (g, mat, tramos) => { const si = [], sw = []; for (const k of tramos) for (let j = 0; j < 4; j++) { si.push(hueso[k * 4 + j]); sw.push(peso[k * 4 + j]); } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); const m = conPiel(g, mat); m.castShadow = true; return m; };
    for (let k = 0; k < nA; k++) {
      const t = (k / nA) * Math.PI * 2, r = [-3, -2, -1, 0, 1, 2, 3].reduce((x, o) => x + radios[(k + o + nA) % nA], 0) / 7 + a.pelo * 0.32; dir.set(Math.sin(t), 0, 0).addScaledVector(arr, Math.cos(t));
      for (let b = 0; b < nB; b++) { const w = (b / nB) * Math.PI * 2, cu = (x) => Math.sign(x) * Math.abs(x) ** 0.6; q.copy(cen).addScaledVector(dir, r + cu(Math.sin(w)) * 0.0075).addScaledVector(eje, cu(Math.cos(w)) * 0.0185).multiplyScalar(T); ps.push(q.x, q.y, q.z); de.push(k); const k2 = (k + 1) % nA, b2 = (b + 1) % nB; is.push(k * nB + b, k2 * nB + b, k * nB + b2, k2 * nB + b, k2 * nB + b2, k * nB + b2); }
    }
    const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); gc.setIndex(is); gc.computeVertexNormals(); correa = vestir(gc, mCorrea, de);
    const placa = new THREE.CylinderGeometry(0.024 * T, 0.024 * T, 0.006 * T, 28).rotateX(Math.PI / 2 - 0.2), aro = new THREE.TorusGeometry(0.008 * T, 0.0022 * T, 8, 20).rotateY(Math.PI / 2), bajo = radios[nA / 2] + a.pelo * 0.32 + 0.009;
    q.copy(cen).addScaledVector(arr, -bajo).multiplyScalar(T); aro.translate(q.x, q.y - 0.006 * T, q.z + 0.002 * T); placa.translate(q.x, q.y - 0.035 * T, q.z + 0.006 * T);
    const gm = mergeGeometries([aro, placa]); chapa = vestir(gm, mOro, Array(gm.attributes.position.count).fill(nA / 2));
  }
  const boca = new THREE.Object3D(); en('mandibula', boca, 0, ...cara.boca);

  let nivel = 'cerca', cuantas = capas;
  /**
   * Cuánto se dibuja. 'cerca': piel fina, pelo y cara completa. 'medio': menos pelo y sin lo que no se distingue. 'lejos': el cuerpo simple, de una pieza.
   * @param n capas de pelo
   */
  function detalle(cual = nivel, n = cuantas) {
    nivel = cual; cuantas = n; const liso = !fina || (cual === 'lejos' && !!simple), conCara = !liso; piel.geometry = liso ? (simple ?? vacia) : fina; pelaje.visible = !liso && n > 0; if (gPelo) gPelo.instanceCount = n; comunes.uCapas.value = n; comunes.uLiso.value = liso ? 1 : 0;
    nariz.visible = conCara; for (const c of cuencas) c.visible = conCara; lengua.visible = conCara && cual === 'cerca'; for (const u of unas) u.visible = lengua.visible; if (chapa) chapa.visible = lengua.visible;
  }
  function ponerCuerpo(d) {
    fina = geometria(d); gPelo = new THREE.InstancedBufferGeometry(); for (const k in fina.attributes) gPelo.setAttribute(k, fina.attributes[k]); gPelo.setIndex(fina.index); pelaje.geometry = gPelo;
    if (collar) ponerCorrea(d.correa); detalle();
  }
  if (cuerpo) ponerCuerpo(cuerpo); else { if (collar && lejos) ponerCorrea(lejos.correa); detalle('lejos'); }
  return { grupo, huesos, reposo: rep, padres: Object.fromEntries(nombres.map((n) => [n, J[n][0]])), talla: T, ficha: a, gato, morro: cara.morro, uniformes: comunes, ojos, parpados, lengua, punta, boca, esfera, detalle, ponerCuerpo, get nivel() { return nivel; }, get tieneFino() { return !!fina; }, get triangulos() { return (fina ?? simple).index.count / 3; } };
}
