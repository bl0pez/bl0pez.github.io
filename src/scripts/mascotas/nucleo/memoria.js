// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { lim, lim01 } from './curvas.js';
export const MAX_EPISODIOS = 60;
const DIA = 86_400_000;
/** Guarda un episodio. Al llenarse olvida lo menos importante y más viejo, no simplemente lo primero. */
export function recordar(m, e) {
    const previo = m.episodios.at(-1);
    // Repetir lo mismo a los pocos minutos no es un recuerdo nuevo.
    if (previo && previo.tipo === e.tipo && previo.con === e.con && previo.lugar === e.lugar && e.t - previo.t < 600_000) {
        previo.t = e.t;
        previo.importancia = Math.max(previo.importancia, e.importancia);
        return;
    }
    m.episodios.push(e);
    if (m.episodios.length <= MAX_EPISODIOS)
        return;
    let peor = 0;
    let valorPeor = Infinity;
    // El último nunca se olvida: acaba de pasar.
    for (let i = 0; i < m.episodios.length - 1; i++) {
        const x = m.episodios[i];
        const valor = x.importancia * 2 + Math.exp(-(e.t - x.t) / (3 * DIA));
        if (valor < valorPeor) {
            valorPeor = valor;
            peor = i;
        }
    }
    m.episodios.splice(peor, 1);
}
export function visitar(m, lugar, t, gusto = 0) {
    const l = m.lugares[lugar];
    if (!l) {
        m.lugares[lugar] = { visitas: 1, ultima: t, gusto: lim(gusto, -1, 1) };
        return true;
    }
    l.visitas++;
    l.ultima = t;
    l.gusto = lim(l.gusto * 0.9 + gusto * 0.1, -1, 1);
    return false;
}
/** 1 si nunca estuvo; se recupera con los días sin ir. */
export function novedad(m, lugar, t) {
    const l = m.lugares[lugar];
    if (!l)
        return 1;
    const dias = Math.max(0, t - l.ultima) / DIA;
    return lim01(0.6 / (1 + l.visitas * 0.5) + 0.5 * (1 - Math.exp(-dias / 2)));
}
/** Aprende qué le gusta según lo bien que le fue. Lento, para que el carácter siga mandando. */
export function aprender(m, accion, resultado) {
    const previa = m.preferencias[accion] ?? 0;
    m.preferencias[accion] = lim(previa + (lim(resultado, -1, 1) - previa) * 0.08, -1, 1);
}
export function relacionCon(m, id) {
    return m.relaciones[id];
}
/** Un encuentro cambia la relación. Las primeras impresiones pesan más que las de siempre. */
export function vincular(m, id, nombre, cambio, t, tipo) {
    const r = (m.relaciones[id] ??= { nombre, afinidad: 0, familiaridad: 0, encuentros: 0, juegos: 0, tensiones: 0, ultimo: t });
    const peso = 1 / (1 + r.familiaridad * 2);
    r.nombre = nombre;
    r.afinidad = lim(r.afinidad + cambio * peso, -1, 1);
    r.familiaridad = lim01(r.familiaridad + 0.08 * (1 - r.familiaridad));
    r.encuentros++;
    if (tipo === 'juego')
        r.juegos++;
    if (tipo === 'tension')
        r.tensiones++;
    r.ultimo = t;
    return r;
}
