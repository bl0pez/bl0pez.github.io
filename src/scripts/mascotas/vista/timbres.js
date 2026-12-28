// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Fabrica los sonidos del mundo: cada uno es una muestra calculada a partir de cómo suena de verdad (burbujas, hojas que se rozan, sílabas de un canto).
// No descarga nada. Son cuentas largas, así que `sonido.js` lo ejecuta en un Worker y la imagen no se detiene.
const PI2 = Math.PI * 2, SR = 32000;
function azar(s) { let a = s >>> 0; const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return Object.assign(f, { entre: (a, b) => a + f() * (b - a), uno: (l) => l[Math.floor(f() * l.length)] }); }
const seg = (s, sr = SR) => new Float32Array(Math.round(s * sr));

// ---------- herramientas
/** Filtro de segundo orden sobre la propia muestra. */
function filtro(d, tipo, f, q = 0.707, sr = SR) {
  const w = (PI2 * Math.min(f, sr * 0.45)) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q); let b0, b1, b2; const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (tipo === 'bajo') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (tipo === 'alto') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else { b0 = al; b1 = 0; b2 = -al; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; } return d;
}
const blanco = (r, s, sr = SR) => seg(s, sr).map(() => r() * 2 - 1);
function rosa(r, s, sr = SR) { const d = seg(s, sr); let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; d[i] = (a + b + c + w * 0.1848) * 0.2; } return d; }
/** Curva lenta e irregular entre 0 y 1, como una racha: `paso` segundos entre un punto y el siguiente. Empieza y termina igual. */
function vaiven(r, n, paso, sr = SR) { const k = Math.max(2, Math.round(n / (paso * sr))), p = Array.from({ length: k }, () => r()); return (i) => { const u = (i / n) * k, j = Math.floor(u), f = u - j, t = f * f * (3 - 2 * f); return p[j % k] * (1 - t) + p[(j + 1) % k] * t; }; }
/** Une el final con el principio para que el bucle no se note. */
function bucle(d, cruce = 1, sr = SR) { const x = Math.round(cruce * sr), n = d.length - x, s = d.slice(0, n); for (let i = 0; i < x; i++) { const u = i / x; s[i] = d[i] * Math.sqrt(u) + d[n + i] * Math.sqrt(1 - u); } return s; }
/** Lleva un grupo de canales al mismo volumen: por energía (fondos) o por pico (golpes). */
function nivel(canales, { rms, pico }) { let e = 0, p = 0, n = 0; for (const d of canales) for (let i = 0; i < d.length; i++) { e += d[i] * d[i]; p = Math.max(p, Math.abs(d[i])); n++; } const k = rms ? rms / Math.sqrt(e / n || 1) : pico / (p || 1); for (const d of canales) for (let i = 0; i < d.length; i++) d[i] *= k; return canales; }
const lados = (pan) => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
/** Un granito: un roce brevísimo con algo de tono. Miles forman hojas, espuma o pasto pisado. En un bucle da la vuelta. */
function grano(cs, r, en, { f, dur, vol, pan = 0, tono = 0.5, vuelta = false }) { const n = cs[0].length, m = Math.round(dur * SR), g = cs.length > 1 ? lados(pan) : [1], w = (PI2 * f) / SR, k = 5 / m, fase = r() * 6.28; let ini = Math.round(en * SR); for (let i = 0; i < m; i++, ini++) { if (ini >= n) { if (!vuelta) return; ini -= n; } const x = vol * Math.exp(-i * k) * Math.min(1, i / 6) * (Math.sin(w * i + fase) * tono + (r() * 2 - 1) * (1 - tono)); for (let c = 0; c < cs.length; c++) cs[c][ini] += x * g[c]; } }

// ---------- fondos en estéreo
function viento(r) { return nivel([0, 1].map(() => { const d = filtro(filtro(rosa(r, 13), 'alto', 70), 'bajo', 900, 0.5), v = vaiven(r, d.length, 1.1), w = vaiven(r, d.length, 0.23); for (let i = 0; i < d.length; i++) d[i] *= 0.45 + 0.8 * v(i) + 0.18 * w(i); return bucle(d); }), { rms: 0.1 }); }
function hojas(r) {
  const cs = [seg(9), seg(9)], v = vaiven(r, 9000, 0.8, 1000); for (let k = 0; k < 9000; k++) { const en = r() * 9; if (r() > 0.25 + v(en * 1000)) continue; grano(cs, r, en, { f: 2200 + 6500 * r() ** 1.3, dur: r.entre(0.0015, 0.008), vol: 0.12 + r() ** 4, pan: r.entre(-0.95, 0.95), tono: 0.25, vuelta: true }); }
  cs.forEach((d) => { const f = bucle(filtro(rosa(r, 10), 'alto', 2600, 0.6)); for (let i = 0; i < d.length; i++) d[i] += f[i] * 0.22; filtro(d, 'bajo', 8200, 0.6); }); return nivel(cs, { rms: 0.1 });
}
/** Agua que se mueve: cada burbuja suena según su tamaño y sube un poco de tono al cerrarse. */
function agua(r) {
  const cs = [seg(9), seg(9)], n = cs[0].length, v = vaiven(r, 9000, 0.35, 1000);
  for (let k = 0; k < 1500; k++) { const en = r() * 9; if (r() > 0.2 + v(en * 1000)) continue; const ra = 0.0011 + 0.0062 * r() ** 1.7, f = 3.1 / ra, d = 0.13 / ra + 0.0072 * ra ** -1.5, sube = r() < 0.6 ? d * r.entre(0.05, 0.16) : 0, m = Math.min(4200, Math.round((5 / d) * SR)), g = lados(r.entre(-0.8, 0.8)), vol = r() ** 2.2 * (ra / 0.007) ** 0.6; let fase = r() * 6.28, i0 = Math.round(en * SR);
    for (let i = 0; i < m; i++) { const t = i / SR; fase += (PI2 * f * (1 + sube * t)) / SR; const x = vol * Math.exp(-d * t) * Math.min(1, i / 20) * Math.sin(fase), j = (i0 + i) % n; cs[0][j] += x * g[0]; cs[1][j] += x * g[1]; } }
  cs.forEach((d) => { const f = bucle(filtro(filtro(rosa(r, 10), 'alto', 300), 'bajo', 1500)), w = vaiven(r, n, 0.6); for (let i = 0; i < n; i++) d[i] += f[i] * (0.04 + 0.08 * w(i)); }); return nivel(cs, { rms: 0.1 });
}
/** Espuma del mar: siseo hecho de muchísimas burbujas que revientan. */
function espuma(r) { const cs = [seg(7), seg(7)]; for (let k = 0; k < 15000; k++) grano(cs, r, r() * 7, { f: 1800 + 6500 * r(), dur: r.entre(0.001, 0.004), vol: 0.1 + r() ** 3, pan: r.entre(-1, 1), tono: 0.3, vuelta: true }); cs.forEach((d) => { const f = bucle(filtro(blanco(r, 8), 'alto', 1500, 0.6)); for (let i = 0; i < d.length; i++) d[i] += f[i] * 0.1; }); return nivel(cs, { rms: 0.1 }); }
function oleaje(r) { return nivel([0, 1].map(() => { const d = rosa(r, 11), p = filtro(rosa(r, 11), 'bajo', 160); for (let i = 0; i < d.length; i++) d[i] = d[i] * 0.7 + p[i] * 1.1; return bucle(filtro(d, 'alto', 45)); }), { rms: 0.1 }); }
/** Varios grillos cerca, cada uno con su tono, su ritmo y sus descansos, y muchos más a lo lejos. */
function grillos(r) {
  const L = 12, cs = [seg(L), seg(L)], n = cs[0].length;
  for (let g = 0; g < 34; g++) { const cerca = g < 6, f = r.entre(4050, 5250), ritmo = r.entre(1.7, 2.9), pul = r.uno([3, 3, 4]), sep = r.entre(0.024, 0.031), vol = cerca ? r.entre(0.35, 1) : r.entre(0.03, 0.1), l = lados(r.entre(-0.95, 0.95)), canta = vaiven(r, 1000, 0.18, 1000);
    for (let t = r() / ritmo; t < L; t += r.entre(0.94, 1.06) / ritmo) { if (canta((t / L) * 1000) < 0.36) continue; const fuerza = vol * r.entre(0.8, 1);
      for (let p = 0; p < pul; p++) { const m = Math.round(r.entre(0.013, 0.017) * SR), i0 = Math.round((t + p * sep) * SR), a = fuerza * (0.62 + 0.38 * (p / (pul - 1))); let fase = 0; for (let i = 0; i < m; i++) { const u = i / m; fase += (PI2 * f * (1.012 - 0.03 * u)) / SR; const x = a * Math.sin(Math.PI * u ** 0.7) ** 1.6 * (Math.sin(fase) + 0.06 * Math.sin(2 * fase)), j = (i0 + i) % n; cs[0][j] += x * l[0]; cs[1][j] += x * l[1]; } } } }
  return nivel(cs, { rms: 0.05 });
}

// ---------- cantos
/** Una sílaba. `f`: tonos por los que pasa (Hz). `arm`: fuerza de cada armónico. */
function silaba(d, r, en, dur, f, { vol = 1, arm = [1, 0.1, 0.03], vib = 0, ritmo = 28, soplo = 0.015, ataque = 0.18, cola = 0.35, aspero = 0 } = {}) {
  const n = Math.round(dur * SR), i0 = Math.round(en * SR), k = f.length - 1, g = r() * 6.28; let fase = 0, tembl = 0;
  for (let i = 0; i < n && i0 + i < d.length; i++) { const u = i / n, q = u * k, j = Math.min(k - 1, Math.floor(q)), s = q - j, t = s * s * (3 - 2 * s), t1 = i / SR; tembl += (r() * 2 - 1 - tembl) * 0.004; const hz = (f[j] + (f[j + 1] - f[j]) * t) * (1 + vib * Math.sin(PI2 * ritmo * t1 + g) + tembl * 0.05); fase += (PI2 * hz) / SR;
    let x = 0; for (let a = 0; a < arm.length; a++) x += arm[a] * Math.sin(fase * (a + 1)); x += (r() * 2 - 1) * soplo; const e = Math.min(1, u / ataque) * Math.min(1, (1 - u) / cola); d[i0 + i] += vol * x * e * e * (3 - 2 * e) * (1 + tembl * 3) * (aspero ? 1 - aspero * (0.5 + 0.5 * Math.sin(PI2 * 62 * t1)) : 1); }
  return en + dur;
}
const CANTOS = {
  // Dos o tres silbidos limpios y un trino que baja
  chincol(r) { const d = seg(2.6), b = r.entre(0.92, 1.08); let t = 0.02; for (const [a, z, l] of r.uno([[[4100, 4250, 0.27], [5050, 4750, 0.29], [3650, 3480, 0.24]], [[3500, 3620, 0.3], [4600, 4480, 0.33]], [[4700, 4550, 0.22], [3900, 3800, 0.22], [4900, 4600, 0.3]]])) t = silaba(d, r, t, l, [a * b * 0.97, a * b, z * b, z * b * 0.96], { vol: 0.8, arm: [1, 0.05, 0.02] }) + r.entre(0.05, 0.09); const n = 9 + Math.floor(r() * 6), f = r.entre(4700, 5400) * b; for (let i = 0; i < n; i++) { const k = f * (1 - (0.32 * i) / n); silaba(d, r, t, 0.05, [k * 1.12, k, k * 0.8], { vol: 0.85 * (1 - 0.45 * (i / n)), arm: [1, 0.07] }); t += 0.063; } return d; },
  // Frase líquida y pausada, entre 1,7 y 3,3 kHz
  zorzal(r) { const d = seg(2.7); let t = 0.02; const n = 5 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const a = r.entre(1750, 2900), l = r.entre(0.09, 0.24), forma = r.uno([[1, 1.18, 0.96], [1.15, 0.94, 1.08], [0.92, 1.1, 1.22, 1], [1.2, 1.02, 0.9], [1, 1.12, 0.98, 1.14, 0.95]]); t = silaba(d, r, t, l, forma.map((k) => a * k), { vol: r.entre(0.55, 1), arm: [1, 0.16, 0.05], vib: r() < 0.3 ? 0.02 : 0 }) + r.entre(0.035, 0.12); if (t > 2.3) break; } silaba(d, r, t, 0.1, [4200, 5200, 4600], { vol: 0.22 }); return d; },
  // Gorjeo rápido y revuelto
  chercan(r) { const d = seg(2.1); let t = 0.02; while (t < 1.75) { const a = r.entre(2900, 5600), veces = r.uno([1, 1, 2, 3, 5]), l = r.entre(0.032, 0.075), forma = r.uno([[1.25, 0.85], [0.85, 1.2], [1, 1.25, 0.9], [1.2, 0.9, 1.15]]); for (let k = 0; k < veces; k++) t = silaba(d, r, t, l, forma.map((q) => a * q), { vol: r.entre(0.5, 1), arm: [1, 0.12, 0.04] }) + r.entre(0.012, 0.03); } return d; },
  gorrion(r) { const d = seg(2.4); let t = 0.02; for (let i = 0, n = 2 + Math.floor(r() * 3); i < n && t < 2.2; i++) { const a = r.entre(2500, 3100), l = r.entre(0.07, 0.13); silaba(d, r, t, l, [a, a * 1.55, a * 1.35, a * 0.9], { vol: r.entre(0.6, 1), arm: [1, 0.35, 0.16, 0.06], soplo: 0.03, ataque: 0.1 }); t += l + r.entre(0.24, 0.6); } return d; },
  tortola(r) { const d = seg(3.4), b = r.entre(0.94, 1.06); for (let v = 0; v < 2; v++) { const o = 0.03 + v * 1.7, p = { arm: [1, 0.1, 0.03], soplo: 0.02, ataque: 0.3, cola: 0.45 }; silaba(d, r, o, 0.2, [470 * b, 520 * b, 500 * b], { ...p, vol: 0.55 }); silaba(d, r, o + 0.27, 0.6, [500 * b, 575 * b, 545 * b, 500 * b], { ...p, vol: 1 }); silaba(d, r, o + 1, 0.36, [480 * b, 500 * b, 455 * b], { ...p, vol: 0.6 }); } return filtro(d, 'bajo', 1700); },
  gaviota(r) { const d = seg(3), b = r.entre(0.9, 1.12); let t = 0.02; for (let i = 0, n = 3 + Math.floor(r() * 4); i < n && t < 2.6; i++) { const l = r.entre(0.22, 0.42) * (1 - i * 0.06); silaba(d, r, t, l, [820 * b, 1450 * b, 1330 * b, 950 * b], { vol: 1 - i * 0.12, arm: [0.7, 1, 0.65, 0.4, 0.22, 0.1], soplo: 0.05, aspero: 0.35, ataque: 0.12 }); t += l + r.entre(0.06, 0.14); } return filtro(d, 'alto', 500); },
  buho(r) { const d = seg(3.2), b = r.entre(0.94, 1.05), p = { arm: [1, 0.12, 0.05], soplo: 0.02, ataque: 0.25, cola: 0.5 }; silaba(d, r, 0.03, 0.34, [340 * b, 365 * b, 350 * b], { ...p, vol: 0.8 }); silaba(d, r, 0.95, 0.16, [350 * b, 360 * b], { ...p, vol: 0.5 }); silaba(d, r, 1.2, 0.95, [345 * b, 372 * b, 360 * b, 330 * b], { ...p, vol: 1, vib: 0.012, ritmo: 6 }); return filtro(d, 'bajo', 1100); },
  rana(r) { const d = seg(1.4), f = r.entre(1350, 1900), n = 14 + Math.floor(r() * 12), p = r.entre(0.026, 0.034); for (let i = 0; i < n; i++) silaba(d, r, 0.02 + i * p, p * 0.8, [f * 0.94, f, f * 0.97], { vol: Math.min(1, 0.25 + i / 7), arm: [1, 0.3, 0.2, 0.08], ataque: 0.1, cola: 0.7 }); return d; },
};

// ---------- lo que hace la mascota
/** Soplido con dos resonancias, como el aire al pasar por la nariz o la boca. */
function soplo(d, r, en, dur, f1, f2, { vol = 1, ataque = 0.35, q = 1.6, grave = 0 } = {}) { const n = blanco(r, dur + 0.02), a = filtro(n.slice(), 'banda', f1, q), b = filtro(n, 'banda', f2, q * 1.3), i0 = Math.round(en * SR), m = Math.round(dur * SR); let fase = 0; for (let i = 0; i < m && i0 + i < d.length; i++) { const u = i / m, e = Math.sin((Math.PI * (u < ataque ? u / ataque : 1 + (u - ataque) / (1 - ataque))) / 2) ** 2; fase += (PI2 * (68 + 10 * Math.sin(u * 9))) / SR; d[i0 + i] += vol * e * (a[i] + b[i] * 0.55) * (1 + grave * Math.max(0, Math.sin(fase))); } return d; }
const GOLPES = {
  pasto(r) { const d = seg(0.17), n = 9 + Math.floor(r() * 9); for (let i = 0; i < n; i++) grano([d], r, 0.004 + 0.085 * r() ** 1.3, { f: r.entre(1300, 5200), dur: r.entre(0.004, 0.016), vol: r.entre(0.12, 0.6), tono: 0.12 }); const p = filtro(blanco(r, 0.17), 'bajo', 190); for (let i = 0; i < d.length; i++) d[i] += p[i] * 4.2 * Math.min(1, i / 60) * Math.exp(-i / 700); return filtro(d, 'bajo', 5200, 0.6); },
  arena(r) { const d = seg(0.2); for (let i = 0; i < 70; i++) grano([d], r, 0.004 + 0.12 * r() ** 1.2, { f: r.entre(700, 3600), dur: r.entre(0.003, 0.009), vol: r.entre(0.05, 0.3), tono: 0.08 }); const p = filtro(blanco(r, 0.2), 'bajo', 150); for (let i = 0; i < d.length; i++) d[i] += p[i] * 3.4 * Math.min(1, i / 80) * Math.exp(-i / 900); return filtro(d, 'bajo', 3800, 0.6); },
  lamida(r) { const d = seg(0.2), f = r.entre(330, 480); for (let i = 0; i < 5; i++) grano([d], r, 0.002 + r() * 0.014, { f: r.entre(1200, 3800), dur: 0.006, vol: 0.3, tono: 0.2 }); silaba(d, r, 0.018, 0.055, [f, f * 1.5, f * 2.6], { vol: 0.8, arm: [1, 0.1], ataque: 0.08, cola: 0.7 }); silaba(d, r, r.entre(0.09, 0.12), 0.03, [f * 2.4, f * 3.6], { vol: 0.25, arm: [1], ataque: 0.05, cola: 0.9 }); return d; },
  croqueta(r) { const d = seg(0.16); for (let i = 0, n = 5 + Math.floor(r() * 7); i < n; i++) grano([d], r, 0.003 + 0.09 * r() ** 1.4, { f: r.entre(1500, 5600), dur: r.entre(0.003, 0.011), vol: r.entre(0.3, 1), tono: 0.4 }); for (let i = 0; i < 3; i++) grano([d], r, r() * 0.05, { f: r.entre(260, 520), dur: 0.03, vol: 0.5, tono: 0.6 }); return d; },
  cava(r) { const d = seg(0.42); for (let i = 0; i < 90; i++) { const u = r(); grano([d], r, 0.01 + 0.13 * u, { f: r.entre(500, 3200), dur: r.entre(0.004, 0.014), vol: 0.15 + 0.6 * u * r(), tono: 0.1 }); } for (let i = 0; i < 26; i++) grano([d], r, 0.17 + 0.22 * r(), { f: r.entre(900, 4200), dur: 0.004, vol: 0.05 + 0.22 * r() ** 2, tono: 0.15 }); return filtro(d, 'alto', 180); },
  olfateo(r) { const d = seg(0.17); return soplo(d, r, 0.005, r.entre(0.075, 0.12), r.entre(1500, 2100), r.entre(3200, 4300), { ataque: 0.6 }); },
  jadeo(r) { const d = seg(0.4); soplo(d, r, 0.005, 0.15, 1250, 2900, { vol: 0.7, ataque: 0.5, q: 1.2 }); return soplo(d, r, 0.18, 0.19, 820, 2100, { vol: 1, ataque: 0.25, q: 1.2 }); },
  respira(r) { const d = seg(4.1); soplo(d, r, 0.02, 1.35, r.entre(620, 760), 1500, { vol: 0.75, ataque: 0.6, grave: r() < 0.4 ? 0.9 : 0.15 }); return soplo(d, r, 1.6, 1.9, r.entre(420, 520), 1050, { vol: 1, ataque: 0.25 }); },
  bote(r) { const d = seg(0.24); silaba(d, r, 0.001, 0.11, [235, 170, 120], { vol: 1, arm: [1, 0.35, 0.12], ataque: 0.03, cola: 0.92 }); for (let i = 0; i < 12; i++) grano([d], r, 0.002 + 0.05 * r(), { f: r.entre(1200, 4600), dur: 0.007, vol: r.entre(0.05, 0.25), tono: 0.15 }); return d; },
  // La chapita del collar cuando corre
  chapita(r) { const d = seg(0.35); for (let k = 0; k < 2; k++) { const o = Math.round((0.002 + k * r.entre(0.03, 0.06)) * SR), f = r.entre(4600, 5400); [1, 1.47, 2.09, 2.56].forEach((m, j) => { for (let i = 0; o + i < d.length; i++) d[o + i] += (Math.sin((PI2 * f * m * i) / SR) * Math.exp(-i / (SR * (0.055 / (j + 1))))) / (j + 1.4) * (k ? 0.5 : 1); }); } return d; },
};
/** Eco de un lugar abierto: unas pocas vueltas sueltas y una cola suave y apagada. */
function eco(r, sr) { return nivel([0, 1].map(() => { const d = new Float32Array(Math.round(1.5 * sr)); for (let i = Math.round(0.03 * sr); i < d.length; i++) d[i] = (r() * 2 - 1) * Math.exp(-i / (0.26 * sr)) * 0.35; for (let k = 0; k < 9; k++) d[Math.round(r.entre(0.018, 0.21) * sr)] += r.entre(-1, 1) * 2.4; filtro(d, 'bajo', 3400, 0.6, sr); return filtro(d, 'alto', 220, 0.7, sr); }), { rms: 1 / Math.sqrt(1.5 * sr) }); } // energía total 1: el volumen lo decide quien lo usa

/** Las muestras de `nombres` (o todas): { nombre: [{ sr, canales }, ...variantes] }. `sr` es la del reloj de audio: el eco la necesita. */
export function fabricar(sr = 48000, nombres = null) {
  const quiere = ([n]) => !nombres || nombres.includes(n);
  const t = {}, uno = (n, f, i) => (t[n] = [{ sr: SR, canales: f(azar(i * 977 + 13)) }]);
  Object.entries({ viento, hojas, agua, espuma, oleaje, grillos }).filter(quiere).forEach(([n, f], i) => uno(n, f, i));
  Object.entries(CANTOS).filter(quiere).forEach(([n, f], i) => (t[n] = [0, 1, 2, 3].map((k) => ({ sr: SR, canales: nivel([f(azar(i * 131 + k * 17 + 5))], { pico: 0.8 }) }))));
  Object.entries(GOLPES).filter(quiere).forEach(([n, f], i) => (t[n] = Array.from({ length: n === 'pasto' || n === 'arena' ? 8 : 5 }, (_, k) => ({ sr: SR, canales: nivel([f(azar(i * 211 + k * 29 + 3))], { pico: 0.8 }) }))));
  t.eco = [{ sr, canales: eco(azar(77), sr) }]; return t;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => { const t = fabricar(e.data.sr, e.data.nombres), traspaso = Object.values(t).flat().flatMap((v) => v.canales.map((c) => c.buffer)); self.postMessage(t, traspaso); };
