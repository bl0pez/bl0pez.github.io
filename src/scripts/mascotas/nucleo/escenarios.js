// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { Azar } from './azar.js';
import { suave } from './curvas.js';
const DEFS = {
    parque: {
        nombre: 'el parque', semilla: 11, relieve: 0.12,
        objetos: [['agua', 'la laguna', 8.5, -7.5, 2.4], ['comida', 'su plato', -5, 6, 0.25], ['pelota', 'la pelota', 2.2, 2.6, 0.11], ['cama', 'la manta', -6.5, 3.5, 0.7], ['flores', 'las flores', 4.5, 6.5, 0.8], ['tronco', 'la banca', -3, -7, 0.8], ['mirador', 'la loma', -10, -9, 1.2], ['tierra', 'la tierra blanda', 9, 5, 0.7], ['arbusto', 'el arbusto', 11, 0.5, 0.9]],
        aguas: [[8.5, -7.5, 2.4]], plantas: [['arbol', 13, 0.28, 0.4], ['roca', 4, 0.3, 0.6]],
    },
    bosque: {
        nombre: 'el bosque', semilla: 23, relieve: 0.28,
        objetos: [['agua', 'el arroyo', -8, -6, 2.6], ['comida', 'su plato', 6.5, 8, 0.25], ['pelota', 'la pelota', 3.4, -1.2, 0.11], ['cama', 'el claro con musgo', 1.5, 7.5, 0.8], ['tronco', 'el tronco caído', -3.4, 2.4, 0.9], ['flores', 'las flores', 6, -7.5, 0.8], ['arbusto', 'los helechos', 9.5, -2.5, 0.9], ['mirador', 'la roca alta', -10.5, 5.5, 1.3], ['tierra', 'la tierra blanda', -1, -10, 0.7]],
        aguas: [[-8, -6, 2.6]], plantas: [['pino', 26, 0.22, 0.38], ['arbol', 14, 0.28, 0.45], ['roca', 9, 0.3, 0.75]],
    },
    playa: {
        nombre: 'la playa', semilla: 37, relieve: 0.1,
        objetos: [['agua', 'la poza', -7, 1, 1.7], ['comida', 'su plato', 5.5, -8, 0.25], ['pelota', 'la pelota', 1.5, -1, 0.11], ['cama', 'la toalla', 3.5, -5.5, 0.8], ['tronco', 'la madera varada', -3, 4.5, 0.9], ['tierra', 'la arena mojada', 6, 5, 0.8], ['mirador', 'la duna', -10, -10, 1.4], ['roca', 'las rocas', 10.5, 2.5, 1]],
        aguas: [[-7, 1, 1.7]], mar: 8.5, plantas: [['palmera', 7, 0.18, 0.24], ['roca', 6, 0.3, 0.7]],
    },
    pradera: {
        nombre: 'la pradera', semilla: 41, relieve: 0.4,
        objetos: [['agua', 'la charca', 6, 8, 2], ['comida', 'su plato', -7, 7, 0.25], ['pelota', 'la pelota', -2, 3, 0.11], ['cama', 'la sombra del roble', -5, -5, 0.8], ['flores', 'las amapolas', 5, -4, 1], ['flores', 'las margaritas', -10, 1, 0.9], ['mirador', 'la colina', 11, -10, 1.4], ['tierra', 'la madriguera', 1, -10, 0.6]],
        aguas: [[6, 8, 2]], plantas: [['arbol', 4, 0.35, 0.5], ['roca', 6, 0.3, 0.8]],
    },
    jardin: {
        nombre: 'el jardín', semilla: 53, relieve: 0.05,
        objetos: [['agua', 'la fuente', 0, -6, 1.3], ['comida', 'su plato', -7, 4, 0.25], ['pelota', 'la pelota', 3, 1, 0.11], ['cama', 'su cama', -8.5, 7, 0.7], ['flores', 'los rosales', 6, -3, 0.9], ['flores', 'las lavandas', -5, -8, 0.9], ['arbusto', 'el seto', 9, 6, 1], ['tierra', 'el huerto', 7, -9, 0.8]],
        aguas: [[0, -6, 1.3]], plantas: [['arbol', 7, 0.22, 0.34], ['roca', 3, 0.25, 0.4]],
    },
    montana: {
        nombre: 'la montaña', semilla: 67, relieve: 0.65,
        objetos: [['agua', 'el deshielo', 7, 5, 2], ['comida', 'su plato', -5, 9, 0.25], ['pelota', 'la pelota', 1, 4, 0.11], ['cama', 'el refugio entre rocas', -8, 6, 0.8], ['mirador', 'el mirador', 0, -11, 1.3], ['roca', 'la gran roca', 9, -5, 1.1], ['flores', 'las flores de altura', -7, -5, 0.8], ['tierra', 'la grava', 3, -4, 0.7]],
        aguas: [[7, 5, 2]], plantas: [['pino', 13, 0.2, 0.34], ['roca', 16, 0.35, 1]],
    },
    isla: {
        nombre: 'la isla', semilla: 79, relieve: 0.2,
        objetos: [['agua', 'el manantial', -6, -7, 1.9], ['comida', 'su plato', 6, -8, 0.25], ['pelota', 'la pelota', 2, 1, 0.11], ['cama', 'la sombra de la palmera', 5, -3, 0.8], ['tronco', 'el tronco de coco', -4, 3.5, 0.9], ['flores', 'los hibiscos', -10, -1, 0.9], ['mirador', 'la punta', 10, 4, 1.2], ['tierra', 'la arena blanda', 0, 6, 0.8]],
        aguas: [[-6, -7, 1.9]], mar: 9, plantas: [['palmera', 17, 0.18, 0.26], ['arbol', 5, 0.25, 0.36], ['roca', 8, 0.3, 0.8]],
    },
};
export const ESCENARIOS = Object.keys(DEFS);
export const MITAD = 14;
const cache = new Map();
export function crearEscenario(id) {
    const listo = cache.get(id);
    if (listo)
        return structuredClone(listo);
    const d = DEFS[id];
    const r = new Azar(d.semilla);
    const objetos = d.objetos.map(([tipo, nombre, x, z, radio], i) => ({
        id: `${tipo}-${i}`, tipo, nombre, x, z, radio, solido: tipo === 'tronco' || tipo === 'arbusto' || tipo === 'roca',
    }));
    const aguas = (d.aguas ?? []).map(([x, z, radio]) => ({ x, z, radio }));
    const obstaculos = [];
    for (const [clase, n, min, max] of d.plantas) {
        for (let i = 0, intentos = 0; i < n && intentos < 600; intentos++) {
            const x = r.entre(-MITAD - 1, MITAD + 1);
            const z = r.entre(-MITAD - 1, d.mar !== undefined ? d.mar - 1.5 : MITAD + 1);
            const radio = r.entre(min, max);
            const libre = Math.hypot(x, z) > 3 && // claro central: ahí empiezan y juegan
                objetos.every((o) => Math.hypot(o.x - x, o.z - z) > o.radio + radio + 1.3) &&
                obstaculos.every((o) => Math.hypot(o.x - x, o.z - z) > o.radio + radio + 1.2);
            if (!libre)
                continue;
            obstaculos.push({ x, z, radio, clase, tapaVista: clase !== 'roca' || radio > 0.6 });
            i++;
        }
    }
    const e = { id, nombre: d.nombre, mitad: MITAD, semilla: d.semilla, relieve: d.relieve, objetos, obstaculos, aguas, ...(d.mar !== undefined ? { mar: { z: d.mar } } : {}) };
    cache.set(id, e);
    return structuredClone(e);
}
/** Altura del suelo. La usan la vista (terreno) y las patas (dónde pisar). El agua está a NIVEL_AGUA. */
export const NIVEL_AGUA = -0.07;
export function alturaSuelo(e, x, z) {
    const s = e.semilla;
    let h = e.relieve * (Math.sin(x * 0.31 + s) * Math.cos(z * 0.27 - s * 0.7) + 0.45 * Math.sin(x * 0.73 - z * 0.61 + s * 1.3) + 0.18 * Math.sin(x * 1.7 + z * 1.4 + s));
    for (const a of e.aguas) {
        const d = Math.hypot(x - a.x, z - a.z) - a.radio;
        if (d < 3)
            h = d > 0 ? h * suave(d / 3) : -0.42 * suave(-d / 1.1);
    }
    if (e.mar) {
        const d = e.mar.z - z;
        if (d < 4)
            h = d > 0 ? h * suave(d / 4) : -0.12 * -d - 0.02 * d * d;
    }
    return h;
}
export function enAgua(e, x, z, margen = 0) {
    return (e.mar !== undefined && z > e.mar.z - margen) || e.aguas.some((a) => Math.hypot(x - a.x, z - a.z) < a.radio + margen);
}
