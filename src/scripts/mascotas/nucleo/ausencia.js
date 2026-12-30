// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { ACCIONES, accionesDe, evaluar, noche } from './acciones.js';
import { Azar } from './azar.js';
import { crearEscenario } from './escenarios.js';
import { aprender, novedad, recordar, vincular, visitar } from './memoria.js';
import { aplicarEfecto, envejecer } from './necesidades.js';
import { compatibilidad } from './personalidad.js';
// Vida sin que nadie mire. En vez de simular cada paso, salta de actividad en actividad con las mismas decisiones
// que en vivo. El estado guardado corresponde siempre al inicio de la actividad en curso: consultar una mascota
// cien veces o una sola da exactamente la misma historia.
const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
/** Más atrás que esto no se detalla: nadie va a leer mil siestas. */
export const MAX_DETALLE = 7 * DIA;
const LUGAR_DE = { beber: 'agua', comer: 'comida', cavar: 'tierra', dormir: 'cama', jugar_pelota: 'pelota' };
const POCO_FRECUENTE = ['investigar_sonido', 'perseguir_bicho', 'evitar', 'atender_llamado'];
export function avanzar(e, ahora, o = {}) {
    const huso = o.huso ?? -3;
    const vecinas = o.vecinas ?? [];
    const objetos = crearEscenario(e.escenario).objetos;
    const encuentros = [];
    let actividades = 0;
    if (ahora - e.hasta > MAX_DETALLE)
        resumir(e, ahora - MAX_DETALLE);
    for (;;) {
        // Lo guardado puede traer algo que su especie no hace: se decide de nuevo.
        if (e.actividad && !accionesDe(e.especie).includes(e.actividad.accion))
            e.actividad = null;
        e.actividad ??= elegir(e, huso, vecinas, objetos);
        if (e.actividad.fin > ahora)
            return { actividades, encuentros };
        completar(e, objetos, vecinas, encuentros);
        actividades++;
    }
}
/** Necesidades y actividad tal como están en `ahora`, sin modificar lo guardado. */
export function vistaEn(e, ahora) {
    const n = { ...e.necesidades };
    const a = e.actividad;
    if (a && a.fin > a.inicio) {
        const t = Math.min(Math.max(ahora, a.inicio), a.fin);
        envejecer(n, e.personalidad, (t - a.inicio) / HORA, a.accion === 'dormir');
        aplicarEfecto(n, ACCIONES[a.accion].efecto, (t - a.inicio) / (a.fin - a.inicio));
    }
    return { necesidades: n, actividad: a };
}
function elegir(e, huso, vecinas, objetos) {
    const az = new Azar(e.azar);
    const t = e.hasta;
    const esNoche = noche(t, huso);
    const ultimos = e.memoria.episodios.at(-1);
    const zonas = objetos.filter((x) => x.tipo !== 'pelota' && x.tipo !== 'comida').map((x) => ({ x, v: novedad(e.memoria, `${e.escenario}/${x.id}`, t) }));
    const masNueva = Math.max(0, ...zonas.map((z) => z.v));
    // Cada vecina aparece a ratos: no están siempre en el mismo sitio.
    const otras = vecinas.map((v) => {
        const relacion = e.memoria.relaciones[v.id];
        return { ...v, distancia: az.entre(1.5, 12), ...(relacion ? { relacion } : {}), disponible: esNoche < 0.5 && az.sig() < 0.5, descansando: az.sig() < 0.25 + esNoche * 0.6, agitacion: v.personalidad.energia * az.sig(), invita: false };
    });
    const c = {
        especie: e.especie,
        n: e.necesidades, p: e.personalidad, m: e.memoria, t, noche: esNoche,
        cerca: (tipo) => (objetos.some((x) => x.tipo === tipo) ? 0.6 : null),
        novedadZona: masNueva, novedadCerca: masNueva * 0.7,
        sonido: az.sig() < 0.08 ? az.entre(0.4, 0.9) : 0, bicho: az.sig() < 0.2 * (1 - esNoche) ? az.entre(0.4, 0.9) : 0, llamado: 0, otras,
        reposo: (a) => (ultimos?.tipo === a ? 0.4 : 1),
    };
    const ops = evaluar(c).map((x) => ({ ...x, puntaje: x.puntaje * az.entre(0.82, 1.18) })).sort((a, b) => b.puntaje - a.puntaje);
    const op = ops[0] ?? { accion: 'observar', puntaje: 0 };
    const [a, b] = ACCIONES[op.accion].minutos;
    const largo = op.accion === 'dormir' ? 1 + 2.4 * esNoche : 1;
    const tipo = LUGAR_DE[op.accion];
    const lugar = op.accion === 'explorar' || op.accion === 'olfatear'
        ? zonas.sort((p, q) => q.v - p.v)[az.sig() < 0.7 ? 0 : Math.floor(az.sig() * zonas.length)]?.x
        : tipo && objetos.find((x) => x.tipo === tipo);
    const fin = Math.round(t + az.entre(a, b) * largo * MIN);
    e.azar = az.estado;
    return { accion: op.accion, inicio: t, fin, ...(op.con ? { con: op.con } : {}), ...(lugar ? { lugar: lugar.id } : {}) };
}
function completar(e, objetos, vecinas, encuentros) {
    const a = e.actividad;
    const def = ACCIONES[a.accion];
    const vista = vistaEn(e, a.fin);
    e.necesidades = vista.necesidades;
    aprender(e.memoria, a.accion, def.agrado);
    const lugar = objetos.find((x) => x.id === a.lugar);
    const clave = lugar && `${e.escenario}/${lugar.id}`;
    const nuevo = lugar && clave && lugar.tipo !== 'pelota' ? visitar(e.memoria, clave, a.fin, 0.3) : false;
    if (lugar)
        e.posicion = { x: lugar.x, z: lugar.z + lugar.radio + 0.5, rumbo: 0 };
    const con = vecinas.find((v) => v.id === a.con);
    if (con) {
        const az = new Azar(e.azar);
        const mia = compatibilidad(e.personalidad, con.personalidad);
        const suya = compatibilidad(con.personalidad, e.personalidad);
        const tipo = a.accion === 'jugar_con' ? 'juego' : a.accion === 'descansar_junto' ? 'descanso' : a.accion === 'evitar' || mia < -0.2 ? 'tension' : 'saludo';
        const base = tipo === 'juego' ? 0.12 : tipo === 'descanso' ? 0.07 : tipo === 'tension' ? -0.05 : 0.03;
        const primera = !(con.id in e.memoria.relaciones);
        const texto = primera ? `${e.nombre} conoció a ${con.nombre}.` : tipo === 'juego' ? `${e.nombre} jugó con ${con.nombre}.` : tipo === 'descanso' ? `${e.nombre} descansó junto a ${con.nombre}.` : tipo === 'tension' ? `${e.nombre} prefirió alejarse de ${con.nombre}.` : `${e.nombre} saludó a ${con.nombre}.`;
        vincular(e.memoria, con.id, con.nombre, base + mia * 0.05 + az.entre(-0.02, 0.03), a.fin, tipo);
        encuentros.push({ con: con.id, tipo, t: a.fin, cambioEnLaOtra: base + suya * 0.05, texto });
        recordar(e.memoria, { t: a.fin, tipo: 'amistad', texto, importancia: primera ? 0.8 : 0.45, con: con.id });
        e.azar = az.estado;
    }
    else if (nuevo && lugar) {
        recordar(e.memoria, { t: a.fin, tipo: 'descubrimiento', texto: `${e.nombre} descubrió ${lugar.nombre}.`, importancia: 0.6, ...(clave ? { lugar: clave } : {}) });
    }
    else {
        const donde = lugar && a.accion !== 'jugar_pelota' && a.accion !== 'beber' && a.accion !== 'comer' ? ` en ${lugar.nombre}` : '';
        const importancia = POCO_FRECUENTE.includes(a.accion) ? 0.35 : a.accion === 'jugar_pelota' || a.accion === 'cavar' ? 0.25 : 0.1;
        const verbo = e.especie === 'gato' && a.accion === 'atender_llamado' ? 'miró cuando lo llamaron' : def.verbo;
        recordar(e.memoria, { t: a.fin, tipo: a.accion, texto: `${e.nombre} ${verbo}${donde}.`, importancia });
    }
    e.hasta = a.fin;
    e.actividad = null;
}
/** Salto largo: deja a la mascota en un estado de rutina, sin inventar episodios. */
function resumir(e, hasta) {
    const dias = Math.round((hasta - e.hasta) / DIA);
    e.necesidades = { hambre: 0.3, sed: 0.3, fatiga: 0.25, sueno: 0.25, aburrimiento: 0.4, curiosidad: 0.4, soledad: 0.45 };
    for (const r of Object.values(e.memoria.relaciones))
        r.familiaridad *= Math.exp(-dias / 90);
    e.hasta = hasta;
    e.actividad = null;
    recordar(e.memoria, { t: hasta, tipo: 'rutina', texto: `${e.nombre} pasó ${dias === 1 ? 'un día tranquilo' : `${dias} días tranquilos`} en su rutina.`, importancia: 0.5 });
}
