// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Reparte los trabajos largos entre uno o dos Workers. Si el navegador no puede usarlos, los hace aquí mismo, de a uno y dejando respirar a la página.
const cola = [], obreros = []; let cuantos = 0, sinObreros = false, aqui = false, descanso = 0;
const TOPE = Math.max(1, Math.min(2, (globalThis.navigator?.hardwareConcurrency ?? 4) - 2));

/** @param urgente pasa delante de lo que está esperando */
export function encargar(que, datos, urgente = false) {
  return new Promise((ok, mal) => { cola[urgente ? 'unshift' : 'push']({ n: ++cuantos, que, datos, ok, mal }); repartir(); });
}

async function hacerAqui() {
  if (aqui) return; aqui = true; const { hacer } = await import('./taller.js');
  for (let t; (t = cola.shift()); ) { await new Promise((ok) => setTimeout(ok)); try { t.ok(hacer(t.que, t.datos)); } catch (e) { t.mal(e); } }
  aqui = false; if (cola.length) hacerAqui();
}
function repartir() {
  clearTimeout(descanso); if (sinObreros) return hacerAqui();
  while (cola.length) {
    let o = obreros.find((x) => !x.tarea);
    if (!o) {
      if (obreros.length >= TOPE) return;
      try { o = { w: new Worker(new URL('./taller.js', import.meta.url), { type: 'module' }), tarea: null }; } catch { return caer(); }
      const yo = o; obreros.push(o); o.w.onerror = () => caer(); // no cargó: lo que tenía vuelve a la cola
      o.w.onmessage = ({ data }) => { const t = yo.tarea; yo.tarea = null; if (t) { if (data.error) t.mal(new Error(data.error)); else t.ok(data.r); } repartir(); };
    }
    o.tarea = cola.shift(); o.w.postMessage({ n: o.tarea.n, que: o.tarea.que, datos: o.tarea.datos });
  }
  if (obreros.every((x) => !x.tarea)) descanso = setTimeout(() => { for (const x of obreros.splice(0)) x.w.terminate(); }, 20000); // sin trabajo, devuelve la memoria
}
function caer() { sinObreros = true; for (const x of obreros.splice(0)) { x.w.terminate(); if (x.tarea) cola.unshift(x.tarea); } hacerAqui(); }
