// El gentío: los habitantes que todavía no tienen ＠ conocido («por identificar», #0253…).
// Son cientos, así que nada de yuka ni física: arreglos planos, una máquina de estados de pocos casos por
// astronauta y una rejilla (counting sort) para separarse de los vecinos. Las estructuras son círculos:
// se empujan hacia afuera y se rodean por la tangente. Todo sale de una semilla (día + número), así que
// todos los visitantes ven más o menos lo mismo.
import { SITIOS, BARRIO_GRID, hash, rng } from './mundo.js';

// actividades del día y su peso (la obra de hoy se lleva la mayor parte)
const PESOS = [['obra', 34], ['carga', 20], ['charla', 22], ['refugio', 8], ['pasear', 8], ['cohete', 8]];
const PESOS_D4 = [['obra', 28], ['carga', 17], ['charla', 19], ['barrio', 14], ['refugio', 7], ['pasear', 7], ['cohete', 8]];

const SEP = 0.85; // m: distancia mínima entre astronautas
const CEL = 1.2, X0 = -90, Z0 = -100, NX = 150, NZ = 130; // rejilla para vecinos

export function crearGentio(n, { dia, estacion, completadas = [], cohetes = 1, numero0 = 1 }) {
  const obra = SITIOS[estacion.id] || SITIOS.refugio;
  const obraNombre = { oxigeno: 'la estación de oxígeno', energia: 'los paneles solares', agua: 'la perforadora de agua', invernadero: 'el invernadero', comunicaciones: 'la antena', refugio: 'el refugio' }[estacion.id] || 'la obra';
  const naves = [SITIOS.cohete, ...['cohete2', 'cohete3'].slice(0, Math.max(0, Math.min(2, cohetes - 1))).map((id) => SITIOS[id])];
  const nuevas = naves.length > 1 ? naves.slice(1) : naves; // de donde bajan los de hoy
  const refugio = SITIOS.refugio;
  const ids = ['cohete', 'rover', 'refugio', 'pila', estacion.id, ...completadas, ...(cohetes > 1 ? ['cohete2'] : []), ...(cohetes > 2 ? ['cohete3'] : []), ...(dia >= 4 ? ['oxxo', 'monumento'] : [])];
  const obst = [...new Set(ids)].filter((id) => SITIOS[id] && id !== 'barrio').map((id) => SITIOS[id]);
  const pesos = dia >= 4 ? PESOS_D4 : PESOS;
  const totalPesos = pesos.reduce((s, p) => s + p[1], 0);
  const { x0: bx0, z0: bz0, paso: bPaso } = BARRIO_GRID;
  const zCalles = [0, 2, 4, 6].map((k) => bz0 + (k + 0.5) * bPaso); // -11.25, 7.75, 26.75, 45.75
  const xAvenidas = [0, 2, 4].map((k) => bx0 + (k - 0.5) * bPaso); // 51.25, 70.25, 89.25

  // ---------- estado en arreglos planos ----------
  const px = new Float32Array(n), pz = new Float32Array(n), vx = new Float32Array(n), vz = new Float32Array(n);
  const tx = new Float32Array(n), tz = new Float32Array(n), yaw = new Float32Array(n), vel = new Float32Array(n);
  const espera = new Float32Array(n), paso = new Float32Array(n), andar = new Float32Array(n);
  const trabajo = new Uint8Array(n), saludo = new Float32Array(n), cargando = new Uint8Array(n), dentro = new Uint8Array(n);
  const mirX = new Float32Array(n), mirZ = new Float32Array(n), mira = new Uint8Array(n);
  const cerca = new Float32Array(n), camina = new Uint8Array(n), umbral = new Float32Array(n), atasco = new Float32Array(n);
  const planes = new Array(n), tarea = new Array(n).fill(''), r = new Array(n);
  const numero = (i) => `#${String(numero0 + i).padStart(4, '0')}`;

  // ---------- grupos que conversan: 3 a 5 vecinos de número se juntan en un punto ----------
  const grupo = new Int32Array(n);
  for (let i = 0, g = 0; i < n; g++) { const k = 3 + Math.floor(hash(g, 41) * 3); for (let j = 0; j < k && i < n; j++, i++) grupo[i] = g; }
  const corrillo = (g, ciclo) => {
    const rr = rng((g * 7919 + ciclo * 31 + dia * 13) | 0);
    // en el llano entre los cohetes nuevos, cerca del refugio o mirando la obra
    const op = rr();
    if (op < 0.45 && nuevas.length) { const c = nuevas[g % nuevas.length]; const a = rr() * Math.PI * 2, d = c.r + 5 + rr() * 12; return [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d * 0.8]; }
    if (op < 0.7) { const a = rr() * Math.PI * 2, d = refugio.r + 4 + rr() * 9; return [refugio.x + Math.cos(a) * d, refugio.z + Math.sin(a) * d]; }
    return [(rr() - 0.5) * 70, -30 - rr() * 18];
  };

  const anillo = (s, i, d0, d1) => { const a = r[i]() * Math.PI * 2, d = s.r + d0 + r[i]() * (d1 - d0); return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d]; };

  function elegir(i) {
    let k = r[i]() * totalPesos;
    for (const [act, w] of pesos) { if ((k -= w) < 0) return act; }
    return 'obra';
  }

  // plan = lista de pasos { ir:[x,z], hacer:s, anim, mira:[x,z], cargar, entrar, salir, tarea }
  function planificar(i, ciclo) {
    const act = elegir(i), P = [];
    switch (act) {
      case 'obra': {
        const p = anillo(obra, i, 0.9, 5.5);
        P.push({ ir: p, tarea: `Trabajando en ${obraNombre}` }, { hacer: 10 + r[i]() * 18, anim: 'trabajo', mira: [obra.x, obra.z], tarea: `Armando ${obraNombre}` });
        break;
      }
      case 'carga': {
        const c = nuevas[Math.floor(r[i]() * nuevas.length)], a = anillo(c, i, 0.8, 2.6), b = anillo(obra, i, 0.9, 4);
        P.push({ ir: a, tarea: 'Yendo a descargar el cohete' }, { hacer: 3 + r[i]() * 3, anim: 'trabajo', mira: [c.x, c.z], tarea: 'Descargando el cohete' }, { cargar: 1 },
          { ir: b, tarea: `Llevando piezas a ${obraNombre}` }, { hacer: 2.5, mira: [obra.x, obra.z], tarea: 'Dejando la pieza' }, { cargar: 0 });
        break;
      }
      case 'charla': {
        const [cx, cz] = corrillo(grupo[i], ciclo), a = hash(i, 7) * Math.PI * 2, d = 0.75 + hash(i, 8) * 0.35;
        P.push({ ir: [cx + Math.cos(a) * d, cz + Math.sin(a) * d], tarea: 'Yendo a juntarse con su grupo' }, { hacer: 18 + r[i]() * 22, anim: 'charla', mira: [cx, cz], tarea: 'Conversando con su grupo' });
        break;
      }
      case 'refugio': {
        P.push({ ir: anillo(refugio, i, 0.6, 1.4), cerca: 1.6, tarea: 'Yendo al refugio' }, { entrar: 1, tarea: 'Dejando sus cosas en el refugio' }, { hacer: 15 + r[i]() * 25 }, { salir: 1 });
        break;
      }
      case 'cohete': {
        const c = naves[Math.floor(r[i]() * naves.length)], a = anillo(c, i, 0.8, 3);
        P.push({ ir: a, tarea: 'Yendo a revisar un cohete' }, { hacer: 6 + r[i]() * 8, anim: 'trabajo', mira: [c.x, c.z], tarea: 'Revisando un cohete' });
        break;
      }
      case 'barrio': {
        if (r[i]() < 0.25 && SITIOS.oxxo) {
          const ox = SITIOS.oxxo;
          P.push(
            { ir: [ox.x - ox.r - 1.2 - r[i]() * 2, ox.z + (r[i]() - 0.5) * 3.2], tarea: 'Yendo al Oxxo de Marte' },
            { hacer: 6 + r[i]() * 8, anim: 'charla', mira: [ox.x, ox.z], tarea: 'Pasando al Oxxo de Marte' }
          );
        } else {
          const xa = xAvenidas[Math.floor(r[i]() * xAvenidas.length)];
          const z1 = zCalles[Math.floor(r[i]() * zCalles.length)];
          const x2 = Math.min(89.5, xa + (r[i]() < 0.5 ? 1 : -1) * (6 + r[i]() * 12));
          P.push(
            { ir: [xa, z1], tarea: 'Caminando por el Barrio Domo' },
            { ir: [Math.max(49, x2), z1], tarea: 'Recorriendo el Barrio Domo' },
            { hacer: 5 + r[i]() * 7, anim: 'charla', mira: [x2, z1 + 4], tarea: 'Visitando el Barrio Domo' }
          );
        }
        break;
      }
      default: {
        const a = r[i]() * Math.PI * 2, d = 20 + r[i]() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 - 18;
        P.push({ ir: [x, z], tarea: 'Conociendo la base' }, { hacer: 4 + r[i]() * 4, mira: [x * 2, z * 2], tarea: 'Mirando el paisaje marciano' });
      }
    }
    planes[i] = P;
  }

  // ---------- colocación inicial ----------
  const ciclo0 = Math.floor(Date.now() / 150_000);
  let ciclo = ciclo0;
  for (let i = 0; i < n; i++) {
    r[i] = rng((dia * 7919 + (numero0 + i) * 104729 + ciclo0 * 31) | 0);
    vel[i] = 1.05 + hash(i, 3) * 0.45;
    yaw[i] = hash(i, 9) * Math.PI * 2; paso[i] = hash(i, 2);
    umbral[i] = 0.3 + hash(i, 5) * 0.55;
    if (i % 7 === 0) { // los últimos en bajar del cohete: salen de a poco durante el primer minuto
      const c = nuevas[i % nuevas.length];
      dentro[i] = 1; px[i] = c.x; pz[i] = c.z;
      const p = corrillo(grupo[i], ciclo0);
      planes[i] = [{ hacer: 1 + hash(i, 11) * 70, tarea: 'Todavía en el cohete' }, { salir: c, tarea: 'Bajando del cohete' },
        { ir: [p[0] + hash(i, 12) * 2 - 1, p[1] + hash(i, 13) * 2 - 1], tarea: 'Bajando del cohete' }, { hacer: 8, anim: 'charla', mira: p, tarea: 'Saludando a la base' }];
      continue;
    }
    planificar(i, ciclo0);
    // arranca en medio de su primer paso: ya en el lugar (nadie aparece caminando desde el mismo punto)
    const p0 = planes[i][0];
    if (p0.ir) { px[i] = p0.ir[0] + (hash(i, 14) - 0.5) * 3; pz[i] = p0.ir[1] + (hash(i, 15) - 0.5) * 3; }
  }

  // ---------- pasos ----------
  function empujarFuera(i) {
    for (const o of obst) {
      const dx = px[i] - o.x, dz = pz[i] - o.z, d = Math.hypot(dx, dz), m = o.r + 0.45;
      if (d < m) { const k = m / Math.max(d, 0.01); px[i] = o.x + dx * k; pz[i] = o.z + dz * k; }
    }
  }
  function fuera(x, z) {
    for (const o of obst) {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.r + 0.7;
      if (d < m) { const k = m / Math.max(d, 0.01); x = o.x + dx * k; z = o.z + dz * k; }
    }
    return [x, z];
  }
  function empezarPaso(i) {
    const p = planes[i][0];
    if (p.tarea) tarea[i] = p.tarea;
    mira[i] = 0; trabajo[i] = 0; saludo[i] = 0;
    if (p.ir) { const [x, z] = fuera(p.ir[0], p.ir[1]); tx[i] = x; tz[i] = z; cerca[i] = p.cerca || 0.5; camina[i] = 1; atasco[i] = 0; }
    else if (p.hacer) {
      espera[i] = p.hacer; trabajo[i] = p.anim === 'trabajo' ? 1 : 0; saludo[i] = p.anim === 'charla' ? 1 : 0;
      if (p.mira) { mira[i] = 1; mirX[i] = p.mira[0]; mirZ[i] = p.mira[1]; }
    } else if ('cargar' in p) { cargando[i] = p.cargar; return true; }
    else if (p.entrar) { dentro[i] = 1; return true; }
    else if (p.salir) {
      dentro[i] = 0;
      if (p.salir === 1) { const [x, z] = anillo(refugio, i, 0.5, 1.2); px[i] = x; pz[i] = z; }
      else { const c = p.salir, a = Math.PI / 2 + (r[i]() - 0.5) * 0.8; px[i] = c.x + Math.cos(a) * (c.r + 0.6); pz[i] = c.z + Math.sin(a) * (c.r + 0.6); } // por la rampa
      return true;
    }
    return false; // el paso sigue en curso
  }
  function avanzar(i) { // arranca el paso actual; los instantáneos (cargar, entrar, salir) pasan solos
    for (let guard = 0; guard < 8; guard++) {
      if (!planes[i].length) planificar(i, ciclo);
      if (empezarPaso(i)) planes[i].shift(); else return;
    }
  }
  function siguiente(i) { planes[i].shift(); avanzar(i); }
  for (let i = 0; i < n; i++) avanzar(i);

  // ---------- rejilla de vecinos (counting sort) ----------
  const inicio = new Int32Array(NX * NZ + 1), orden = new Int32Array(n), celda = new Int32Array(n);
  function armarRejilla() {
    inicio.fill(0);
    for (let i = 0; i < n; i++) {
      if (dentro[i]) { celda[i] = -1; continue; }
      const cx = Math.min(NX - 1, Math.max(0, ((px[i] - X0) / CEL) | 0)), cz = Math.min(NZ - 1, Math.max(0, ((pz[i] - Z0) / CEL) | 0));
      celda[i] = cz * NX + cx; inicio[celda[i] + 1]++;
    }
    for (let k = 0; k < NX * NZ; k++) inicio[k + 1] += inicio[k];
    const lleno = inicio.slice(0, NX * NZ);
    for (let i = 0; i < n; i++) if (celda[i] >= 0) orden[lleno[celda[i]]++] = i;
  }

  // ---------- actualización ----------
  let noche = 0;
  let fijo = -1;
  function actualizar(dt, nocheAhora, tormenta) {
    noche = nocheAhora;
    const c = Math.floor(Date.now() / 150_000);
    if (c !== ciclo) ciclo = c;
    armarRejilla();
    for (let i = 0; i < n; i++) {
      // de noche (o con tormenta) se van metiendo al refugio, cada uno a su hora (umbral), no todos juntos
      // el elegido en la página (fijo) no se va a dormir mientras la cámara lo sigue
      const aDormir = (tormenta || noche > umbral[i]) && i !== fijo;
      if (i === fijo && !dentro[i] && planes[i].some((p) => p.entrar)) { planes[i] = [{ hacer: 1e9, tarea: 'Esperando afuera' }]; avanzar(i); }
      if (aDormir && !planes[i].some((p) => p.entrar) && !dentro[i]) {
        cargando[i] = 0;
        planes[i] = [{ ir: anillo(refugio, i, 0.6, 1.4), cerca: 1.6, tarea: tormenta ? 'Corriendo al refugio' : 'Yendo a dormir' }, { entrar: 1, tarea: 'Durmiendo en el refugio' }, { hacer: 1e9 }];
        avanzar(i);
      } else if (!aDormir && dentro[i] && planes[i][0]?.hacer >= 1e9) { planes[i] = [{ salir: 1 }]; avanzar(i); }
      if (dentro[i] && !camina[i]) {
        if ((espera[i] -= dt) <= 0) siguiente(i);
        continue;
      }

      let ax = 0, az = 0;
      if (camina[i]) {
        const dx = tx[i] - px[i], dz = tz[i] - pz[i], d = Math.hypot(dx, dz);
        if (d < cerca[i] || (d < 2.5 && atasco[i] > 12)) { camina[i] = 0; siguiente(i); }
        else {
          const v = vel[i] * (tormenta ? 1.8 : 1) * Math.min(1, d / 1.2 + 0.3);
          ax = (dx / d) * v - vx[i]; az = (dz / d) * v - vz[i];
          // rodear las estructuras por la tangente (son círculos)
          for (const o of obst) {
            const ox = o.x - px[i], oz = o.z - pz[i], od = Math.hypot(ox, oz), m = o.r + 2.2;
            if (od > m + 1.5 || (ox * dx + oz * dz) <= 0) continue;
            // ¿la línea al destino pasa por el obstáculo?
            const t = (ox * dx + oz * dz) / (d * d); if (t > 1.05) continue;
            const lx = px[i] + dx * t - o.x, lz = pz[i] + dz * t - o.z;
            if (Math.hypot(lx, lz) > o.r + 0.8) continue;
            const lado = ox * dz - oz * dx > 0 ? 1 : -1, f = (1 - Math.max(0, od - o.r) / (m + 1.5 - o.r)) * 2.4;
            ax += (-oz / od) * lado * f * v; az += (ox / od) * lado * f * v;
          }
          atasco[i] += dt;
          if (atasco[i] > 40) { camina[i] = 0; siguiente(i); } // no llega: que haga otra cosa
        }
      } else { ax = -vx[i] * 4; az = -vz[i] * 4; }

      // separación con vecinos (rejilla)
      const cel = celda[i];
      if (cel >= 0) {
        const cx = cel % NX, cz = (cel / NX) | 0;
        let sx = 0, sz = 0;
        for (let zz = Math.max(0, cz - 1); zz <= Math.min(NZ - 1, cz + 1); zz++) for (let xx = Math.max(0, cx - 1); xx <= Math.min(NX - 1, cx + 1); xx++) {
          const k = zz * NX + xx;
          for (let q = inicio[k]; q < inicio[k + 1]; q++) {
            const j = orden[q]; if (j === i) continue;
            const dx = px[i] - px[j], dz = pz[i] - pz[j], d2 = dx * dx + dz * dz;
            if (d2 < SEP * SEP && d2 > 1e-6) { const d = Math.sqrt(d2), f = (SEP - d) / d; sx += dx * f; sz += dz * f; }
          }
        }
        // quieto se aparta poco (que no tiemble el corrillo); caminando esquiva más
        const k = camina[i] ? 5 : 2.5;
        ax += sx * k; az += sz * k;
      }
      const ak = Math.min(1, dt * 6);
      vx[i] += ax * ak; vz[i] += az * ak;
      const sp = Math.hypot(vx[i], vz[i]), mx = vel[i] * (tormenta ? 2 : 1.25);
      if (sp > mx) { vx[i] *= mx / sp; vz[i] *= mx / sp; }
      px[i] += vx[i] * dt; pz[i] += vz[i] * dt;
      empujarFuera(i);

      // rumbo suave y animación
      const s = Math.hypot(vx[i], vz[i]);
      let obj = null;
      if (s > 0.2) obj = Math.atan2(vx[i], vz[i]);
      else if (mira[i]) obj = Math.atan2(mirX[i] - px[i], mirZ[i] - pz[i]);
      if (obj !== null) { let d = obj - yaw[i]; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw[i] += d * Math.min(1, dt * 5); }
      andar[i] += ((s > 0.25 ? 1 : 0) - andar[i]) * Math.min(1, dt * 8);
      paso[i] += dt * s * 0.75;

      if (!camina[i] && espera[i] > 0 && (espera[i] -= dt) <= 0) siguiente(i);
    }
  }

  // gesto de conversación: a ratos uno levanta el brazo (no todos a la vez)
  const gesto = (i, t) => (saludo[i] ? (Math.sin(t * 0.9 + hash(i, 17) * 9) > 0.55 ? 0.45 : 0) : 0);

  return {
    n, px, pz, yaw, paso, andar, trabajo, cargando, dentro,
    fijar: (i) => { fijo = i; },
    numero, gesto, actualizar,
    tarea: (i) => (dentro[i] ? (noche > umbral[i] ? 'Durmiendo en el refugio' : (tarea[i] || 'Dentro del refugio')) : tarea[i] || 'En la base'),
    visible: (i) => !dentro[i],
  };
}
