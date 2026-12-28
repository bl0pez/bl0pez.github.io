// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Azar determinista: misma semilla, misma historia. El estado es un número, así que se guarda con la mascota.
export class Azar {
    estado;
    constructor(estado) {
        this.estado = estado;
        this.estado = estado >>> 0;
    }
    /** Número en [0, 1). Algoritmo mulberry32. */
    sig() {
        this.estado = (this.estado + 0x6d2b79f5) >>> 0;
        let t = this.estado;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    entre(a, b) {
        return a + (b - a) * this.sig();
    }
    elegir(xs) {
        return xs.length ? xs[Math.floor(this.sig() * xs.length)] : undefined;
    }
}
/** Semilla estable a partir de un texto (FNV-1a). */
export function semillaDe(texto) {
    let h = 0x811c9dc5;
    for (let i = 0; i < texto.length; i++)
        h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
    return h >>> 0;
}
