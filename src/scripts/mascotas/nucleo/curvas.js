// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
// Curvas de respuesta: convierten un dato 0..1 en deseo 0..1.
export const lim01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lim = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mezcla = (a, b, t) => a + (b - a) * t;
/** 0 en `a`, 1 en `b`; acepta rangos invertidos. */
export const rango01 = (x, a, b) => (a === b ? (x >= b ? 1 : 0) : lim01((x - a) / (b - a)));
export const suave = (t) => {
    const x = lim01(t);
    return x * x * (3 - 2 * x);
};
export const sigmoide = (t, k = 8, mitad = 0.5) => lim01(1 / (1 + Math.exp(-k * (lim01(t) - mitad))));
/** Evita que muchos factores hundan el producto. Un 0 exacto sigue siendo un veto. */
export function compensar(producto, n) {
    if (n <= 1)
        return lim01(producto);
    return lim01(producto + (1 - producto) * (1 - 1 / n) * producto);
}
export const anguloCorto = (a) => {
    let x = a % (Math.PI * 2);
    if (x > Math.PI)
        x -= Math.PI * 2;
    if (x < -Math.PI)
        x += Math.PI * 2;
    return x;
};
