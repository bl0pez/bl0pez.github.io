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
import { SITIOS, hash, rng } from './mundo.js';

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
function crearNav(obstaculos) {
  const g = new Graph(); g.digraph = false;
  const paso = 3, nodos = [], idx = new Map();
  const libre = (x, z, m = 0.9) => obstaculos.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + m);
  for (let z = -69; z <= 36; z += paso) for (let x = -48; x <= 48; x += paso) {
    if (!libre(x, z)) continue;
    const n = new NavNode(nodos.length, new V(x, 0, z)); g.addNode(n); idx.set(`${x},${z}`, n.index); nodos.push(n);
  }
  const cruza = (a, b) => obstaculos.some((o) => {
    const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / L));
    return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.r + 0.5;
  });
  const conectados = new Set();
  for (const n of nodos) {
    const { x, z } = n.position;
    for (const [ox, oz] of [[paso, 0], [0, paso], [paso, paso], [-paso, paso]]) {
      const j = idx.get(`${x + ox},${z + oz}`);
      if (j === undefined) continue;
      const m = nodos[j];
      if (!cruza(n.position, m.position)) { g.addEdge(new NavEdge(n.index, j, Math.hypot(ox, oz))); conectados.add(n.index); conectados.add(j); }
    }
  }
  const cercano = (x, z) => {
    let mejor = -1, d = Infinity;
    for (const n of nodos) { const k = (n.position.x - x) ** 2 + (n.position.z - z) ** 2; if (k < d && conectados.has(n.index)) { d = k; mejor = n.index; } }
    return mejor;
  };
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
  enter(a) { a.pasos = []; a.salir(); }
  execute(a) { a.correrPasos(() => a.planPatrulla()); }
  exit(a) { a.parar(); }
}
class Descansar extends State {
  constructor(prisa) { super(); this.prisa = prisa; }
  enter(a) {
    a.cargando = false; a.anim.trabajo = 0; a.anim.saludo = 0;
    a.maxSpeed = this.prisa ? 2.6 : a.vel;
    if (a.dentro) return;
    const d = a.mundo.puerta;
    a.pasos = [{ ir: [d.x + (a.r() - 0.5) * 1.2, d.z + a.r() * 0.6] }, { entrar: true }];
  }
  execute(a) { if (!a.dentro) a.correrPasos(() => {}); }
  exit(a) { a.maxSpeed = a.vel; }
}
// Lo eligieron en la página (clic o buscador): si estaba durmiendo sale del refugio a saludar y se queda afuera
// mientras la cámara lo sigue. Al soltarlo vuelve a su rutina (y de noche, a dormir).
class Atender extends State {
  enter(a) {
    a.cargando = false; a.anim.trabajo = 0; a.maxSpeed = a.vel;
    if (!a.dentro) { a.parar(); a.pasos = [{ hacer: 2.5, anim: 'saludo', tarea: '¡Te saluda!' }, { hacer: 1e9, tarea: a.tarea || 'En la base' }]; return; }
    a.salir();
    const d = a.mundo.puerta;
    a.pasos = [{ ir: [d.x + (a.r() - 0.5) * 2, d.z + 2.5 + a.r()], tarea: 'Saliendo del refugio para saludarte' }, { hacer: 3, anim: 'saludo', tarea: '¡Te saluda!' }, { hacer: 1e9, tarea: 'Afuera, en la puerta del refugio' }];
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
    this.anim = { paso: hash(i, 2), andar: 0, trabajo: 0, saludo: 0 };
    this.umbral = 0.25 + hash(i, 5) * 0.55; // a qué tan de noche se va a dormir (no entran todos juntos)
    this.modo = null; this.tarea = '';
    this.oficio = oficioDe(datos.oficio);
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
    const cerca = (s, rad) => { const a = r() * Math.PI * 2; return [s.x + Math.cos(a) * rad, s.z + Math.sin(a) * rad]; };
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
    const d = this.mundo.puerta; this.position.set(d.x + (this.r() - 0.5) * 1.5, 0, d.z + 0.4 + this.r());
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
    else if (p.entrar) { this.dentro = true; this.position.copy(this.mundo.dormitorio); this.parar(); this.pasos.shift(); this.tarea = 'Descansando'; }
    else this.pasos.shift();
  }

  // ---- rutinas por rol ----
  planificar() {
    const m = this.mundo, r = this.r, ob = m.obra;
    const anillo = (s, extra = 1) => { const a = r() * Math.PI * 2; const d = s.r + extra; return { p: [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d], mira: [s.x, s.z] }; };
    const P = [];
    // el oficio manda (si tiene uno), pero de vez en cuando hace lo de su rol
    if (this.oficio && r() < 0.8) {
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
    const r = this.r, a0 = r() * Math.PI * 2, P = [];
    for (let k = 0; k < 4; k++) {
      const a = a0 + k * Math.PI / 2, d = 17 + r() * 5;
      P.push({ ir: [Math.cos(a) * d, Math.sin(a) * d * 0.8 - 3], tarea: this.mundo.noche > 0.05 ? 'Haciendo la guardia nocturna' : 'Recorriendo el perímetro' }, { hacer: 3 + r() * 2, mira: [Math.cos(a) * 60, Math.sin(a) * 60] });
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
export function crearIA(lista, { dia, estacion, completadas = [], cohetes = 1, porCuadro = 160 }) {
  const em = new EntityManager();
  em.spatialIndex = new CellSpacePartitioning(160, 20, 160, 20, 1, 20);

  const extras = ['cohete2', 'cohete3'].slice(0, Math.max(0, Math.min(2, cohetes - 1)));
  const ids = ['cohete', 'rover', 'refugio', 'pila', ...completadas.filter((c) => c !== 'refugio'), estacion.id, ...extras].filter((v, i, a) => a.indexOf(v) === i);
  const obstaculos = ids.map((id) => {
    const s = SITIOS[id], o = new GameEntity(); o.position.set(s.x, 0, s.z); o.boundingRadius = s.r; return Object.assign(o, { x: s.x, z: s.z, r: s.r });
  });
  const NOMBRES = { cohete: 'el cohete', rover: 'el rover', refugio: 'el refugio', energia: 'los paneles solares', oxigeno: 'la estación de oxígeno', agua: 'la perforadora de agua', invernadero: 'el invernadero', comunicaciones: 'la antena', pila: 'las piezas', cohete2: 'el cohete del parche', cohete3: 'el tercer cohete' };
  const revisables = ids.filter((id) => id !== 'pila').map((id) => ({ ...SITIOS[id], nombre: NOMBRES[id] }));
  const refugioListo = completadas.includes('refugio') || (estacion.id === 'refugio' && estacion.piezas >= estacion.meta);
  const casa = refugioListo ? SITIOS.refugio : SITIOS.cohete;

  const mundo = {
    dia, dt: 0, noche: 0, tormenta: false, obstaculos, revisables,
    naves: [SITIOS.cohete, ...extras.map((id) => SITIOS[id])],
    huerto: { x: casa.x + casa.r + 3, z: casa.z + 2 },
    obra: SITIOS[estacion.id], obraNombre: NOMBRES[estacion.id] || `el ${(estacion.nombre || 'refugio').toLowerCase()}`,
    puerta: refugioListo ? { x: casa.x, z: casa.z + casa.r + 0.8 } : { x: casa.x, z: casa.z + 6.2 },
    dormitorio: new V(casa.x, 0, casa.z), dondeDuermen: refugioListo ? 'el refugio' : 'el cohete',
    ruta: crearNav(obstaculos),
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
