// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { enAgua } from './escenarios.js';
const CELDA = 0.5;
const CUERPO = 0.28; // medio ancho de la mascota más margen
/** Cuadrícula de paso con A*. Se arma una vez por escenario y la comparten todas las mascotas. */
export class Navegacion {
    e;
    n;
    bloqueo;
    region;
    constructor(e) {
        this.e = e;
        this.n = Math.ceil((e.mitad * 2) / CELDA);
        this.bloqueo = new Uint8Array(this.n * this.n);
        for (let j = 0; j < this.n; j++)
            for (let i = 0; i < this.n; i++)
                this.bloqueo[j * this.n + i] = this.tapado(this.cx(i), this.cx(j)) ? 1 : 0;
        this.region = this.regiones();
    }
    cx(i) {
        return -this.e.mitad + (i + 0.5) * CELDA;
    }
    ci(x) {
        return Math.min(this.n - 1, Math.max(0, Math.floor((x + this.e.mitad) / CELDA)));
    }
    tapado(x, z, margen = CUERPO) {
        if (Math.abs(x) > this.e.mitad - 0.3 || Math.abs(z) > this.e.mitad - 0.3)
            return true;
        if (enAgua(this.e, x, z, 0.05))
            return true;
        if (this.e.obstaculos.some((o) => Math.hypot(o.x - x, o.z - z) < o.radio + margen))
            return true;
        return this.e.objetos.some((o) => o.solido && Math.hypot(o.x - x, o.z - z) < o.radio * 0.75 + margen);
    }
    regiones() {
        const reg = new Int32Array(this.n * this.n).fill(-1);
        let id = 0;
        for (let s = 0; s < reg.length; s++) {
            if (this.bloqueo[s] || reg[s] !== -1)
                continue;
            const pila = [s];
            reg[s] = id;
            while (pila.length) {
                const c = pila.pop();
                const i = c % this.n;
                for (const v of [i > 0 ? c - 1 : -1, i < this.n - 1 ? c + 1 : -1, c - this.n, c + this.n]) {
                    if (v >= 0 && v < reg.length && !this.bloqueo[v] && reg[v] === -1) {
                        reg[v] = id;
                        pila.push(v);
                    }
                }
            }
            id++;
        }
        return reg;
    }
    /** Celda libre más cercana y alcanzable desde `desde`. */
    libreCerca(p, desde) {
        const casa = this.celdaLibre(desde, null);
        if (casa < 0)
            return null;
        const c = this.celdaLibre(p, this.region[casa]);
        if (c < 0)
            return null;
        if (c === this.ci(p.z) * this.n + this.ci(p.x) && !this.tapado(p.x, p.z))
            return { x: p.x, z: p.z };
        return { x: this.cx(c % this.n), z: this.cx(Math.floor(c / this.n)) };
    }
    celdaLibre(p, region) {
        const i0 = this.ci(p.x);
        const j0 = this.ci(p.z);
        let mejor = -1;
        let dist = Infinity;
        for (let r = 0; r < 14; r++) {
            for (let j = j0 - r; j <= j0 + r; j++) {
                for (let i = i0 - r; i <= i0 + r; i++) {
                    if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= this.n || j >= this.n)
                        continue;
                    const c = j * this.n + i;
                    if (this.bloqueo[c] || (region !== null && this.region[c] !== region))
                        continue;
                    const d = Math.hypot(this.cx(i) - p.x, this.cx(j) - p.z);
                    if (d < dist) {
                        dist = d;
                        mejor = c;
                    }
                }
            }
            if (mejor >= 0)
                return mejor;
        }
        return -1;
    }
    /** Línea recta sin estorbos. `soloVista` cuenta únicamente lo que tapa los ojos. */
    despejado(a, b, soloVista = false) {
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (soloVista) {
            return !this.e.obstaculos.some((o) => {
                if (!o.tapaVista || d < 0.01)
                    return false;
                const k = Math.min(1, Math.max(0, ((o.x - a.x) * (b.x - a.x) + (o.z - a.z) * (b.z - a.z)) / (d * d)));
                return Math.hypot(a.x + (b.x - a.x) * k - o.x, a.z + (b.z - a.z) * k - o.z) < o.radio * 0.9;
            });
        }
        const pasos = Math.ceil(d / 0.18);
        for (let i = 1; i < pasos; i++)
            if (this.tapado(a.x + ((b.x - a.x) * i) / pasos, a.z + ((b.z - a.z) * i) / pasos))
                return false;
        return true;
    }
    /** Ruta suavizada hasta `b` (o hasta el punto libre más próximo). null si no hay forma de llegar. */
    ruta(a, b) {
        const fin = this.libreCerca(b, a);
        if (!fin)
            return null;
        if (this.despejado(a, fin))
            return [fin];
        const ini = this.celdaLibre(a, null);
        const meta = this.ci(fin.z) * this.n + this.ci(fin.x);
        const n = this.n;
        const g = new Float32Array(n * n).fill(Infinity);
        const de = new Int32Array(n * n).fill(-1);
        const cerrado = new Uint8Array(n * n);
        const h = (c) => {
            const dx = Math.abs((c % n) - (meta % n));
            const dz = Math.abs(Math.floor(c / n) - Math.floor(meta / n));
            return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
        };
        const monto = new Monticulo();
        g[ini] = 0;
        monto.meter(ini, h(ini));
        for (let c = monto.sacar(); c >= 0; c = monto.sacar()) {
            if (c === meta)
                break;
            if (cerrado[c])
                continue;
            cerrado[c] = 1;
            const i = c % n;
            const j = Math.floor(c / n);
            for (let dj = -1; dj <= 1; dj++) {
                for (let di = -1; di <= 1; di++) {
                    const ni = i + di;
                    const nj = j + dj;
                    if ((!di && !dj) || ni < 0 || nj < 0 || ni >= n || nj >= n)
                        continue;
                    const v = nj * n + ni;
                    if (this.bloqueo[v] || cerrado[v])
                        continue;
                    if (di && dj && (this.bloqueo[j * n + ni] || this.bloqueo[nj * n + i]))
                        continue; // no corta esquinas
                    const costo = g[c] + (di && dj ? Math.SQRT2 : 1);
                    if (costo < g[v]) {
                        g[v] = costo;
                        de[v] = c;
                        monto.meter(v, costo + h(v));
                    }
                }
            }
        }
        if (de[meta] === -1 && meta !== ini)
            return null;
        const crudo = [fin];
        for (let c = de[meta]; c !== -1 && c !== ini; c = de[c])
            crudo.unshift({ x: this.cx(c % n), z: this.cx(Math.floor(c / n)) });
        // Se saltan los puntos que se pueden unir en línea recta: caminan como animales, no como piezas de ajedrez.
        const out = [];
        let desde = a;
        for (let k = 0; k < crudo.length;) {
            let lejos = k;
            for (let q = crudo.length - 1; q > k; q--)
                if (this.despejado(desde, crudo[q])) {
                    lejos = q;
                    break;
                }
            desde = crudo[lejos];
            out.push(desde);
            k = lejos + 1;
        }
        return out;
    }
}
class Monticulo {
    c = [];
    p = [];
    meter(celda, prio) {
        let i = this.c.length;
        this.c.push(celda);
        this.p.push(prio);
        while (i > 0) {
            const q = (i - 1) >> 1;
            if (this.p[q] <= this.p[i])
                break;
            this.cambiar(i, q);
            i = q;
        }
    }
    sacar() {
        if (!this.c.length)
            return -1;
        const top = this.c[0];
        const uc = this.c.pop();
        const up = this.p.pop();
        if (this.c.length) {
            this.c[0] = uc;
            this.p[0] = up;
            for (let i = 0;;) {
                const l = 2 * i + 1;
                const r = l + 1;
                let m = i;
                if (l < this.c.length && this.p[l] < this.p[m])
                    m = l;
                if (r < this.c.length && this.p[r] < this.p[m])
                    m = r;
                if (m === i)
                    break;
                this.cambiar(i, m);
                i = m;
            }
        }
        return top;
    }
    cambiar(a, b) {
        [this.c[a], this.c[b]] = [this.c[b], this.c[a]];
        [this.p[a], this.p[b]] = [this.p[b], this.p[a]];
    }
}
