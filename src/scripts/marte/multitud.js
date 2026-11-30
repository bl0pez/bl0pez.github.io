// Astronautas dibujados con InstancedMesh: 7 draw calls tengan 6 o 600 astronautas.
// Mismo diseño que el astronauta del video (1,8 m, traje blanco, visor dorado, cinturón/guantes/parche de color).
// LOD: lejos de la cámara cada astronauta es una figura simple; solo se dibujan los que están en cámara.
// Skins (skins.json): `skins[i] = { skin, color, accesorios }`. Cada skin o accesorio es otra InstancedMesh con
// tantas instancias como astronautas la llevan, así que sumar skins no sube el costo por astronauta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAL } from './mundo.js';

function pintar(geo, col, m) {
  geo.applyMatrix4(m ?? new THREE.Matrix4());
  const c = new THREE.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// sombras: false = la multitud no proyecta sombra (el pase de sombras vuelve a dibujar cada instancia: es lo más caro).
export function crearMultitud(escena, n, { movil = false, skins = [], sombras = true, seg: segPedido, renderer = null } = {}) {
  const seg = segPedido ?? (movil ? 6 : 10);
  const cuerpoGeo = mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.24, 0.42, 3, seg), PAL.blanco, T(0, 1.17, 0)),
    pintar(new THREE.BoxGeometry(0.44, 0.58, 0.24), '#D9D6CF', T(0, 1.2, -0.26)),
    pintar(new THREE.SphereGeometry(0.2, seg + 4, seg), PAL.blanco, T(0, 1.66, 0)),
  ]);
  const visorGeo = new THREE.SphereGeometry(0.185, seg + 4, seg, 0.7, 1.75, 0.75, 1.15); visorGeo.translate(0, 1.66, 0.03);
  // el color de cada astronauta: cinturón, parche, franja del casco, hombreras y franja de la mochila
  // (se ve desde lejos, así nadie es una figura blanca vacía)
  const acentoGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.255, 0.255, 0.08, seg + 4).translate(0, 0.98, 0),
    new THREE.BoxGeometry(0.14, 0.1, 0.02).translate(0.1, 1.32, 0.24),
    new THREE.TorusGeometry(0.2, 0.028, 5, seg + 6).rotateX(Math.PI / 2).translate(0, 1.73, 0),
    new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(-0.3, 1.43, 0),
    new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(0.3, 1.43, 0),
    new THREE.BoxGeometry(0.46, 0.12, 0.26).translate(0, 1.36, -0.26),
  ]);
  const piernaGeo = mergeGeometries([
    pintar(new THREE.CapsuleGeometry(0.11, 0.62, 3, seg), PAL.blanco, T(0, -0.36, 0)),
    pintar(new THREE.BoxGeometry(0.2, 0.12, 0.3), '#6E6E72', T(0, -0.8, 0.04)),
  ]);
  const brazoGeo = new THREE.CapsuleGeometry(0.075, 0.48, 3, seg).translate(0, -0.3, 0);
  const guanteGeo = new THREE.SphereGeometry(0.085, 8, 6).translate(0, -0.6, 0);
  const cajaGeo = mergeGeometries([
    pintar(new THREE.BoxGeometry(0.55, 0.42, 0.42), '#D9D6CF'),
    pintar(new THREE.BoxGeometry(0.56, 0.08, 0.43), PAL.naranja),
  ]);
  cajaGeo.translate(0, 1.12, 0.42);

  const blanco = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const plano = new THREE.MeshStandardMaterial({ color: PAL.blanco, roughness: 0.6, metalness: 0.1 });
  const color = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  const visorMat = new THREE.MeshStandardMaterial({ color: PAL.visor, metalness: 0.9, roughness: 0.15, emissive: '#3A2604', emissiveIntensity: 0.4 });

  const im = (geo, mat, k, sombra) => {
    const m = new THREE.InstancedMesh(geo, mat, k);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    m.castShadow = sombra && sombras; m.receiveShadow = false; escena.add(m); return m;
  };
  const cuerpo = im(cuerpoGeo, blanco, n, true), visor = im(visorGeo, visorMat, n, false), acento = im(acentoGeo, color, n, false);
  const piernas = im(piernaGeo, blanco, n * 2, true), brazos = im(brazoGeo, plano, n * 2, false), guantes = im(guanteGeo, color, n * 2, false);
  const cajas = im(cajaGeo, blanco, n, true);
  const todas = [cuerpo, visor, acento, piernas, brazos, guantes, cajas];
  const c = new THREE.Color();

  // ---------- skins y accesorios ----------
  const con = (id) => { const r = []; skins.forEach((s, i) => { if (s && (s.skin === id || s.accesorios?.includes(id))) r.push(i); }); return r; };
  const ranura = new Map(); // i -> [[malla, slot, modo]]
  const extra = (id, geo, mat, modo = 'cuerpo', porPar = false) => {
    const quienes = con(id); if (!quienes.length) return null;
    const m = im(geo, mat, quienes.length * (porPar ? 2 : 1), modo !== 'mano');
    for (let k = 0; k < m.count; k++) m.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0));
    quienes.forEach((i, k) => { if (!ranura.has(i)) ranura.set(i, []); ranura.get(i).push([m, porPar ? k * 2 : k, modo]); });
    todas.push(m); return { m, quienes };
  };
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  const tinte = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.05 });
  const R = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  // frijol: cuerpo de un color, visor celeste ancho, mochila y piernas cortas (sin brazos)
  const fr = extra('frijol', mergeGeometries([
    new THREE.CapsuleGeometry(0.34, 0.5, 4, seg + 2).translate(0, 0.95, 0),
    new THREE.BoxGeometry(0.4, 0.5, 0.2).translate(0, 0.92, -0.34),
  ]), tinte);
  if (fr) {
    extra('frijol', new THREE.CapsuleGeometry(0.11, 0.3, 3, seg).applyMatrix4(R(0, 1.18, 0.28, 0, 0, Math.PI / 2, 1, 1, 0.6)),
      new THREE.MeshStandardMaterial({ color: '#9FDCF5', metalness: 0.6, roughness: 0.12, emissive: '#1d4a5c', emissiveIntensity: 0.35 }));
    const frP = extra('frijol', new THREE.CapsuleGeometry(0.13, 0.22, 3, seg).translate(0, -0.2, 0), tinte, 'pierna', true);
    fr.m.userData.col = new Map(); frP.m.userData.col = fr.m.userData.col;
    fr.quienes.forEach((i) => fr.m.userData.col.set(i, new THREE.Color(skins[i].color || '#C51111')));
    fr.m.setColorAt(0, c.set('#ffffff')); frP.m.setColorAt(0, c);
  }
  // marciano: cabeza verde sobre el casco, ojos negros almendrados y dos antenas
  const ojo = (x) => pintar(new THREE.SphereGeometry(0.06, 10, 8), '#111114', R(x, 1.69, 0.19, 0, 0, x > 0 ? -0.5 : 0.5, 0.75, 1.35, 0.5));
  const antena = (x) => [
    pintar(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), '#5BCB3A', R(x, 1.96, 0, 0, 0, x > 0 ? -0.35 : 0.35)),
    pintar(new THREE.SphereGeometry(0.035, 8, 6), '#C8FF6A', T(x * 1.75, 2.06, 0)),
  ];
  extra('marciano', mergeGeometries([
    pintar(new THREE.SphereGeometry(0.215, seg + 4, seg + 2), '#6BD84A', R(0, 1.68, 0, 0, 0, 0, 1, 1.1, 1)),
    ojo(-0.08), ojo(0.08), ...antena(-0.06), ...antena(0.06),
  ]), vc);
  // brote (🌱) y corazón (💘) sobre la cabeza
  extra('brote', mergeGeometries([
    pintar(new THREE.CylinderGeometry(0.012, 0.015, 0.16, 5), '#3F9C3A', T(0, 1.98, 0)),
    pintar(new THREE.SphereGeometry(0.06, 8, 6), '#5DBB4C', R(-0.06, 2.07, 0, 0, 0, 0.4, 1.5, 0.35, 0.8)),
    pintar(new THREE.SphereGeometry(0.06, 8, 6), '#8FD45A', R(0.06, 2.08, 0, 0, 0, -0.4, 1.5, 0.35, 0.8)),
  ]), vc);
  {
    const f = new THREE.Shape(); f.moveTo(0, -0.09); f.bezierCurveTo(-0.16, 0.02, -0.07, 0.13, 0, 0.05); f.bezierCurveTo(0.07, 0.13, 0.16, 0.02, 0, -0.09);
    extra('corazon', pintar(new THREE.ExtrudeGeometry(f, { depth: 0.04, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.02), '#FF3D6E', R(0.16, 2.12, 0, 0, 0, -0.25, 1.4, 1.4, 1.4)), vc);
  }
  // pelo en puntas (negro) sobre el casco
  {
    const puntas = [];
    for (let k = 0; k < 9; k++) {
      const a = -1.2 + k * 0.3;
      puntas.push(pintar(new THREE.ConeGeometry(0.065, 0.3, 5), '#16161A', R(Math.sin(a) * 0.13, 1.86 + Math.cos(a) * 0.02, -0.06, -0.45 - Math.abs(a) * 0.15, 0, -a * 0.95)));
    }
    puntas.push(pintar(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, 1.2), '#16161A', T(0, 1.68, -0.02)));
    extra('pelo-puntas', mergeGeometries(puntas), vc);
  }
  // casco de obra, bombonas de O₂ y llave en la mano derecha
  extra('casco', mergeGeometries([
    pintar(new THREE.SphereGeometry(0.215, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#FFC21A', T(0, 1.73, 0)),
    pintar(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 18), '#FFC21A', T(0, 1.74, 0.02)),
  ]), vc);
  extra('bombonas', mergeGeometries([-0.12, 0.12].flatMap((x) => [
    pintar(new THREE.CapsuleGeometry(0.09, 0.42, 3, 10), '#3D8BFF', T(x, 1.2, -0.46)),
    pintar(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6), '#C3C7CC', T(x, 1.53, -0.46)),
  ])), vc);
  extra('llave', mergeGeometries([
    pintar(new THREE.BoxGeometry(0.035, 0.32, 0.02), '#B9BEC5', T(0, -0.72, 0.06)),
    pintar(new THREE.TorusGeometry(0.045, 0.018, 5, 10, 4.6), '#B9BEC5', R(0, -0.9, 0.06, 0, 0, -0.7)),
  ]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.8, roughness: 0.3 }), 'mano');
  const esFrijol = (i) => skins[i]?.skin === 'frijol';
  const ocultaVisor = (i) => skins[i]?.skin === 'marciano' || skins[i]?.skin === 'pelo-puntas';


  // ---------- colores por astronauta (las instancias se reordenan cada cuadro: el color va con el slot) ----------
  const colores = Array.from({ length: n }, () => new THREE.Color('#ffffff'));
  for (const m of [acento, guantes]) m.setColorAt(0, c.set('#ffffff'));
  const pintarAcento = (i, hex) => { colores[i].set(hex); };

  const raiz = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
    p = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  const HIP = [T(-0.13, 0.86, 0), T(0.13, 0.86, 0)], HOMBRO = [T(-0.32, 1.42, 0), T(0.32, 1.42, 0)];
  const HIPF = [T(-0.15, 0.5, 0), T(0.15, 0.5, 0)];
  const L = new THREE.Matrix4();
  const pose = (base, rx, rz) => { e.set(rx, 0, rz); L.makeRotationFromEuler(e); return M.multiplyMatrices(raiz, base).multiply(L); };

  // ---------- impostores: de lejos, una «foto» del astronauta real (2 triángulos) en vez de geometría ----------
  // Al cargar se fotografía el astronauta completo desde 8 ángulos a un atlas (y una máscara de las piezas de
  // color). Cada lejano es un rectángulo que mira a la cámara y elige la foto según hacia dónde camina:
  // se ve el traje, el visor y su color de verdad, a una fracción del costo.
  const VISTAS = 8, FW = movil ? 96 : 128, FH = Math.round(FW * 1.95), IW = 1.1, IH = IW * 1.95;
  const atlas = new THREE.WebGLRenderTarget(FW * VISTAS, FH), mascara = atlas.clone();
  for (const t of [atlas.texture, mascara.texture]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  if (renderer) {
    const foto = new THREE.Scene(), modelo = new THREE.Group(); foto.add(modelo);
    const blancoB = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
    const parte = (geo, mat, base, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat); e.set(rx, 0, rz);
      m.applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, new THREE.Matrix4().makeRotationFromEuler(e))); modelo.add(m); return m;
    };
    const id = new THREE.Matrix4();
    const coloreadas = [parte(acentoGeo, blancoB, id), parte(guanteGeo, blancoB, HOMBRO[0], 0.05, -0.12), parte(guanteGeo, blancoB, HOMBRO[1], -0.05, 0.12)];
    parte(cuerpoGeo, blanco, id); parte(visorGeo, visorMat, id);
    parte(piernaGeo, blanco, HIP[0], 0.12); parte(piernaGeo, blanco, HIP[1], -0.12);
    parte(brazoGeo, plano, HOMBRO[0], 0.05, -0.12); parte(brazoGeo, plano, HOMBRO[1], -0.05, 0.12);
    foto.add(new THREE.HemisphereLight('#fff6ea', '#7a4a32', 1.6));
    const sol = new THREE.DirectionalLight('#ffffff', 2.2); foto.add(sol);
    const cam = new THREE.OrthographicCamera(-IW / 2, IW / 2, IH / 2, -IH / 2, 0.1, 20);
    const negro = new THREE.MeshBasicMaterial({ color: '#000000' }), blancoPuro = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const antes = { rt: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alfa: renderer.getClearAlpha(), sombras: renderer.shadowMap.enabled };
    renderer.shadowMap.enabled = false;
    const sacar = (rt) => {
      for (let k = 0; k < VISTAS; k++) {
        const a = k / VISTAS * Math.PI * 2;
        cam.position.set(Math.sin(a) * 6, IH / 2, Math.cos(a) * 6); cam.lookAt(0, IH / 2, 0);
        sol.position.set(Math.sin(a + 0.6) * 4, 6, Math.cos(a + 0.6) * 4);
        rt.viewport.set(k * FW, 0, FW, FH); rt.scissor.set(k * FW, 0, FW, FH); rt.scissorTest = true;
        renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(foto, cam);
      }
    };
    sacar(atlas);
    const originales = modelo.children.map((m) => m.material);
    modelo.children.forEach((m) => { m.material = coloreadas.includes(m) ? blancoPuro : negro; });
    sacar(mascara);
    modelo.children.forEach((m, k) => { m.material = originales[k]; });
    renderer.setRenderTarget(antes.rt); renderer.setClearColor(antes.color, antes.alfa); renderer.shadowMap.enabled = antes.sombras;
  }
  const impMat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uAtlas: { value: null }, uMascara: { value: null }, uLuz: { value: 1 } }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vUv; varying vec3 vCol;
      void main() {
        vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 f = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
        vec2 d = cameraPosition.xz - c.xz;
        float rel = atan(d.x, d.y) - atan(f.x, f.z);
        float k = mod(floor(rel / (6.2831853 / ${VISTAS}.0) + 0.5), ${VISTAS}.0);
        vUv = vec2((k + uv.x) / ${VISTAS}.0, uv.y);
        #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
        #else
          vCol = vec3(1.0);
        #endif
        vec3 derecha = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
        vec4 mvPosition = viewMatrix * vec4(c.xyz + derecha * position.x + vec3(0.0, position.y, 0.0), 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform sampler2D uMascara;
      uniform float uLuz;
      varying vec2 vUv; varying vec3 vCol;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(uAtlas, vUv);
        if (t.a < 0.45) discard;
        float m = texture2D(uMascara, vUv).r;
        gl_FragColor = vec4(mix(t.rgb, t.rgb * vCol, m) * uLuz, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  impMat.uniforms.uAtlas.value = atlas.texture; impMat.uniforms.uMascara.value = mascara.texture;
  const impostor = im(new THREE.PlaneGeometry(IW, IH).translate(0, IH / 2 - 0.02, 0), impMat, n, false);
  impostor.setColorAt(0, c.set('#ffffff'));
  todas.push(impostor);
  // de noche el atlas (hecho con luz de día) se oscurece junto con la escena
  const luz = (k) => { impMat.uniforms.uLuz.value = k; };

  // Compactación: cada cuadro solo se escriben los astronautas visibles, uno tras otro desde el slot 0, y
  // mesh.count = cuántos hay. La GPU no procesa a los que quedan fuera de cámara o adentro (antes se los ponía
  // con escala 0 y sus vértices se calculaban igual: con 1.256 eran ~2,4 M de triángulos por cuadro).
  const usados = new Map();
  const sig = (m) => { const k = usados.get(m) || 0; usados.set(m, k + 1); return k; };
  const put = (m, mat) => { m.setMatrixAt(sig(m), mat); };
  const putC = (m, mat, col) => { const k = sig(m); m.setMatrixAt(k, mat); if (col) m.setColorAt(k, col); };
  const frustum = new THREE.Frustum(), esfera = new THREE.Sphere(new THREE.Vector3(), 1.3), PV = new THREE.Matrix4();
  const LOD = movil ? 24 : 40; // m: más allá, el impostor (la foto)
  const MEDIO = movil ? 12 : 22; // m: entre MEDIO y LOD, traje completo sin brazos ni piernas (~60 % menos triángulos)

  function empezar(camara) {
    usados.clear();
    frustum.setFromProjectionMatrix(PV.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
  }

  // a: { x, y, z, yaw, visible, paso, andar, trabajo, saludo, cargando }, t: segundos, dist: a la cámara
  function poner(i, a, t, dist) {
    if (!a.visible) return;
    esfera.center.set(a.x, a.y + 0.9, a.z);
    if (!frustum.intersectsSphere(esfera)) return;
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.yaw);
    p.set(a.x, a.y, a.z); raiz.compose(p, q, uno);
    if (dist > LOD) { putC(impostor, raiz, colores[i]); return; }
    if (a.cargando) put(cajas, raiz);
    const r = ranura.get(i);
    const s = Math.sin(a.paso * Math.PI * 2) * 0.55 * a.andar;
    if (r) for (const [m, , md] of r) {
      const col = m.userData.col?.get(i);
      if (md === 'cuerpo') putC(m, raiz, col);
      else if (md === 'pierna') { putC(m, pose(HIPF[0], s, 0), col); putC(m, pose(HIPF[1], -s, 0), col); }
    }
    if (esFrijol(i)) return; // el frijol no lleva traje: su cuerpo de color y piernas cortas (en los extras)
    put(cuerpo, raiz); if (!ocultaVisor(i)) put(visor, raiz); putC(acento, raiz, colores[i]);
    if (dist > MEDIO) return;
    put(piernas, pose(HIP[0], s, 0)); put(piernas, pose(HIP[1], -s, 0));
    let ix = -s * 0.8, iz = -0.12, dx = s * 0.8 * (1 - a.saludo), dz = 0.12 + a.saludo * (2.45 + Math.sin(t * 9) * 0.35);
    if (a.cargando) { ix = dx = -1.05; iz = 0.18; dz = -0.18; }
    else if (a.trabajo > 0) {
      const g = Math.sin(t * 7 + i) * 0.45;
      dx = -1.1 + g; ix = ix * (1 - a.trabajo) + (-0.7 - g * 0.4) * a.trabajo; dz = 0.12; iz = -0.12;
    }
    put(brazos, pose(HOMBRO[0], ix, iz)); putC(guantes, M, colores[i]);
    put(brazos, pose(HOMBRO[1], dx, dz)); putC(guantes, M, colores[i]);
    if (r) for (const [m, , md] of r) if (md === 'mano') putC(m, M, m.userData.col?.get(i));
  }

  // sube a la GPU solo el tramo usado de cada buffer
  function listo() {
    for (const m of todas) {
      const k = usados.get(m) || 0;
      m.count = k;
      if (!k) continue;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k * 16); m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, k * 3); m.instanceColor.needsUpdate = true; }
    }
  }

  return { mallas: todas, cuerpo, empezar, poner, listo, pintarAcento, luz };
}
