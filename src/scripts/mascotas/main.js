// El mundo de las mascotas. No hay servidor: la vida de cada una se calcula en el navegador desde el día en que llegó,
// así que siempre es la misma historia y sigue avanzando aunque nadie la mire.
import mascotas from '../../data/mascotas.json';
import { avanzar, crearEstado } from './nucleo/index.js';

const DIA = 864e5, huso = -new Date().getTimezoneOffset() / 60, $ = (id) => document.getElementById(id);

function alDia(m, ahora) {
  const e = crearEstado({ id: m.id, nombre: m.nombre, especie: m.especie, escenario: m.lugar, ahora: Date.parse(m.nacimiento), semilla: m.semilla, personalidad: m.personalidad });
  const vecinas = mascotas.filter((o) => o.id !== m.id && o.lugar === m.lugar).map((o) => ({ id: o.id, nombre: o.nombre, personalidad: crearEstado({ ...o, escenario: o.lugar, ahora }).personalidad }));
  for (let t = e.hasta; t < ahora; ) { t = Math.min(t + 6 * DIA, ahora); avanzar(e, t, { huso, vecinas }); } // de a 6 días: un salto mayor resume en vez de contar
  return { apariencia: m.apariencia, estado: e };
}

export function iniciar() {
  const marco = $('mundo'), nombre = $('nombre'), estado = $('estado'), params = new URLSearchParams(location.search);
  let vista, vez = 0;

  async function abrir() {
    const yo = mascotas.find((m) => m.id === location.hash.slice(1)) ?? mascotas[0], mia = ++vez, lienzo = document.createElement('canvas');
    vista?.cerrar(); vista = null; marco.dataset.estado = 'cargando'; marco.style.setProperty('--lugar', `url(/mascotas/${yo.lugar}.webp)`);
    nombre.textContent = yo.nombre; document.title = `${yo.nombre} · Mascotas virtuales`; estado.textContent = `Despertando a ${yo.nombre}…`;
    for (const a of document.querySelectorAll('#quienes a')) a.toggleAttribute('aria-current', a.hash === `#${yo.id}`);
    lienzo.setAttribute('role', 'img'); lienzo.setAttribute('aria-label', `${yo.nombre} en su mundo, en 3D`); $('lienzo').replaceChildren(lienzo);
    try {
      const { crearVista, cuantasCaben, nivelSugerido } = await import('./vista/viva.js'); if (mia !== vez) return;
      const nivel = params.get('nivel') ?? nivelSugerido(), ahora = Date.now(), juntas = [yo, ...mascotas.filter((m) => m !== yo && m.lugar === yo.lugar)].slice(0, cuantasCaben(nivel));
      const nueva = await crearVista({ lienzo, animales: juntas.map((m) => alDia(m, ahora)), nivel, hora: params.has('hora') ? Number(params.get('hora')) : undefined, margen: () => ({ abajo: innerWidth < innerHeight ? 60 : 0 }) });
      if (mia !== vez) return nueva.cerrar();
      vista = nueva; if (params.has('prueba')) window.__vista = vista;
      marco.dataset.estado = 'listo'; estado.textContent = '';
    } catch (e) {
      if (mia !== vez) return;
      console.error(e); marco.dataset.estado = 'sin3d'; estado.textContent = 'Este dispositivo no puede mostrar el 3D.';
    }
  }
  addEventListener('hashchange', abrir);
  abrir();
}
