// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Pase de imagen final: dibuja la escena con profundidad y le suma oclusión ambiental, niebla con luz de sol,
// rayos y profundidad de campo. Se usa igual en la web y en el generador de videos (es un Pass de EffectComposer).
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const COMUN = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tProf; uniform mat4 uInvP, uInvV; uniform vec2 uRes; uniform float uCerca, uLejos;
  float lineal(vec2 u) { float d = texture2D(tProf, u).x; float z = d * 2.0 - 1.0; return 2.0 * uCerca * uLejos / (uLejos + uCerca - z * (uLejos - uCerca)); }
  vec3 posV(vec2 u) { float d = texture2D(tProf, u).x; vec4 p = uInvP * vec4(vec3(u, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float grano(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class PaseCine extends Pass {
  constructor(scene, camera, mundo, { muestras = 4, ao = 1, rayos = 1 } = {}) {
    super(); Object.assign(this, { scene, camera, mundo, muestras }); this.foco = 3; this.apertura = 0.012;
    const u = (this.u = { tProf: { value: null }, uInvP: { value: new THREE.Matrix4() }, uInvV: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uCerca: { value: 0.1 }, uLejos: { value: 1000 } });
    const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms: { ...u, ...uniforms }, vertexShader: vs, fragmentShader: COMUN + fragmentShader, depthTest: false, depthWrite: false });
    this.mAO = mat({ uProy: { value: 1 } }, /* glsl */ `uniform float uProy;
      void main() { vec3 p = posV(vUv); if (-p.z > 60.0) { gl_FragColor = vec4(1.0); return; }
        vec2 e = 1.0 / uRes; vec3 dx1 = posV(vUv + vec2(e.x, 0.0)) - p, dx2 = p - posV(vUv - vec2(e.x, 0.0)), dy1 = posV(vUv + vec2(0.0, e.y)) - p, dy2 = p - posV(vUv - vec2(0.0, e.y));
        vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
        float R = 0.32, r0 = R * uProy / -p.z, g = grano(gl_FragCoord.xy) * 6.283, o = 0.0;
        for (int i = 0; i < 14; i++) { float k = (float(i) + 0.5) / 14.0, a = g + float(i) * 2.399963; vec2 q = vec2(cos(a), sin(a)) * k * clamp(r0, 0.003, 0.12); q.x *= uRes.y / uRes.x;
          vec3 v = posV(vUv + q) - p; float d2 = dot(v, v); o += max(0.0, dot(v, n) / sqrt(d2 + 1e-5) - 0.12) * smoothstep(R * R * 2.2, 0.0, d2); }
        gl_FragColor = vec4(pow(clamp(1.0 - o / 14.0 * 2.1, 0.0, 1.0), 1.35)); }`);
    this.mComp = mat({ tEsc: { value: null }, tAO: { value: null }, uAO: { value: ao }, uCam: { value: new THREE.Vector3() }, uNie: { value: mundo.niebla.color }, uDen: { value: mundo.niebla.densidad }, uSolC: { value: mundo.niebla.sol }, uSol: { value: mundo.dirSol }, uSolP: { value: new THREE.Vector3() }, uRayos: { value: rayos } }, /* glsl */ `
      uniform sampler2D tEsc, tAO; uniform float uAO, uDen, uRayos; uniform vec3 uCam, uNie, uSolC, uSol, uSolP;
      void main() { vec4 c = texture2D(tEsc, vUv); float d = texture2D(tProf, vUv).x, z = lineal(vUv);
        float s = 0.0, w = 0.0; for (int i = -1; i <= 2; i++) for (int j = -1; j <= 2; j++) { vec2 q = vUv + (vec2(float(i), float(j)) - 0.5) * 2.0 / uRes; float k = 1.0 / (0.02 + abs(lineal(q) - z)); s += texture2D(tAO, q).x * k; w += k; }
        float a = mix(1.0, s / w, uAO); c.rgb *= mix(vec3(a), vec3(1.0), 0.12 + 0.0 * a); c.rgb += c.rgb * vec3(0.06, 0.025, 0.0) * (1.0 - a);
        vec4 wp = uInvV * vec4(posV(vUv), 1.0); vec3 dir = normalize(wp.xyz - uCam); float hs = max(dot(dir, uSol), 0.0);
        vec3 nie = mix(uNie * 0.72, uSolC * 0.92, 0.26 * pow(hs, 8.0) + 0.03 * hs);
        float dist = d >= 0.99999 ? 400.0 : length(wp.xyz - uCam), h0 = max(uCam.y, 0.0), dy = dir.y * dist, alt = abs(dy) < 0.01 ? 1.0 : (1.0 - exp(-dy * 0.09)) / (dy * 0.09);
        float f = 1.0 - exp(-uDen * dist * exp(-h0 * 0.09) * alt); if (d >= 0.99999) f *= 0.75; c.rgb = mix(c.rgb, nie, clamp(f, 0.0, 0.92));
        if (uRayos > 0.0 && uSolP.z > 0.0) { vec2 p = vUv, pd = (uSolP.xy - vUv) / 28.0; p += pd * grano(gl_FragCoord.xy); float r = 0.0, k = 1.0; for (int i = 0; i < 28; i++) { if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) r += step(0.99999, texture2D(tProf, p).x) * k * exp(-dot((uSolP.xy - p) * vec2(uRes.x / uRes.y, 1.0), (uSolP.xy - p) * vec2(uRes.x / uRes.y, 1.0)) * 30.0); k *= 0.955; p += pd; } c.rgb += uSolC * r / 28.0 * uRayos * uSolP.z * 0.42 * exp(-length((uSolP.xy - vUv) * vec2(uRes.x / uRes.y, 1.0)) * 1.1); }
        gl_FragColor = vec4(c.rgb * vec3(1.05, 1.0, 0.93), z); }`);
    this.mDof = mat({ tCol: { value: null }, uFoco: { value: 3 }, uAp: { value: 0.01 } }, /* glsl */ `
      uniform sampler2D tCol; uniform float uFoco, uAp;
      float coc(float z) { return clamp(abs(z - uFoco) / z * uAp, 0.0, 0.017); }
      void main() { vec4 c0 = texture2D(tCol, vUv); float b0 = coc(c0.a), asp = uRes.y / uRes.x; vec3 s = c0.rgb; float w = 1.0, g = grano(gl_FragCoord.xy) * 0.5;
        for (int i = 1; i < 90; i++) { float k = sqrt(float(i) / 90.0) * 0.017, a = float(i) * 2.399963 + g; vec4 c = texture2D(tCol, vUv + vec2(cos(a) * asp, sin(a)) * k); float b = coc(c.a); if (c.a > c0.a) b = min(b, b0 * 1.6);
          float p = smoothstep(k - 0.0012, k + 0.0012, b) / (b * b * 9000.0 + 0.35); vec3 h = min(c.rgb, vec3(14.0)); s += h * p; w += p; }
        gl_FragColor = vec4(s / w, c0.a); }`);
    // Segundo barrido corto: borra el grano que deja el primero sin tocar lo que está en foco
    this.mSua = mat({ tCol: { value: null }, uFoco: this.mDof.uniforms.uFoco, uAp: this.mDof.uniforms.uAp }, /* glsl */ `uniform sampler2D tCol; uniform float uFoco, uAp;
      void main() { vec4 c0 = texture2D(tCol, vUv); float b = clamp(abs(c0.a - uFoco) / c0.a * uAp, 0.0, 0.017) * 0.2, asp = uRes.y / uRes.x; vec3 s = c0.rgb; float w = 1.0;
        for (int i = 0; i < 10; i++) { float a = float(i) * 2.399963, k = sqrt((float(i) + 0.5) / 10.0) * b; s += texture2D(tCol, vUv + vec2(cos(a) * asp, sin(a)) * k).rgb; w += 1.0; }
        gl_FragColor = vec4(s / w, 1.0); }`);
    this.q = new FullScreenQuad();
  }
  setSize(w, h) {
    this.rt?.forEach((r) => r.dispose()); const o = { type: THREE.HalfFloatType };
    const esc = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.muestras, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    this.rt = [esc, new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: THREE.HalfFloatType }), new THREE.WebGLRenderTarget(w, h, o), new THREE.WebGLRenderTarget(w, h, o)]; this.u.uRes.value.set(w, h);
  }
  render(r, salida) {
    if (!this.rt) { const t = r.getDrawingBufferSize(new THREE.Vector2()); this.setSize(t.x, t.y); }
    const [esc, ao, comp, dof] = this.rt, c = this.camera, u = this.u, dib = (m, a) => { this.q.material = m; r.setRenderTarget(a); this.q.render(r); };
    r.setRenderTarget(esc); r.clear(); r.render(this.scene, c);
    u.tProf.value = esc.depthTexture; u.uInvP.value.copy(c.projectionMatrixInverse); u.uInvV.value.copy(c.matrixWorld); u.uCerca.value = c.near; u.uLejos.value = c.far;
    this.mAO.uniforms.uProy.value = c.projectionMatrix.elements[5] * 0.5; dib(this.mAO, ao);
    const k = this.mComp.uniforms; k.tEsc.value = esc.texture; k.tAO.value = ao.texture; k.uCam.value.setFromMatrixPosition(c.matrixWorld);
    const p = this.mundo.dirSol.clone().multiplyScalar(500).add(k.uCam.value).project(c), frente = this.mundo.dirSol.dot(c.getWorldDirection(new THREE.Vector3())); k.uSolP.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, frente > 0 ? Math.min(1, frente * 1.4) : 0); dib(this.mComp, comp);
    this.mDof.uniforms.tCol.value = comp.texture; this.mDof.uniforms.uFoco.value = this.foco; this.mDof.uniforms.uAp.value = this.apertura; dib(this.mDof, dof); this.mSua.uniforms.tCol.value = dof.texture; dib(this.mSua, this.renderToScreen ? null : salida);
  }
}
