// El gentío: los habitantes que todavía no tienen ＠ conocido («por identificar», #0253…).
// Son cientos, así que nada de yuka ni física: arreglos planos, una máquina de estados de pocos casos por
// astronauta y una rejilla (counting sort) para separarse de los vecinos. Las estructuras son círculos:
// se empujan hacia afuera y se rodean por la tangente. Todo sale de una semilla (día + número), así que
// todos los visitantes ven más o menos lo mismo.
import { SITIOS, BARRIO_GRID, hash, rng } from './mundo.js';

// actividades del día y su peso (la obra de hoy se lleva la mayor parte)
const PESOS = [['obra', 34], ['carga', 20], ['charla', 22], ['refugio', 8], ['pasear', 8], ['cohete', 8]];
const PESOS_D4 = [['obra', 22], ['carga', 12], ['charla', 14], ['barrio', 26], ['oxxo', 10], ['monumento', 4], ['refugio', 4], ['pasear', 4], ['cohete', 4]];

const SEP = 0.85; // m: distancia mínima entre astronautas
const CEL = 1.2, X0 = -96, Z0 = -100, NX = 180, NZ = 140; // rejilla para vecinos

export function crearGentio(n, { dia, estacion, completadas = [], cohetes = 1, numero0 = 1, maxMonumento = 6 }) {
  const obra = SITIOS[estacion.id] || SITIOS.refugio;
  const obraNombre = { oxigeno: 'la estación de oxígeno', energia: 'los paneles solares', agua: 'la perforadora de agua', invernadero: 'el invernadero', comunicaciones: 'la antena', habitat: 'el hábitat', barrio: 'el Barrio Domo', refugio: 'el refugio' }[estacion.id] || 'la obra';
  const naves = [SITIOS.cohete, ...['cohete2', 'cohete3'].slice(0, Math.max(0, Math.min(2, cohetes - 1))).map((id) => SITIOS[id])];
  const nuevas = naves.length > 1 ? naves.slice(1) : naves; // de donde bajan los de hoy
  const refugio = SITIOS.refugio;
  const ids = ['cohete', 'rover', 'refugio', 'pila', estacion.id, ...completadas, ...(cohetes > 1 ? ['cohete2'] : []), ...(cohetes > 2 ? ['cohete3'] : [])];
  const sinCirculo = new Set(['barrio', 'oxxo', 'monumento']);
  const obst = [...new Set(ids)].filter((id) => SITIOS[id] && !sinCirculo.has(id)).map((id) => SITIOS[id]);
  const pesos = dia >= 4 ? PESOS_D4 : PESOS;
  const totalPesos = pesos.reduce((s, p) => s + p[1], 0);
  const { x0: bx0, z0: bz0, paso: bPaso } = BARRIO_GRID;
  const zCalles = [0, 2, 4, 6].map((k) => bz0 + (k + 0.5) * bPaso); // -11.25, 7.75, 26.75, 45.75
  const xAvenidas = [0, 2, 4].map((k) => bx0 + (k - 0.5) * bPaso); // 51.25, 70.25, 89.25

  // Obstáculos finos del Día 4 (solo se consultan cuando el astronauta está en la zona)
  const mon = SITIOS.monumento;
  const monTiers = [
    { r: 7.62, arco: 0.94 * Math.PI, n: 11, nPaneles: 8, pasillo: 6.2, rVer: 6.32 },
    { r: 10.62, arco: 1.04 * Math.PI, n: 16, nPaneles: 11, pasillo: 9.2, rVer: 9.32 },
    { r: 13.72, arco: 1.12 * Math.PI, n: 22, nPaneles: 15, pasillo: 12.3, rVer: 12.42 },
  ];
  const monPt = (rad, phi) => [mon.x + rad * Math.sin(phi - mon.giro), mon.z - rad * Math.cos(phi - mon.giro)];
  const phiCostadoMon = (tier, rr, lado) => {
    const dPhi = tier.arco / tier.nPaneles;
    const mitad = Math.floor(tier.nPaneles / 2);
    const j = lado < 0 ? Math.floor(rr() * Math.max(1, mitad)) : mitad + Math.floor(rr() * Math.max(1, tier.nPaneles - mitad));
    const centro = -tier.arco / 2 + (j + 0.5) * dPhi;
    const costado = (rr() < 0.5 ? -1 : 1) * 0.42 * dPhi;
    return Math.max(-tier.arco / 2 + 0.04, Math.min(tier.arco / 2 - 0.04, centro + costado));
  };
  const enMonumento = new Set();
  const obstOxxo = [];
  const obstMon = [];
  if (dia >= 4 && SITIOS.oxxo) {
    for (const wx of [43.5, 45.1, 46.7]) { obstOxxo.push({ x: wx, z: 0.65, r: 0.55 }, { x: wx, z: 7.35, r: 0.55 }); }
    for (const wz of [2.2, 4.0, 5.8]) obstOxxo.push({ x: 47.45, z: wz, r: 0.55 });
    for (const wz of [4.2, 5.8]) obstOxxo.push({ x: 42.7, z: wz, r: 0.5 });
  }
  if (dia >= 4 && mon) {
    obstMon.push({ x: mon.x, z: mon.z, r: 2.4 });
    for (const t of monTiers) {
      for (let k = 0; k < t.n; k++) {
        const phi = -t.arco / 2 + (k / (t.n - 1)) * t.arco;
        const [mx, mz] = monPt(t.r, phi);
        obstMon.push({ x: mx, z: mz, r: 0.55 });
      }
    }
  }
  const domoTmp = { x: 0, z: 0, r: 2.35 };
  function domoCerca(x, z) {
    if (dia < 4 || x < 51 || x > 298 || z < -29 || z > 79) return null;
    const col = Math.round((x - bx0) / bPaso), rIdx = Math.round((z - bz0) / bPaso);
    if (col < 0 || rIdx < -1 || rIdx > 7) return null;
    const cx = bx0 + col * bPaso, cz = bz0 + rIdx * bPaso;
    if (Math.hypot(cx - 45, cz - 4) < 10.5) return null;
    domoTmp.x = cx; domoTmp.z = cz;
    return domoTmp;
  }
  function casaDe(idx) {
    const col = idx % 5, rIdx = Math.floor(idx / 5) % 8, par = rIdx % 2 === 0;
    const cx = bx0 + col * bPaso, cz = bz0 + rIdx * bPaso;
    const zCalle = bz0 + ((par ? rIdx : rIdx - 1) + 0.5) * bPaso;
    return { cx, cz, zCalle, puerta: [cx, cz + (par ? 3.1 : -3.1)] };
  }
  function irLargo(P, ax, az, bx, bz, t, c) {
    const d = Math.hypot(bx - ax, bz - az);
    const segs = Math.max(1, Math.ceil(d / 28));
    for (let s = 1; s <= segs; s++) {
      const f = s / segs;
      const paso = { ir: [ax + (bx - ax) * f, az + (bz - az) * f], tarea: t };
      if (c && s === segs) paso.cerca = c;
      P.push(paso);
    }
  }
  function salirZona(P, x, z, t, dejarBarrio) {
    let lx = x, lz = z;
    if (dia < 4) return [lx, lz];
    if (SITIOS.oxxo && x > 42.7 && x < 47.5 && z > 0.8 && z < 7.2) {
      P.push({ ir: [43.5, 2.5], cerca: 0.45, tarea: t }, { ir: [41.5, 2.5], cerca: 0.5, tarea: t });
      lx = 41.5; lz = 2.5;
    } else if (mon) {
      const dx = x - mon.x, dz = z - mon.z, rad = Math.hypot(dx, dz);
      if (rad < 15.2) {
        const ang = Math.atan2(dx, -dz) + mon.giro;
        const phi0 = Math.atan2(Math.sin(ang), Math.cos(ang));
        const lado = phi0 < 0 ? -1 : 1, meta = lado * 0.64 * Math.PI;
        const rWalk = rad < 7.2 ? 6.2 : rad < 10.3 ? 9.2 : 12.3;
        const nP = Math.max(1, Math.ceil(Math.abs(meta - phi0) / (0.14 * Math.PI)));
        for (let k = 1; k <= nP; k++) P.push({ ir: monPt(rWalk, phi0 + ((meta - phi0) * k) / nP), tarea: t });
        const ext = monPt(16.2, meta);
        P.push({ ir: ext, tarea: t });
        lx = ext[0]; lz = ext[1];
      }
    }
    if (!dejarBarrio && lx > 52.5) {
      let zC = zCalles[0], md = Infinity;
      for (const zc of zCalles) { const d = Math.abs(lz - zc); if (d < md) { md = d; zC = zc; } }
      if (md > 1.2) P.push({ ir: [lx, zC], tarea: t });
      irLargo(P, lx, zC, xAvenidas[0], zC, t);
      lx = xAvenidas[0]; lz = zC;
    }
    return [lx, lz];
  }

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
    // en el llano entre los cohetes nuevos, cerca del refugio, en una esquina del barrio (Día 4+) o mirando la obra
    const op = rr();
    if (dia >= 4 && op < 0.24) {
      return [xAvenidas[Math.floor(rr() * xAvenidas.length)], zCalles[Math.floor(rr() * zCalles.length)]];
    }
    if (op < 0.55 && nuevas.length) { const c = nuevas[g % nuevas.length]; const a = rr() * Math.PI * 2, d = c.r + 5 + rr() * 12; return [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d * 0.8]; }
    if (op < 0.78) { const a = rr() * Math.PI * 2, d = refugio.r + 4 + rr() * 9; return [refugio.x + Math.cos(a) * d, refugio.z + Math.sin(a) * d]; }
    return [(rr() - 0.5) * 70, -30 - rr() * 18];
  };

  const anillo = (s, i, d0, d1) => {
    if (s === SITIOS.barrio) {
      const c = casaDe(Math.floor(r[i]() * 40));
      return c.puerta;
    }
    const a = r[i]() * Math.PI * 2, d = s.r + d0 + r[i]() * (d1 - d0);
    return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d];
  };

  function elegir(i) {
    let k = r[i]() * totalPesos;
    for (const [act, w] of pesos) { if ((k -= w) < 0) return act; }
    return 'obra';
  }

  // plan = lista de pasos { ir:[x,z], hacer:s, anim, mira:[x,z], cargar, entrar, salir, tarea }
  function planificar(i, ciclo, inicial = false) {
    enMonumento.delete(i);
    let act = elegir(i);
    if (act === 'monumento' && (!mon || enMonumento.size >= maxMonumento)) act = dia >= 4 ? 'barrio' : 'pasear';
    const P = [];
    const x0 = inicial ? 0 : px[i], z0 = inicial ? 0 : pz[i];
    const hacia = (ax, az, bx, bz, t, c) => {
      if (inicial || Math.hypot(bx - ax, bz - az) <= 30) P.push(c ? { ir: [bx, bz], cerca: c, tarea: t } : { ir: [bx, bz], tarea: t });
      else irLargo(P, ax, az, bx, bz, t, c);
    };
    switch (act) {
      case 'obra': {
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, `Trabajando en ${obraNombre}`, obra === SITIOS.barrio);
        const p = anillo(obra, i, 0.9, 5.5);
        hacia(sx, sz, p[0], p[1], `Trabajando en ${obraNombre}`);
        P.push({ hacer: 10 + r[i]() * 18, anim: 'trabajo', mira: [obra.x, obra.z], tarea: `Armando ${obraNombre}` });
        break;
      }
      case 'carga': {
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, 'Yendo a descargar el cohete', false);
        const c = nuevas[Math.floor(r[i]() * nuevas.length)], a = anillo(c, i, 0.8, 2.6), b = anillo(obra, i, 0.9, 4);
        hacia(sx, sz, a[0], a[1], 'Yendo a descargar el cohete');
        P.push({ hacer: 3 + r[i]() * 3, anim: 'trabajo', mira: [c.x, c.z], tarea: 'Descargando el cohete' }, { cargar: 1 });
        irLargo(P, a[0], a[1], b[0], b[1], `Llevando piezas a ${obraNombre}`);
        P.push({ hacer: 2.5, mira: [obra.x, obra.z], tarea: 'Dejando la pieza' }, { cargar: 0 });
        break;
      }
      case 'charla': {
        const [cx, cz] = corrillo(grupo[i], ciclo), a = hash(i, 7) * Math.PI * 2, d = 0.75 + hash(i, 8) * 0.35;
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, 'Yendo a juntarse con su grupo', cx > 50);
        hacia(sx, sz, cx + Math.cos(a) * d, cz + Math.sin(a) * d, 'Yendo a juntarse con su grupo');
        P.push({ hacer: 18 + r[i]() * 22, anim: 'charla', mira: [cx, cz], tarea: cx > 50 ? 'Charlando en una esquina del Barrio Domo' : 'Conversando con su grupo' });
        break;
      }
      case 'refugio': {
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, 'Yendo al refugio', false);
        const p = anillo(refugio, i, 0.6, 1.4);
        hacia(sx, sz, p[0], p[1], 'Yendo al refugio', 1.6);
        P.push({ entrar: 1, tarea: 'Dejando sus cosas en el refugio' }, { hacer: 15 + r[i]() * 25 }, { salir: 1 });
        break;
      }
      case 'cohete': {
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, 'Yendo a revisar un cohete', false);
        const c = naves[Math.floor(r[i]() * naves.length)], a = anillo(c, i, 0.8, 3);
        hacia(sx, sz, a[0], a[1], 'Yendo a revisar un cohete');
        P.push({ hacer: 6 + r[i]() * 8, anim: 'trabajo', mira: [c.x, c.z], tarea: 'Revisando un cohete' });
        break;
      }
      case 'barrio': {
        const t = 'Caminando por el Barrio Domo';
        let [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, t, true);
        const op = r[i]();
        const entrarCalle = (zDest, tareaCalle) => {
          if (sx < 52.5) {
            irLargo(P, sx, sz, xAvenidas[0], zDest, tareaCalle);
            sx = xAvenidas[0]; sz = zDest;
          } else {
            let zNear = zCalles[0], md = Infinity;
            for (const zc of zCalles) { const d = Math.abs(sz - zc); if (d < md) { md = d; zNear = zc; } }
            if (md > 1.2) { P.push({ ir: [sx, zNear], tarea: tareaCalle }); sz = zNear; }
            if (Math.abs(zNear - zDest) > 1) {
              let xNear = xAvenidas[0], mx = Infinity;
              for (const xa of xAvenidas) { const d = Math.abs(sx - xa); if (d < mx) { mx = d; xNear = xa; } }
              irLargo(P, sx, sz, xNear, zNear, tareaCalle);
              irLargo(P, xNear, zNear, xNear, zDest, tareaCalle);
              sx = xNear; sz = zDest;
            }
          }
        };
        if (op < 0.38) {
          const casa = casaDe(numero0 + i), tc = 'Volviendo a su casa domo';
          entrarCalle(casa.zCalle, tc);
          irLargo(P, sx, sz, casa.cx, casa.zCalle, tc);
          P.push(
            { ir: casa.puerta, cerca: 0.45, tarea: tc },
            { hacer: 1.5, mira: [casa.cx, casa.cz], tarea: tc },
            { entrar: 2, tarea: 'En su casa domo' },
            { hacer: 8 + r[i]() * 10, tarea: 'En su casa domo' },
            { salir: casa.puerta },
            { ir: [casa.cx, casa.zCalle], tarea: 'Saliendo de su casa domo' }
          );
        } else if (op < 0.75) {
          const z1 = zCalles[Math.floor(r[i]() * zCalles.length)];
          const z2 = zCalles[Math.floor(r[i]() * zCalles.length)];
          const xa1 = xAvenidas[Math.floor(r[i]() * xAvenidas.length)];
          const xa2 = xAvenidas[Math.floor(r[i]() * xAvenidas.length)];
          entrarCalle(z1, t);
          irLargo(P, sx, sz, xa1, z1, t);
          if (xa2 !== xa1) irLargo(P, xa1, z1, xa2, z1, 'Recorriendo el Barrio Domo');
          if (z2 !== z1) irLargo(P, xa2, z1, xa2, z2, 'Recorriendo el Barrio Domo');
          P.push({ hacer: 4 + r[i]() * 6, mira: [xa2 + 4, z2], tarea: 'Paseando por el Barrio Domo' });
        } else {
          const g = grupo[i];
          const xa = xAvenidas[Math.floor(hash(g, ciclo + 3) * xAvenidas.length)];
          const z1 = zCalles[Math.floor(hash(g, ciclo + 7) * zCalles.length)];
          const ang = hash(i, 19) * Math.PI * 2;
          entrarCalle(z1, t);
          irLargo(P, sx, sz, xa + Math.cos(ang) * 0.85, z1 + Math.sin(ang) * 0.85, t);
          P.push({ hacer: 10 + r[i]() * 8, anim: 'charla', mira: [xa, z1], tarea: 'Charlando en una esquina del Barrio Domo' });
        }
        break;
      }
      case 'oxxo': {
        if (!SITIOS.oxxo) { P.push({ hacer: 4, tarea: 'En la base' }); break; }
        const tc = 'Comprando oxígeno en el Oxxo';
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, tc, false);
        let ax = sx, az = sz;
        if (r[i]() < 0.45) {
          const slot = Math.floor(r[i]() * 3), fx = 41.6 - slot * 0.95, fz = 2.5 + (hash(i, 23) - 0.5) * 0.25;
          irLargo(P, ax, az, fx, fz, 'Yendo al Oxxo de Marte', 0.45);
          P.push({ hacer: 3 + r[i]() * 4, mira: [42.7, 2.5], tarea: 'Haciendo fila en el Oxxo' });
          ax = fx; az = fz;
        }
        irLargo(P, ax, az, 41.8, 2.5, 'Yendo al Oxxo de Marte', 0.45);
        const ix = 44.5 + r[i]() * 1.2, iz = 2.1 + r[i]() * 3.6;
        P.push(
          { ir: [43.5, 2.5], cerca: 0.45, tarea: tc },
          { ir: [ix, iz], cerca: 0.45, tarea: tc },
          { hacer: 5 + r[i]() * 6, anim: 'charla', mira: [43.1, 4.5], tarea: tc },
          { ir: [43.5, 2.5], cerca: 0.45, tarea: 'Saliendo del Oxxo con oxígeno' },
          { ir: [41.4, 2.5], cerca: 0.5, tarea: 'Saliendo del Oxxo con oxígeno' },
          { ir: [39.5, 2.5 + (r[i]() - 0.5) * 3], tarea: 'Volviendo del Oxxo' }
        );
        break;
      }
      case 'monumento': {
        if (!mon) { P.push({ hacer: 4, tarea: 'En la base' }); break; }
        enMonumento.add(i);
        const tm = 'Buscando su nombre en el monumento';
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, 'Subiendo al monumento', false);
        const lado = r[i]() < 0.5 ? -1 : 1, phiEnt = lado * 0.64 * Math.PI;
        const rutaSubida = lado < 0
          ? [[-34, -24], [-56, -30], monPt(19, phiEnt), monPt(15.2, phiEnt)]
          : [[-34, -8], [-62, -1], monPt(19, 0.42 * Math.PI), monPt(19, phiEnt), monPt(15.2, phiEnt)];
        let ax = sx, az = sz;
        for (let k = 0; k < rutaSubida.length; k++) {
          const [nx, nz] = rutaSubida[k];
          irLargo(P, ax, az, nx, nz, k === 0 ? 'Yendo al monumento' : k === rutaSubida.length - 1 ? 'Entrando al monumento' : 'Subiendo al monumento');
          ax = nx; az = nz;
        }
        if (r[i]() < 0.72) {
          const tier = monTiers[Math.floor(r[i]() * monTiers.length)];
          const phiT = phiCostadoMon(tier, r[i], lado);
          const phi0 = lado * 0.62 * Math.PI;
          const nP = Math.max(1, Math.ceil(Math.abs(phiT - phi0) / (0.14 * Math.PI)));
          P.push({ ir: monPt(tier.pasillo, phi0), tarea: tm });
          for (let k = 1; k <= nP; k++) P.push({ ir: monPt(tier.pasillo, phi0 + ((phiT - phi0) * k) / nP), tarea: tm });
          P.push({ ir: monPt(tier.rVer, phiT), cerca: 0.35, tarea: tm });
          P.push({ hacer: 7 + r[i]() * 7, mira: monPt(tier.r, phiT), tarea: tm });
          for (let k = nP - 1; k >= 0; k--) P.push({ ir: monPt(tier.pasillo, phi0 + ((phiT - phi0) * k) / nP), tarea: 'Bajando del monumento' });
        } else {
          const phiOb = lado * (0.76 + r[i]() * 0.2) * Math.PI;
          P.push(
            { ir: monPt(4.9, phiOb), tarea: 'Contemplando el obelisco del monumento' },
            { hacer: 7 + r[i]() * 6, mira: [mon.x, mon.z], tarea: 'Contemplando el obelisco del monumento' }
          );
        }
        ax = rutaSubida[rutaSubida.length - 1][0]; az = rutaSubida[rutaSubida.length - 1][1];
        P.push({ ir: [ax, az], tarea: 'Bajando del monumento' });
        for (let k = rutaSubida.length - 2; k >= 0; k--) {
          const [nx, nz] = rutaSubida[k];
          irLargo(P, ax, az, nx, nz, k === 0 ? 'Volviendo a la base' : 'Bajando del monumento');
          ax = nx; az = nz;
        }
        break;
      }
      default: {
        const [sx, sz] = inicial ? [x0, z0] : salirZona(P, x0, z0, 'Conociendo la base', false);
        const a = r[i]() * Math.PI * 2, d = 20 + r[i]() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 - 18;
        hacia(sx, sz, x, z, 'Conociendo la base');
        P.push({ hacer: 4 + r[i]() * 4, mira: [x * 2, z * 2], tarea: 'Mirando el paisaje marciano' });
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
    planificar(i, ciclo0, true);
    // arranca repartido a lo largo de su plan (así barrio, Oxxo y monumento ya tienen gente desde el primer cuadro)
    const irIdx = [];
    for (let k = 0; k < planes[i].length; k++) if (planes[i][k].ir) irIdx.push(k);
    if (irIdx.length) {
      const k0 = dia >= 4 && irIdx.length > 2 ? irIdx[Math.floor(hash(i, 16) * irIdx.length)] : irIdx[0];
      const p0 = planes[i][k0], jit = dia >= 4 && irIdx.length > 2 ? 0.6 : 3;
      px[i] = p0.ir[0] + (hash(i, 14) - 0.5) * jit;
      pz[i] = p0.ir[1] + (hash(i, 15) - 0.5) * jit;
      if (k0 > 0) planes[i].splice(0, k0);
    }
  }

  // ---------- pasos ----------
  function forObst(x, z, fn) {
    for (let k = 0; k < obst.length; k++) fn(obst[k]);
    if (obstOxxo.length && x > 39 && x < 50 && z > -2 && z < 10) {
      for (let k = 0; k < obstOxxo.length; k++) fn(obstOxxo[k]);
    }
    if (obstMon.length) {
      const mx = x - mon.x, mz = z - mon.z;
      if (mx * mx + mz * mz < 441) for (let k = 0; k < obstMon.length; k++) fn(obstMon[k]);
    }
    const dm = domoCerca(x, z);
    if (dm) fn(dm);
  }
  function empujarFuera(i) {
    forObst(px[i], pz[i], (o) => {
      const dx = px[i] - o.x, dz = pz[i] - o.z, d = Math.hypot(dx, dz), m = o.r + 0.45;
      if (d < m) { const k = m / Math.max(d, 0.01); px[i] = o.x + dx * k; pz[i] = o.z + dz * k; }
    });
  }
  function fuera(x, z) {
    forObst(x, z, (o) => {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.r + 0.7;
      if (d < m) { const k = m / Math.max(d, 0.01); x = o.x + dx * k; z = o.z + dz * k; }
    });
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
      else if (Array.isArray(p.salir)) { px[i] = p.salir[0]; pz[i] = p.salir[1]; }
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
  for (let i = 0; i < n; i++) { if (!dentro[i]) empujarFuera(i); avanzar(i); }

  // ---------- rejilla de vecinos (counting sort) ----------
  const inicio = new Int32Array(NX * NZ + 1), lleno = new Int32Array(NX * NZ), orden = new Int32Array(n), celda = new Int32Array(n);
  function armarRejilla() {
    inicio.fill(0);
    for (let i = 0; i < n; i++) {
      if (dentro[i]) { celda[i] = -1; continue; }
      const cx = Math.min(NX - 1, Math.max(0, ((px[i] - X0) / CEL) | 0)), cz = Math.min(NZ - 1, Math.max(0, ((pz[i] - Z0) / CEL) | 0));
      celda[i] = cz * NX + cx; inicio[celda[i] + 1]++;
    }
    for (let k = 0; k < NX * NZ; k++) inicio[k + 1] += inicio[k];
    lleno.set(inicio.subarray(0, NX * NZ));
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
      if (i === fijo && !dentro[i] && planes[i].some((p) => p.entrar === 1)) { planes[i] = [{ hacer: 1e9, tarea: 'Esperando afuera' }]; avanzar(i); }
      if (aDormir && !planes[i].some((p) => p.entrar === 1) && !dentro[i]) {
        enMonumento.delete(i);
        cargando[i] = 0;
        const tDormir = tormenta ? 'Corriendo al refugio' : 'Yendo a dormir';
        const P = [], [sx, sz] = salirZona(P, px[i], pz[i], tDormir, false);
        const dest = anillo(refugio, i, 0.6, 1.4);
        irLargo(P, sx, sz, dest[0], dest[1], tDormir, 1.6);
        P.push({ entrar: 1, tarea: 'Durmiendo en el refugio' }, { hacer: 1e9 });
        planes[i] = P;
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
          // rodear las estructuras por la tangente (son círculos; los del Día 4 solo si está en la zona)
          forObst(px[i], pz[i], (o) => {
            const ox = o.x - px[i], oz = o.z - pz[i], od = Math.hypot(ox, oz), m = o.r + 2.2;
            if (od > m + 1.5 || (ox * dx + oz * dz) <= 0) return;
            // ¿la línea al destino pasa por el obstáculo?
            const t = (ox * dx + oz * dz) / (d * d); if (t > 1.05) return;
            const lx = px[i] + dx * t - o.x, lz = pz[i] + dz * t - o.z;
            if (Math.hypot(lx, lz) > o.r + 0.8) return;
            const lado = ox * dz - oz * dx > 0 ? 1 : -1, f = (1 - Math.max(0, od - o.r) / (m + 1.5 - o.r)) * 2.4;
            ax += (-oz / od) * lado * f * v; az += (ox / od) * lado * f * v;
          });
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
