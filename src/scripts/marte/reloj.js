// Reloj marciano: la base vive en la hora real. Un sol (día de Marte) dura 24 h 39 min 35 s, así que el
// amanecer se corre 39 minutos cada día terrestre. Todos los visitantes calculan lo mismo desde Date.now(),
// por eso ven el mismo momento del día.
export const SOL_MS = 88_775_244;
// Medianoche del sol 0 de la base (elegida para que el Día 1 de la serie, 27-11-2026, empezara al amanecer).
const EPOCA = Date.UTC(2026, 10, 27, 6, 0, 0) - SOL_MS * 0.25;

// `?hora=0.75` (0 = medianoche, 0.5 = mediodía) fija la hora: solo para revisar la escena.
const forzada = (() => {
  try { const v = new URLSearchParams(location.search).get('hora'); return v === null ? null : Number(v) % 1; } catch { return null; }
})();

export function horaMarte(ms = Date.now()) {
  const s = (ms - EPOCA) / SOL_MS;
  const sol = Math.floor(s);
  const fase = forzada ?? s - sol; // 0..1
  const min = Math.floor(fase * 24 * 60);
  return { sol, fase, texto: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}` };
}

// Altura del Sol: -1 (medianoche) .. 1 (mediodía). Amanece en fase 0.25 y se pone en 0.75.
export const alturaSol = (fase) => Math.sin((fase - 0.25) * Math.PI * 2);
export const esDeNoche = (fase) => alturaSol(fase) < -0.06;
