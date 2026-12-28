// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Sonido del lugar con Web Audio: viento que sopla a rachas, hojas, agua, mar, pájaros y grillos según la hora, y lo que hace cada mascota.
// Las muestras las fabrica `timbres.js`. Recibe en cada cuadro lo que pasa; sirve igual en vivo o con un OfflineAudioContext para medirlo.
const lim01 = (x) => Math.min(1, Math.max(0, x)), db = (x) => 10 ** (x / 20), entre = (a, b) => a + Math.random() * (b - a), uno = (l) => l[Math.floor(Math.random() * l.length)];
const tramo = (h, a, b, c, d) => lim01(Math.min((h - a) / (b - a), (d - h) / (d - c))); // sube de a a b y baja de c a d

// Quién canta en cada lugar: [canto, dirección en grados, distancia, segundos entre cantos, decibelios]. Cada uno tiene su sitio: al girar la cámara se queda donde está.
const BOSQUE = [['zorzal', 40, 13, [7, 16], -13], ['chercan', 150, 9, [9, 20], -19], ['chincol', 265, 17, [8, 18], -14], ['zorzal', 210, 30, [10, 22], -14], ['tortola', 320, 26, [18, 40], -14]];
const PARQUE = [['chincol', 60, 12, [8, 17], -14], ['gorrion', 175, 8, [6, 15], -19], ['zorzal', 290, 18, [9, 20], -13], ['chincol', 235, 32, [11, 24], -14], ['tortola', 345, 28, [20, 44], -14]];
const COSTA = [['gaviota', 20, 26, [14, 34], -15], ['gaviota', 330, 45, [18, 40], -14], ['gorrion', 190, 10, [12, 28], -21]];
const CANTORES = { bosque: BOSQUE, parque: PARQUE, jardin: [...PARQUE.slice(0, 3), ['chercan', 130, 8, [9, 20], -20]], pradera: [['chincol', 80, 14, [7, 16], -14], ['chercan', 200, 11, [10, 22], -20], ['chincol', 310, 34, [10, 22], -13], ['tortola', 20, 30, [20, 44], -14]], montana: [['chincol', 45, 16, [10, 24], -14], ['zorzal', 220, 26, [12, 28], -13], ['chercan', 130, 12, [14, 30], -21]], playa: COSTA, isla: [...COSTA.slice(0, 2), ['zorzal', 150, 14, [10, 22], -15], ['chercan', 220, 10, [12, 26], -21]] };
const NOCTURNOS = { mar: [], tierra: [['buho', 110, 34, [16, 38], -10]] };

let fabrica = null;
/** Pide las muestras a un Worker; si el navegador no puede, las hace aquí mismo. */
function pedir(sr, nombres) {
  const aqui = () => import('./timbres.js').then((m) => m.fabricar(sr, nombres));
  return new Promise((ok, mal) => {
    let w; try { w = new Worker(new URL('./timbres.js', import.meta.url), { type: 'module' }); } catch { return aqui().then(ok, mal); }
    w.onmessage = (e) => { w.terminate(); ok(e.data); }; w.onerror = () => { w.terminate(); aqui().then(ok, mal); }; w.postMessage({ sr, nombres });
  });
}

export class Sonido {
  /** @param lugar id del escenario  @param mar true si hay orilla */
  constructor(ctx, { lugar, mar = false } = {}) {
    Object.assign(this, { ctx, lugar, mar, t: 0, voces: 0, racha: 0.3, meta: 0.4, cambio: 0, ajuste: 0, ola: 2, hasta: 0, turnos: new Map(), vivo: false });
    this.salida = ctx.createGain(); this.salida.gain.value = 0;
    const freno = ctx.createDynamicsCompressor(); freno.threshold.value = -12; freno.ratio.value = 6; this.salida.connect(freno).connect(ctx.destination); // nunca satura aunque coincidan muchos sonidos
    const cantan = [...(CANTORES[lugar] ?? PARQUE), ...NOCTURNOS[mar ? 'mar' : 'tierra']]; this.cantores = cantan.map(([canto, grados, dist, cada, vol], i) => ({ canto, az: (grados * Math.PI) / 180, dist, cada, vol, falta: i ? entre(1, cada[1] * 0.8) : entre(0.8, 2.5), voz: uno([0, 1, 2, 3]), tono: entre(0.96, 1.05) })); this.rana = { falta: entre(1, 4) };
    const nombres = ['viento', 'hojas', 'agua', 'grillos', 'rana', 'eco', 'lamida', 'croqueta', 'cava', 'olfateo', 'jadeo', 'respira', 'bote', 'chapita', 'pasto', 'arena', ...(mar ? ['oleaje', 'espuma'] : []), ...new Set(cantan.map(([c]) => c))], clave = `${ctx.sampleRate}/${lugar}`;
    if (fabrica?.clave !== clave) fabrica = { clave, muestras: pedir(ctx.sampleRate, nombres) };
    /** Se cumple cuando ya puede sonar. */
    this.lista = fabrica.muestras.then((m) => this.armar(m)).catch((e) => { fabrica = null; console.warn('Sin sonido:', e); });
  }
  armar(m) {
    const { ctx } = this; this.muestras = {}; for (const [n, l] of Object.entries(m)) this.muestras[n] = l.map(({ sr, canales }) => { const b = ctx.createBuffer(canales.length, canales[0].length, sr); canales.forEach((c, i) => b.copyToChannel(c, i)); return b; });
    this.lejos = ctx.createConvolver(); this.lejos.normalize = false; this.lejos.buffer = this.muestras.eco[0]; this.lejos.connect(this.salida);
    this.viento = this.fondo('viento', 400); this.hojas = this.fondo('hojas'); this.agua = this.fondo('agua'); this.grillos = this.fondo('grillos'); if (this.mar) { this.rompe = this.fondo('oleaje', 500); this.espuma = this.fondo('espuma'); }
    this.vivo = true; return this;
  }
  /** Muestra que se repite sin fin: { vol, brillo }. */
  fondo(nombre, brillo) {
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = this.muestras[nombre][0]; s.loop = true; g.gain.value = 0; let n = s, q = null; if (brillo) { q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = brillo; q.Q.value = 0.4; n = s.connect(q); }
    n.connect(g).connect(this.salida); s.start(0, Math.random() * s.buffer.duration); return { vol: g.gain, brillo: q?.frequency };
  }
  /** Toca una muestra una vez. `eco`: cuánto rebota en el lugar. `alto`: hasta qué frecuencia llega (lo lejano llega apagado). */
  tocar(nombre, en, { vol, pan = 0, tono = 1, eco = 0.05, alto = 0, voz }) {
    if (vol < 0.0008 || this.voces > 26) return 0; const { ctx } = this, l = this.muestras[nombre], s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = l[(voz ?? Math.floor(Math.random() * l.length)) % l.length]; s.playbackRate.value = tono; g.gain.value = vol; let n = s;
    if (alto) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = alto; q.Q.value = 0.3; n = n.connect(q); } n = n.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n = n.connect(p); } n.connect(this.salida); if (eco) { const e = ctx.createGain(); e.gain.value = eco; n.connect(e).connect(this.lejos); }
    this.voces++; s.onended = () => this.voces--; s.start(en); return s.buffer.duration / tono;
  }
  /** true si a `quien` ya le toca volver a sonar; `otro` dice en cuántos segundos vuelve a poder. */
  turno(quien, dt) { const f = (this.turnos.get(quien) ?? 0) - dt; this.turnos.set(quien, f); return f <= 0; }

  /**
   * @param t segundo del reloj de audio
   * @param o { noche 0..1, hora 0..24, derecha: [x, z] hacia dónde queda la derecha de la cámara, orilla: metros al agua, mar: metros al mar, pisadas: [{ d, pan, vel, talla }], bote: { d, pan, fuerza }, mascotas: [{ id, d, pan, gesto, dormida, talla }] }
   */
  cuadro(t, dt, o) {
    if (!this.vivo) return; this.t += dt; const dia = 1 - o.noche, hora = o.hora ?? 12, [dx, dz] = o.derecha ?? [1, 0], x = t + 0.01;
    // El viento va por rachas de fuerza y duración distintas; las hojas responden un poco después
    if ((this.cambio -= dt) < 0) { this.cambio = entre(2.2, 6.5); this.meta = Math.random() ** 1.5; } this.racha += (this.meta - this.racha) * (1 - Math.exp(-dt / 1.6)); const v = this.racha;
    if ((this.ajuste -= dt) <= 0) {
      this.ajuste = 0.1; const poner = (p, q, lento = 0.3) => p.setTargetAtTime(q, t, lento), abierto = this.mar ? 0.5 : 1, calma = 1 - 0.35 * o.noche;
      poner(this.viento.vol, db(-18) * (0.3 + 1 * v) * calma); poner(this.viento.brillo, 260 + 760 * v, 0.6); poner(this.hojas.vol, db(-21) * (0.1 + 1.15 * v ** 1.6) * abierto * calma * (this.lugar === 'bosque' ? 1.35 : 1), 0.5);
      poner(this.agua.vol, db(-16.5) / (1 + (o.orilla / 1.9) ** 2)); poner(this.grillos.vol, db(-13) * lim01(o.noche * 1.3 - 0.25) * (this.mar ? 0.35 : 1), 0.8);
      if (this.mar) { const cerca = 1 / (1 + (Math.max(0, o.mar) / 12) ** 2); this.cerca = cerca; if (t > this.hasta) { poner(this.rompe.vol, db(-21) * cerca, 1.2); poner(this.rompe.brillo, 420, 1.2); poner(this.espuma.vol, db(-36) * cerca, 1); } }
    }
    if (this.mar && (this.ola -= dt) < 0) this.romper(t);
    // Pájaros: más al amanecer, se callan al caer el sol. De noche queda el búho.
    const ganas = 0.35 * tramo(hora, 5, 6, 18.8, 20.2) + 0.65 * tramo(hora, 5, 5.8, 8, 10.5) + 0.25 * tramo(hora, 16.5, 17.5, 18.6, 19.8);
    for (const c of this.cantores) {
      const nocturno = c.canto === 'buho', activo = nocturno ? lim01(o.noche * 2 - 1) : ganas; if (activo <= 0.02) continue; if ((c.falta -= dt * (nocturno ? 1 : 0.7 + activo * 0.9)) > 0) continue; c.falta = entre(...c.cada); if (Math.random() < 0.25) c.voz = uno([0, 1, 2, 3]); // repite su canto y a veces lo cambia
      const lado = Math.sin(c.az) * dx + Math.cos(c.az) * dz; this.tocar(c.canto, x, { vol: db(c.vol + entre(-3, 1)) * Math.min(1, activo * 2.5) * (13 / (13 + c.dist)) * 0.62, pan: lado * 0.8, tono: c.tono * entre(0.985, 1.015), eco: 0.3 + c.dist * 0.02, alto: 15000 / (1 + c.dist / 16), voz: c.voz });
    }
    if (!this.mar && o.noche > 0.4 && o.orilla < 14 && (this.rana.falta -= dt) < 0) { this.rana.falta = entre(1.6, 7); this.tocar('rana', x, { vol: db(entre(-31, -24)) / (1 + (o.orilla / 6) ** 2), pan: entre(-0.7, 0.7), tono: entre(0.88, 1.12), eco: 0.5, alto: 6000 }); }
    // Mascotas
    const cae = (d) => 1 / (1 + (d / 2.6) ** 2), piso = this.mar ? 'arena' : 'pasto';
    for (const p of o.pisadas) { const T = (p.talla ?? 0.38) / 0.38, k = cae(p.d); this.tocar(piso, t + 0.004, { vol: db(-13) * k * (0.4 + 0.3 * Math.min(p.vel, 3)) * entre(0.7, 1.1) * T ** 0.8, pan: p.pan, tono: entre(0.88, 1.14) * T ** -0.3 }); if (p.vel > 1 && Math.random() < 0.4) this.tocar('chapita', t + 0.012, { vol: db(-35) * k * Math.min(p.vel, 3), pan: p.pan, tono: entre(0.95, 1.06) }); }
    if (o.bote) this.tocar('bote', t + 0.004, { vol: db(-13) * cae(o.bote.d) * lim01(o.bote.fuerza / 3), pan: o.bote.pan, tono: entre(0.94, 1.08) });
    o.mascotas.forEach((m, i) => {
      const quien = m.id ?? i; if (!this.turno(quien, dt)) return; const k = cae(m.d), T = (m.talla ?? 0.38) / 0.38, tono = T ** -0.35, a = (n, vol, x2 = {}) => this.tocar(n, x, { vol: db(vol + entre(-2.5, 1)) * k, pan: m.pan, tono: tono * entre(0.94, 1.07), ...x2 }); let otro = 0;
      if (m.gesto === 'beber') { a('lamida', -11); otro = entre(0.24, 0.32); if (Math.random() < 0.07) otro += entre(0.4, 0.9); }
      else if (m.gesto === 'comer') { a('croqueta', -14); otro = entre(0.27, 0.44); if (Math.random() < 0.12) otro += entre(0.2, 0.5); }
      else if (m.gesto === 'cavar') { a('cava', -11); otro = 0.192; }
      else if (m.gesto === 'olfatear') { a('olfateo', -19); otro = Math.random() < 0.2 ? entre(0.5, 1) : entre(0.15, 0.23); }
      else if (m.gesto === 'jadear') { a('jadeo', -19, { tono: tono * entre(0.97, 1.03) }); otro = 0.384; }
      else if (m.dormida) { a('respira', -21, { tono: tono * entre(0.97, 1.03), eco: 0 }); otro = entre(3.9, 4.5); }
      this.turnos.set(quien, otro);
    });
  }
  /** Una ola: crece, rompe y se retira. Ninguna dura ni suena igual que la anterior. */
  romper(t) {
    const f = entre(0.55, 1), sube = entre(1.6, 2.8), baja = entre(2.4, 4), c = this.cerca ?? 0.3, { rompe, espuma } = this; this.ola = sube + baja + entre(0.8, 3); this.hasta = t + sube + baja;
    const van = (p, l) => { let en = t; for (const [v, d] of l) { p.setTargetAtTime(v, en, d / 2.6); en += d; } }; van(rompe.vol, [[db(-14) * f * c, sube], [db(-8) * f * c, 0.35], [db(-22) * c, baja]]); van(rompe.brillo, [[650, sube], [2600 + 2200 * f, 0.3], [420, baja]]); van(espuma.vol, [[db(-32) * c, sube], [db(-19) * f * c, 0.6], [db(-38) * c, baja * 1.2]]);
  }
  /** Sube o baja todo sin cortes bruscos. */
  volumen(v, seg = 0.6) { const g = this.salida.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, seg / 3); }
}
