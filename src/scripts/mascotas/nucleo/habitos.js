// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { Azar, semillaDe } from './azar.js';
import { favorito } from './acciones.js';
import { enAgua } from './escenarios.js';
export function crearHabitos(id, p, e, especie) {
    const r = new Azar(semillaDe(`${id}/costumbres`));
    const desfase = r.entre(-1.4, 1.4);
    const dado = r.sig();
    const posa = p.actividad < 0.35 ? (dado < 0.7 ? 'echado' : 'sentado') : dado < 0.5 ? 'sentado' : dado < 0.8 ? 'de_pie' : 'echado';
    const vueltas = r.sig() < 0.45;
    const sacude = r.sig() < 0.5;
    const apego = r.entre(0.12, 0.45);
    const prisa = r.entre(0.86, 1.14);
    // Al pie de un árbol, junto a las flores, detrás de un arbusto… Las tímidas, lejos del centro; a la que le gusta el agua, cerca de la orilla.
    const agua = favorito(p, especie) === 'agua';
    const sitios = [...e.obstaculos, ...e.objetos.filter((o) => o.tipo !== 'pelota' && o.tipo !== 'comida' && o.tipo !== 'agua')].map((o) => {
        const a = r.entre(0, Math.PI * 2);
        const d = o.radio + r.entre(0.5, 0.8);
        return { x: o.x + Math.sin(a) * d, z: o.z + Math.cos(a) * d };
    });
    const m = e.mitad - 1.5;
    let rincon = { x: 0, z: 0 };
    let mejor = -Infinity;
    for (const s of sitios) {
        const v = r.sig() + p.timidez * 0.8 * (Math.hypot(s.x, s.z) / e.mitad) - (agua ? 0.12 * Math.min(8, ...e.aguas.map((a) => Math.hypot(a.x - s.x, a.z - s.z) - a.radio)) : 0);
        if (v <= mejor || Math.abs(s.x) > m || Math.abs(s.z) > m || enAgua(e, s.x, s.z, 0.5) || e.obstaculos.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < o.radio + 0.35))
            continue;
        mejor = v;
        rincon = s;
    }
    return { desfase, posa, rincon, conLasDemas: p.sociabilidad >= 0.4 && p.timidez < 0.6, apego, vueltas, prisa, sacude };
}
