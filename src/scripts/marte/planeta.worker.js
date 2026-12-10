// Worker del planeta: arma los trozos del quadtree (relieve + normales + color) fuera del hilo principal,
// así el celular no se congela al bajar o subir. Devuelve los arreglos como transferibles (sin copiar).
import { crearRelieve, construirNodo } from './relieve.js';

let rel = null;
self.onmessage = (e) => {
  const m = e.data;
  if (m.tipo === 'sitio') { rel = crearRelieve(m.sitio); return; }
  if (m.tipo === 'mola' && rel) { rel.usarMola(m.datos); return; } // relieve real (opcional)
  if (m.tipo === 'nodo' && rel) {
    const r = construirNodo(rel, m);
    self.postMessage({ id: m.id, ...r }, [r.pos.buffer, r.nor.buffer, r.col.buffer]);
  }
};
