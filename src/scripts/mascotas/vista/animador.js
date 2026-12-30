// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Anima el esqueleto a partir de lo que decide la simulación (Foto). No hay clips: las patas se apoyan en el suelo real,
// la marcha sale de la velocidad y cada postura es un conjunto de medidas que se mezclan. Es determinista.
import * as THREE from 'three';

const lim = (x, a, b) => (x < a ? a : x > b ? b : x), lim01 = (x) => lim(x, 0, 1);
const mez = (a, b, t) => a + (b - a) * t, suave = (t) => { t = lim01(t); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, frac = (x) => x - Math.floor(x);
const corto = (a) => a - TAU * Math.round(a / TAU);
const azar = (n) => frac(Math.sin(n * 127.1 + 11.7) * 43758.5453);

// Medidas por postura, en alturas a la cruz. Giros en x: positivo inclina hacia abajo por delante.
// py,pz: cadera; pel, lom, pec: giros de la espalda; cue: elevación del cuello; cab: inclinación de la cabeza en el mundo;
// d/t: patas delanteras y traseras [y, z, apertura, giro del pie]; cola: elevación; par: párpado.
const P = {
  de_pie: { py: 0, pz: 0, pel: 0, lom: 0, pec: 0, cue: 0.98, cab: 0.06, d: [0, 0, 0, 0], t: [0, 0, 0, 0], cola: 0, par: 0, rol: 0, cur: 0 },
  sentado: { py: -0.63, pz: 0.09, pel: -0.94, lom: 0.14, pec: 0.22, cue: 1.12, cab: 0.04, d: [0, 0.03, -0.01, 0], t: [0, 0.27, 0.06, -1.1], cola: -0.12, par: 0.04, rol: 0, cur: 0 },
  echado: { py: -0.655, pz: 0.02, pel: -0.25, lom: -0.02, pec: 0.07, cue: 0.95, cab: 0.08, d: [0, 0.4, -0.015, -1.12], t: [0, 0.255, 0.085, -1.14], cola: -1.1, par: 0.12, rol: 0, cur: 0.08 },
  dormido: { py: -0.66, pz: 0.02, pel: -0.21, lom: 0.02, pec: 0.1, cue: -0.42, cab: 0.12, d: [0, 0.38, 0.0, -1.12], t: [0, 0.255, 0.09, -1.14], cola: -1.12, par: 1, rol: 0.14, cur: 0.3 },
  cabeza_abajo: { py: -0.02, pz: -0.04, pel: 0.17, lom: 0.14, pec: 0.16, cue: -0.72, cab: 0.92, d: [0, 0.05, 0.05, 0], t: [0, 0, 0.01, 0], cola: -0.15, par: 0.12, rol: 0, cur: 0 },
  reverencia: { py: 0.0, pz: -0.05, pel: 0.42, lom: 0.2, pec: -0.02, cue: 0.55, cab: -0.05, d: [0, 0.27, 0.03, -0.75], t: [0, -0.02, 0.03, 0], cola: 0.35, par: 0, rol: 0, cur: 0 },
  cavando: { py: -0.05, pz: -0.05, pel: 0.27, lom: 0.17, pec: 0.16, cue: -0.5, cab: 0.8, d: [0, 0.06, 0.02, 0], t: [0, -0.02, 0.05, 0], cola: 0.2, par: 0.05, rol: 0, cur: 0 },
  estirando: { py: 0.0, pz: -0.09, pel: 0.46, lom: 0.24, pec: -0.12, cue: 0.75, cab: -0.32, d: [0, 0.33, 0.01, -0.85], t: [0, -0.06, 0.02, 0], cola: 0.1, par: 0.5, rol: 0, cur: 0 },
  sacudiendo: { py: -0.03, pz: 0, pel: 0.03, lom: 0.02, pec: 0.04, cue: 0.6, cab: 0.25, d: [0, 0.03, 0.05, 0], t: [0, 0, 0.05, 0], cola: -0.3, par: 0.75, rol: 0, cur: 0 },
};
// Lo que un gato hace distinto: se sienta más erguido, se echa recogido, duerme enroscado y acecha con la panza casi en el suelo.
const P_GATO = { ...P,
  de_pie: { ...P.de_pie, cue: 0.72 },
  sentado: { ...P.sentado, pel: -1.02, lom: 0.2, pec: 0.3, cue: 1.02, d: [0, -0.03, -0.035, 0] },
  echado: { ...P.echado, pel: -0.16, cue: 0.72, d: [0, 0.33, -0.03, -1.12], t: [0, 0.13, 0.07, -1.14], cur: 0.05 },
  dormido: { ...P.dormido, pel: -0.08, cue: -0.3, cab: 0.2, d: [0, 0.35, -0.02, -1.12], t: [0, 0.13, 0.07, -1.14], rol: 0, cur: 0.62 },
  estirando: { ...P.estirando, d: [0, 0.38, 0.01, -0.95], cab: -0.2 },
  acechando: { py: -0.4, pz: -0.02, pel: 0.03, lom: 0.02, pec: 0.03, cue: 0.12, cab: 0.02, d: [0, 0.12, 0, 0], t: [0, 0.08, 0.02, 0], cola: 0, par: 0, rol: 0, cur: 0 },
};
P.acechando = P.reverencia;
// Cola del gato por postura: cuánto sube cada tramo sobre el horizonte y cuánto se enrosca hacia el costado. `contento` es la cola en alto.
const COLA_GATO = { baja: [[-0.5, -0.45, -0.1, 0.3], 0], contento: [[1.15, 1.4, 1.35, 0.9], 0], corre: [[0.1, 0, 0.05, 0.15], 0], miedo: [[-1.1, -0.8, -0.3, 0], 0], sentado: [[-0.32, -0.03, 0, 0.02], 0.72], echado: [[-0.5, -0.05, 0, 0.02], 0.7], dormido: [[-0.5, -0.05, 0, 0.02], 0.8], acechando: [[-0.45, -0.12, 0, 0.12], 0] };
const ESCALARES = ['py', 'pz', 'pel', 'lom', 'pec', 'cue', 'cab', 'cola', 'par', 'rol', 'cur'];

const PATAS = [
  { n: 'ID', raiz: 'brazoI', codo: 'antebrazoI', muneca: 'manoI', pie: 'dedosMI', del: 1, s: 1 },
  { n: 'DD', raiz: 'brazoD', codo: 'antebrazoD', muneca: 'manoD', pie: 'dedosMD', del: 1, s: -1 },
  { n: 'IT', raiz: 'musloI', codo: 'piernaI', muneca: 'pieI', pie: 'dedosPI', del: 0, s: 1 },
  { n: 'DT', raiz: 'musloD', codo: 'piernaD', muneca: 'pieD', pie: 'dedosPD', del: 0, s: -1 },
];
// Desfase de cada pata [paso, trote, galope], en el orden de PATAS.
const FASES = [[0.25, 0.5, 0.6], [0.75, 1.0, 0.48], [0, 0, 0.0], [0.5, 0.5, 0.12]];

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const qe = (x, y, z, o = 'YXZ') => Q().setFromEuler(new THREE.Euler(x, y, z, o));
const m4 = new THREE.Matrix4();
/** Giro que lleva el segmento d0 a d1 manteniendo el eje lateral n (sin torsiones raras). */
function girar(d0, n0, d1, n1) {
  const b = (d, n) => { const w = d.clone().normalize(), u = n.clone().addScaledVector(w, -n.dot(w)).normalize(); return Q().setFromRotationMatrix(m4.makeBasis(u, V().crossVectors(w, u), w)); };
  return b(d1, n1).multiply(b(d0, n0).invert());
}

/** Resorte amortiguado críticamente, estable con cualquier dt. */
class Resorte {
  constructor(v = 0, w = 10) { this.v = v; this.d = 0; this.w = w; }
  a(meta, dt, w = this.w) { const e = Math.exp(-w * dt), x = this.v - meta, j = this.d + w * x; this.v = meta + (x + j * dt) * e; this.d = (this.d - w * j * dt) * e; return this.v; }
}

export class Animador {
  /** @param perro resultado de crearPerro  @param suelo (x, z) => altura  @param semilla distingue a cada mascota */
  constructor(perro, suelo, semilla = 1) {
    Object.assign(this, { perro, suelo, semilla, t: 0, fase: azar(semilla), T: perro.talla, P: perro.gato ? P_GATO : P, aseo: new Resorte(0, 7) });
    const r = perro.reposo;
    this.dir = (a, b) => r[b].clone().sub(r[a]);
    this.patas = PATAS.map((p) => ({ ...p, casa: r[p.pie].clone(), l1: this.dir(p.raiz, p.codo).length(), l2: this.dir(p.codo, p.muneca).length(), of: this.dir(p.muneca, p.pie), pos: null, vuelo: null, giro: new Resorte(0, 30), punta: new Resorte(0, 26), talon: new Resorte(0, 24), extra: new Resorte(0, 32), roll: 0, apoyo: true }));
    this.r = Object.fromEntries(ESCALARES.map((k) => [k, new Resorte(this.P.de_pie[k], 13)]));
    const R = (w, v = 0) => new Resorte(v, w);
    Object.assign(this, { vel: R(9), sDel: R(12), sTra: R(12), yaw: R(9), pitch: R(9), curva: R(8), boca: R(22), lengua: R(9), ale: R(4), mie: R(6), ale2: R(7), ojoX: R(28), ojoY: R(28), nariz: R(14), marcha: R(8) });
    this.orejas = [0, 0].map(() => ({ x: 0, vx: 0, z: 0, vz: 0 }));
    this.cola = [0, 1, 2, 3].map(() => ({ y: 0, v: 0, x: 0, vx: 0 }));
    if (perro.gato) this.colaReposo = [1, 2, 3, 4].map((i) => { const d = i < 4 ? this.dir('cola' + i, 'cola' + (i + 1)) : this.dir('cola3', 'cola4'); return Math.atan2(d.y, -d.z); });
    this.cabAnt = null; this.velCab = V(); this.sacude = 0;
    // Sentado, el tronco se levanta solo hasta donde las patas de adelante tocan el suelo: menos en uno corto de patas o largo de cuerpo.
    const dz = (r.brazoI.z - r.pelvis.z) / this.T, dy = (r.pelvis.y - r.brazoI.y) / this.T, alza = Math.asin(lim((r.brazoI.y / this.T - 0.23) / Math.hypot(dz, dy), 0, 1)) + Math.atan2(dy, dz);
    this.sienta = Math.min(1, alza / 0.86);
    this.listo = false;
  }

  casaDe(p, f, m, dentro = 0) {
    // Lugar de reposo de la pata en el mundo, con el cuerpo en f y la postura m; `dentro` adelanta el cuerpo en segundos.
    const T = this.T, o = p.del ? m.d : m.t, r = f.rumbo + f.giro * dentro, vx = Math.sin(f.rumbo + f.giro * dentro * 0.5) * f.vel * dentro, vz = Math.cos(f.rumbo + f.giro * dentro * 0.5) * f.vel * dentro;
    const lx = p.casa.x * (1 - 0.22 * lim01(f.vel / 3)) + p.s * o[2] * T, lz = p.casa.z + o[1] * T;
    const x = f.x + vx + lx * Math.cos(r) + lz * Math.sin(r), z = f.z + vz - lx * Math.sin(r) + lz * Math.cos(r);
    return V().set(x, this.suelo(x, z) + p.casa.y, z);
  }

  pies(f, dt, meta, gesto) {
    const T = this.T, v = this.vel.v, anda = f.vel > 0.06 || Math.abs(f.giro) > 0.5;
    const trote = suave((v - 1.0) / 0.5), galope = suave((v - 2.3) / 0.8);
    const veloz = Math.max(v, Math.abs(f.giro) * 0.24, 0.3);
    this.frec = (1.14 + 0.74 * Math.pow(veloz, 0.9)) * Math.sqrt(0.4 / T);
    const beta = mez(mez(0.64, 0.42, trote), 0.27, galope);
    if (anda && !this.andaba) this.fase = Math.floor(this.fase) + (azar(this.t) < 0.5 ? 0.1 : 0.6); // arranca con una pata lista para salir
    this.andaba = anda;
    this.marcha.a(anda ? 1 : 0, dt);
    if (anda) this.fase += this.frec * dt;
    this.galope = galope * this.marcha.v; this.trote = trote * this.marcha.v;
    const cav = gesto === 'cavar' && f.postura === 'cavando';
    this.patas.forEach((p, i) => {
      const [a, b, c] = FASES[i], fase = frac(this.fase + mez(mez(a, b, trote), c, galope));
      const o = p.del ? meta.d : meta.t;
      if (!p.pos) p.pos = this.casaDe(p, f, meta);
      if (anda && !p.vuelo && fase >= beta && fase < beta + (1 - beta) * 0.6) p.vuelo = { de: p.pos.clone(), u: 0, marcha: true };
      if (p.vuelo) {
        const w = p.vuelo;
        if (w.marcha && anda) { const u = fase >= beta ? (fase - beta) / (1 - beta) : 1; w.u = u < w.u ? 1 : u; } else { w.marcha = false; w.u += dt / 0.22; }
        const falta = !w.marcha && anda ? (1 - Math.min(w.u, 1)) * 0.22 + (beta / this.frec) * 0.4 : w.marcha ? ((1 - Math.min(w.u, 1)) * (1 - beta)) / this.frec + (beta / this.frec) * 0.5 : 0;
        w.a = this.casaDe(p, f, meta, falta);
        const u = Math.min(w.u, 1), e = suave(u) * 0.75 + u * 0.25, dist = w.de.distanceTo(w.a);
        p.pos.lerpVectors(w.de, w.a, e);
        const alto = Math.min(0.03 * T + dist * 0.2, (p.del ? 0.17 : 0.1) * T * (1 + 0.3 * galope));
        p.pos.y = Math.max(p.pos.y, this.suelo(p.pos.x, p.pos.z) + p.casa.y) + alto * Math.sin(Math.PI * Math.pow(u, 0.8));
        p.roll = (p.del ? 1.25 : 0.8) * Math.sin(Math.PI * Math.pow(u, 0.75)) * lim01(dist / (0.35 * T)) + o[3] * u;
        p.apoyo = false;
        if (w.u >= 1) { p.pos.copy(w.a); p.vuelo = null; }
      } else {
        p.apoyo = true;
        p.roll = o[3];
        const casa = this.casaDe(p, f, meta), err = Math.hypot(casa.x - p.pos.x, casa.z - p.pos.z);
        const par = this.patas[i ^ 1], cruz = this.patas[p.del ? 2 + (i ^ 1) : (i - 2) ^ 1];
        if (anda && err > 0.66 * T) p.vuelo = { de: p.pos.clone(), u: 0, marcha: false }; // quedó muy atrás
        else if (!anda && err > 0.05 * T && !par.vuelo && (!cruz.vuelo || err > 0.3 * T)) p.vuelo = { de: p.pos.clone(), u: 0, marcha: false };
      }
      if (cav && p.del) { // escarba: una mano va y vuelve mientras la otra carga
        const g = frac(this.t * 2.6 + (p.s > 0 ? 0 : 0.5)), ida = g < 0.45 ? suave(g / 0.45) : 1 - suave((g - 0.45) / 0.55), casa = this.casaDe(p, f, meta), r = f.rumbo;
        const dz = (ida * 0.2 - 0.12) * T, alza = g < 0.45 ? Math.sin((g / 0.45) * Math.PI) * 0.13 * T : -0.012 * T;
        p.pos.set(casa.x + Math.sin(r) * dz, casa.y + alza, casa.z + Math.cos(r) * dz); p.roll = g < 0.45 ? 0.9 * Math.sin((g / 0.45) * Math.PI) : 0.25; p.vuelo = null;
      }
      if (p.del && p.s > 0 && this.aseo.v > 0.01 && this.cabAnt) { // se lame una mano: la lleva a la boca y la baja al terminar
        const c = this.casaDe(p, f, meta), r = f.rumbo, k = suave(this.aseo.v), sube = 0.035 * T * Math.sin(this.t * 9);
        p.pos.lerpVectors(c, V().set(this.cabAnt.x + Math.sin(r) * 0.23 * T + Math.cos(r) * 0.03 * T, this.cabAnt.y - 0.16 * T + sube, this.cabAnt.z + Math.cos(r) * 0.23 * T - Math.sin(r) * 0.03 * T), k); p.vuelo = null; p.apoyo = k < 0.05; p.roll = 1.5 * k;
      }
      p.rollS = p.giro.a(p.roll, dt);
    });
  }

  /** La cola de un gato no menea: se alza si está contento, cuelga si pasea, se enrosca al sentarse y mueve la punta cuando acecha. */
  colaGato(f, dt, u, { ale, miedo, corre, pel, ph, w, giroC }) {
    const t = this.t, animo = [COLA_GATO.baja, COLA_GATO.contento, suave((ale - 0.42) / 0.3)], de = COLA_GATO[f.postura], a = COLA_GATO[f.hacia ?? f.postura], acecha = f.postura === 'acechando' ? 1 : 0;
    const parado = (i) => mez(mez(mez(animo[0][0][i], animo[1][0][i], animo[2]), COLA_GATO.corre[0][i], corre), COLA_GATO.miedo[0][i], miedo), en = (c, i) => (c ? c[0][i] : parado(i)), lado = this.semilla % 2 ? 1 : -1;
    let antes = pel;
    this.cola.forEach((c, i) => {
      const sube = mez(en(de, i), en(a, i), u), enrosca = lado * mez(de?.[1] ?? 0, a?.[1] ?? 0, u), giro = sube - this.colaReposo[i], mx = giro - antes; antes = giro;
      const vaiven = Math.sin(t * 1.1 + this.semilla - i * 0.8) * 0.07 * (1 + i * 0.5) + acecha * (i > 1 ? 0.32 : 0) * Math.sin(t * 5.2 - i * 0.7) + w * 0.06 * Math.sin(ph - i * 0.9), my = enrosca + vaiven * (enrosca ? 0.35 : 1) - giroC * 0.5 * w;
      c.v += (-150 * (c.y - my) - 22 * c.v) * dt; c.y += c.v * dt; c.vx += (-150 * (c.x - mx) - 22 * c.vx) * dt; c.x += c.vx * dt;
      if (!this.listo) { c.x = mx; c.y = my; }
      this.L['cola' + (i + 1)] = qe(c.x, c.y, 0);
    });
  }

  paso(f, dt) {
    const { T, r, perro } = this, R = perro.reposo;
    if (!this.listo) { for (const k of ['vel']) this[k].v = f.vel; }
    this.t += dt;
    const gato = perro.gato, t = this.t, de = this.P[f.postura], a = this.P[f.hacia ?? f.postura], u = f.hacia ? suave(f.avance) : 0;
    this.vel.a(f.vel, dt); this.ale.a(f.alegria, dt); this.mie.a(f.miedo, dt); this.ale2.a(f.alerta, dt);
    const asea = this.aseo.a(f.gesto === 'acicalar' && f.postura === 'sentado' ? 1 : 0, dt), lamida = 0.5 + 0.5 * Math.sin(t * 9);
    this.pies(f, dt, a, f.gesto);
    const m = {}; for (const k of ESCALARES) m[k] = this.listo ? r[k].a(mez(de[k], a[k], u), dt) : (r[k].v = de[k]);
    if (this.sienta < 1) { const k = 1 - (1 - this.sienta) * lim01((-m.pel - 0.25) / 0.3); m.pel *= k; m.lom *= k; m.pec *= k; }
    const v = this.vel.v, w = this.marcha.v, g = this.galope, tr = this.trote, ph = this.fase * TAU, miedo = this.mie.v, ale = this.ale.v, alerta = this.ale2.v;

    // Suelo bajo el tren delantero y el trasero: inclina el tronco en las pendientes
    const alto = (z) => { const x0 = f.x + Math.sin(f.rumbo) * z, z0 = f.z + Math.cos(f.rumbo) * z; return this.suelo(x0, z0); };
    if (!this.listo) { this.sDel.v = alto(0.2 * T); this.sTra.v = alto(-0.45 * T); }
    const sd = this.sDel.a(alto(0.2 * T), dt), st = this.sTra.a(alto(-0.45 * T), dt), pend = -Math.atan2(sd - st, 0.65 * T);

    // Vaivén de la marcha
    const paso = w * (1 - tr) * (1 - g);
    const rebote = (paso * 0.008 * Math.cos(ph * 2) + tr * (1 - g) * 0.022 * Math.cos(ph * 2 + 0.6) + g * 0.05 * Math.sin(ph - 0.4)) * T;
    const flex = g * 0.17 * Math.cos(ph + 0.35), cabeceo = g * 0.07 * Math.sin(ph) + paso * 0.012 * Math.sin(ph * 2);
    const balanceo = paso * 0.03 * Math.sin(ph) + tr * 0.012 * Math.sin(ph), respira = Math.sin(t * TAU * (f.gesto === 'jadear' ? 2.6 : f.postura === 'dormido' ? 0.24 : 0.42));
    // La cadera acompaña a la pata trasera que avanza y los hombros a la delantera: la espalda ondula al caminar
    const vira = paso * 0.075 + tr * (1 - g) * 0.035, yPel = -vira * Math.cos(ph), yPec = -vira * 0.7 * Math.cos(ph + TAU * mez(0.25, 0.5, lim01(tr))), yMed = (yPel + yPec) / 2;
    // Quieto tampoco es una estatua: pasa el peso de un lado al otro, sin mover los pies
    const quieto = (1 - w) * lim01(1 + m.py * 4) * (1 - this.sacude), peso = quieto * (Math.sin(t * 0.61 + this.semilla) * 0.6 + Math.sin(t * 0.27 + this.semilla * 3) * 0.4);
    // Sacudida: la onda empieza en la cabeza y llega a la cola
    this.sacude = f.postura === 'sacudiendo' || f.hacia === 'sacudiendo' ? Math.min(1, this.sacude + dt * 5) : Math.max(0, this.sacude - dt * 4);
    const sac = (lag) => this.sacude * Math.sin(t * TAU * 4.6 - lag);
    const giroC = this.curva.a(lim(f.giro * 0.14 * lim01(0.25 + v), -0.32, 0.32) + m.cur, dt);
    const baja = (miedo * 0.05 + g * 0.025 + tr * 0.015 + (R.pelvis.y / T - 0.86) * lim01(-m.py / 0.6)) * T; // echado o sentado, el tronco queda a la misma altura con patas largas o cortas

    const G = {}, W = {}, L = (this.L = {}); // giros globales, posiciones globales, giros locales
    const rum = qe(0, f.rumbo, 0);
    const pel = V().set(0, 0, 0.0).add(V().set((balanceo * 0.35 + peso * 0.022) * T, 0, R.pelvis.z + m.pz * T).applyQuaternion(rum));
    W.pelvis = V().set(f.x + pel.x, st + R.pelvis.y + m.py * T + rebote - baja, f.z + pel.z);
    G.pelvis = rum.clone().multiply(qe(m.pel + pend - flex + cabeceo * 0.5, -giroC * 0.5 + yPel, m.rol + balanceo - peso * 0.028 + sac(1.4) * 0.22));
    const hijo = (n, q) => { const p = perro.padres[n]; L[n] = q; G[n] = G[p].clone().multiply(q); W[n] = W[p].clone().add(this.dir(p, n).applyQuaternion(G[p])); };
    hijo('lomo', qe(m.lom + flex * 0.9, giroC * 0.55 + yMed - yPel, -m.rol * 0.5 - balanceo + peso * 0.018));
    hijo('pecho', qe(m.pec + flex * 0.6 + respira * 0.006, giroC * 0.6 + yPec - yMed, -m.rol * 0.4 - balanceo * 0.6 + sac(0.7) * 0.2));

    // Mirada: el cuello y la cabeza se reparten el giro y los ojos ponen el resto
    const adelante = V().copy(Z).applyQuaternion(G.pecho), rumPecho = Math.atan2(adelante.x, adelante.z) - yPec; // la cabeza no copia el vaivén de los hombros
    let qy = 0, qp = 0, hay = 0;
    const cab0 = W.pecho.clone().add(V().set(0, 0.36 * T, 0.36 * T).applyQuaternion(rum));
    if (f.mira && f.postura !== 'dormido' && f.gesto !== 'acicalar') {
      const d = V().set(...f.mira).sub(cab0); hay = 1;
      qy = lim(corto(Math.atan2(d.x, d.z) - rumPecho), -1.35, 1.35); qp = lim(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.7, 0.75);
    }
    const bajo = lim01((0.55 - m.cue) / 1.2) * (f.postura === 'dormido' || f.hacia === 'dormido' ? 0 : 1); // cabeza en el suelo: ahí manda la postura
    const vago = f.postura === 'dormido' ? 0 : (Math.sin(t * 0.37 + this.semilla) + Math.sin(t * 0.83 + this.semilla * 2)) * 0.05;
    const yw = this.yaw.a((qy + vago) * (1 - 0.65 * bajo), dt, f.alerta > 0.5 ? 13 : 8), pt = this.pitch.a(mez(hay ? qp * 0.85 : 0, 0, bajo), dt);
    const oler = f.gesto === 'olfatear' ? 1 : 0, com = f.gesto === 'comer' ? 1 : 0, beb = f.gesto === 'beber' ? 1 : 0;
    let elev = m.cue + pend * -0.3 - pt * 0.3 - g * 0.42 - tr * 0.12 - miedo * 0.35 + alerta * 0.1 + paso * 0.035 * Math.sin(ph * 2 + 0.8) - asea * 0.35;
    let cabP = m.cab + pt + g * 0.05 + oler * 0.05 * Math.sin(t * 7) + com * 0.07 * Math.sin(t * 13) + asea * (0.6 + 0.12 * lamida);
    W.cerviz = W.pecho.clone().add(this.dir('pecho', 'cerviz').applyQuaternion(G.pecho));
    W.cuello = W.cerviz.clone().add(this.dir('cerviz', 'cuello').applyQuaternion(this.cerviz ? G.pecho.clone().multiply(this.cerviz) : G.pecho));
    if (bajo > 0.3) { // baja la nariz justo hasta el suelo (o el plato, o el agua)
      const nz = perro.morro * T, lc = this.dir('cuello', 'cabeza').length(), sx = Math.sin(rumPecho), sz = Math.cos(rumPecho);
      const piso = Math.max(this.suelo(W.cuello.x + sx * 0.5 * T, W.cuello.z + sz * 0.5 * T), beb ? -0.075 : -9) + (com ? 0.1 : beb ? 0.05 : 0.06 + 0.03 * Math.sin(t * 2.3)) * T;
      const y = piso + Math.sin(cabP) * nz + 0.05 * T, el = Math.asin(lim((y - W.cuello.y) / lc, -0.75, 0.95));
      elev = mez(elev, el, suave((bajo - 0.3) / 0.6));
    }
    const nd = this.dir('cuello', 'cabeza'), yc = rumPecho + yw * 0.5, dn = V().set(Math.sin(yc) * Math.cos(elev), Math.sin(elev), Math.cos(yc) * Math.cos(elev));
    G.cuello = girar(nd, X, dn, V().set(Math.cos(yc), 0, -Math.sin(yc))).multiply(qe(0, 0, sac(0.35) * 0.3));
    // El doblez se reparte entre los dos tramos del cuello para que la piel no se arrugue
    G.cerviz = G.pecho.clone().slerp(G.cuello, 0.5); L.cerviz = this.cerviz = G.pecho.clone().invert().multiply(G.cerviz);
    W.cuello = W.cerviz.clone().add(this.dir('cerviz', 'cuello').applyQuaternion(G.cerviz));
    L.cuello = G.cerviz.clone().invert().multiply(G.cuello);
    W.cabeza = W.cuello.clone().add(nd.applyQuaternion(G.cuello));
    const ladeo = f.alerta > 0.45 && hay && f.vel < 0.1 ? Math.sin(Math.floor(t * 0.45 + this.semilla) * 2.4) * 0.22 : 0;
    this.nariz.a(ladeo, dt, 6);
    G.cabeza = qe(cabP, rumPecho + yw, this.nariz.v + sac(0) * 0.55);
    L.cabeza = G.cuello.clone().invert().multiply(G.cabeza);

    // Boca y lengua
    const jad = f.gesto === 'jadear' ? 1 : 0;
    let abre = jad * (0.3 + 0.035 * Math.sin(t * TAU * 2.6)) + com * (0.13 + 0.12 * Math.sin(t * TAU * 2.4)) + beb * (0.14 + 0.05 * Math.sin(t * TAU * 3)) + (f.pelota ? 0.42 : 0) + g * 0.16 + (f.postura === 'estirando' ? 0.5 * f.avance : 0) + asea * (0.1 + 0.1 * lamida);
    abre = this.boca.a(Math.max(0, abre), dt);
    L.mandibula = qe(abre - 0.055, 0, 0); // cerrada, apoya contra el labio
    const len = this.lengua.a(f.pelota ? 0 : jad * 0.85 + beb * 0.9 + (gato ? 0 : g * 0.35) + asea * 0.9, dt), lame = beb * (0.5 + 0.5 * Math.sin(t * TAU * 3)) + asea * lamida;

    // Orejas: cuelgan hacia el suelo real y las empuja la aceleración de la cabeza
    const vel = this.cabAnt ? W.cabeza.clone().sub(this.cabAnt).divideScalar(dt) : V(), ace = this.listo ? vel.clone().sub(this.velCab).divideScalar(dt) : V();
    this.cabAnt = W.cabeza.clone(); this.velCab.copy(vel); ace.clampLength(0, 45).applyQuaternion(G.cabeza.clone().invert());
    const erg = perro.ficha.orejas === 'erguidas', pitG = Math.asin(lim(V().copy(Z).applyQuaternion(G.cabeza).y, -1, 1));
    [1, -1].forEach((s, i) => {
      const o = this.orejas[i], l = s > 0 ? 'I' : 'D';
      const mx = (erg ? 0 : lim(pitG * 0.85, -1.1, 0.7)) - miedo * 0.5 + v * -0.05, mz = s * (erg ? miedo * 0.5 : 0.06 + 0.06 * v - 0.05 * alerta) + sac(0.3) * 0.9;
      const K = erg ? 420 : 170, C = erg ? 22 : 11;
      let abierta = 0;
      if (!erg) { const q = W.cabeza.clone().add(this.dir('cabeza', 'oreja1' + l).multiplyScalar(perro.ficha.cabeza).applyQuaternion(G.cabeza)), largo = (0.09 + 0.206) * perro.ficha.largoOrejas * perro.ficha.cabeza * T, h = q.y - this.suelo(q.x, q.z) - 0.02 * T; if (h < largo) abierta = Math.acos(lim(h / largo, 0.05, 1)) * 0.8; }
      const ax = -K * (o.x - mx) - C * o.vx - ace.z * 2.2 - ace.y * 0.4, az = -K * (o.z - mz) - C * o.vz - s * ace.y * 2.4 + ace.x * 1.6, piso = s * o.z < abierta ? s * abierta : o.z;
      o.vx += ax * dt; o.vz += az * dt; o.x = lim(o.x + o.vx * dt, -1.2, 1.2); o.z = lim(o.z + o.vz * dt, s > 0 ? -0.12 : -1.1, s > 0 ? 1.1 : 0.12);
      L['oreja1' + l] = qe(o.x * 0.6, -s * alerta * 0.18, piso * 0.6); L['oreja2' + l] = qe(o.x * 0.55, 0, piso * 0.75);
      for (const k of ['oreja1', 'oreja2']) G[k + l] = G[perro.padres[k + l]].clone().multiply(L[k + l]);
    });

    // Cola: sube y se mueve según el ánimo; cada tramo sigue al anterior con retraso
    const menea = lim01(ale * 1.25 - 0.15) * (1 - miedo) * (f.postura === 'dormido' ? 0 : 1), fw = 1.7 + ale * 1.6;
    const baseX = m.cola - miedo * 1.7 + (ale - 0.35) * 0.35 - g * 0.55 - tr * 0.15 + alerta * 0.1;
    if (gato) this.colaGato(f, dt, u, { ale, miedo, corre: Math.max(g, tr * 0.6), pel: m.pel + pend - flex, ph, w, giroC });
    else this.cola.forEach((c, i) => {
      const my = menea * (0.34 + 0.1 * i) * Math.sin(t * TAU * fw - i * 0.75) - giroC * 0.5 + sac(2 + i * 0.5) * 0.5, mx = i === 0 ? baseX : baseX * 0.12 - (m.cola < -1 ? -0.1 : 0.0) + g * 0.12 * Math.sin(ph - i * 0.7);
      const kk = 260; c.v += (-kk * (c.y - my) - 26 * c.v) * dt; c.y += c.v * dt; c.vx += (-kk * (c.x - mx) - 30 * c.vx) * dt; c.x += c.vx * dt;
      L['cola' + (i + 1)] = qe(c.x, c.y, 0);
    });

    // Patas: el pie manda y la cinemática inversa pone lo demás
    const lado = V(), pl = {};
    for (const p of this.patas) {
      const tronco = perro.padres[p.raiz], cuerpo = G[tronco];
      const raiz = W[tronco].clone().add(this.dir(tronco, p.raiz).applyQuaternion(cuerpo));
      const atras = V().set(Math.sin(f.rumbo), 0, Math.cos(f.rumbo)).dot(V().copy(p.pos).sub(raiz)) - (p.casa.z - R[p.raiz].z);
      if (p.del) { const av = lim(atras * 0.3, -0.075 * T, 0.075 * T); raiz.add(V().set(0, 0, av).applyQuaternion(rum)); } // la escápula acompaña
      let roll = p.rollS + p.talon.a(p.apoyo ? lim01((-atras / T - 0.06) * 2.4) * (p.del ? 0.5 : 0.9) * w : 0, dt);
      lado.copy(X).applyQuaternion(rum);
      const max = (p.l1 + p.l2) * 0.985, min = Math.abs(p.l1 - p.l2) + 0.02 * T;
      // Si no alcanza, levanta el talón antes que estirar la pata. Se busca el giro justo para que no haya saltos.
      const munDe = (g) => p.pos.clone().sub(p.of.clone().applyQuaternion(rum.clone().multiply(qe(g, 0, 0))));
      const tope = 1.1 * suave(-atras / T * 3.5);
      let hace = 0;
      if (tope > 0.01 && munDe(roll).distanceTo(raiz) > max) {
        let lo = 0, hi = tope;
        for (let k = 0; k < 9; k++) { const c = (lo + hi) / 2; if (munDe(roll + c).distanceTo(raiz) > max) lo = c; else hi = c; }
        hace = hi;
      }
      roll += p.extra.a(hace, dt);
      let mun = munDe(roll), d = mun.distanceTo(raiz);
      const eje = mun.clone().sub(raiz); eje.normalize();
      const ds = max * 0.93; // cerca del límite la pierna se estira cada vez menos: evita el chasquido de la rodilla
      d = d > ds ? ds + (max - ds) * (1 - Math.exp(-(d - ds) / (max - ds))) : Math.max(d, min);
      const doblada = lim01((-m.py - 0.2) * 3);
      const pista = (p.del ? V().set(p.s * (0.12 + 0.1 * doblada), -0.55, -1) : V().set(p.s * (0.1 + 0.4 * doblada), mez(0.15, -0.12, doblada) + 0.75 * lim01(-m.pel - 0.2), 1)).applyQuaternion(rum);
      pista.addScaledVector(eje, -pista.dot(eje)).normalize();
      const ca = lim((p.l1 ** 2 + d * d - p.l2 ** 2) / (2 * p.l1 * d), -1, 1), codo = raiz.clone().addScaledVector(eje, ca * p.l1).addScaledVector(pista, Math.sqrt(1 - ca * ca) * p.l1);
      mun = raiz.clone().addScaledVector(eje, d);
      const pie = mun.clone().add(p.of.clone().applyQuaternion(rum.clone().multiply(qe(roll, 0, 0))));
      G[p.raiz] = girar(this.dir(p.raiz, p.codo), X, codo.clone().sub(raiz), lado);
      G[p.codo] = girar(this.dir(p.codo, p.muneca), X, mun.clone().sub(codo), lado);
      G[p.muneca] = girar(p.of, X, pie.clone().sub(mun), lado);
      const e = 0.08 * T, sx = Math.sin(f.rumbo), sz = Math.cos(f.rumbo), inc = p.apoyo ? Math.atan2(this.suelo(p.pos.x - sx * e, p.pos.z - sz * e) - this.suelo(p.pos.x + sx * e, p.pos.z + sz * e), 2 * e) : 0;
      G[p.pie] = rum.clone().multiply(qe(p.punta.a(inc + (p.apoyo ? 0 : Math.max(0, roll) * 0.7), dt), 0, 0));
      L[p.raiz] = cuerpo.clone().invert().multiply(G[p.raiz]); L[p.codo] = G[p.raiz].clone().invert().multiply(G[p.codo]);
      L[p.muneca] = G[p.codo].clone().invert().multiply(G[p.muneca]); L[p.pie] = G[p.muneca].clone().invert().multiply(G[p.pie]);
      pl[p.raiz] = raiz.sub(W[tronco]).applyQuaternion(cuerpo.clone().invert());
      p.error = pie.distanceTo(p.pos);
    }
    L.pelvis = G.pelvis;
    // Ningún músculo gira más rápido que esto: corta cualquier tirón que quede al frenar o cambiar de postura.
    if (this.previo) for (const p of this.patas) for (const k of [p.raiz, p.codo, p.muneca, p.pie]) L[k] = this.previo[k].clone().rotateTowards(L[k], 26 * dt);
    this.previo = L;

    // Ojos: parpadeo, sueño y mirada fina
    const n = Math.floor(t / 3.1), tp = n * 3.1 + azar(n + this.semilla * 31) * 2.4, pq = Math.abs(t - tp - 0.09) / 0.09;
    const parpado = lim01(Math.max(m.par, 1 - pq, 0) + miedo * -0.1 - alerta * 0.12 + ale * 0.05);
    const ox = this.ojoX.a(lim(qy - yw, -0.4, 0.4), dt), oy = this.ojoY.a(lim(qp * 0.5, -0.25, 0.25), dt);
    this.listo = true;
    return { huesos: Object.fromEntries(Object.entries(L).map(([k, q]) => [k, q.toArray()])), pelvis: W.pelvis.toArray(), raices: Object.fromEntries(Object.entries(pl).map(([k, p]) => [k, p.toArray()])), parpado, ojo: [ox, oy], lengua: len, lame, respira: (0.5 + 0.5 * respira) * (jad ? 0.011 : 0.007), enBoca: f.pelota };
  }
}

const giroMedio = (a, b, u, o) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -u : u, v = 1 - u; let l = 0; for (let i = 0; i < 4; i++) l += (o[i] = a[i] * v + b[i] * s) ** 2; l = 1 / Math.sqrt(l || 1); for (let i = 0; i < 4; i++) o[i] *= l; return o; };
const listaMedia = (a, b, u, o) => { for (let i = 0; i < b.length; i++) o[i] = a[i] + (b[i] - a[i]) * u; return o; };
/** Pose a mitad de camino entre dos pasos (u: 0..1). La pantalla casi nunca dibuja justo en un paso de la simulación: sin esto, la mascota tiembla. Reutiliza `o`. */
export function mezclarPose(a, b, u, o = { huesos: {}, raices: {}, pelvis: [], ojo: [] }) {
  for (const k in b.huesos) o.huesos[k] = giroMedio(a.huesos[k], b.huesos[k], u, o.huesos[k] ?? []);
  for (const k in b.raices) o.raices[k] = listaMedia(a.raices[k], b.raices[k], u, o.raices[k] ?? []);
  listaMedia(a.pelvis, b.pelvis, u, o.pelvis); listaMedia(a.ojo, b.ojo, u, o.ojo);
  for (const k of ['parpado', 'lengua', 'lame', 'respira']) o[k] = mez(a[k], b[k], u);
  return o;
}

/** Pone una pose ya calculada en el modelo. Sirve en cualquier orden: así el video puede pedir un cuadro suelto. */
export function aplicarPose(perro, pose) {
  const { huesos: h, talla: T } = perro;
  for (const k in pose.huesos) h[k].quaternion.fromArray(pose.huesos[k]);
  h.pelvis.position.fromArray(pose.pelvis);
  for (const k in pose.raices) h[k].position.fromArray(pose.raices[k]);
  for (const [s, i] of perro.parpados) { const g = perro.ficha.ojosGrandes * 0.32; s.rotation.x = mez(-0.6 - g, 0.14, pose.parpado); i.rotation.x = mez(0.5 + g, -0.1, pose.parpado); }
  perro.ojos.forEach((o) => o.rotation.set(pose.ojo[1], pose.ojo[0], 0));
  const L = pose.lengua;
  perro.lengua.position.z = perro.lengua.userData.z0 ??= perro.lengua.position.z;
  perro.lengua.position.z += (-0.03 + 0.055 * L + 0.03 * pose.lame) * T;
  perro.punta.rotation.x = 0.25 + L * 0.95 - pose.lame * 0.8; perro.punta.scale.setScalar(0.35 + 0.65 * L);
  perro.uniformes.uRespira.value = pose.respira * T;
}
