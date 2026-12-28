// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Los trabajos largos: armar un cuerpo y calcular lo que vivió una mascota. Corre en un Worker, así la página no se traba. No usa three.
import { construirCuerpo } from './cuerpo.js';
import { vivir } from './vida.js';

const OFICIOS = { cuerpo: ({ ficha, opciones }) => construirCuerpo(ficha, opciones), vida: vivir };
export const hacer = (que, datos) => OFICIOS[que](datos);

const memoria = (x, l = new Set()) => { if (ArrayBuffer.isView(x)) l.add(x.buffer); else if (x && typeof x === 'object') for (const v of Object.values(x)) memoria(v, l); return l; };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: { n, que, datos } }) => {
  try { const r = hacer(que, datos); self.postMessage({ n, r }, [...memoria(r)]); } catch (e) { self.postMessage({ n, error: String(e) }); }
};
