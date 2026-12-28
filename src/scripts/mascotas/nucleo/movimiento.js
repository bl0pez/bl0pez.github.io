// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { anguloCorto, lim, mezcla } from './curvas.js';
export const VELOCIDAD = { paseo: 0.75, trote: 1.75, carrera: 3.7 };
/** Mueve el cuerpo con inercia: acelera, frena antes de llegar, gira más cerrado cuanto más lento va. */
export class Movimiento {
    x;
    z;
    rumbo;
    vel = 0;
    giro = 0;
    ruta = [];
    meta = null;
    objetivo = 0;
    cara = null;
    atascado = 0;
    recalculo = 0;
    fallo = false;
    constructor(x, z, rumbo) {
        this.x = x;
        this.z = z;
        this.rumbo = rumbo;
    }
    get enMarcha() {
        return this.ruta.length > 0;
    }
    /** Va hacia `p`. Si el destino se mueve, recalcula la ruta de vez en cuando, no en cada paso. */
    ir(p, vel, mundo) {
        this.objetivo = vel;
        this.cara = null;
        if (this.meta && this.ruta.length) {
            const corrido = Math.hypot(p.x - this.meta.x, p.z - this.meta.z);
            if (corrido < 0.15 || (this.recalculo > 0 && corrido < 1.5))
                return;
        }
        const r = mundo.nav.ruta(this, p);
        this.recalculo = 0.35;
        this.fallo = r === null;
        this.ruta = r ?? [];
        this.meta = { x: p.x, z: p.z };
        this.atascado = 0;
    }
    encarar(p) {
        this.parar();
        this.cara = Math.atan2(p.x - this.x, p.z - this.z);
        return Math.abs(anguloCorto(this.cara - this.rumbo));
    }
    parar() {
        this.ruta = [];
        this.meta = null;
        this.cara = null;
    }
    paso(dt, puede, mundo, otros) {
        this.recalculo -= dt;
        let deseada = 0;
        let rumboDeseado = this.cara ?? this.rumbo;
        if (puede && this.ruta.length) {
            let p = this.ruta[0];
            while (this.ruta.length > 1 && Math.hypot(p.x - this.x, p.z - this.z) < Math.max(0.3, this.vel * 0.22)) {
                this.ruta.shift();
                p = this.ruta[0];
            }
            const d = Math.hypot(p.x - this.x, p.z - this.z);
            let resto = d;
            for (let i = 1; i < this.ruta.length; i++)
                resto += Math.hypot(this.ruta[i].x - this.ruta[i - 1].x, this.ruta[i].z - this.ruta[i - 1].z);
            if (resto < 0.1)
                this.ruta = [];
            else {
                rumboDeseado = Math.atan2(p.x - this.x, p.z - this.z);
                // Rodea a quien tenga delante en vez de atravesarlo.
                for (const o of otros) {
                    const od = Math.hypot(o.x - this.x, o.z - this.z);
                    const lado = anguloCorto(Math.atan2(o.x - this.x, o.z - this.z) - this.rumbo);
                    if (od < 1.1 && od < resto && Math.abs(lado) < 0.9)
                        rumboDeseado += (lado >= 0 ? -1 : 1) * 0.9 * (1.1 - od);
                }
                const err = Math.abs(anguloCorto(rumboDeseado - this.rumbo));
                const porGiro = err > 1.3 ? 0.12 : mezcla(1, 0.35, err / 1.3);
                deseada = Math.min(this.objetivo * porGiro, Math.sqrt(2 * 2.6 * resto));
            }
        }
        const acel = deseada > this.vel ? 3.2 : 4.6;
        this.vel += lim(deseada - this.vel, -acel * dt, acel * dt);
        if (this.vel < 0.01 && deseada === 0)
            this.vel = 0;
        const giroMax = puede ? mezcla(2.9, 1.9, lim(this.vel / 3.7, 0, 1)) : 0;
        const giroDeseado = lim(anguloCorto(rumboDeseado - this.rumbo) * 5, -giroMax, giroMax);
        this.giro += lim(giroDeseado - this.giro, -14 * dt, 14 * dt);
        this.rumbo = anguloCorto(this.rumbo + this.giro * dt);
        const px = this.x;
        const pz = this.z;
        this.x += Math.sin(this.rumbo) * this.vel * dt;
        this.z += Math.cos(this.rumbo) * this.vel * dt;
        this.corregir(mundo);
        // Atascada: si avanza mucho menos de lo que intenta, busca otra ruta; a la segunda, desiste.
        if (deseada > 0.2) {
            const real = Math.hypot(this.x - px, this.z - pz);
            this.atascado = real < this.vel * dt * 0.3 ? this.atascado + dt : Math.max(0, this.atascado - dt * 2);
            if (this.atascado > 1.2) {
                this.fallo = true;
                this.parar();
                this.atascado = 0;
            }
        }
    }
    corregir(mundo) {
        const e = mundo.escenario;
        const solidos = [...e.obstaculos, ...e.objetos.filter((o) => o.solido).map((o) => ({ x: o.x, z: o.z, radio: o.radio * 0.75 }))];
        for (const o of [...solidos, ...e.aguas.map((a) => ({ x: a.x, z: a.z, radio: a.radio - 0.25 }))]) {
            const d = Math.hypot(this.x - o.x, this.z - o.z) || 1e-6;
            const min = o.radio + 0.2;
            if (d < min) {
                this.x = o.x + ((this.x - o.x) / d) * min;
                this.z = o.z + ((this.z - o.z) / d) * min;
            }
        }
        const m = e.mitad - 0.4;
        this.x = lim(this.x, -m, m);
        this.z = lim(this.z, -m, e.mar ? Math.min(m, e.mar.z - 0.1) : m);
    }
}
