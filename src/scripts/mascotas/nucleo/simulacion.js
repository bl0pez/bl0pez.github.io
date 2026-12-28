// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { Azar } from './azar.js';
import { crearEscenario } from './escenarios.js';
import { Mascota } from './mascota.js';
import { Mundo } from './mundo.js';
export const PASO = 1 / 60;
/** Simulación en vivo, a paso fijo y determinista: misma entrada, misma historia. */
export class Simulacion {
    o;
    mundo;
    mascotas;
    sucesos = [];
    resto = 0;
    nacer;
    constructor(o) {
        this.o = o;
        const ritmo = o.ritmo ?? 1;
        this.mundo = new Mundo(crearEscenario(o.escenario), new Azar(o.semilla), o.ambiente ?? true);
        const reloj = { ahora: () => o.ahora + this.mundo.t * 1000 * ritmo, ritmo, huso: o.huso ?? -3, ...(o.noche && { noche: o.noche }) };
        this.nacer = (e) => {
            e.escenario = o.escenario;
            return new Mascota(e, this.mundo, reloj, () => this.mascotas, (s) => this.sucesos.push(s));
        };
        this.mascotas = o.estados.map(this.nacer);
    }
    /** Suma una mascota con el mundo ya andando. */
    llegar(e) {
        const m = this.nacer(e);
        this.mascotas.push(m);
        return m;
    }
    /** Avanza tiempo real; acumula lo que no completa un paso. */
    avanzar(segundos) {
        this.resto += Math.min(segundos, 0.25);
        while (this.resto >= PASO) {
            this.paso();
            this.resto -= PASO;
        }
    }
    paso() {
        this.mundo.paso(PASO, this.mascotas);
        for (const m of this.mascotas)
            m.paso(PASO);
        const b = this.mundo.pelota;
        const quien = b.en && this.mascotas.find((m) => m.id === b.en);
        if (quien)
            Object.assign(b, quien.boca());
    }
    /** Vuelve al estado guardable: la hora hasta la que vivió y sin actividad pendiente. */
    cerrar() {
        const hasta = Math.round(this.o.ahora + this.mundo.t * 1000 * (this.o.ritmo ?? 1));
        for (const m of this.mascotas) {
            m.estado.hasta = hasta;
            m.estado.actividad = null;
        }
        return this.mascotas.map((m) => m.estado);
    }
    cuadro() {
        const r = (x) => Math.round(x * 1e4) / 1e4;
        const { pelota: p, bicho: b, t } = this.mundo;
        return { t: r(t), pelota: [r(p.x), r(p.y), r(p.z)], bicho: [r(b.x), r(b.y), r(b.z)], mascotas: Object.fromEntries(this.mascotas.map((m) => [m.id, m.foto()])) };
    }
    /** Graba `segundos` a `fps` cuadros: es el puente con el generador de videos. */
    grabar(segundos, fps = 30, alPaso) {
        const cada = Math.round(1 / PASO / fps);
        const out = [this.cuadro()];
        for (let i = 1; i <= Math.round(segundos * fps); i++) {
            for (let k = 0; k < cada; k++) {
                alPaso?.(this.mundo.t);
                this.paso();
            }
            out.push(this.cuadro());
        }
        return out;
    }
}
