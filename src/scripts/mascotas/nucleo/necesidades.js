// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { lim01 } from './curvas.js';
export const NECESIDADES = ['hambre', 'sed', 'fatiga', 'sueno', 'aburrimiento', 'curiosidad', 'soledad'];
/** Cuánto sube cada urgencia por hora de vida despierta, según el carácter. */
export function ritmoPorHora(p) {
    return {
        hambre: 0.075 * (0.7 + 0.6 * p.actividad),
        sed: 0.11 * (0.7 + 0.6 * p.actividad),
        fatiga: 0.05 * (1.5 - p.energia),
        sueno: 0.055 * (1.35 - 0.6 * p.energia),
        aburrimiento: 0.6 * (0.35 + 1.1 * p.actividad),
        curiosidad: 0.6 * (0.2 + 1.3 * p.curiosidad),
        soledad: 0.28 * (0.1 + 1.6 * p.sociabilidad),
    };
}
/** Avanza las urgencias `horas`. Durmiendo casi todo se frena y no hay aburrimiento. */
export function envejecer(n, p, horas, durmiendo = false) {
    const r = ritmoPorHora(p);
    for (const k of NECESIDADES) {
        const freno = !durmiendo ? 1 : k === 'hambre' || k === 'sed' ? 0.35 : 0;
        n[k] = lim01(n[k] + r[k] * horas * freno);
    }
}
/** Suma un efecto (negativo alivia) escalado por `parte`. */
export function aplicarEfecto(n, efecto, parte = 1) {
    for (const k of NECESIDADES) {
        const e = efecto[k];
        if (e !== undefined)
            n[k] = lim01(n[k] + e * parte);
    }
}
/** Barras para mostrar: 1 es bien, 0 es mal. Usa los nombres que ve el dueño. */
export function bienestar(n) {
    const b = (x) => Math.round((1 - x) * 100) / 100;
    return {
        hambre: b(n.hambre),
        sed: b(n.sed),
        energia: b(n.fatiga),
        descanso: b(n.sueno),
        diversion: b(n.aburrimiento),
        curiosidad: b(n.curiosidad),
        socializacion: b(n.soledad),
    };
}
