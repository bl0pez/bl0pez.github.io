// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { Azar, semillaDe } from './azar.js';
import { lim01, mezcla } from './curvas.js';
export const TEMPERAMENTOS = ['tranquilo', 'jugueton', 'valiente', 'independiente', 'nervioso'];
export const GUSTOS = ['pelota', 'perseguir', 'cavar', 'olfatear', 'agua'];
export const RASGOS = ['energia', 'curiosidad', 'sociabilidad', 'actividad', 'confianza', 'timidez'];
// Punto de partida de cada temperamento. Los rasgos que el dueño fije mandan sobre estos.
const BASE = {
    tranquilo: { energia: 0.35, curiosidad: 0.4, sociabilidad: 0.55, actividad: 0.25, confianza: 0.6, timidez: 0.35 },
    jugueton: { energia: 0.85, curiosidad: 0.65, sociabilidad: 0.8, actividad: 0.85, confianza: 0.7, timidez: 0.15 },
    valiente: { energia: 0.7, curiosidad: 0.85, sociabilidad: 0.55, actividad: 0.7, confianza: 0.9, timidez: 0.08 },
    independiente: { energia: 0.55, curiosidad: 0.7, sociabilidad: 0.2, actividad: 0.5, confianza: 0.7, timidez: 0.3 },
    nervioso: { energia: 0.6, curiosidad: 0.45, sociabilidad: 0.35, actividad: 0.55, confianza: 0.2, timidez: 0.85 },
};
/** Completa lo que falte de forma determinista: la misma semilla da siempre el mismo carácter. */
export function crearPersonalidad(semilla, p = {}) {
    const r = new Azar(semilla);
    const temperamento = p.temperamento ?? r.elegir(TEMPERAMENTOS) ?? 'tranquilo';
    const base = BASE[temperamento];
    const rasgo = (k) => {
        const variacion = r.entre(-0.14, 0.14); // se sortea siempre, para que fijar un rasgo no cambie los demás
        return lim01(p[k] ?? base[k] + variacion);
    };
    const [energia, curiosidad, sociabilidad, actividad, confianza, timidez] = RASGOS.map(rasgo);
    const gustos = {};
    for (const g of GUSTOS) {
        const azar = r.entre(0.15, 1);
        gustos[g] = lim01(p.gustos?.[g] ?? azar);
    }
    return { energia, curiosidad, sociabilidad, actividad, confianza, timidez, temperamento, gustos };
}
/** Qué tan parecidos son dos caracteres: base de la primera impresión. */
export function compatibilidad(a, b) {
    const d = Math.abs(a.energia - b.energia) * 0.5 + Math.abs(a.actividad - b.actividad) * 0.3 + Math.abs(a.sociabilidad - b.sociabilidad) * 0.2;
    const miedo = (a.timidez * b.energia + b.timidez * a.energia) * 0.35;
    return mezcla(0.6, -0.5, lim01(d + miedo));
}
export function crearEstado(d) {
    const semilla = d.semilla ?? semillaDe(d.id);
    return {
        esquema: 1,
        id: d.id,
        nombre: d.nombre,
        especie: d.especie,
        personalidad: crearPersonalidad(semilla, d.personalidad),
        necesidades: { hambre: 0.25, sed: 0.25, fatiga: 0.15, sueno: 0.15, aburrimiento: 0.35, curiosidad: 0.5, soledad: 0.3, ...d.necesidades },
        memoria: {
            lugares: {},
            relaciones: {},
            preferencias: {},
            episodios: [{ t: d.ahora, tipo: 'llegada', texto: `${d.nombre} llegó a su nuevo hogar.`, importancia: 1 }],
        },
        escenario: d.escenario,
        posicion: { x: 0, z: 0, rumbo: 0 },
        actividad: null,
        hasta: d.ahora,
        azar: (semilla ^ 0x9e3779b9) >>> 0,
    };
}
