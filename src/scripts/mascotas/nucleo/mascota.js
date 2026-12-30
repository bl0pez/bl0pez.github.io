// Copia de blopez-api (mascotas/herramientas/llevar-a-la-web.mjs). No la edites aquí: se sobrescribe.
import { ACCIONES, accionesDe, evaluar, noche } from './acciones.js';
import { Hoja, Mientras, SelectorReactivo } from './arbol.js';
import { Azar } from './azar.js';
import { crearArboles } from './comportamientos.js';
import { crearHabitos } from './habitos.js';
import { anguloCorto, lim01, mezcla, rango01 } from './curvas.js';
import { alturaSuelo } from './escenarios.js';
import { aprender, novedad, recordar, visitar } from './memoria.js';
import { Movimiento } from './movimiento.js';
import { aplicarEfecto, envejecer } from './necesidades.js';
import { Cuerpo } from './postura.js';
const VISTA = 11;
const CONO = Math.cos(1.75); // los perros ven casi a los lados
const OLFATO = 2.6;
export class Mascota {
    estado;
    mundo;
    reloj;
    companeras;
    avisar;
    cuerpo;
    mov;
    azar;
    habitos;
    gesto = null;
    /** Hacia dónde mira por lo que está haciendo; si es null, mira lo que le interese. */
    foco = null;
    animo = { alegria: 0.3, miedo: 0, alerta: 0.1 };
    accion = null;
    tAccion = 0;
    opciones = [];
    /** Objetos que ya vio en esta visita. */
    vistos = new Set();
    sonido = null;
    invitadaPor = null;
    /** Lugar elegido para la acción en curso. */
    destino = null;
    duracion = 0;
    mirada = null;
    interes = null;
    tInteres = 0;
    tDecision;
    tPercepcion = 0;
    susto = 0;
    oidos = new Set();
    ultimaVez = new Map();
    humor = new Map();
    arbol;
    arboles;
    constructor(estado, mundo, reloj, companeras, avisar) {
        this.estado = estado;
        this.mundo = mundo;
        this.reloj = reloj;
        this.companeras = companeras;
        this.avisar = avisar;
        this.azar = new Azar(estado.azar);
        this.habitos = crearHabitos(estado.id, estado.personalidad, mundo.escenario, estado.especie);
        this.cuerpo = new Cuerpo(estado.actividad?.accion === 'dormir' ? 'dormido' : 'de_pie');
        const libre = mundo.nav.libreCerca(estado.posicion, estado.posicion) ?? estado.posicion;
        this.mov = new Movimiento(libre.x, libre.z, estado.posicion.rumbo);
        this.tDecision = this.azar.entre(0, 0.2);
        this.arboles = crearArboles(estado.especie);
        // Arriba lo que no espera (un susto); abajo, la decisión por necesidades.
        this.arbol = new SelectorReactivo([
            new Mientras((m) => m.susto > 0, new Hoja({ inicio: (m) => m.asustarse(), paso: (m, dt) => m.pasoSusto(dt) })),
            new Hoja({ paso: (m, dt) => m.pasoAccion(dt) }),
        ]);
    }
    get id() {
        return this.estado.id;
    }
    get nombre() {
        return this.estado.nombre;
    }
    get especie() {
        return this.estado.especie;
    }
    get p() {
        return this.estado.personalidad;
    }
    get x() {
        return this.mov.x;
    }
    get z() {
        return this.mov.z;
    }
    distancia(o) {
        return Math.hypot(o.x - this.x, o.z - this.z);
    }
    claveLugar(o) {
        return `${this.mundo.escenario.id}/${o.id}`;
    }
    conoce(o) {
        return this.vistos.has(o.id) || this.claveLugar(o) in this.estado.memoria.lugares;
    }
    masCercano(tipo) {
        let mejor = null;
        for (const o of this.mundo.objetos(tipo))
            if (this.conoce(o) && (!mejor || this.distancia(o) < this.distancia(mejor)))
                mejor = o;
        return mejor;
    }
    alPiso(o, alto = 0.12) {
        return { x: o.x, y: alturaSuelo(this.mundo.escenario, o.x, o.z) + alto, z: o.z };
    }
    paso(dt) {
        envejecer(this.estado.necesidades, this.p, (dt * this.reloj.ritmo) / 3600, this.cuerpo.actual === 'dormido');
        this.percibir(dt);
        this.arbol.tick(this, dt);
        this.cuerpo.paso(dt);
        const cerca = this.companeras().filter((o) => o !== this && this.distancia(o) < 2);
        this.mov.paso(dt, this.cuerpo.puedeAndar, this.mundo, cerca);
        for (const o of cerca)
            this.separarse(o);
        if (this.mov.vel > 2.4)
            aplicarEfecto(this.estado.necesidades, { fatiga: 0.004, sed: 0.002 }, dt);
        this.sentir(dt);
        this.mirar(dt);
        Object.assign(this.estado.posicion, { x: this.x, z: this.z, rumbo: this.mov.rumbo });
        this.estado.azar = this.azar.estado;
    }
    /** Dos cuerpos no ocupan el mismo sitio. */
    separarse(o) {
        const d = this.distancia(o) || 1e-6;
        const min = 0.55;
        if (d >= min)
            return;
        const k = ((min - d) / d) * 0.5;
        this.mov.x += (this.x - o.x) * k;
        this.mov.z += (this.z - o.z) * k;
    }
    // ---------------------------------------------------------------- percepción
    percibir(dt) {
        this.tPercepcion -= dt;
        if (this.sonido && this.mundo.t - this.sonido.t > 5)
            this.sonido = null;
        if (this.tPercepcion > 0)
            return;
        this.tPercepcion = 0.16;
        const dormida = this.cuerpo.actual === 'dormido';
        if (!dormida) {
            for (const o of this.mundo.objetos()) {
                if (this.vistos.has(o.id) || !this.percibe(o))
                    continue;
                this.vistos.add(o.id);
            }
        }
        for (const s of this.mundo.sonidos) {
            if (this.oidos.has(s.id) || this.mundo.t - s.t < 0.25)
                continue; // nadie reacciona al instante
            this.oidos.add(s.id);
            const percibido = s.fuerza * rango01(this.distancia(s), 24, 2) * (dormida ? 0.55 : 1);
            if (percibido < 0.18)
                continue;
            if (!this.sonido || percibido > this.sonido.percibido)
                this.sonido = { ...s, percibido };
            this.animo.alerta = Math.max(this.animo.alerta, percibido);
            if (percibido * (0.4 + this.p.timidez) > 0.72 || (s.clase === 'trueno' && this.p.confianza < 0.75))
                this.susto = 1.1;
            this.avisar({ t: this.mundo.t, id: this.id, tipo: 'sonido', texto: `${this.nombre} escuchó ${s.clase === 'rama' ? 'crujir una rama' : s.clase === 'pajaro' ? 'un pájaro' : s.clase === 'trueno' ? 'un trueno' : 'que lo llamaban'}` });
        }
    }
    /** Vista con cono y tapada por troncos; de cerca, olfato en cualquier dirección. */
    percibe(o) {
        const d = this.distancia(o);
        if (d < OLFATO)
            return true;
        if (d > VISTA)
            return false;
        const dx = (o.x - this.x) / d;
        const dz = (o.z - this.z) / d;
        if (dx * Math.sin(this.mov.rumbo) + dz * Math.cos(this.mov.rumbo) < CONO)
            return false;
        return this.mundo.nav.despejado(this, o, true);
    }
    // ---------------------------------------------------------------- decisión
    contexto() {
        const { necesidades: n, memoria: m } = this.estado;
        const t = this.reloj.ahora();
        const cerca = (tipo) => {
            if (tipo === 'pelota' && this.mundo.pelota.en && this.mundo.pelota.en !== this.id)
                return null;
            const o = this.masCercano(tipo);
            return o ? rango01(this.distancia(o), 20, 1) : null;
        };
        let novedadZona = 0;
        let novedadCerca = 0;
        for (const o of this.mundo.objetos()) {
            if (o.tipo === 'pelota' || o.tipo === 'comida')
                continue;
            const v = novedad(m, this.claveLugar(o), t);
            novedadZona = Math.max(novedadZona, v);
            if (this.distancia(o) < 4 + o.radio && this.conoce(o))
                novedadCerca = Math.max(novedadCerca, v);
        }
        // Si necesita algo y no sabe dónde está, salir a buscarlo es explorar con más ganas.
        const urgeBuscar = Math.max(cerca('agua') === null ? n.sed : 0, cerca('comida') === null ? n.hambre : 0);
        const b = this.mundo.bicho;
        return {
            especie: this.especie,
            n: urgeBuscar > n.curiosidad ? { ...n, curiosidad: urgeBuscar } : n,
            p: this.p,
            m,
            t,
            noche: this.reloj.noche?.(-this.habitos.desfase) ?? noche(t - this.habitos.desfase * 3.6e6, this.reloj.huso),
            cerca,
            novedadZona,
            novedadCerca,
            sonido: this.sonido && this.sonido.clase !== 'llamado' ? this.sonido.percibido * rango01(this.mundo.t - this.sonido.t, 5, 1.5) : 0,
            llamado: this.sonido?.clase === 'llamado' ? this.sonido.percibido : 0,
            bicho: b.visible && this.percibe(b) ? rango01(this.distancia(b), 7, 1.5) : 0,
            otras: this.companeras().filter((o) => o !== this && this.percibe(o)).map((o) => this.describir(o)),
            reposo: (a, con) => this.reposo(a, con),
            gentio: (a) => this.companeras().reduce((n, o) => n + (o !== this && o.accion?.accion === a ? 1 : 0), 0),
        };
    }
    describir(o) {
        const relacion = this.estado.memoria.relaciones[o.id];
        const quieta = o.cuerpo.actual === 'echado' || o.cuerpo.actual === 'dormido';
        return {
            id: o.id,
            nombre: o.nombre,
            personalidad: o.p,
            distancia: this.distancia(o),
            ...(relacion ? { relacion } : {}),
            disponible: o.cuerpo.actual !== 'dormido' && (o.accion?.accion !== 'jugar_con' || o.accion.con === this.id),
            descansando: quieta,
            agitacion: lim01(o.mov.vel / 3 + (o.accion?.accion === 'jugar_con' ? 0.3 : 0) + o.p.energia * 0.2),
            invita: this.invitadaPor?.id === o.id && this.invitadaPor.hasta > this.mundo.t,
        };
    }
    reposo(a, con) {
        const t = this.ultimaVez.get(con ? `${a}:${con}` : a);
        if (t === undefined)
            return 1;
        // Un ruido repetido deja de ser novedad; una necesidad, en cambio, vuelve pronto.
        const tau = con ? 26 : a === 'investigar_sonido' ? 70 : a === 'acicalarse' ? 60 : a === 'observar' ? 5 : 13;
        return 1 - Math.exp(-(this.mundo.t - t) / tau);
    }
    pasoAccion(dt) {
        this.tDecision -= dt;
        if (this.tDecision <= 0) {
            this.tDecision = 0.2;
            this.decidir();
        }
        if (!this.accion)
            return 'sigue';
        this.tAccion += dt;
        const r = this.arboles[this.accion.accion].tick(this, dt);
        if (r !== 'sigue')
            this.terminar(r === 'exito');
        return 'sigue';
    }
    decidir() {
        // El humor da variedad sin titubeos: se sortea al terminar una acción y no cambia mientras dura otra.
        const ops = evaluar(this.contexto()).map((o) => ({ ...o, puntaje: o.puntaje * (1 + 0.14 * (this.humor.get(o.accion) ?? 0)) }));
        ops.sort((a, b) => b.puntaje - a.puntaje);
        this.opciones = ops.slice(0, 6);
        const mejor = ops[0];
        if (!mejor)
            return;
        if (!this.accion)
            return this.comenzar(mejor);
        if (mejor.accion === this.accion.accion && mejor.con === this.accion.con)
            return;
        // Inercia: solo abandona lo que hace por algo claramente mejor. Una invitación a jugar pesa menos en la balanza:
        // si le tienta, deja lo que estaba haciendo aunque no estuviera aburrida.
        const inv = this.invitadaPor;
        const invitada = mejor.accion === 'jugar_con' && inv !== null && mejor.con === inv.id && inv.hasta > this.mundo.t;
        if (invitada ? mejor.puntaje > this.accion.puntaje * 0.6 : this.tAccion > 1.6 && mejor.puntaje > this.accion.puntaje + 0.2)
            this.comenzar(mejor);
    }
    comenzar(o) {
        this.soltar();
        this.accion = o;
        this.tAccion = 0;
        const [a, b] = ACCIONES[o.accion].segundos;
        this.duracion = this.azar.entre(a, b);
        if (o.accion !== 'dormir' && this.cuerpo.actual === 'dormido')
            this.cuerpo.pedir('de_pie');
        this.avisar({ t: this.mundo.t, id: this.id, tipo: 'accion', accion: o.accion, ...(o.con ? { con: o.con } : {}), texto: `${this.nombre}: ${o.accion}${o.con ? ` con ${this.nombreDe(o.con)}` : ''}`, puntajes: this.opciones });
    }
    /**
     * Empieza una acción que ya se decidió fuera de esta simulación: la que el servidor dice que estaba haciendo,
     * o la que aceptó cuando su dueño se lo pidió. Después vuelve a decidir sola.
     */
    retomar(accion, con) {
        if (!accionesDe(this.especie).includes(accion))
            return; // no es cosa de su especie
        if (con !== undefined && !this.companeras().some((m) => m.id === con))
            return;
        this.comenzar({ accion, puntaje: 0.8, ...(con === undefined ? {} : { con }) });
    }
    /** Deja limpio lo que estaba haciendo (también si lo interrumpen a la mitad). */
    soltar() {
        if (!this.accion)
            return;
        this.arboles[this.accion.accion].reiniciar(this);
        this.gesto = null;
        this.foco = null;
        this.destino = null;
        this.mov.parar();
        this.accion = null;
        if (this.mundo.pelota.en === this.id)
            this.dejarPelota(0.4);
    }
    terminar(exito) {
        const o = this.accion;
        const lugar = this.destino;
        this.ultimaVez.set(o.accion, this.mundo.t);
        if (o.con)
            this.ultimaVez.set(`${o.accion}:${o.con}`, this.mundo.t);
        this.humor.clear();
        for (const k of accionesDe(this.especie))
            this.humor.set(k, this.azar.entre(-1, 1));
        aprender(this.estado.memoria, o.accion, exito ? ACCIONES[o.accion].agrado : -0.15);
        this.avisar({ t: this.mundo.t, id: this.id, tipo: 'fin', accion: o.accion, ...(lugar ? { lugar: lugar.nombre } : {}), texto: `${this.nombre} ${exito ? 'terminó' : 'desistió de'} ${o.accion}` });
        this.soltar();
        this.tDecision = this.azar.entre(0.15, 0.5);
    }
    nombreDe(id) {
        return this.companeras().find((m) => m.id === id)?.nombre ?? this.estado.memoria.relaciones[id]?.nombre ?? 'otra mascota';
    }
    // ---------------------------------------------------------------- lo que usan los comportamientos
    /** Aplica la parte proporcional del efecto de la acción en curso. */
    progresar(parte) {
        if (this.accion)
            aplicarEfecto(this.estado.necesidades, ACCIONES[this.accion.accion].efecto, parte);
    }
    recordar(tipo, texto, importancia, extra = {}) {
        recordar(this.estado.memoria, { t: Math.round(this.reloj.ahora()), tipo, texto, importancia, ...extra });
        this.avisar({ t: this.mundo.t, id: this.id, tipo: 'recuerdo', texto });
    }
    conocerLugar(o) {
        const nueva = visitar(this.estado.memoria, this.claveLugar(o), Math.round(this.reloj.ahora()), 0.3);
        if (nueva)
            this.recordar('descubrimiento', `${this.nombre} descubrió ${o.nombre}.`, 0.6, { lugar: this.claveLugar(o) });
    }
    tomarPelota() {
        const b = this.mundo.pelota;
        if (b.en || this.distancia(b) > 0.75)
            return false;
        b.en = this.id;
        b.vx = b.vy = b.vz = 0;
        return true;
    }
    /** Posición aproximada de la boca: la vista ajusta el detalle con el esqueleto. */
    boca() {
        const r = this.mov.rumbo;
        return this.alPiso({ x: this.x + Math.sin(r) * 0.42, z: this.z + Math.cos(r) * 0.42 }, this.cuerpo.actual === 'cabeza_abajo' ? 0.1 : 0.4);
    }
    dejarPelota(fuerza, rumbo = this.mov.rumbo) {
        if (this.mundo.pelota.en === this.id)
            this.mundo.lanzar(this.boca(), rumbo, fuerza);
    }
    // ---------------------------------------------------------------- ánimo, susto y mirada
    asustarse() {
        this.soltar();
        this.animo.miedo = Math.max(this.animo.miedo, 0.4 + 0.5 * this.p.timidez);
        if (this.cuerpo.actual !== 'dormido')
            this.cuerpo.pedir('de_pie');
        this.avisar({ t: this.mundo.t, id: this.id, tipo: 'susto', texto: `${this.nombre} se sobresaltó` });
    }
    pasoSusto(dt) {
        this.susto -= dt;
        if (this.cuerpo.actual === 'dormido')
            this.cuerpo.pedir('de_pie');
        if (this.sonido)
            this.foco = this.alPiso(this.sonido, 0.4);
        return this.susto > 0 ? 'sigue' : 'exito';
    }
    sentir(dt) {
        const a = this.accion?.accion;
        const jugando = a === 'jugar_con' || a === 'jugar_pelota' || a === 'perseguir_bicho' || a === 'atender_llamado';
        const alegria = jugando ? 1 : a === 'saludar' ? 0.8 : a === 'evitar' ? 0.05 : mezcla(0.25, 0.55, this.p.confianza) * (1 - this.estado.necesidades.aburrimiento * 0.4);
        const miedo = a === 'evitar' ? 0.35 + 0.6 * this.p.timidez : 0;
        const k = Math.min(1, dt * 1.6);
        this.animo.alegria += (alegria - this.animo.alegria) * k;
        this.animo.miedo += (miedo - this.animo.miedo) * k * 0.7;
        this.animo.alerta += (0.1 - this.animo.alerta) * k * 0.35;
    }
    mirar(dt) {
        this.tInteres -= dt;
        if (this.tInteres <= 0) {
            // Sin nada urgente, reparte la mirada entre lo que tiene a la vista: así no queda con los ojos fijos.
            this.tInteres = this.azar.entre(1.1, 3.6);
            const cosas = this.mundo.objetos().filter((o) => this.percibe(o) && this.distancia(o) > 1).map((o) => this.alPiso(o, 0.3));
            for (const o of this.companeras())
                if (o !== this && this.percibe(o))
                    cosas.push(this.alPiso(o, 0.45), this.alPiso(o, 0.45));
            const b = this.mundo.bicho;
            if (this.percibe(b))
                cosas.push({ x: b.x, y: b.y, z: b.z });
            this.interes = this.azar.sig() < 0.3 ? null : (this.azar.elegir(cosas) ?? null);
        }
        const dormida = this.cuerpo.actual === 'dormido';
        let meta = dormida ? null : (this.foco ?? this.interes);
        // No se puede mirar hacia atrás sin girar el cuerpo.
        if (meta && Math.abs(anguloCorto(Math.atan2(meta.x - this.x, meta.z - this.z) - this.mov.rumbo)) > 1.9)
            meta = null;
        this.mirada = meta;
    }
    foto() {
        const r = (x) => Math.round(x * 1e4) / 1e4;
        return {
            x: r(this.x), z: r(this.z), rumbo: r(this.mov.rumbo), vel: r(this.mov.vel), giro: r(this.mov.giro),
            postura: this.cuerpo.actual, hacia: this.cuerpo.siguiente, avance: r(this.cuerpo.avance),
            accion: this.accion?.accion ?? null, con: this.accion?.con ?? null, gesto: this.gesto,
            mira: this.mirada ? [r(this.mirada.x), r(this.mirada.y), r(this.mirada.z)] : null,
            pelota: this.mundo.pelota.en === this.id,
            alegria: r(this.animo.alegria), miedo: r(this.animo.miedo), alerta: r(this.animo.alerta),
        };
    }
}
