// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { compensar, lim01, mezcla, rango01, sigmoide } from './curvas.js';
import { compatibilidad } from './personalidad.js';
/** Efecto de completar la acción (negativo alivia) y cuánto dura en vivo (s) y fuera de línea (min). */
export const ACCIONES = {
    dormir: { verbo: 'durmió', efecto: { fatiga: -0.9, sueno: -0.95 }, segundos: [16, 26], minutos: [50, 130], agrado: 0.2 },
    descansar: { verbo: 'descansó', efecto: { fatiga: -0.45, sueno: -0.04 }, segundos: [7, 13], minutos: [15, 40], agrado: 0.15 },
    observar: { verbo: 'miró a su alrededor', efecto: { fatiga: -0.06, curiosidad: -0.08 }, segundos: [4, 8], minutos: [6, 20], agrado: 0.05 },
    beber: { verbo: 'tomó agua', efecto: { sed: -0.85 }, segundos: [4, 6.5], minutos: [2, 4], agrado: 0.2 },
    comer: { verbo: 'comió', efecto: { hambre: -0.8, sed: 0.1 }, segundos: [6, 9], minutos: [5, 10], agrado: 0.4 },
    explorar: { verbo: 'exploró', efecto: { curiosidad: -0.4, aburrimiento: -0.2, fatiga: 0.09 }, segundos: [2.5, 4.5], minutos: [10, 30], agrado: 0.35 },
    olfatear: { verbo: 'olfateó', efecto: { curiosidad: -0.22, aburrimiento: -0.1 }, segundos: [2.5, 5], minutos: [4, 10], agrado: 0.25 },
    investigar_sonido: { verbo: 'investigó un ruido', efecto: { curiosidad: -0.25, aburrimiento: -0.1 }, segundos: [2.5, 4], minutos: [3, 8], agrado: 0.2 },
    jugar_pelota: { verbo: 'jugó con la pelota', efecto: { aburrimiento: -0.6, fatiga: 0.22, sed: 0.14 }, segundos: [14, 22], minutos: [10, 25], agrado: 0.6 },
    cavar: { verbo: 'cavó', efecto: { aburrimiento: -0.4, fatiga: 0.1 }, segundos: [4, 7], minutos: [5, 12], agrado: 0.4 },
    perseguir_bicho: { verbo: 'persiguió una mariposa', efecto: { aburrimiento: -0.35, curiosidad: -0.18, fatiga: 0.14 }, segundos: [6, 11], minutos: [4, 10], agrado: 0.45 },
    saludar: { verbo: 'saludó', efecto: { soledad: -0.35, curiosidad: -0.08 }, segundos: [2.4, 3.6], minutos: [3, 8], agrado: 0.3 },
    jugar_con: { verbo: 'jugó', efecto: { soledad: -0.55, aburrimiento: -0.6, fatiga: 0.26, sed: 0.15 }, segundos: [10, 15], minutos: [12, 30], agrado: 0.7 },
    descansar_junto: { verbo: 'descansó', efecto: { soledad: -0.4, fatiga: -0.42 }, segundos: [9, 15], minutos: [20, 45], agrado: 0.4 },
    evitar: { verbo: 'se alejó', efecto: { fatiga: 0.03 }, segundos: [1.5, 2.5], minutos: [3, 8], agrado: -0.2 },
    atender_llamado: { verbo: 'fue cuando lo llamaron', efecto: { soledad: -0.35, aburrimiento: -0.1 }, segundos: [4, 6], minutos: [2, 5], agrado: 0.45 },
    acicalarse: { verbo: 'se acicaló', efecto: { aburrimiento: -0.12, fatiga: -0.08 }, segundos: [6, 11], minutos: [8, 20], agrado: 0.25 },
};
const TODAS = Object.keys(ACCIONES);
const DE_PERRO = TODAS.filter((a) => a !== 'acicalarse');
const DE_GATO = TODAS.filter((a) => a !== 'cavar' && a !== 'jugar_pelota');
/** Lo que puede hacer cada especie, en el orden del catálogo. */
export const accionesDe = (especie) => (especie === 'gato' ? DE_GATO : DE_PERRO);
// Hay una sola pelota, un solo plato y una sola mariposa: si ya van otras, da menos ganas. Sin esto, con muchas mascotas todas corren a lo mismo.
const DE_A_UNA = new Set(['investigar_sonido', 'jugar_pelota', 'perseguir_bicho', 'cavar', 'comer']);
/** Multiplica factores 0..1 con compensación y aplica peso y lo aprendido. */
function puntuar(c, a, peso, factores, con) {
    let prod = 1;
    for (const f of factores)
        prod *= lim01(f);
    const gustoAprendido = 1 + 0.3 * (c.m.preferencias[a] ?? 0);
    const lugar = DE_A_UNA.has(a) ? 1 / (1 + 0.7 * (c.gentio?.(a) ?? 0)) : 1;
    const puntaje = peso * compensar(prod, factores.length) * gustoAprendido * c.reposo(a, con) * lugar;
    return con === undefined ? { accion: a, puntaje } : { accion: a, puntaje, con };
}
const GUSTOS_DE_GATO = ['perseguir', 'olfatear', 'agua'];
/** Lo que más le gusta: a eso se va aunque no esté aburrida, y es lo que la distingue de las demás. Un gato no elige pelota ni cavar. */
export const favorito = (p, especie) => (especie === 'gato' ? GUSTOS_DE_GATO : Object.keys(p.gustos)).reduce((a, b) => (p.gustos[b] > p.gustos[a] ? b : a));
const cercania = (x) => (x === null ? 0 : mezcla(0.55, 1, x));
/** Todas las opciones con su puntaje, de mayor a menor. Una opción en 0 está descartada. */
export function evaluar(c) {
    const { n, p } = c;
    const vigor = 1 - n.fatiga ** 2;
    const ganas = 0.3 + 0.7 * p.actividad;
    const gato = c.especie === 'gato';
    const suyo = favorito(p, c.especie);
    const mas = (g) => (g === suyo ? 1.12 : 1);
    const desde = (g, umbral) => (g === suyo ? umbral - 0.12 : umbral);
    const ops = [
        puntuar(c, 'dormir', 1.05, [sigmoide(n.sueno * 0.8 + c.noche * 0.4 + n.fatiga * 0.15, 11, gato ? 0.54 : 0.6), 1 - c.sonido * 0.9]),
        puntuar(c, 'descansar', 0.9, [sigmoide(n.fatiga, 9, mezcla(0.42, 0.68, p.energia) - (gato ? 0.06 : 0)), 1 - 0.3 * p.actividad]),
        { accion: 'observar', puntaje: (0.13 + 0.2 * (1 - p.actividad)) * c.reposo('observar') },
        puntuar(c, 'beber', 1.05, [sigmoide(n.sed, 13, 0.55), cercania(c.cerca('agua'))]),
        puntuar(c, 'comer', 1.05, [sigmoide(n.hambre, 13, 0.58), cercania(c.cerca('comida'))]),
        puntuar(c, 'explorar', 0.95, [sigmoide(n.curiosidad, 7, 0.4), 0.25 + 0.75 * p.curiosidad, 0.4 + 0.6 * c.novedadZona, vigor, 1 - 0.7 * c.noche]),
        puntuar(c, 'olfatear', 0.85 * (suyo === 'olfatear' ? 1.15 : 0.92), [0.3 + 0.7 * n.curiosidad, c.novedadCerca, 0.3 + 0.7 * p.gustos.olfatear]),
        puntuar(c, 'investigar_sonido', 1.2, [c.sonido, 0.25 + 0.75 * p.curiosidad, 1 - 0.85 * p.timidez, 0.4 + 0.6 * p.confianza]),
        puntuar(c, 'jugar_pelota', 0.95 * mas('pelota'), [sigmoide(n.aburrimiento, 7, desde('pelota', 0.42)), 0.15 + 0.85 * p.gustos.pelota, vigor, ganas, cercania(c.cerca('pelota')), 1 - 0.8 * c.noche]),
        puntuar(c, 'cavar', 0.8 * mas('cavar'), [sigmoide(n.aburrimiento, 7, desde('cavar', 0.5)), p.gustos.cavar, vigor, cercania(c.cerca('tierra'))]),
        puntuar(c, 'perseguir_bicho', (gato ? 1.15 : 0.95) * mas('perseguir'), [c.bicho, 0.15 + 0.85 * p.gustos.perseguir, 0.3 + 0.7 * Math.max(n.aburrimiento, n.curiosidad), vigor, ganas]),
        puntuar(c, 'atender_llamado', gato ? 0.45 + 0.5 * rango01(p.confianza + p.sociabilidad, 1.2, 1.8) : 1.35, [c.llamado, 0.35 + 0.65 * p.confianza, 0.4 + 0.6 * p.sociabilidad]),
    ];
    if (gato) {
        // Se acicala cuando está tranquilo: sin urgencias ni ruidos.
        const calma = (1 - Math.max(n.hambre, n.sed, n.sueno, n.fatiga) ** 2) * (1 - c.sonido);
        ops.push({ accion: 'acicalarse', puntaje: (0.07 + 0.19 * calma) * (1 + 0.3 * (c.m.preferencias.acicalarse ?? 0)) * c.reposo('acicalarse') });
    }
    for (const o of c.otras) {
        const af = o.relacion?.afinidad ?? compatibilidad(p, o.personalidad) * 0.4;
        const conocida = o.relacion?.familiaridad ?? 0;
        const cerca = rango01(o.distancia, 14, 1.5);
        const simpatia = rango01(af, -0.35, 0.45);
        const recelo = 1 - p.timidez * (1 - conocida) * 0.75;
        if (o.disponible) {
            ops.push(puntuar(c, 'saludar', 0.95, [sigmoide(n.soledad, 6, 0.32), 0.15 + 0.85 * p.sociabilidad, simpatia, recelo, mezcla(0.5, 1, cerca)], o.id));
            const invitacion = o.invita ? 1 : 0;
            ops.push(puntuar(c, 'jugar_con', 1.3 + 0.6 * invitacion, [
                Math.max(sigmoide(n.aburrimiento, 7, 0.4), 0.75 * invitacion), 0.2 + 0.8 * p.sociabilidad, rango01(af, -0.1, 0.4), vigor, ganas, recelo,
                conocida > 0 || o.invita ? 1 : 0.25, 1 - 0.8 * c.noche, cerca,
            ], o.id));
        }
        if (o.descansando)
            ops.push(puntuar(c, 'descansar_junto', 1, [sigmoide(n.fatiga + c.noche * 0.2, 8, 0.42), rango01(af, 0.05, 0.5), 0.2 + 0.8 * p.sociabilidad, cerca], o.id));
        // Con muchas alrededor no se la pasa huyendo: después de apartarse de una, tarda en volver a molestarse.
        const amenaza = (0.25 + 0.75 * c.reposo('evitar')) * lim01(rango01(o.distancia, 4.5, 1) * (0.35 + 0.65 * o.agitacion));
        ops.push(puntuar(c, 'evitar', 1.25, [amenaza, p.timidez, 1 - simpatia * (0.3 + 0.7 * conocida), 1 - 0.6 * p.confianza], o.id));
    }
    const suyas = accionesDe(c.especie);
    return ops.filter((o) => suyas.includes(o.accion)).sort((a, b) => b.puntaje - a.puntaje);
}
/** 1 de noche cerrada, 0 de día. `huso` en horas respecto de UTC. */
export function noche(t, huso) {
    const h = (((t / 3_600_000 + huso) % 24) + 24) % 24;
    return h >= 12 ? rango01(h, 20.5, 22.5) : rango01(h, 7.5, 6);
}
