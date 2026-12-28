// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
export class Nodo {
    reiniciar(_c) { }
}
class Compuesto extends Nodo {
    hijos;
    actual = 0;
    constructor(hijos) {
        super();
        this.hijos = hijos;
    }
    reiniciar(c) {
        for (const h of this.hijos)
            h.reiniciar(c);
        this.actual = 0;
    }
}
/** Uno tras otro; si uno falla, falla todo. Retoma donde iba. */
export class Secuencia extends Compuesto {
    tick(c, dt) {
        while (this.actual < this.hijos.length) {
            const h = this.hijos[this.actual];
            const r = h.tick(c, dt);
            if (r === 'sigue')
                return r;
            h.reiniciar(c);
            if (r === 'fallo') {
                this.actual = 0;
                return r;
            }
            this.actual++;
            dt = 0; // el tiempo de este paso ya lo gastó el hijo anterior
        }
        this.actual = 0;
        return 'exito';
    }
}
/** Prioridades: reevalúa desde arriba en cada tick, así lo urgente interrumpe a lo que estaba corriendo. */
export class SelectorReactivo extends Compuesto {
    corriendo = -1;
    tick(c, dt) {
        for (let i = 0; i < this.hijos.length; i++) {
            const h = this.hijos[i];
            const r = h.tick(c, dt);
            if (r === 'fallo') {
                h.reiniciar(c);
                if (this.corriendo === i)
                    this.corriendo = -1;
                continue;
            }
            if (this.corriendo !== -1 && this.corriendo !== i)
                this.hijos[this.corriendo].reiniciar(c);
            this.corriendo = r === 'sigue' ? i : -1;
            if (r === 'exito')
                h.reiniciar(c);
            return r;
        }
        return 'fallo';
    }
    reiniciar(c) {
        super.reiniciar(c);
        this.corriendo = -1;
    }
}
/** Mantiene a su hijo solo mientras se cumpla la condición. */
export class Mientras extends Nodo {
    condicion;
    hijo;
    constructor(condicion, hijo) {
        super();
        this.condicion = condicion;
        this.hijo = hijo;
    }
    tick(c, dt) {
        if (!this.condicion(c)) {
            this.hijo.reiniciar(c);
            return 'fallo';
        }
        return this.hijo.tick(c, dt);
    }
    reiniciar(c) {
        this.hijo.reiniciar(c);
    }
}
/** Hoja: `inicio` una vez, `paso` en cada tick y `fin` siempre que se corte o termine. */
export class Hoja extends Nodo {
    def;
    activa = false;
    t = 0;
    constructor(def) {
        super();
        this.def = def;
    }
    tick(c, dt) {
        if (!this.activa) {
            this.activa = true;
            this.t = 0;
            if (this.def.inicio?.(c) === false)
                return 'fallo';
        }
        this.t += dt;
        return this.def.paso(c, dt, this.t);
    }
    reiniciar(c) {
        if (this.activa)
            this.def.fin?.(c);
        this.activa = false;
        this.t = 0;
    }
}
