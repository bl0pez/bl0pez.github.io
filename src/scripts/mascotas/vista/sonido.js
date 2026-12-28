// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Sonido ambiente hecho en el momento con Web Audio: viento, hojas, pájaros de día, grillos de noche, agua, mar y lo que hace la mascota.
// No descarga nada. Recibe en cada cuadro lo que pasa y programa los sonidos; sirve igual en vivo o con un OfflineAudioContext para medirlo.
const lim01 = (x) => Math.min(1, Math.max(0, x)), db = (x) => 10 ** (x / 20), entre = (a, b) => a + Math.random() * (b - a);

export class Sonido {
  /** @param lugar id del escenario  @param mar true si hay orilla */
  constructor(ctx, { lugar, mar = false } = {}) {
    Object.assign(this, { ctx, lugar, mar, t: 0, pajaro: 0.6, voces: 0, lamida: 0, golpe: 0 });
    const largo = Math.round(ctx.sampleRate * 5), b = (this.ruido = ctx.createBuffer(1, largo, ctx.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < largo; i++) d[i] = Math.random() * 2 - 1;
    this.salida = ctx.createGain(); this.salida.gain.value = 0;
    const freno = ctx.createDynamicsCompressor(); freno.threshold.value = -12; freno.ratio.value = 6; this.salida.connect(freno).connect(ctx.destination); // nunca satura aunque coincidan muchos sonidos
    this.viento = this.cama([[110, 'highpass'], [520, 'lowpass']], 1); this.hojas = this.cama([[2300, 'highpass'], [7500, 'lowpass']], 0.93);
    this.agua = this.cama([[520, 'highpass'], [2100, 'lowpass']], 1.13); this.ola = this.cama([[90, 'highpass'], [950, 'lowpass']], 0.87); this.espuma = this.cama([[1800, 'highpass'], [6500, 'lowpass']], 1.07);
    this.grillos = [[4350, 1.55, -0.55], [4720, 1.31, 0.6], [3980, 1.12, 0.1]].map(([f, r, pan]) => this.grillo(f, r, pan));
  }
  /** Ruido continuo filtrado: devuelve su volumen. */
  cama(filtros, velocidad) {
    const s = this.ctx.createBufferSource(); s.buffer = this.ruido; s.loop = true; s.playbackRate.value = velocidad; let n = s; for (const [f, tipo] of filtros) { const q = this.ctx.createBiquadFilter(); q.type = tipo; q.frequency.value = f; q.Q.value = 0.5; n = n.connect(q); }
    const g = this.ctx.createGain(); g.gain.value = 0; n.connect(g).connect(this.salida); s.start(0, Math.random() * 4); return g.gain;
  }
  grillo(f, ritmo, pan) {
    const { ctx } = this, sr = ctx.sampleRate, ciclos = 7, n = Math.round((ciclos / ritmo) * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let c = 0; c < ciclos; c++) { const pulsos = 3 + (c % 3 === 0), ini = ((c + 0.12 * Math.sin(c * 2.3)) / ritmo) * sr; for (let p = 0; p < pulsos; p++) for (let i = 0, m = Math.round(0.026 * sr), k = Math.round(ini + p * 0.042 * sr); i < m; i++) if (k + i >= 0 && k + i < n) d[k + i] = Math.sin((6.2832 * f * i) / sr) * Math.sin((Math.PI * i) / m) ** 2 * (0.7 + 0.1 * p); }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(this.lado(pan)); s.start(0, Math.random() * 2); return g.gain;
  }
  lado(pan) { if (!this.ctx.createStereoPanner) return this.salida; const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.salida); return p; }
  /** Golpe corto de ruido: pisadas, lamidas, tierra, croquetas. */
  toque(en, { vol, dur, bajo, alto, pan = 0, ataque = 0.004 }) {
    if (vol < 0.0006 || this.voces > 28) return; const { ctx } = this, s = ctx.createBufferSource(), a = ctx.createBiquadFilter(), z = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.ruido; a.type = 'highpass'; a.frequency.value = bajo; z.type = 'lowpass'; z.frequency.value = alto;
    g.gain.setValueAtTime(0, en); g.gain.linearRampToValueAtTime(vol, en + ataque); g.gain.exponentialRampToValueAtTime(vol * 0.002, en + dur); s.connect(a).connect(z).connect(g).connect(this.lado(pan)); this.voces++; s.onended = () => this.voces--; s.start(en, Math.random() * 4, dur + 0.02);
  }
  /** Tono con curva de frecuencia: trinos, gotas y botes. */
  tono(en, { vol, dur, f, curva, pan = 0, golpe = false }) {
    if (vol < 0.0006 || this.voces > 28) return; const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f, en); curva.forEach((k, i) => o.frequency.linearRampToValueAtTime(f * k, en + (dur * (i + 1)) / curva.length));
    g.gain.setValueAtTime(0, en); if (golpe) { g.gain.linearRampToValueAtTime(vol, en + 0.004); g.gain.exponentialRampToValueAtTime(vol * 0.002, en + dur); } else { g.gain.linearRampToValueAtTime(vol, en + dur * 0.4); g.gain.linearRampToValueAtTime(0, en + dur); }
    o.connect(g).connect(this.lado(pan)); this.voces++; o.onended = () => this.voces--; o.start(en); o.stop(en + dur + 0.02);
  }
  trino(en, vol, pan) { const f = entre(2600, 4300), n = 2 + Math.floor(Math.random() * 4), paso = entre(0.11, 0.15), forma = Math.random() < 0.5 ? [1.22, 0.92] : [1.18, 0.95, 1.15, 0.9]; for (let k = 0; k < n; k++) this.tono(en + k * paso, { vol, dur: entre(0.055, 0.11), f, curva: forma, pan }); }

  /**
   * @param t segundo del reloj de audio
   * @param o { noche 0..1, orilla: metros al agua, mar: metros al mar, pisadas: [{ d, pan, vel }], bote: { d, pan, fuerza }, mascotas: [{ d, pan, gesto, dormida }] }
   */
  cuadro(t, dt, o) {
    this.t += dt; const s = this.t, poner = (p, v) => p.setTargetAtTime(v, t, 0.25), racha = 0.5 + 0.5 * Math.sin(s * 0.43 + 1) * Math.sin(s * 0.19), dia = 1 - o.noche, abierto = this.mar ? 0.6 : 1;
    poner(this.viento, db(-25) * (0.45 + 0.75 * racha)); poner(this.hojas, db(-38) * (0.25 + 1.6 * racha ** 2) * abierto * (this.lugar === 'bosque' ? 1.6 : 1));
    poner(this.agua, db(-27) * (0.85 + 0.15 * Math.sin(s * 2.7) * Math.sin(s * 1.9)) / (1 + (o.orilla / 2.2) ** 2));
    if (this.mar) { const cerca = 1 / (1 + (Math.max(0, o.mar) / 11) ** 2), v = Math.max(0, Math.sin(s * 0.72)) ** 1.5 * (0.75 + 0.25 * Math.sin(s * 0.17)), e = Math.max(0, Math.sin(s * 0.72 - 0.75)) ** 2; poner(this.ola, db(-13) * (0.22 + v) * cerca); poner(this.espuma, db(-28) * (0.1 + e) * cerca); }
    this.grillos.forEach((g, i) => poner(g, db(-21 - i * 3) * lim01(o.noche * 1.4 - 0.3) * (0.75 + 0.25 * Math.sin(s * 0.23 + i * 2)) * (this.mar ? 0.4 : 1)));
    if ((this.pajaro -= dt) < 0) { this.pajaro = entre(0.9, 3.4) * (this.mar ? 2.2 : this.lugar === 'bosque' ? 0.7 : 1); if (dia > 0.35) this.trino(t + 0.03, db(entre(-28, -17)) * dia, entre(-0.85, 0.85)); }
    if (Math.random() < dt * 1.6 && o.orilla < 5) this.tono(t + 0.01, { vol: db(-25) / (1 + (o.orilla / 2) ** 2), dur: entre(0.05, 0.09), f: entre(500, 1100), curva: [1.5], golpe: true, pan: entre(-0.4, 0.4) }); // gotas
    const cae = (d) => 1 / (1 + (d / 2.4) ** 2);
    for (const p of o.pisadas) this.toque(t + 0.005, { vol: db(-11) * cae(p.d) * (0.45 + 0.35 * Math.min(p.vel, 3)), dur: 0.075, bajo: 260, alto: 1500 + 500 * Math.random(), pan: p.pan });
    if (o.bote) { this.tono(t + 0.005, { vol: db(-15) * cae(o.bote.d) * lim01(o.bote.fuerza / 3), dur: 0.11, f: 230, curva: [0.6], golpe: true, pan: o.bote.pan }); this.toque(t + 0.005, { vol: db(-24) * cae(o.bote.d) * lim01(o.bote.fuerza / 3), dur: 0.03, bajo: 900, alto: 5000, pan: o.bote.pan }); }
    this.golpe -= dt; if (this.golpe > 0) return;
    for (const m of o.mascotas) {
      const k = cae(m.d), pan = m.pan, x = t + 0.01; let otro = 0;
      if (m.gesto === 'beber') { this.toque(x, { vol: db(-13) * k, dur: 0.075, bajo: 600, alto: 3200, pan }); this.tono(x + 0.01, { vol: db(-19) * k, dur: 0.07, f: 430, curva: [2.4], golpe: true, pan }); otro = entre(0.25, 0.31); }
      else if (m.gesto === 'comer') { for (let i = 0; i < 3; i++) this.toque(x + i * entre(0.018, 0.035), { vol: db(-14) * k * entre(0.5, 1), dur: 0.028, bajo: 1300, alto: 5200, pan, ataque: 0.001 }); otro = entre(0.3, 0.46); }
      else if (m.gesto === 'cavar') { this.toque(x, { vol: db(-11) * k, dur: 0.15, bajo: 350, alto: 2600, pan, ataque: 0.03 }); otro = 0.192; }
      else if (m.gesto === 'olfatear') { this.toque(x, { vol: db(-20) * k, dur: 0.075, bajo: 1500, alto: 4200, pan, ataque: 0.03 }); otro = Math.random() < 0.18 ? 0.7 : entre(0.16, 0.24); }
      else if (m.gesto === 'jadear') { this.toque(x, { vol: db(-20) * k, dur: 0.15, bajo: 700, alto: 2600, pan, ataque: 0.05 }); otro = 0.192; }
      else if (m.dormida) { this.toque(x, { vol: db(-22) * k, dur: 1.5, bajo: 250, alto: 900, pan, ataque: 0.7 }); otro = 4.17; }
      if (otro) { this.golpe = otro; break; }
    }
  }
  /** Sube o baja todo sin cortes bruscos. */
  volumen(v, seg = 0.6) { const g = this.salida.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, seg / 3); }
}
