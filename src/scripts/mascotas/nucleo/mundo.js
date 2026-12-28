// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { lim } from './curvas.js';
import { alturaSuelo, enAgua } from './escenarios.js';
import { Navegacion } from './navegacion.js';
export const RADIO_PELOTA = 0.075;
/** Lo que existe fuera de la cabeza de las mascotas. */
export class Mundo {
    escenario;
    azar;
    ambiente;
    t = 0;
    nav;
    pelota;
    bicho;
    sonidos = [];
    nSonido = 0;
    proximoSonido;
    objetoPelota;
    constructor(escenario, azar, ambiente = true) {
        this.escenario = escenario;
        this.azar = azar;
        this.ambiente = ambiente;
        this.nav = new Navegacion(escenario);
        this.objetoPelota = escenario.objetos.find((o) => o.tipo === 'pelota');
        const p = this.objetoPelota ?? { x: 0, z: 0 };
        this.pelota = { x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, en: null };
        this.pelota.y = alturaSuelo(escenario, p.x, p.z) + RADIO_PELOTA;
        const flor = escenario.objetos.find((o) => o.tipo === 'flores') ?? p;
        this.bicho = { x: flor.x, y: 0.8, z: flor.z, fase: azar.sig() * 6, visible: true };
        this.proximoSonido = azar.entre(9, 22);
    }
    objetos(tipo) {
        return tipo ? this.escenario.objetos.filter((o) => o.tipo === tipo) : this.escenario.objetos;
    }
    sonar(s) {
        this.sonidos.push({ ...s, id: ++this.nSonido, t: this.t });
    }
    lanzar(p, rumbo, fuerza) {
        Object.assign(this.pelota, p, { vx: Math.sin(rumbo) * fuerza, vz: Math.cos(rumbo) * fuerza, vy: fuerza * 0.75, en: null });
    }
    paso(dt, presencias) {
        this.t += dt;
        this.moverPelota(dt);
        this.moverBicho(dt, presencias);
        this.sonidos = this.sonidos.filter((s) => this.t - s.t < 6);
        if (this.ambiente && this.t >= this.proximoSonido) {
            const arbustos = [...this.objetos('arbusto'), ...this.objetos('tronco'), ...this.objetos('roca')];
            const o = this.azar.elegir(arbustos.length ? arbustos : this.objetos());
            if (o)
                this.sonar({ x: o.x, z: o.z, fuerza: this.azar.entre(0.5, 0.95), clase: this.azar.sig() < 0.6 ? 'rama' : 'pajaro' });
            this.proximoSonido = this.t + this.azar.entre(22, 55);
        }
    }
    moverPelota(dt) {
        const b = this.pelota;
        if (!b.en) {
            const suelo = alturaSuelo(this.escenario, b.x, b.z) + RADIO_PELOTA;
            b.vy -= 9.8 * dt;
            b.y += b.vy * dt;
            if (b.y <= suelo) {
                b.y = suelo;
                b.vy = b.vy < -0.7 ? -b.vy * 0.48 : 0;
                const roce = Math.exp(-dt * 0.9);
                const v = Math.hypot(b.vx, b.vz);
                const queda = v < 0.06 ? 0 : roce;
                b.vx *= queda;
                b.vz *= queda;
            }
            const nx = b.x + b.vx * dt;
            const nz = b.z + b.vz * dt;
            const m = this.escenario.mitad - 0.6;
            if (Math.abs(nx) > m || enAgua(this.escenario, nx, b.z, 0.15))
                b.vx *= -0.55;
            else
                b.x = nx;
            if (Math.abs(nz) > m || enAgua(this.escenario, b.x, nz, 0.15))
                b.vz *= -0.55;
            else
                b.z = nz;
            const estorbos = [...this.escenario.obstaculos, ...this.escenario.objetos.filter((o) => o.solido).map((o) => ({ x: o.x, z: o.z, radio: o.radio * 0.75 }))];
            for (const o of estorbos) {
                const dx = b.x - o.x;
                const dz = b.z - o.z;
                const d = Math.hypot(dx, dz) || 1e-6;
                const min = o.radio + RADIO_PELOTA;
                if (d >= min)
                    continue;
                const ux = dx / d;
                const uz = dz / d;
                b.x = o.x + ux * min;
                b.z = o.z + uz * min;
                const vn = b.vx * ux + b.vz * uz;
                if (vn < 0) {
                    b.vx -= 1.55 * vn * ux;
                    b.vz -= 1.55 * vn * uz;
                }
            }
        }
        if (this.objetoPelota) {
            this.objetoPelota.x = b.x;
            this.objetoPelota.z = b.z;
        }
    }
    moverBicho(dt, presencias) {
        const b = this.bicho;
        b.fase += dt;
        // Vuela entre flores con aleteo irregular; si alguien se acerca, sube y se aparta.
        let vx = Math.sin(b.fase * 0.7) * 0.7 + Math.sin(b.fase * 1.9) * 0.35;
        let vz = Math.cos(b.fase * 0.53) * 0.7 + Math.cos(b.fase * 2.3) * 0.3;
        let y = 0.75 + 0.22 * Math.sin(b.fase * 2.1);
        for (const p of presencias) {
            const d = Math.hypot(b.x - p.x, b.z - p.z);
            if (d < 1.6) {
                const k = (1.6 - d) / 1.6;
                vx += ((b.x - p.x) / (d || 1)) * 3.4 * k;
                vz += ((b.z - p.z) / (d || 1)) * 3.4 * k;
                y += 0.7 * k;
            }
        }
        const m = this.escenario.mitad - 2;
        if (Math.abs(b.x) > m)
            vx = -Math.sign(b.x) * 1;
        if (Math.abs(b.z) > m)
            vz = -Math.sign(b.z) * 1;
        b.x = lim(b.x + vx * dt, -m - 1, m + 1);
        b.z = lim(b.z + vz * dt, -m - 1, m + 1);
        b.y += (y - b.y) * Math.min(1, dt * 3);
    }
}
