// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { Hoja, Secuencia } from './arbol.js';
import { favorito } from './acciones.js';
import { anguloCorto } from './curvas.js';
import { compatibilidad } from './personalidad.js';
import { novedad, vincular } from './memoria.js';
import { VELOCIDAD } from './movimiento.js';
const sec = (...h) => new Secuencia(h);
/** Punto pisable junto a un objeto, del lado por el que llega. */
function borde(m, o, holgura = 0.3) {
    const mar = m.mundo.escenario.mar;
    if (o.tipo === 'agua' && mar && mar.z - m.z < m.distancia(o))
        return { x: m.x, z: mar.z - 0.15 };
    const d = m.distancia(o) || 1;
    const r = o.tipo === 'agua' || o.solido ? o.radio + holgura : o.tipo === 'comida' ? 0.42 : 0.05;
    return d <= r ? { x: m.x, z: m.z } : { x: o.x + ((m.x - o.x) / d) * r, z: o.z + ((m.z - o.z) / d) * r };
}
const ir = (a, marcha, radio = 0.25, limite = 16) => new Hoja({
    paso: (m, _dt, t) => {
        const p = a(m);
        if (!p || t > limite)
            return 'fallo';
        m.cuerpo.pedir('de_pie');
        const d = m.distancia(p);
        if (d <= radio) {
            m.mov.parar();
            return 'exito';
        }
        if (!m.cuerpo.puedeAndar)
            return 'sigue';
        const paso = typeof marcha === 'function' ? marcha(m) : marcha;
        m.mov.ir(p, VELOCIDAD[paso] * (0.85 + 0.3 * m.p.energia) * m.habitos.prisa, m.mundo);
        if (m.mov.fallo)
            return 'fallo';
        if (!m.mov.enMarcha && m.mov.vel < 0.05)
            return d < radio + 1 ? 'exito' : 'fallo';
        return 'sigue';
    },
    fin: (m) => m.mov.parar(),
});
const encarar = (a, tolerancia = 0.2) => new Hoja({
    paso: (m, _dt, t) => {
        const p = a(m);
        if (!p)
            return 'fallo';
        if (!m.cuerpo.puedeAndar) {
            m.cuerpo.pedir('de_pie');
            return 'sigue';
        }
        return m.mov.encarar(p) < tolerancia || t > 2.5 ? 'exito' : 'sigue';
    },
});
const posar = (p) => new Hoja({
    inicio: (m) => m.cuerpo.pedir(typeof p === 'function' ? p(m) : p),
    paso: (m) => (m.cuerpo.listo ? 'exito' : 'sigue'),
});
/** Actúa durante una parte de la duración de la acción y aplica esa parte del efecto. */
const hacer = (o) => new Hoja({
    inicio: (m) => {
        m.gesto = o.gesto ?? null;
    },
    paso: (m, dt, t) => {
        const dur = o.segundos ?? m.duracion * (o.parte ?? 1);
        if (o.mira)
            m.foco = o.mira(m);
        m.progresar(((o.efecto ?? 1) * dt) / dur);
        o.cada?.(m, dt, t);
        return t >= dur ? 'exito' : 'sigue';
    },
    fin: (m) => {
        m.gesto = null;
        m.foco = null;
    },
});
const una = (f) => new Hoja({ paso: (m) => (f(m) === false ? 'fallo' : 'exito') });
const irDestino = (marcha, radio = 0.25) => ir((m) => (m.destino ? borde(m, m.destino) : null), marcha, radio);
const elegirTipo = (t) => una((m) => (m.destino = m.masCercano(t)) !== null);
const animado = (m) => (m.p.energia * (1 - m.estado.necesidades.fatiga) > 0.42 ? 'trote' : 'paseo');
const otra = (m) => m.companeras().find((o) => o.id === m.accion?.con) ?? null;
const junto = (m, d) => {
    const o = otra(m);
    if (!o)
        return null;
    const k = m.distancia(o) || 1;
    return k <= d ? { x: m.x, z: m.z } : { x: o.x + ((m.x - o.x) / k) * d, z: o.z + ((m.z - o.z) / k) * d };
};
const caraDe = (m) => {
    const o = otra(m);
    return o && m.alPiso({ x: o.x + Math.sin(o.mov.rumbo) * 0.35, z: o.z + Math.cos(o.mov.rumbo) * 0.35 }, 0.42);
};
/** Sitios de una misma cama, respecto a su centro: el del medio y uno a cada lado. */
export const SITIOS_CAMA = [[0, 0], [0.62, 0], [-0.62, 0], [0, 0.62], [0, -0.62]];
/** Ocupado: hay alguien ahí o alguien va a echarse ahí. */
const ocupado = (m, p, aire) => m.companeras().some((o) => o !== m && (o.distancia(p) < aire || ((o.accion?.accion === 'dormir' || o.accion?.accion === 'descansar') && o.destino !== null && Math.hypot(o.destino.x - p.x, o.destino.z - p.z) < aire)));
/** Un sitio libre en su rincón o a su alrededor. */
const enSuRincon = (m) => {
    const { rincon } = m.habitos;
    for (let k = 0; k < 24; k++) {
        const d = 0.5 * Math.sqrt(k);
        const p = m.mundo.nav.libreCerca({ x: rincon.x + Math.sin(k * 2.4) * d, z: rincon.z + Math.cos(k * 2.4) * d }, rincon);
        if (p && !ocupado(m, p, 0.75))
            return p;
    }
    return { x: m.x, z: m.z };
};
/** Dónde se echa a dormir: en la cama común si le gusta la compañía y queda sitio; si no, en su rincón. */
export const dondeDuerme = (m) => {
    if (m.habitos.conLasDemas) {
        const camas = m.mundo.objetos('cama').filter((c) => m.conoce(c) || m.distancia(c) < 12).sort((a, b) => m.distancia(a) - m.distancia(b));
        for (const c of camas) {
            const libres = SITIOS_CAMA.map(([x, z]) => ({ x: c.x + x, z: c.z + z })).filter((s) => !ocupado(m, s, 0.5));
            if (libres.length === SITIOS_CAMA.length)
                return { x: c.x, z: c.z }; // vacía: en el medio
            if (libres.length)
                return libres.sort((a, b) => m.distancia(a) - m.distancia(b))[0];
        }
    }
    return enSuRincon(m);
};
const comoDestino = (p) => ({ id: 'sitio', tipo: 'cama', nombre: 'su sitio', x: p.x, z: p.z, radio: 0.3, solido: false });
/** Camina hasta el sitio que eligió. Si no puede llegar, se queda donde está. */
const irAlSitio = (limite) => new Hoja({
    paso: (m, _dt, t) => {
        if (!m.destino || m.distancia(m.destino) < 0.35 || t > limite)
            return 'exito';
        m.cuerpo.pedir('de_pie');
        if (m.cuerpo.puedeAndar)
            m.mov.ir(m.destino, VELOCIDAD.paseo * (0.85 + 0.3 * m.p.energia) * m.habitos.prisa, m.mundo);
        return m.mov.fallo ? 'exito' : 'sigue';
    },
    fin: (m) => m.mov.parar(),
});
/** Quien tiene la costumbre da una vuelta completa antes de echarse. */
const darVuelta = () => {
    let desde = 0;
    let toca = false;
    return new Hoja({
        inicio: (m) => {
            desde = m.mov.rumbo;
            toca = m.habitos.vueltas && m.cuerpo.actual !== 'echado' && m.cuerpo.actual !== 'dormido'; // la que ya está echada no se para para eso
        },
        paso: (m, _dt, t) => {
            if (!toca || t > 3.2)
                return 'exito';
            if (!m.cuerpo.puedeAndar) {
                m.cuerpo.pedir('de_pie');
                return 'sigue';
            }
            const k = Math.min(3, Math.floor(t / 0.8) + 1);
            m.mov.encarar({ x: m.x + Math.sin(desde + k * 2.0944), z: m.z + Math.cos(desde + k * 2.0944) });
            return 'sigue';
        },
        fin: (m) => m.mov.parar(),
    });
};
/** Quien tiene la costumbre se sacude. */
const sacudirse = () => [
    posar((m) => (m.habitos.sacude ? 'sacudiendo' : 'de_pie')),
    new Hoja({ paso: (m, _dt, t) => (t >= (m.habitos.sacude ? 0.8 : 0) ? 'exito' : 'sigue') }),
];
/** Una ronda con la pelota: correr, tomarla, llevarla y soltarla rodando. */
function ronda(ultima) {
    const pelota = (m) => {
        const b = m.mundo.pelota;
        if (b.en && b.en !== m.id)
            return null;
        const d = m.distancia(b) || 1;
        m.foco = { x: b.x, y: b.y, z: b.z };
        return d < 0.4 ? { x: m.x, z: m.z } : { x: b.x + ((m.x - b.x) / d) * 0.38, z: b.z + ((m.z - b.z) / d) * 0.38 };
    };
    let llevar = { x: 0, z: 0 };
    return [
        ir(pelota, (m) => (m.distancia(m.mundo.pelota) > 2 ? 'carrera' : 'trote'), 0.12),
        encarar((m) => m.mundo.pelota, 0.25),
        posar('cabeza_abajo'),
        una((m) => m.tomarPelota()),
        posar('de_pie'),
        una((m) => {
            m.foco = null;
            m.progresar(0.2);
            const r = m.mov.rumbo + m.azar.entre(-1.6, 1.6);
            const d = m.azar.entre(2.2, 4.2);
            llevar = { x: m.x * 0.8 + Math.sin(r) * d, z: m.z * 0.8 + Math.cos(r) * d };
        }),
        ir(() => llevar, 'trote', 0.5),
        ultima
            ? sec(posar('echado'), hacer({ parte: 0.2, efecto: 0.3 }), una((m) => m.dejarPelota(0.35)))
            : sec(una((m) => m.dejarPelota(m.azar.entre(2.2, 3.4), m.mov.rumbo + m.azar.entre(-0.5, 0.5))), hacer({ segundos: 0.35, efecto: 0.15 })),
    ];
}
export function crearArboles(especie = 'perro') {
    const gato = especie === 'gato';
    // Un gato no se sacude al beber ni al despertar.
    const secarse = () => (gato ? [] : sacudirse());
    return {
        dormir: sec(una((m) => {
            m.destino = comoDestino(m.cuerpo.actual === 'dormido' ? m : dondeDuerme(m));
        }), irAlSitio(22), darVuelta(), posar('dormido'), hacer({}), posar('echado'), hacer({ segundos: 1, efecto: 0 }), posar('estirando'), hacer({ segundos: 1.1, efecto: 0 }), ...secarse(), posar('de_pie')),
        descansar: sec(una((m) => {
            m.destino = m.azar.sig() < 0.25 + m.habitos.apego && Math.hypot(m.habitos.rincon.x - m.x, m.habitos.rincon.z - m.z) < 11 ? comoDestino(enSuRincon(m)) : null;
        }), irAlSitio(16), darVuelta(), posar('echado'), hacer({}), una((m) => m.recordar('descanso', `${m.nombre} se echó a descansar.`, 0.1))),
        observar: sec(
        // A veces vuelve a su rincón a mirar desde ahí, casi siempre en su postura de siempre.
        una((m) => {
            m.destino = m.cuerpo.actual === 'de_pie' && m.azar.sig() < m.habitos.apego * 0.6 && Math.hypot(m.habitos.rincon.x - m.x, m.habitos.rincon.z - m.z) < 9 ? comoDestino(enSuRincon(m)) : null;
        }), irAlSitio(12), posar((m) => (m.azar.sig() < 0.75 ? m.habitos.posa : m.azar.sig() < 0.5 ? 'sentado' : 'de_pie')), hacer({})),
        beber: sec(elegirTipo('agua'), irDestino(animado, 0.15), encarar((m) => m.destino), posar('cabeza_abajo'), hacer({ gesto: 'beber' }), una((m) => m.conocerLugar(m.destino)), ...secarse(), posar('de_pie')),
        comer: sec(elegirTipo('comida'), irDestino(animado, 0.15), encarar((m) => m.destino), posar('cabeza_abajo'), hacer({ gesto: 'comer' }), una((m) => m.recordar('comida', `${m.nombre} comió.`, 0.15)), posar('de_pie')),
        explorar: sec(una((m) => {
            // Prefiere lo que no conoce y lo que le queda a mano, con algo de capricho.
            const t = m.reloj.ahora();
            let mejor = -1;
            for (const o of m.mundo.objetos()) {
                if (o.tipo === 'pelota' || o.tipo === 'comida' || m.distancia(o) < 1.5 + o.radio)
                    continue;
                const v = novedad(m.estado.memoria, m.claveLugar(o), t) * 0.65 + m.azar.sig() * 0.3 - m.distancia(o) * 0.012 + (o.tipo === 'agua' ? 0.3 * m.p.gustos.agua * (favorito(m.p, especie) === 'agua' ? 1.8 : 1) : 0);
                if (v > mejor) {
                    mejor = v;
                    m.destino = o;
                }
            }
            return m.destino !== null;
        }), irDestino(animado, 0.3), encarar((m) => m.destino, 0.4), una((m) => m.conocerLugar(m.destino)), hacer({ parte: 0.45, efecto: 0.5, mira: (m) => m.destino && m.alPiso(m.destino, 0.3) }), hacer({ parte: 0.55, efecto: 0.5 })),
        olfatear: sec(una((m) => {
            const t = m.reloj.ahora();
            let mejor = 0;
            for (const o of m.mundo.objetos()) {
                if (o.tipo === 'pelota' || o.tipo === 'comida' || !m.conoce(o) || m.distancia(o) > 4 + o.radio)
                    continue;
                const v = novedad(m.estado.memoria, m.claveLugar(o), t);
                if (v > mejor) {
                    mejor = v;
                    m.destino = o;
                }
            }
            return m.destino !== null;
        }), irDestino('paseo', 0.2), encarar((m) => m.destino, 0.4), posar('cabeza_abajo'), hacer({ gesto: 'olfatear' }), una((m) => m.conocerLugar(m.destino)), posar('de_pie')),
        investigar_sonido: (() => {
            let origen = null;
            return sec(una((m) => (origen = m.sonido && { x: m.sonido.x, z: m.sonido.z }) !== null), 
            // Primero se queda quieto escuchando; recién después va.
            hacer({ segundos: 0.8, efecto: 0, mira: (m) => origen && m.alPiso(origen, 0.35) }), encarar(() => origen, 0.3), ir((m) => origen && m.mundo.nav.libreCerca(origen, m), (m) => (m.p.confianza > 0.65 ? 'trote' : 'paseo'), 0.5), posar('cabeza_abajo'), hacer({ parte: 0.6, gesto: 'olfatear', efecto: 0.7 }), posar('de_pie'), una((m) => m.recordar('sonido', `${m.nombre} fue a investigar un ruido.`, 0.3)), hacer({ parte: 0.4, efecto: 0.3 }));
        })(),
        jugar_pelota: sec(una((m) => m.masCercano('pelota') !== null), ...ronda(false), ...ronda(false), ...ronda(true), una((m) => m.recordar('juego', `${m.nombre} jugó con la pelota.`, 0.35))),
        cavar: sec(elegirTipo('tierra'), irDestino('trote', 0.3), posar('cavando'), hacer({ gesto: 'cavar' }), posar('de_pie'), posar('sacudiendo'), hacer({ segundos: 0.8, efecto: 0 }), una((m) => { m.conocerLugar(m.destino); m.recordar('juego', `${m.nombre} cavó en ${m.destino.nombre}.`, 0.3); }), posar('de_pie')),
        perseguir_bicho: sec(gato ? acechar() : new Hoja({
            paso: (m, dt, t) => {
                const b = m.mundo.bicho;
                m.foco = { x: b.x, y: b.y, z: b.z };
                m.progresar(dt / m.duracion);
                if (t >= m.duracion || m.distancia(b) > 9)
                    return 'exito';
                // Cada tanto se agazapa y vuelve a salir: así persigue un perro, no en línea recta.
                const acecha = m.distancia(b) < 1.5 && t % 3.4 < 0.9;
                m.cuerpo.pedir(acecha ? 'reverencia' : 'de_pie');
                if (acecha)
                    m.mov.parar();
                else if (m.cuerpo.puedeAndar)
                    m.mov.ir(m.mundo.nav.libreCerca(b, m) ?? m, m.distancia(b) > 2.2 ? VELOCIDAD.carrera * 0.8 : VELOCIDAD.trote, m.mundo);
                return 'sigue';
            },
            fin: (m) => m.mov.parar(),
        }), posar('de_pie'), una((m) => m.recordar('juego', `${m.nombre} persiguió una mariposa.`, 0.4)), posar('sentado'), hacer({ segundos: 1.6, efecto: 0, mira: (m) => m.mundo.bicho })),
        saludar: sec(ir((m) => junto(m, 0.85), 'trote', 0.2, 10), encarar(otra, 0.35), hacer({ gesto: 'olfatear', mira: caraDe }), una((m) => {
            const o = otra(m);
            if (!o)
                return false;
            const primera = !(o.id in m.estado.memoria.relaciones);
            const t = Math.round(m.reloj.ahora());
            // Cada una se lleva su propia impresión: la relación no tiene por qué ser pareja.
            const quimica = (a, b) => compatibilidad(a.p, b.p) * 0.3 + a.azar.entre(-0.06, 0.12);
            const ma = quimica(m, o);
            const mb = quimica(o, m);
            vincular(m.estado.memoria, o.id, o.nombre, ma, t, ma < -0.05 ? 'tension' : 'saludo');
            vincular(o.estado.memoria, m.id, m.nombre, mb, t, mb < -0.05 ? 'tension' : 'saludo');
            if (primera) {
                m.recordar('amistad', `${m.nombre} conoció a ${o.nombre}.`, 0.8, { con: o.id });
                o.recordar('amistad', `${o.nombre} conoció a ${m.nombre}.`, 0.8, { con: m.id });
            }
            return true;
        })),
        jugar_con: jugarCon(gato ? 'acechando' : 'reverencia'),
        descansar_junto: sec(ir((m) => junto(m, 0.7), 'paseo', 0.2, 12), posar('echado'), hacer({ mira: (m) => (m.azar.sig() < 0.01 ? caraDe(m) : m.foco) }), una((m) => {
            const o = otra(m);
            if (!o)
                return;
            const t = Math.round(m.reloj.ahora());
            vincular(m.estado.memoria, o.id, o.nombre, 0.08, t, 'descanso');
            vincular(o.estado.memoria, m.id, m.nombre, 0.05, t, 'descanso');
            m.recordar('amistad', `${m.nombre} descansó junto a ${o.nombre}.`, 0.45, { con: o.id });
        })),
        evitar: (() => {
            let refugio = null;
            return sec(una((m) => {
                const o = otra(m);
                if (!o)
                    return false;
                // De varios sitios, el que más la aleja sin quedar acorralada.
                let mejor = -Infinity;
                for (let i = 0; i <= 10; i++) {
                    const r = Math.atan2(m.x - o.x, m.z - o.z) + (i - 4.5) * 0.35;
                    const p = m.mundo.nav.libreCerca(i < 10 ? { x: m.x + Math.sin(r) * 5, z: m.z + Math.cos(r) * 5 } : m.habitos.rincon, m); // su rincón también es refugio
                    const v = p ? Math.min(...m.companeras().filter((q) => q !== m).map((q) => q.distancia(p) + (q === o ? 0 : 1.5))) - Math.hypot(p.x, p.z) * 0.15 : -Infinity;
                    if (v > mejor) {
                        mejor = v;
                        refugio = p;
                    }
                }
                return refugio !== null;
            }), ir(() => refugio, (m) => (m.p.timidez > 0.7 ? 'carrera' : 'trote'), 0.5, 6), encarar(otra, 0.5), hacer({ mira: caraDe }), una((m) => {
                const o = otra(m);
                if (o)
                    vincular(m.estado.memoria, o.id, o.nombre, -0.03, Math.round(m.reloj.ahora()), 'tension');
            }));
        })(),
        atender_llamado: gato ? mirarLlamado() : (() => {
            let origen = null;
            return sec(una((m) => (origen = m.sonido && { x: m.sonido.x, z: m.sonido.z }) !== null), ir((m) => origen && m.mundo.nav.libreCerca(origen, m), (m) => (m.p.sociabilidad > 0.5 ? 'carrera' : 'trote'), 0.7), posar('sentado'), hacer({ mira: (m) => origen && m.alPiso(origen, 1.4) }), una((m) => m.recordar('dueno', `${m.nombre} fue cuando lo llamaron.`, 0.5)));
        })(),
        acicalarse: sec(posar('sentado'), hacer({ gesto: 'acicalar' })),
    };
}
/** El gato no acude: se sienta y mira hacia quien lo llama. */
function mirarLlamado() {
    let origen = null;
    return sec(una((m) => (origen = m.sonido && { x: m.sonido.x, z: m.sonido.z }) !== null), posar('sentado'), hacer({ mira: (m) => origen && m.alPiso(origen, 1.4) }), una((m) => m.recordar('dueno', `${m.nombre} miró cuando lo llamaron.`, 0.3)));
}
/** Caza de gato: se acerca despacio, se agazapa inmóvil mirando a la presa, salta con una carrera corta y vuelve a empezar. */
function acechar() {
    let fase = 'acercar';
    let en = 0;
    const pasar = (f) => {
        fase = f;
        en = 0;
    };
    return new Hoja({
        inicio: () => pasar('acercar'),
        paso: (m, dt, t) => {
            const b = m.mundo.bicho;
            m.foco = { x: b.x, y: b.y, z: b.z };
            m.progresar(dt / m.duracion);
            if (t >= m.duracion || m.distancia(b) > 9)
                return 'exito';
            const presa = () => m.mundo.nav.libreCerca(b, m) ?? m;
            if (fase === 'agazapar') {
                m.mov.parar();
                if (m.mov.vel > 0.05)
                    return 'sigue'; // primero frena
                m.cuerpo.pedir('acechando');
                if (m.cuerpo.actual === 'acechando' && m.cuerpo.listo)
                    en += dt;
                if (en >= 1.2)
                    pasar('saltar');
                return 'sigue';
            }
            m.cuerpo.pedir('de_pie');
            if (!m.cuerpo.puedeAndar)
                return 'sigue';
            en += dt;
            if (fase === 'saltar') {
                m.mov.ir(presa(), VELOCIDAD.carrera, m.mundo);
                if (en >= 0.6)
                    pasar('acercar');
            }
            else {
                m.mov.ir(presa(), VELOCIDAD.paseo, m.mundo);
                if ((en > 0.6 && m.distancia(b) < 2.2) || en > 3)
                    pasar('agazapar');
            }
            return 'sigue';
        },
        fin: (m) => m.mov.parar(),
    });
}
/** Juego de a dos: invitar (el perro con reverencia, el gato agazapado), esperar respuesta y perseguirse turnándose. */
function jugarCon(invitacion) {
    const enJuego = (m) => {
        const o = otra(m);
        return o?.accion?.accion === 'jugar_con' && o.accion.con === m.id;
    };
    return sec(ir((m) => (enJuego(m) ? { x: m.x, z: m.z } : junto(m, 1.5)), 'trote', 0.3, 10), encarar(otra, 0.4), una((m) => {
        const o = otra(m);
        if (!o)
            return false;
        if (!enJuego(m))
            o.invitadaPor = { id: m.id, hasta: m.mundo.t + 4 };
        return true;
    }), posar(invitacion), new Hoja({
        paso: (m, _dt, t) => {
            m.foco = caraDe(m);
            if (enJuego(m))
                return 'exito';
            if (t < 3.6)
                return 'sigue';
            const o = otra(m);
            if (o)
                vincular(m.estado.memoria, o.id, o.nombre, -0.04, Math.round(m.reloj.ahora()), 'saludo');
            return 'fallo'; // no quiso jugar
        },
        fin: (m) => {
            m.cuerpo.pedir('de_pie');
            m.foco = null;
        },
    }), posar('de_pie'), new Hoja({
        paso: (m, dt, t) => {
            const o = otra(m);
            if (!o || !enJuego(m))
                return t > 3 ? 'exito' : 'fallo';
            m.progresar(dt / m.duracion);
            if (t >= m.duracion)
                return 'exito';
            m.foco = caraDe(m);
            // El turno sale del reloj del mundo: las dos coinciden sin tener que ponerse de acuerdo.
            const huye = Math.floor(m.mundo.t / 3.6) % 2 === (m.id < o.id ? 0 : 1);
            if (!m.cuerpo.puedeAndar) {
                m.cuerpo.pedir('de_pie');
                return 'sigue';
            }
            if (huye) {
                if (m.distancia(o) > 4.5)
                    m.mov.encarar(o); // la espera
                else {
                    const afuera = Math.atan2(m.x - o.x, m.z - o.z);
                    const centro = Math.atan2(-m.x, -m.z);
                    const r = afuera + anguloCorto(centro - afuera) * Math.min(1, Math.hypot(m.x, m.z) / 11) + Math.sin(m.mundo.t * 1.3) * 0.7;
                    const p = m.mundo.nav.libreCerca({ x: m.x + Math.sin(r) * 3.2, z: m.z + Math.cos(r) * 3.2 }, m);
                    if (p)
                        m.mov.ir(p, VELOCIDAD.carrera * (0.75 + 0.3 * m.p.energia), m.mundo);
                }
            }
            else
                m.mov.ir(junto(m, 0.75) ?? o, VELOCIDAD.carrera * (0.8 + 0.3 * m.p.energia), m.mundo);
            return 'sigue';
        },
        fin: (m) => m.mov.parar(),
    }), una((m) => {
        const o = otra(m);
        if (!o)
            return;
        vincular(m.estado.memoria, o.id, o.nombre, 0.14, Math.round(m.reloj.ahora()), 'juego');
        m.recordar('amistad', `${m.nombre} jugó a perseguirse con ${o.nombre}.`, 0.6, { con: o.id });
    }));
}
