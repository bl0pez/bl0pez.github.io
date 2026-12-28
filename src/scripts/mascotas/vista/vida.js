// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Lo que cada mascota vivió desde que llegó. No hay servidor: se calcula, y con la misma fecha da siempre la misma historia.
import { avanzar, compatibilidad, crearEstado, semillaDe, vincular } from '../nucleo/index.js';

const DIA = 864e5, SEMANA = 7 * DIA;

/**
 * Se cuentan en detalle la semana en curso (desde el día en que llegó) y la anterior. De lo de antes solo queda a quién conoce:
 * así cuesta lo mismo una mascota que llegó ayer que una que lleva un año.
 * @param m ficha de la mascota  @param vecinas fichas de las que viven con ella
 */
export function vivir({ m, vecinas = [], ahora, huso }) {
  const nacio = Date.parse(m.nacimiento), semanas = Math.max(0, Math.floor((ahora - nacio) / SEMANA) - 1), desde = nacio + semanas * SEMANA;
  const e = crearEstado({ id: m.id, nombre: m.nombre, especie: m.especie, escenario: m.lugar, ahora: desde, semilla: m.semilla, personalidad: m.personalidad });
  const otras = vecinas.map((o) => ({ id: o.id, nombre: o.nombre, personalidad: crearEstado({ ...o, escenario: o.lugar, ahora }).personalidad }));
  if (semanas) {
    e.azar = (e.azar ^ semillaDe(`${m.id}/${semanas}`)) >>> 0; // cada semana es distinta
    for (const [i, o] of otras.entries()) { const juntas = Math.floor((desde - Math.max(nacio, Date.parse(vecinas[i].nacimiento))) / SEMANA); for (let k = 0; k < Math.min(8, juntas * 2); k++) vincular(e.memoria, o.id, o.nombre, compatibilidad(e.personalidad, o.personalidad) * 0.3 + 0.03, desde - k * DIA, 'saludo'); }
  }
  for (let t = desde; t < ahora; ) { t = Math.min(t + 6 * DIA, ahora); avanzar(e, t, { huso, vecinas: otras }); } // de a 6 días: un salto mayor resume en vez de contar
  return e;
}
