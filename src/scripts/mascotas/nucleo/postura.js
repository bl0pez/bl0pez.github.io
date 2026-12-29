// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Máquina de estados del cuerpo. Solo existen estas transiciones: un perro dormido no puede salir corriendo,
// primero se echa despierto y después se para. La duración es la del movimiento, no una espera.
const PASOS = {
    de_pie: { sentado: 0.7, echado: 1.1, cabeza_abajo: 0.45, reverencia: 0.4, cavando: 0.5, estirando: 0.7, sacudiendo: 0.2, acechando: 0.35 },
    sentado: { de_pie: 0.55, echado: 0.8 },
    echado: { de_pie: 0.9, sentado: 0.7, dormido: 1.4 },
    dormido: { echado: 1.3 },
    cabeza_abajo: { de_pie: 0.4 },
    reverencia: { de_pie: 0.35 },
    acechando: { de_pie: 0.3 },
    cavando: { de_pie: 0.4 },
    estirando: { de_pie: 0.6 },
    sacudiendo: { de_pie: 0.25 },
};
/** Camino más corto (en tiempo) entre dos posturas, sin incluir la actual. */
export function caminoPostura(de, a) {
    if (de === a)
        return [];
    const costo = new Map([[de, 0]]);
    const previo = new Map();
    const abiertos = [de];
    while (abiertos.length) {
        abiertos.sort((x, y) => costo.get(x) - costo.get(y));
        const p = abiertos.shift();
        if (p === a)
            break;
        for (const [q, d] of Object.entries(PASOS[p])) {
            const c = costo.get(p) + d;
            if (c < (costo.get(q) ?? Infinity)) {
                costo.set(q, c);
                previo.set(q, p);
                abiertos.push(q);
            }
        }
    }
    const camino = [];
    for (let p = a; p && p !== de; p = previo.get(p))
        camino.unshift(p);
    return camino;
}
export class Cuerpo {
    actual;
    siguiente = null;
    /** 0..1 dentro de la transición en curso. */
    avance = 1;
    meta;
    constructor(inicial = 'de_pie') {
        this.actual = inicial;
        this.meta = inicial;
    }
    pedir(p) {
        this.meta = p;
    }
    get listo() {
        return this.siguiente === null && this.actual === this.meta;
    }
    /** Solo de pie, y sin estar cambiando de postura, se puede caminar. */
    get puedeAndar() {
        return this.actual === 'de_pie' && this.siguiente === null && this.meta === 'de_pie';
    }
    paso(dt) {
        if (this.siguiente === null) {
            const sig = caminoPostura(this.actual, this.meta)[0];
            if (!sig)
                return;
            this.siguiente = sig;
            this.avance = 0;
        }
        this.avance += dt / (PASOS[this.actual][this.siguiente] ?? 0.5);
        if (this.avance >= 1) {
            this.actual = this.siguiente;
            this.siguiente = null;
            this.avance = 1;
        }
    }
}
