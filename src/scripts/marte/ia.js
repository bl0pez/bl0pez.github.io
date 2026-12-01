// IA de comportamiento con yuka: cada astronauta es un Vehicle con máquina de estados y una rutina según su rol.
// Estados: trabajar (rutina del rol), descansar (de noche, dentro del refugio o del cohete), refugiarse (tormenta)
// y patrullar (la guardia nocturna). Navegan por un grafo A* que rodea las estructuras, con separación entre
// ellos y evasión de obstáculos. Las decisiones salen de una semilla (día + astronauta + ciclo de la hora real),
// así que todos los visitantes ven las mismas rutinas al mismo tiempo.
import {
  EntityManager, Vehicle, GameEntity, StateMachine, State, Path, Vector3 as V, Smoother,
  FollowPathBehavior, OnPathBehavior, SeparationBehavior, ObstacleAvoidanceBehavior,
  Graph, NavNode, NavEdge, AStar, CellSpacePartitioning,
} from 'yuka';
import { SITIOS, BARRIO_GRID, hash, rng } from './mundo.js';

const OXXO_GERENTE = 'luisitomtz228';
const OXXO_CAJEROS = new Set(['chema34566', 'el_menor_17368', 'pinguino.exe.l', 'desconocido_52670', 'uri_80mm', 'matias80884']);
const Z_CALLES = [0, 2, 4, 6].map((k) => BARRIO_GRID.z0 + (k + 0.5) * BARRIO_GRID.paso); // -11.25, 7.75, 26.75, 45.75
const X_AVENIDAS = [0, 2, 4].map((k) => BARRIO_GRID.x0 + (k - 0.5) * BARRIO_GRID.paso); // 51.25, 70.25, 89.25
const MON_TIERS = [
  { r: 7.62, arco: 0.94 * Math.PI, n: 11, nPaneles: 8, pasillo: 6.2, rVer: 6.32 },
  { r: 10.62, arco: 1.04 * Math.PI, n: 16, nPaneles: 11, pasillo: 9.2, rVer: 9.32 },
  { r: 13.72, arco: 1.12 * Math.PI, n: 22, nPaneles: 15, pasillo: 12.3, rVer: 12.42 },
];

// Ángulo al costado de un panel (nunca en el centro donde apunta calcularCamMonumento).
function phiCostadoMon(tier, r, lado) {
  const dPhi = tier.arco / tier.nPaneles;
  const mitad = Math.floor(tier.nPaneles / 2);
  const j = lado < 0 ? Math.floor(r() * Math.max(1, mitad)) : mitad + Math.floor(r() * Math.max(1, tier.nPaneles - mitad));
  const centro = -tier.arco / 2 + (j + 0.5) * dPhi;
  const costado = (r() < 0.5 ? -1 : 1) * 0.42 * dPhi;
  return Math.max(-tier.arco / 2 + 0.04, Math.min(tier.arco / 2 - 0.04, centro + costado));
}

function handleDe(datos) {
  const raw = datos?.usuario ?? datos?.at ?? datos?.handle ?? datos?.nombre ?? '';
  return String(raw).trim().replace(/^[@＠]+/, '').toLowerCase();
}

function casaDe(idx) {
  const col = idx % 5, rIdx = Math.floor(idx / 5) % 8, par = rIdx % 2 === 0;
  const cx = BARRIO_GRID.x0 + col * BARRIO_GRID.paso, cz = BARRIO_GRID.z0 + rIdx * BARRIO_GRID.paso;
  const zCalle = BARRIO_GRID.z0 + ((par ? rIdx : rIdx - 1) + 0.5) * BARRIO_GRID.paso;
  const dir = par ? 1 : -1;
  return { cx, cz, zCalle, puerta: [cx, cz + dir * 3.1] };
}

function monPt(rad, phi) {
  const mon = SITIOS.monumento;
  return [mon.x + rad * Math.sin(phi - mon.giro), mon.z - rad * Math.cos(phi - mon.giro)];
}

function obstaculosD4() {
  const res = [];
  if (SITIOS.oxxo) {
    for (const wx of [43.5, 45.1, 46.7]) { res.push({ x: wx, z: 0.65, r: 0.55 }, { x: wx, z: 7.35, r: 0.55 }); }
    for (const wz of [2.2, 4.0, 5.8]) res.push({ x: 47.45, z: wz, r: 0.55 });
    for (const wz of [4.2, 5.8]) res.push({ x: 42.7, z: wz, r: 0.5 });
  }
  if (SITIOS.monumento) {
    const mon = SITIOS.monumento;
    res.push({ x: mon.x, z: mon.z, r: 2.4 });
    for (const t of MON_TIERS) {
      for (let k = 0; k < t.n; k++) {
        const phi = -t.arco / 2 + (k / (t.n - 1)) * t.arco;
        const [x, z] = monPt(t.r, phi);
        res.push({ x, z, r: 0.55 });
      }
    }
  }
  return res;
}

function pasosSalidaZona(x, z, tarea) {
  const P = [];
  if (SITIOS.oxxo && x > 42.7 && x < 47.5 && z > 0.8 && z < 7.2) {
    P.push({ ir: [43.5, 2.5], tarea }, { ir: [41.5, 2.5], tarea });
  } else if (SITIOS.monumento) {
    const mon = SITIOS.monumento, dx = x - mon.x, dz = z - mon.z, rad = Math.hypot(dx, dz);
    if (rad < 15.2) {
      const ang = Math.atan2(dx, -dz) + mon.giro;
      const phi0 = Math.atan2(Math.sin(ang), Math.cos(ang));
      const lado = phi0 < 0 ? -1 : 1, meta = lado * 0.64 * Math.PI;
      const rWalk = rad < 7.2 ? 6.2 : rad < 10.3 ? 9.2 : 12.3;
      const pasos = Math.max(1, Math.ceil(Math.abs(meta - phi0) / (0.14 * Math.PI)));
      for (let k = 1; k <= pasos; k++) P.push({ ir: monPt(rWalk, phi0 + ((meta - phi0) * k) / pasos), tarea });
      P.push({ ir: monPt(16.2, meta), tarea });
    }
  }
  if (x > 52.5) {
    let zC = Z_CALLES[0], md = Infinity;
    for (const zc of Z_CALLES) { const d = Math.abs(z - zc); if (d < md) { md = d; zC = zc; } }
    if (md > 1.2) P.push({ ir: [x, zC], tarea });
    P.push({ ir: [X_AVENIDAS[0], zC], tarea });
  }
  return P;
}

export const ROLES = {
  comandante: 'Comandante',
  constructor: 'Constructor/a',
  carga: 'Carga y logística',
  tecnico: 'Técnico/a de estaciones',
  explorador: 'Explorador/a',
  guardia: 'Guardia nocturna',
};

const CICLO_MS = 150_000;

// Oficio libre que pidieron en los comentarios -> rutina (los demás oficios solo se muestran en la ficha).
export function oficioDe(t) {
  const s = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/mecanic|mantenimiento/.test(s)) return 'mecanico';
  if (/ingenier/.test(s)) return 'ingeniero';
  if (/agricult|semilla|granjer/.test(s)) return 'agricultor';
  if (/medic|doctor|enfermer/.test(s)) return 'medico';
  return null;
} // cada 2,5 min reales cambia la semilla de la rutina

// ---------- navegación: grafo en rejilla que esquiva estructuras ----------
function crearNav(obstaculos, dia = 1) {
  const g = new Graph(); g.digraph = false;
  const paso = 3, nodos = [], idx = new Map();
  const libre = (x, z, m = 0.9) => obstaculos.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + m);
  const xMax = dia >= 4 ? 51 : 48;
  for (let z = -69; z <= 36; z += paso) for (let x = -48; x <= xMax; x += paso) {
    if (!libre(x, z)) continue;
    const n = new NavNode(nodos.length, new V(x, 0, z)); g.addNode(n); idx.set(`${x},${z}`, n.index); nodos.push(n);
  }
  const cruza = (a, b) => obstaculos.some((o) => {
    const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
    if (L < 1e-6) return false;
    const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / L));
    return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.r + 0.5;
  });
  const conectados = new Set();
  const unir = (i, j) => {
    const a = nodos[i].position, b = nodos[j].position;
    if (i === j || cruza(a, b)) return;
    g.addEdge(new NavEdge(i, j, Math.hypot(b.x - a.x, b.z - a.z)));
    conectados.add(i); conectados.add(j);
  };
  for (const n of nodos) {
    const { x, z } = n.position;
    for (const [ox, oz] of [[paso, 0], [0, paso], [paso, paso], [-paso, paso]]) {
      const j = idx.get(`${x + ox},${z + oz}`);
      if (j !== undefined) unir(n.index, j);
    }
  }
  const addNodo = (x, z) => { const n = new NavNode(nodos.length, new V(x, 0, z)); g.addNode(n); nodos.push(n); return n.index; };
  const cercano = (x, z) => {
    let mejor = -1, d = Infinity;
    for (const n of nodos) { const k = (n.position.x - x) ** 2 + (n.position.z - z) ** 2; if (k < d && conectados.has(n.index)) { d = k; mejor = n.index; } }
    return mejor;
  };
  // Nodos ligeros en calles del barrio y pasillos del monumento (Día 4+)
  if (dia >= 4) {
    const xCols = [51.25, 60.75, 70.25, 79.75, 89.25, 98.75];
    const bGrid = Z_CALLES.map((zc) => xCols.map((xc) => addNodo(xc, zc)));
    for (let r = 0; r < Z_CALLES.length; r++) {
      const baseId = cercano(48, Math.max(-69, Math.min(36, Z_CALLES[r])));
      if (baseId >= 0) unir(baseId, bGrid[r][0]);
      for (let c = 0; c < xCols.length - 1; c++) unir(bGrid[r][c], bGrid[r][c + 1]);
    }
    for (const c of [0, 2, 4]) for (let r = 0; r < Z_CALLES.length - 1; r++) unir(bGrid[r][c], bGrid[r + 1][c]);
    if (SITIOS.monumento) {
      const nBridge = [addNodo(-56, -30), addNodo(...monPt(19, -0.64 * Math.PI)), addNodo(...monPt(15.2, -0.64 * Math.PI))];
      const sBridge = [addNodo(-62, -1), addNodo(...monPt(19, 0.42 * Math.PI)), addNodo(...monPt(19, 0.64 * Math.PI)), addNodo(...monPt(15.2, 0.64 * Math.PI))];
      for (const [br, zB] of [[nBridge, -24], [sBridge, -9]]) {
        const bId = cercano(-48, zB);
        if (bId >= 0) unir(bId, br[0]);
        for (let k = 0; k < br.length - 1; k++) unir(br[k], br[k + 1]);
      }
      const nEnt = nBridge[nBridge.length - 1], sEnt = sBridge[sBridge.length - 1];
      const west = addNodo(...monPt(12.1, Math.PI));
      unir(nEnt, west); unir(sEnt, west);
      const phis = [-0.62, -0.49, -0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36, 0.49, 0.62].map((p) => p * Math.PI);
      for (const t of MON_TIERS) {
        const ring = phis.map((p) => addNodo(...monPt(t.pasillo, p)));
        for (let k = 0; k < ring.length - 1; k++) unir(ring[k], ring[k + 1]);
        unir(nEnt, ring[0]); unir(sEnt, ring[ring.length - 1]);
      }
    }
  }
  // Ruta de (ax, az) a (bx, bz): nodos del A* + destino exacto.
  return function ruta(ax, az, bx, bz, path) {
    path.clear();
    const directo = !cruza({ x: ax, z: az }, { x: bx, z: bz });
    if (!directo) {
      const s = cercano(ax, az), t = cercano(bx, bz);
      if (s >= 0 && t >= 0 && s !== t) {
        const a = new AStar(g, s, t); a.search();
        if (a.found) {
          const ids = a.getPath();
          ids.forEach((id, i) => { if (i === 0 && ids.length > 1) return; const p = g.getNode(id).position; path.add(new V(p.x, 0, p.z)); });
        }
      }
    }
    path.add(new V(bx, 0, bz));
    path.loop = false;
    return path;
  };
}

// ---------- estados ----------
class Trabajar extends State {
  enter(a) { a.pasos = []; a.salir(); }
  execute(a) { a.correrPasos(() => a.planificar()); }
  exit(a) { a.parar(); a.anim.trabajo = 0; a.anim.saludo = 0; }
}
class Patrullar extends State {
  enter(a) { a.mundo.soltarMonumento(a.i); a.pasos = []; a.salir(); }
  execute(a) { a.correrPasos(() => a.planPatrulla()); }
  exit(a) { a.parar(); }
}
class Descansar extends State {
  constructor(prisa) { super(); this.prisa = prisa; }
  enter(a) {
    a.mundo.soltarMonumento(a.i);
    a.cargando = false; a.anim.trabajo = 0; a.anim.saludo = 0;
    a.maxSpeed = this.prisa ? 2.6 : a.vel;
    if (a.dentro) return;
    const d = a.mundo.puerta, t = this.prisa ? 'Corriendo al refugio' : 'Yendo a descansar';
    const salida = a.mundo.dia >= 4 ? pasosSalidaZona(a.position.x, a.position.z, t) : [];
    a.pasos = [...salida, { ir: [d.x + (a.r() - 0.5) * 1.2, d.z + a.r() * 0.6], tarea: t }, { entrar: true }];
  }
  execute(a) { if (!a.dentro) a.correrPasos(() => {}); }
  exit(a) { a.maxSpeed = a.vel; }
}
// Lo eligieron en la página (clic o buscador): si estaba durmiendo sale del refugio a saludar y se queda afuera
// mientras la cámara lo sigue. Al soltarlo vuelve a su rutina (y de noche, a dormir).
class Atender extends State {
  enter(a) {
    a.mundo.soltarMonumento(a.i);
    a.cargando = false; a.anim.trabajo = 0; a.maxSpeed = a.vel;
    if (!a.dentro) { a.parar(); a.pasos = [{ hacer: 2.5, anim: 'saludo', tarea: '¡Te saluda!' }, { hacer: 1e9, tarea: a.tarea || 'En la base' }]; return; }
    const propio = a.salidaPropia, d = propio || a.mundo.puerta;
    a.salir();
    if (propio) {
      a.pasos = [{ hacer: 3, anim: 'saludo', tarea: '¡Te saluda!' }, { hacer: 1e9, tarea: 'Afuera de su casa domo' }];
    } else {
      a.pasos = [{ ir: [d.x + (a.r() - 0.5) * 2, d.z + 2.5 + a.r()], tarea: 'Saliendo del refugio para saludarte' }, { hacer: 3, anim: 'saludo', tarea: '¡Te saluda!' }, { hacer: 1e9, tarea: 'Afuera, en la puerta del refugio' }];
    }
  }
  execute(a) { a.correrPasos(() => {}); }
  exit(a) { a.parar(); a.anim.saludo = 0; a.pasos = []; a.espera = 0; a.tarea = a.dentro ? a.tarea : 'Volviendo a su rutina'; }
}

// ---------- astronauta ----------
class Astronauta extends Vehicle {
  constructor(datos, i, mundo) {
    super();
    this.datos = datos; this.i = i; this.mundo = mundo; this.rol = datos.rol in ROLES ? datos.rol : 'constructor';
    this.vel = this.rol === 'comandante' ? 1.15 : 1.25 + hash(i, 3) * 0.25;
    this.maxSpeed = this.vel; this.maxForce = 8; this.mass = 1; this.boundingRadius = 0.45;
    this.updateOrientation = false; this.smoother = new Smoother(10);
    this.updateNeighborhood = true; this.neighborhoodRadius = 1.8;
    this.path = new Path();
    this.seguir = new FollowPathBehavior(this.path, 1.2); this.seguir.active = false;
    this.enRuta = new OnPathBehavior(this.path, 0.6); this.enRuta.active = false; this.enRuta.weight = 0.6;
    const sep = new SeparationBehavior(); sep.weight = 1.6;
    const evita = new ObstacleAvoidanceBehavior(mundo.obstaculos); evita.weight = 2.5; evita.dBoxMinLength = 1.6;
    this.steering.add(this.seguir); this.steering.add(this.enRuta); this.steering.add(sep); this.steering.add(evita);
    this.fsm = new StateMachine(this);
    this.fsm.add('trabajar', new Trabajar()); this.fsm.add('patrullar', new Patrullar());
    this.fsm.add('descansar', new Descansar(false)); this.fsm.add('refugiarse', new Descansar(true));
    this.fsm.add('atender', new Atender()); this.llamado = false;
    this.r = rng(1);
    this.pasos = []; this.espera = 0; this.destino = null; this.atasco = { t: 0, x: 0, z: 0 };
    this.dentro = false; this.cargando = false; this.yaw = hash(i, 9) * Math.PI * 2; this.mira = null;
    this.salidaPropia = null;
    this.anim = { paso: hash(i, 2), andar: 0, trabajo: 0, saludo: 0 };
    this.umbral = 0.25 + hash(i, 5) * 0.55; // a qué tan de noche se va a dormir (no entran todos juntos)
    this.modo = null; this.tarea = '';
    this.oficio = oficioDe(datos.oficio);
    const h = handleDe(datos);
    this.oxxoRol = h === OXXO_GERENTE ? 'gerente' : OXXO_CAJEROS.has(h) ? 'cajero' : null;
  }

  semilla(ciclo) { this.r = rng((this.mundo.dia * 7919 + this.i * 104729 + ciclo * 31) | 0); }

  modoDeseado() {
    const m = this.mundo;
    if (this.llamado) return 'atender';
    if (m.tormenta) return 'refugiarse';
    if (m.noche > this.umbral) return this.rol === 'guardia' ? 'patrullar' : 'descansar';
    return this.rol === 'guardia' && m.noche > 0.05 ? 'patrullar' : 'trabajar';
  }

  // Ubica al astronauta donde estaría a esta hora (al cargar la página nadie aparece en el mismo punto).
  colocar() {
    const modo = this.modoDeseado();
    if (modo === 'descansar' || modo === 'refugiarse') { this.dentro = true; this.position.copy(this.mundo.dormitorio); }
    else {
      const p = this.puntoInicial();
      this.position.set(p[0], 0, p[1]);
    }
    this.modo = modo; this.fsm.changeTo(modo);
  }

  puntoInicial() {
    const ob = this.mundo.obra, r = this.r;
    if (this.mundo.dia >= 4) {
      if (this.oxxoRol && SITIOS.oxxo) return [43.9 + r() * 0.4, 4.1 + r() * 1.9];
      const pD4 = this.rol === 'constructor' ? 0.5 : 0.35;
      if (r() < pD4) {
        const op = r();
        if (op < 0.55) {
          const xa = X_AVENIDAS[Math.floor(r() * X_AVENIDAS.length)], zc = Z_CALLES[Math.floor(r() * Z_CALLES.length)];
          return [xa + (r() - 0.5) * 1.6, zc + (r() - 0.5) * 1.2];
        }
        if (op < 0.84 && SITIOS.oxxo) return r() < 0.5 ? [40.8 + r() * 1.1, 2.5 + (r() - 0.5) * 0.4] : [44.6 + r() * 1.1, 2.2 + r() * 3.4];
        if (SITIOS.monumento && this.mundo.tomarMonumento(this.i)) {
          const lado = r() < 0.5 ? -1 : 1, t = MON_TIERS[Math.floor(r() * MON_TIERS.length)];
          return monPt(t.rVer, phiCostadoMon(t, r, lado));
        }
      }
    }
    const cerca = (s, rad) => {
      if (s === SITIOS.barrio) {
        const xa = X_AVENIDAS[Math.floor(r() * X_AVENIDAS.length)], zc = Z_CALLES[Math.floor(r() * Z_CALLES.length)];
        return [xa + (r() - 0.5) * 1.4, zc + (r() - 0.5) * 1.2];
      }
      const a = r() * Math.PI * 2; return [s.x + Math.cos(a) * rad, s.z + Math.sin(a) * rad];
    };
    switch (this.rol) {
      case 'constructor': return cerca(ob, ob.r + 1);
      case 'carga': return r() < 0.5 ? cerca(SITIOS.pila, 2.2) : cerca(ob, ob.r + 1.2);
      case 'explorador': return cerca({ x: 0, z: 0 }, 24 + r() * 10);
      case 'comandante': return [3 + r() * 2, 6 + r() * 2];
      default: return cerca({ x: 0, z: -2 }, 8 + r() * 14);
    }
  }

  salir() {
    if (!this.dentro) return;
    this.dentro = false;
    const d = this.salidaPropia || this.mundo.puerta, esRefugio = !this.salidaPropia;
    this.salidaPropia = null;
    this.position.set(d.x + (this.r() - 0.5) * (esRefugio ? 1.5 : 0.4), 0, d.z + (esRefugio ? 0.4 + this.r() : 0));
  }

  // ---- utilidades de movimiento ----
  ir(x, z) {
    const s = this.mundo.empujarFuera(x, z);
    this.mundo.ruta(this.position.x, this.position.z, s[0], s[1], this.path);
    this.seguir.active = true; this.enRuta.active = true; this.destino = s;
    this.atasco = { t: 0, x: this.position.x, z: this.position.z };
  }
  parar() { this.seguir.active = false; this.enRuta.active = false; this.destino = null; this.velocity.set(0, 0, 0); }

  correrPasos(planificar) {
    const dt = this.mundo.dt;
    if (this.destino) {
      const [x, z] = this.destino;
      if (Math.hypot(this.position.x - x, this.position.z - z) < 0.55 && this.path.finished()) { this.parar(); this.pasos.shift(); }
      else {
        this.atasco.t += dt;
        if (this.atasco.t > 6) { // atascado: si no avanzó, salta este paso
          if (Math.hypot(this.position.x - this.atasco.x, this.position.z - this.atasco.z) < 0.6) { this.parar(); this.pasos.shift(); }
          this.atasco = { t: 0, x: this.position.x, z: this.position.z };
        }
      }
      return;
    }
    if (this.espera > 0) { this.espera -= dt; if (this.espera <= 0) { this.anim.trabajo = 0; this.anim.saludo = 0; this.pasos.shift(); } return; }
    if (!this.pasos.length) { planificar(); if (!this.pasos.length) return; }
    const p = this.pasos[0];
    if (p.ir) { this.tarea = p.tarea ?? this.tarea; this.mira = null; this.ir(p.ir[0], p.ir[1]); }
    else if (p.hacer) { this.espera = p.hacer; this.mira = p.mira ?? null; this.anim.trabajo = p.anim === 'trabajo' ? 1 : 0; this.anim.saludo = p.anim === 'saludo' ? 1 : 0; this.tarea = p.tarea ?? this.tarea; }
    else if ('cargar' in p) { this.cargando = p.cargar; this.pasos.shift(); }
    else if (p.entrar) {
      this.dentro = true;
      if (p.pos) { this.position.set(p.pos[0], 0, p.pos[1]); this.salidaPropia = p.salida ? { x: p.salida[0], z: p.salida[1] } : null; }
      else { this.position.copy(this.mundo.dormitorio); this.salidaPropia = null; }
      this.parar(); this.pasos.shift(); this.tarea = p.tarea ?? 'Descansando';
    }
    else if (p.salir) { this.salir(); this.pasos.shift(); }
    else this.pasos.shift();
  }

  // ---- rutinas por rol ----
  planificar() {
    const m = this.mundo, r = this.r, ob = m.obra;
    m.soltarMonumento(this.i);
    const anillo = (s, extra = 1) => {
      if (s === SITIOS.barrio) {
        const c = casaDe(Math.floor(r() * 40));
        return { p: c.puerta, mira: [c.cx, c.cz] };
      }
      const a = r() * Math.PI * 2; const d = s.r + extra;
      return { p: [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d], mira: [s.x, s.z] };
    };
    const P = [];
    const salirSiAislado = (t, dejarBarrio = false) => {
      const px = this.position.x, pz = this.position.z;
      if (dejarBarrio && px > 52.5) return;
      for (const s of pasosSalidaZona(px, pz, t)) P.push(s);
    };
    const planBarrio = () => {
      const t = 'Caminando por el Barrio Domo';
      salirSiAislado(t, true);
      const px = this.position.x, pz = this.position.z;
      const op = r();
      if (op < 0.45) {
        const casa = casaDe(this.i), tc = 'Volviendo a su casa domo';
        if (px < 52.5) P.push({ ir: [X_AVENIDAS[0], casa.zCalle], tarea: tc });
        else {
          let zNear = Z_CALLES[0], md = Infinity;
          for (const zc of Z_CALLES) { const d = Math.abs(pz - zc); if (d < md) { md = d; zNear = zc; } }
          if (Math.abs(zNear - casa.zCalle) > 1) {
            let xNear = X_AVENIDAS[0], mx = Infinity;
            for (const xa of X_AVENIDAS) { const d = Math.abs(px - xa); if (d < mx) { mx = d; xNear = xa; } }
            P.push({ ir: [xNear, zNear], tarea: tc }, { ir: [xNear, casa.zCalle], tarea: tc });
          }
        }
        P.push(
          { ir: [casa.cx, casa.zCalle], tarea: tc },
          { ir: casa.puerta, tarea: tc },
          { hacer: 1.5, mira: [casa.cx, casa.cz], tarea: tc },
          { entrar: true, pos: [casa.cx, casa.cz], salida: casa.puerta, tarea: 'En su casa domo' },
          { hacer: 7 + r() * 7, tarea: 'En su casa domo' },
          { salir: true },
          { ir: [casa.cx, casa.zCalle], tarea: 'Saliendo de su casa domo' }
        );
      } else if (op < 0.78) {
        const xa1 = X_AVENIDAS[Math.floor(r() * X_AVENIDAS.length)];
        const xa2 = X_AVENIDAS[Math.floor(r() * X_AVENIDAS.length)];
        const zc1 = Z_CALLES[Math.floor(r() * Z_CALLES.length)];
        const zc2 = Z_CALLES[Math.floor(r() * Z_CALLES.length)];
        if (px < 52.5) P.push({ ir: [X_AVENIDAS[0], zc1], tarea: t });
        P.push({ ir: [xa1, zc1], tarea: t }, { ir: [xa2, zc1], tarea: t }, { ir: [xa2, zc2], tarea: 'Recorriendo el Barrio Domo' },
          { hacer: 4 + r() * 5, mira: [xa2 + 4, zc2], tarea: 'Paseando por el Barrio Domo' });
      } else {
        const xa = X_AVENIDAS[Math.floor(r() * X_AVENIDAS.length)], zc = Z_CALLES[Math.floor(r() * Z_CALLES.length)];
        const a = r() * Math.PI * 2;
        if (px < 52.5) P.push({ ir: [X_AVENIDAS[0], zc], tarea: t });
        P.push({ ir: [xa + Math.cos(a) * 0.85, zc + Math.sin(a) * 0.85], tarea: t },
          { hacer: 7 + r() * 6, anim: 'saludo', mira: [xa, zc], tarea: 'Charlando en una esquina del Barrio Domo' });
      }
      this.pasos = P;
    };
    const planOxxo = () => {
      const tc = 'Comprando oxígeno en el Oxxo';
      salirSiAislado(tc, false);
      if (r() < 0.45) {
        const fila = Math.floor(r() * 3);
        P.push({ ir: [41.6 - fila * 0.95, 2.5 + (r() - 0.5) * 0.25], tarea: 'Haciendo fila en el Oxxo' },
          { hacer: 3 + r() * 4, mira: [42.7, 2.5], tarea: 'Haciendo fila en el Oxxo' });
      }
      const ix = 44.6 + r() * 1.1, iz = 2.1 + r() * 3.6;
      P.push(
        { ir: [41.8, 2.5], tarea: tc },
        { ir: [43.5, 2.5], tarea: tc },
        { ir: [ix, iz], tarea: tc },
        { hacer: 5 + r() * 6, anim: 'saludo', mira: [43.1, 4.5], tarea: tc },
        { ir: [43.5, 2.5], tarea: 'Saliendo del Oxxo con oxígeno' },
        { ir: [41.4, 2.5], tarea: 'Saliendo del Oxxo con oxígeno' },
        { ir: [39.5, 2.5 + (r() - 0.5) * 3], tarea: 'Volviendo del Oxxo' }
      );
      this.pasos = P;
    };
    const planMonumento = () => {
      if (!m.tomarMonumento(this.i)) return false;
      const tm = 'Buscando su nombre en el monumento', mon = SITIOS.monumento;
      salirSiAislado(tm, false);
      const lado = r() < 0.5 ? -1 : 1, phiEnt = lado * 0.64 * Math.PI;
      const rutaSubida = lado < 0
        ? [[-48, -24], [-56, -30], monPt(19, phiEnt), monPt(15.2, phiEnt)]
        : [[-48, -9], [-62, -1], monPt(19, 0.42 * Math.PI), monPt(19, phiEnt), monPt(15.2, phiEnt)];
      for (let k = 0; k < rutaSubida.length; k++) {
        P.push({ ir: rutaSubida[k], tarea: k === rutaSubida.length - 1 ? 'Entrando al monumento' : 'Subiendo al monumento' });
      }
      if (r() < 0.72) {
        const tier = MON_TIERS[Math.floor(r() * MON_TIERS.length)];
        const phiT = phiCostadoMon(tier, r, lado);
        const phi0 = lado * 0.62 * Math.PI;
        const nPasos = Math.max(1, Math.ceil(Math.abs(phiT - phi0) / (0.14 * Math.PI)));
        P.push({ ir: monPt(tier.pasillo, phi0), tarea: tm });
        for (let k = 1; k <= nPasos; k++) P.push({ ir: monPt(tier.pasillo, phi0 + ((phiT - phi0) * k) / nPasos), tarea: tm });
        P.push({ ir: monPt(tier.rVer, phiT), tarea: tm });
        P.push({ hacer: 7 + r() * 6, mira: monPt(tier.r, phiT), tarea: tm });
        for (let k = nPasos - 1; k >= 0; k--) P.push({ ir: monPt(tier.pasillo, phi0 + ((phiT - phi0) * k) / nPasos), tarea: 'Bajando del monumento' });
      } else {
        const phiOb = lado * (0.76 + r() * 0.2) * Math.PI;
        P.push(
          { ir: monPt(4.9, phiOb), tarea: 'Contemplando el obelisco del monumento' },
          { hacer: 7 + r() * 5, mira: [mon.x, mon.z], tarea: 'Contemplando el obelisco del monumento' }
        );
      }
      for (let k = rutaSubida.length - 1; k >= 0; k--) {
        P.push({ ir: rutaSubida[k], tarea: k === 0 ? 'Volviendo a la base' : 'Bajando del monumento' });
      }
      this.pasos = P;
      return true;
    };
    const planTrabajoOxxo = () => {
      const px = this.position.x, pz = this.position.z;
      const dentroOxxo = px > 42.8 && px < 47.2 && pz > 1 && pz < 7;
      if (!dentroOxxo) {
        salirSiAislado('Yendo a trabajar al Oxxo', false);
        P.push({ ir: [41.8, 2.5], tarea: 'Yendo a trabajar al Oxxo' }, { ir: [43.5, 2.5], tarea: 'Entrando al Oxxo' });
      }
      const op = r();
      if (this.oxxoRol === 'gerente') {
        if (op < 0.45) {
          const wz = 4.2 + r() * 1.6;
          P.push({ ir: [43.95, wz], tarea: 'Atendiendo el Oxxo de Marte' }, { hacer: 10 + r() * 8, anim: 'trabajo', mira: [42.5, wz], tarea: 'Atendiendo el Oxxo de Marte' });
        } else if (op < 0.8) {
          const wz = 2.2 + r() * 3.4;
          P.push({ ir: [45.5, wz], tarea: 'Revisando el inventario del Oxxo' }, { hacer: 8 + r() * 6, anim: 'trabajo', mira: [46.6, wz], tarea: 'Revisando el inventario del Oxxo' });
        } else {
          P.push({ ir: [43.5, 2.6], tarea: 'Supervisando el Oxxo de Marte' }, { hacer: 6 + r() * 5, anim: 'saludo', mira: [41.5, 2.5], tarea: 'Supervisando el Oxxo de Marte' });
        }
      } else {
        if (op < 0.72) {
          const wz = 4.1 + r() * 1.8;
          P.push({ ir: [43.9 + r() * 0.4, wz], tarea: 'Atendiendo la caja del Oxxo' }, { hacer: 10 + r() * 8, anim: 'trabajo', mira: [42.5, wz], tarea: 'Atendiendo la caja del Oxxo' });
        } else {
          const wz = 2.2 + r() * 3.4;
          P.push({ ir: [45.4 + r() * 0.5, wz], tarea: 'Reponiendo botellas de O₂ en el Oxxo' }, { hacer: 7 + r() * 5, anim: 'trabajo', mira: [46.6, wz], tarea: 'Reponiendo botellas de O₂ en el Oxxo' });
        }
      }
      this.pasos = P;
    };

    // Día 4+: gerente y cajeros trabajan en el Oxxo
    if (m.dia >= 4 && this.oxxoRol && SITIOS.oxxo) {
      if (r() < 0.88) { planTrabajoOxxo(); return; }
      if (r() < 0.72) { planBarrio(); return; }
      if (SITIOS.monumento && planMonumento()) return;
      planTrabajoOxxo(); return;
    }

    // el oficio manda (si tiene uno), pero de vez en cuando hace lo de su rol o visita el Día 4
    if (this.oficio && r() < (m.dia >= 4 ? 0.65 : 0.8)) {
      if (m.dia >= 4) salirSiAislado(this.tarea || 'Volviendo a la base', false);
      const nave = () => m.naves[Math.floor(r() * m.naves.length)];
      switch (this.oficio) {
        case 'mecanico': {
          const s = r() < 0.5 ? SITIOS.rover : nave(), k = anillo(s, 0.9);
          P.push({ ir: k.p, tarea: s === SITIOS.rover ? 'Arreglando el rover' : 'Ajustando los motores del cohete' }, { hacer: 9 + r() * 8, anim: 'trabajo', mira: k.mira });
          break;
        }
        case 'ingeniero': {
          const o = anillo(ob, 1.6), k = anillo(SITIOS.pila, 1.2);
          P.push({ ir: o.p, tarea: `Calibrando ${m.obraNombre}` }, { hacer: 8 + r() * 6, anim: 'trabajo', mira: o.mira },
            { ir: k.p, tarea: 'Revisando los planos junto a las piezas' }, { hacer: 4, mira: k.mira });
          break;
        }
        case 'agricultor': {
          const h = m.huerto, x = h.x + (r() - 0.5) * 3, z = h.z + (r() - 0.5) * 2;
          P.push({ ir: [x, z], tarea: 'Sembrando en el huerto del refugio' }, { hacer: 10 + r() * 8, anim: 'trabajo', mira: [x, z - 1] });
          break;
        }
        case 'medico': {
          if (r() < 0.5) { const k = anillo(nave(), 1.4); P.push({ ir: k.p, tarea: 'Revisando a los que bajan del cohete' }, { hacer: 7 + r() * 5, anim: 'saludo', mira: k.mira }); }
          else { const d = m.puerta; P.push({ ir: [d.x + (r() - 0.5) * 2, d.z + 0.8], tarea: 'Atendiendo en la enfermería del refugio' }, { hacer: 9 + r() * 6, anim: 'trabajo', mira: [d.x, d.z - 3] }); }
          break;
        }
      }
      if (P.length) { this.pasos = P; return; }
    }

    // Día 4+: probabilidad de ir al barrio (casa domo / paseo / esquina), Oxxo o monumento
    if (m.dia >= 4) {
      const d4 = r();
      if (this.rol === 'constructor') {
        if (d4 < 0.45) { planBarrio(); return; }
        if (d4 < 0.55 && SITIOS.oxxo) { planOxxo(); return; }
        if (d4 < 0.59 && SITIOS.monumento && planMonumento()) return;
      } else if (this.rol === 'explorador') {
        if (d4 < 0.14) { planBarrio(); return; }
        if (d4 < 0.24 && SITIOS.oxxo) { planOxxo(); return; }
        if (d4 < 0.34 && SITIOS.monumento && planMonumento()) return;
      } else if (this.rol === 'comandante') {
        if (d4 < 0.15) { planBarrio(); return; }
        if (d4 < 0.25 && SITIOS.oxxo) { planOxxo(); return; }
        if (d4 < 0.33 && SITIOS.monumento && planMonumento()) return;
      } else {
        if (d4 < 0.16) { planBarrio(); return; }
        if (d4 < 0.28 && SITIOS.oxxo) { planOxxo(); return; }
        if (d4 < 0.33 && SITIOS.monumento && planMonumento()) return;
      }
      salirSiAislado(this.tarea || 'Volviendo a la base', false);
    }
    switch (this.rol) {
      case 'constructor': {
        const o = anillo(ob, 0.9);
        P.push({ ir: o.p, tarea: `Armando ${m.obraNombre}` }, { hacer: 8 + r() * 10, anim: 'trabajo', mira: o.mira });
        if (r() < 0.3) { const k = anillo(SITIOS.pila, 0.9); P.push({ ir: k.p, tarea: 'Buscando pernos' }, { hacer: 3, mira: k.mira }); }
        break;
      }
      case 'carga': {
        const k = anillo(SITIOS.pila, 0.9), o = anillo(ob, 1);
        P.push({ ir: k.p, tarea: 'Bajando piezas del cohete' }, { hacer: 2.5, anim: 'trabajo', mira: k.mira }, { cargar: true },
          { ir: o.p, tarea: `Llevando una pieza ${m.obraNombre.startsWith('el ') ? 'al ' + m.obraNombre.slice(3) : 'a ' + m.obraNombre}` }, { hacer: 2, mira: o.mira }, { cargar: false });
        break;
      }
      case 'tecnico': {
        const s = m.revisables[Math.floor(r() * m.revisables.length)], k = anillo(s, 0.9);
        P.push({ ir: k.p, tarea: `Revisando ${s.nombre}` }, { hacer: 7 + r() * 6, anim: 'trabajo', mira: k.mira });
        break;
      }
      case 'explorador': {
        const a = r() * Math.PI * 2, d = 26 + r() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.85 - 4;
        P.push({ ir: [x, z], tarea: 'Explorando el llano' }, { hacer: 5 + r() * 4, mira: [x * 2, z * 2] });
        if (r() < 0.35) { const k = anillo(SITIOS.rover, 0.8); P.push({ ir: k.p, tarea: 'Revisando el rover' }, { hacer: 6, anim: 'trabajo', mira: k.mira }); }
        break;
      }
      case 'comandante': {
        const op = r();
        if (op < 0.4) { const o = anillo(ob, 2.6); P.push({ ir: o.p, tarea: `Supervisando ${m.obraNombre}` }, { hacer: 6 + r() * 5, mira: o.mira }); }
        else if (op < 0.7) { const k = anillo(SITIOS.cohete, 2); P.push({ ir: k.p, tarea: 'Revisando el cohete' }, { hacer: 6, anim: 'trabajo', mira: k.mira }); }
        else { const x = 2 + r() * 3, z = 8 + r() * 3; P.push({ ir: [x, z], tarea: 'Saludando a la Tierra' }, { hacer: 4, anim: 'saludo', mira: [x, z + 10] }); }
        break;
      }
      default: return this.planPatrulla();
    }
    this.pasos = P;
  }

  planPatrulla() {
    const r = this.r, a0 = r() * Math.PI * 2;
    const t = this.mundo.noche > 0.05 ? 'Haciendo la guardia nocturna' : 'Recorriendo el perímetro';
    const P = this.mundo.dia >= 4 ? pasosSalidaZona(this.position.x, this.position.z, t) : [];
    for (let k = 0; k < 4; k++) {
      const a = a0 + k * Math.PI / 2, d = 17 + r() * 5;
      P.push({ ir: [Math.cos(a) * d, Math.sin(a) * d * 0.8 - 3], tarea: t }, { hacer: 3 + r() * 2, mira: [Math.cos(a) * 60, Math.sin(a) * 60] });
    }
    this.pasos = P;
  }

  update(delta) {
    const modo = this.modoDeseado();
    if (modo !== this.modo) { this.modo = modo; this.fsm.changeTo(modo); }
    this.fsm.update();
    if (this.dentro) { this.velocity.set(0, 0, 0); return this; }
    super.update(delta);
    // Rumbo suave: hacia donde camina o hacia lo que mira.
    const v = this.getSpeed();
    let objetivo = null;
    if (v > 0.15) objetivo = Math.atan2(this.velocity.x, this.velocity.z);
    else if (this.mira) objetivo = Math.atan2(this.mira[0] - this.position.x, this.mira[1] - this.position.z);
    if (objetivo !== null) {
      let d = objetivo - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, delta * 6);
    }
    this.anim.andar += ((v > 0.2 ? 1 : 0) - this.anim.andar) * Math.min(1, delta * 8);
    this.anim.paso += delta * v * 0.75;
    return this;
  }
}

// ---------- mundo de la IA ----------
export function crearIA(lista, { dia, estacion, completadas = [], cohetes = 1, porCuadro = 160, maxMonumento = 6 }) {
  const em = new EntityManager();
  em.spatialIndex = new CellSpacePartitioning(260, 20, 200, 26, 1, 20);

  const extras = ['cohete2', 'cohete3'].slice(0, Math.max(0, Math.min(2, cohetes - 1)));
  const ids = ['cohete', 'rover', 'refugio', 'pila', ...completadas.filter((c) => c !== 'refugio'), estacion.id, ...extras].filter((v, i, a) => a.indexOf(v) === i);
  const sinCirculo = new Set(['barrio', 'oxxo', 'monumento']);
  const crearObs = (x, z, r) => { const o = new GameEntity(); o.position.set(x, 0, z); o.boundingRadius = r; return Object.assign(o, { x, z, r }); };
  const obstaculos = ids.filter((id) => SITIOS[id] && !sinCirculo.has(id)).map((id) => crearObs(SITIOS[id].x, SITIOS[id].z, SITIOS[id].r));
  if (dia >= 4) for (const d of obstaculosD4()) obstaculos.push(crearObs(d.x, d.z, d.r));
  const NOMBRES = { cohete: 'el cohete', rover: 'el rover', refugio: 'el refugio', energia: 'los paneles solares', oxigeno: 'la estación de oxígeno', agua: 'la perforadora de agua', invernadero: 'el invernadero', comunicaciones: 'la antena', habitat: 'el hábitat', barrio: 'el Barrio Domo', pila: 'las piezas', cohete2: 'el cohete del parche', cohete3: 'el tercer cohete' };
  const revisables = ids.filter((id) => id !== 'pila' && !sinCirculo.has(id) && SITIOS[id] && NOMBRES[id]).map((id) => ({ ...SITIOS[id], nombre: NOMBRES[id] }));
  const refugioListo = completadas.includes('refugio') || (estacion.id === 'refugio' && estacion.piezas >= estacion.meta);
  const casa = refugioListo ? SITIOS.refugio : SITIOS.cohete;

  const enMonumento = new Set();
  const mundo = {
    dia, dt: 0, noche: 0, tormenta: false, obstaculos, revisables,
    tomarMonumento(id) {
      if (enMonumento.has(id)) return true;
      if (enMonumento.size >= maxMonumento) return false;
      enMonumento.add(id);
      return true;
    },
    soltarMonumento(id) { enMonumento.delete(id); },
    naves: [SITIOS.cohete, ...extras.map((id) => SITIOS[id])],
    huerto: { x: casa.x + casa.r + 3, z: casa.z + 2 },
    obra: SITIOS[estacion.id], obraNombre: NOMBRES[estacion.id] || `el ${(estacion.nombre || 'refugio').toLowerCase()}`,
    puerta: refugioListo ? { x: casa.x, z: casa.z + casa.r + 0.8 } : { x: casa.x, z: casa.z + 6.2 },
    dormitorio: new V(casa.x, 0, casa.z), dondeDuermen: refugioListo ? 'el refugio' : 'el cohete',
    ruta: crearNav(obstaculos, dia),
    empujarFuera(x, z) {
      for (const o of obstaculos) {
        const d = Math.hypot(x - o.x, z - o.z);
        if (d < o.r + 0.6) { const k = (o.r + 0.7) / Math.max(d, 0.01); x = o.x + (x - o.x) * k; z = o.z + (z - o.z) * k; }
      }
      return [x, z];
    },
  };

  const ciclo = Math.floor(Date.now() / CICLO_MS);
  const agentes = lista.map((d, i) => { const a = new Astronauta(d, i, mundo); a.semilla(ciclo); em.add(a); return a; });

  let ultimoCiclo = ciclo, iniciado = false, cuadro = 0;
  const acum = new Float32Array(agentes.length), POR_CUADRO = porCuadro;
  // Con cientos de astronautas yuka no alcanza a moverlos a todos en cada cuadro (1.256 = 50 ms). Los cercanos a la
  // cámara (y el elegido) se actualizan siempre; el resto por turnos, con el tiempo acumulado (no se nota de lejos).
  function actualizar(dt, noche, tormenta, cam) {
    mundo.noche = noche; mundo.tormenta = tormenta;
    if (!iniciado) { agentes.forEach((a) => a.colocar()); iniciado = true; }
    const c = Math.floor(Date.now() / CICLO_MS);
    if (c !== ultimoCiclo) { ultimoCiclo = c; agentes.forEach((a) => a.semilla(c)); }
    const P = Math.ceil(agentes.length / POR_CUADRO);
    if (P <= 1 || !cam) { mundo.dt = dt; em.update(dt); return; }
    cuadro++;
    for (let k = 0; k < agentes.length; k++) {
      const a = agentes[k]; acum[k] += dt;
      const cerca = a.llamado || (!a.dentro && (a.position.x - cam.x) ** 2 + (a.position.z - cam.z) ** 2 < 225); // 15 m
      if (cerca || (k + cuadro) % P === 0) { const d = Math.min(acum[k], 0.4); mundo.dt = d; em.updateEntity(a, d); acum[k] = 0; }
    }
  }
  return { agentes, actualizar, mundo };
}
