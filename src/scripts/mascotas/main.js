// El mundo de las mascotas. No hay servidor: la vida de cada una se calcula en el navegador desde el día en que llegó,
// así que siempre es la misma historia y sigue avanzando aunque nadie la mire.
import mascotas from '../../data/mascotas.json';
import { avanzar, crearEstado } from './nucleo/index.js';

const MINUTOS_DIA = 8; // lo que tarda en pasar un día entero en la pantalla: empieza a la hora de quien mira
const DIA = 864e5, huso = -new Date().getTimezoneOffset() / 60, $ = (id) => document.getElementById(id);
const LUGARES = { parque: 'En el parque', bosque: 'En el bosque', playa: 'En la playa', pradera: 'En la pradera', jardin: 'En el jardín', montana: 'En la montaña', isla: 'En la isla' };
const llano = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(), lim = (x, a, b) => Math.min(b, Math.max(a, x));

function alDia(m, ahora) {
  const e = crearEstado({ id: m.id, nombre: m.nombre, especie: m.especie, escenario: m.lugar, ahora: Date.parse(m.nacimiento), semilla: m.semilla, personalidad: m.personalidad });
  const vecinas = mascotas.filter((o) => o.id !== m.id && o.lugar === m.lugar).map((o) => ({ id: o.id, nombre: o.nombre, personalidad: crearEstado({ ...o, escenario: o.lugar, ahora }).personalidad }));
  for (let t = e.hasta; t < ahora; ) { t = Math.min(t + 6 * DIA, ahora); avanzar(e, t, { huso, vecinas }); } // de a 6 días: un salto mayor resume en vez de contar
  return { apariencia: m.apariencia, estado: e, numero: mascotas.indexOf(m) };
}

/** Un nombre no estorba al gesto: el dedo pasa al mundo, que gira o acerca. Si no se movió y no hubo otro dedo, era un toque y elige a la mascota. */
function toque(v, elegir) {
  let quieto = true; const fin = new AbortController(), en = (tipo, f) => addEventListener(tipo, f, { capture: true, signal: fin.signal });
  document.querySelector('#lienzo canvas')?.dispatchEvent(new PointerEvent('pointerdown', v));
  en('pointerdown', () => (quieto = false)); en('pointercancel', (u) => { if (u.pointerId === v.pointerId) fin.abort(); });
  en('pointermove', (u) => { if (u.pointerId === v.pointerId && Math.hypot(u.clientX - v.clientX, u.clientY - v.clientY) > 8) quieto = false; });
  en('pointerup', (u) => { if (u.pointerId !== v.pointerId) return; fin.abort(); if (quieto) elegir(); });
}

/** Nombre de cada mascota flotando sobre ella. Solo cambia `transform`, para no costar fluidez. */
function crearNombres(caja, alElegir) {
  const hechos = new Map();
  return {
    limpiar() { hechos.clear(); caja.replaceChildren(); },
    mover(lista) {
      const W = innerWidth, H = innerHeight;
      for (const n of lista) {
        let b = hechos.get(n.id);
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.textContent = n.nombre; b.setAttribute('aria-label', `Seguir a ${n.nombre}`); b.onclick = (v) => { if (v.detail === 0) alElegir(n.id); }; b.onpointerdown = (v) => { v.preventDefault(); toque(v, () => alElegir(n.id)); }; caja.append(b); hechos.set(n.id, b); }
        if (b.hidden === n.visible) b.hidden = !n.visible;
        if (n.visible) b.style.transform = `translate3d(${lim(n.x, 44, W - 44).toFixed(2)}px, ${lim(n.y, 108, H - 84).toFixed(2)}px, 0) translate(-50%, -100%) scale(${lim(1.12 - n.dist * 0.045, 0.78, 1).toFixed(3)})`;
      }
    },
  };
}

export function iniciar() {
  const marco = $('mundo'), nombre = $('nombre'), estado = $('estado'), ayuda = $('ayuda'), params = new URLSearchParams(location.search);
  let vista, vez = 0, yo = mascotas[0], alivio = 0;
  const nombres = crearNombres($('nombres'), (id) => ir(id));

  // ---------- la mascota que se mira
  async function abrir() {
    const mia = ++vez, lienzo = document.createElement('canvas'); alivio = vista?.alivio() ?? alivio;
    vista?.cerrar(); vista = null; nombres.limpiar(); marco.dataset.estado = 'cargando'; marco.style.setProperty('--lugar', `url(/mascotas/${yo.lugar}.webp)`); ponerCamara(false);
    nombre.textContent = yo.nombre; estado.textContent = `Despertando a ${yo.nombre}…`;
    lienzo.setAttribute('role', 'img'); lienzo.setAttribute('aria-label', `${yo.nombre} en su mundo, en 3D`); $('lienzo').replaceChildren(lienzo);
    try {
      const { crearVista, cuantasCaben, nivelSugerido } = await import('./vista/viva.js'); if (mia !== vez) return;
      const nivel = params.get('nivel') ?? nivelSugerido(), ahora = Date.now(), juntas = [yo, ...mascotas.filter((m) => m !== yo && m.lugar === yo.lugar)].slice(0, cuantasCaben(nivel));
      const nueva = await crearVista({ lienzo, animales: juntas.map((m) => alDia(m, ahora)), nivel, alivio, hora: params.has('hora') ? Number(params.get('hora')) : undefined, dia: params.has('dia') ? Number(params.get('dia')) : params.has('hora') ? 0 : MINUTOS_DIA, margen: () => ({ abajo: innerWidth < innerHeight ? 36 : 0 }), alDibujar: nombres.mover });
      if (mia !== vez) return nueva.cerrar();
      vista = nueva; if (params.has('prueba')) window.__vista = vista;
      if (audio && suena) vista.sonar(audio);
      marco.dataset.estado = 'listo'; estado.textContent = '';
    } catch (e) {
      if (mia !== vez) return;
      console.error(e); marco.dataset.estado = 'sin3d'; estado.textContent = 'Este dispositivo no puede mostrar el 3D.';
    }
  }
  function ir(id) {
    const m = mascotas.find((o) => o.id === id) ?? mascotas[0], otra = m !== yo; yo = m;
    document.title = `${yo.nombre} · Mascotas virtuales`; nombre.textContent = yo.nombre; if (otra || location.hash) history.replaceState(null, '', `#${yo.id}`);
    if (vista?.vistas[yo.id]) { vista.seguir(yo.id); ponerCamara(false); } else if (otra || !vista) abrir();
  }

  // ---------- buscador
  const forma = $('buscar'), campo = $('campo'), lista = $('resultados'), cuantas = $('cuantas');
  const hallar = () => { const q = llano(campo.value); return mascotas.map((m) => { const n = llano(m.nombre); return [q === '' ? 1 : n.startsWith(q) ? 2 : n.includes(q) ? 1 : 0, m]; }).filter(([p]) => p).sort((a, b) => b[0] - a[0] || a[1].nombre.localeCompare(b[1].nombre, 'es')).slice(0, 8).map(([, m]) => m); };
  function mostrar() {
    const halladas = hallar(); lista.hidden = false;
    lista.replaceChildren(...(halladas.length ? halladas.map((m) => { const li = document.createElement('li'), a = document.createElement('a'), l = document.createElement('span'); a.href = `#${m.id}`; a.textContent = m.nombre; l.textContent = LUGARES[m.lugar] ?? ''; a.append(l); a.onclick = (v) => { v.preventDefault(); elegir(m); }; li.append(a); return li; }) : [Object.assign(document.createElement('li'), { className: 'nada', textContent: `No hay ninguna mascota llamada «${campo.value.trim()}».` })]));
    cuantas.textContent = campo.value.trim() ? (halladas.length === 1 ? '1 mascota encontrada' : `${halladas.length} mascotas encontradas`) : '';
  }
  const ocultar = () => { lista.hidden = true; cuantas.textContent = ''; };
  function elegir(m) { campo.value = ''; ocultar(); document.activeElement?.blur?.(); ir(m.id); }
  campo.oninput = campo.onfocus = mostrar;
  forma.onsubmit = (v) => { v.preventDefault(); const [m] = hallar(); if (m) elegir(m); };
  forma.addEventListener('focusout', (v) => { if (!forma.contains(v.relatedTarget)) setTimeout(() => { if (!forma.contains(document.activeElement)) ocultar(); }, 120); });
  forma.addEventListener('keydown', (v) => {
    if (v.key === 'Escape') { campo.value = ''; ocultar(); campo.blur(); return; }
    const pasos = { ArrowDown: 1, ArrowUp: -1 }[v.key]; if (!pasos || lista.hidden) return; v.preventDefault();
    const todos = [campo, ...lista.querySelectorAll('a')]; todos[(todos.indexOf(document.activeElement) + pasos + todos.length) % todos.length].focus();
  });

  // ---------- sonido: el navegador solo lo permite después de tocar la página
  const boton = $('sonido'), clave = 'mascotas-sonido'; let audio = null, suena = false;
  const guardado = () => { try { return localStorage.getItem(clave); } catch { return null; } };
  async function ponerSonido(si) {
    suena = si; boton.setAttribute('aria-pressed', String(si)); if (!si) { vista?.sonar(null); return; }
    const Clase = window.AudioContext ?? window.webkitAudioContext; if (!Clase) return; audio ??= new Clase({ latencyHint: 'playback' }); await audio.resume().catch(() => {});
    if (suena) vista?.sonar(audio);
  }
  boton.onclick = () => { ponerSonido(!suena); try { localStorage.setItem(clave, suena ? 'si' : 'no'); } catch { /* sin permiso para guardar: solo dura esta visita */ } };
  const alTocar = (v) => { if (boton.contains(v.target)) return dejar(); if (v.type === 'keydown' && v.key === 'Tab') return; dejar(); if (guardado() !== 'no') ponerSonido(true); };
  const dejar = () => ['pointerup', 'keydown'].forEach((t) => removeEventListener(t, alTocar, true)); ['pointerup', 'keydown'].forEach((t) => addEventListener(t, alTocar, true));
  document.addEventListener('visibilitychange', () => { if (!audio) return; if (document.hidden) audio.suspend(); else if (suena) audio.resume(); });

  // ---------- cámara libre
  const camara = $('camara'), palanca = $('palanca'), pomo = palanca.firstElementChild, tactil = matchMedia('(any-pointer: coarse)'), teclas = new Set(); let avisoFin = 0;
  function ponerCamara(si) {
    if (vista && vista.libre !== si) vista.camaraLibre(si);
    marco.toggleAttribute('data-libre', si); $('camara-texto').textContent = si ? `Volver con ${yo.nombre}` : 'Cámara libre'; teclas.clear(); soltar();
    clearTimeout(avisoFin); ayuda.textContent = si ? (tactil.matches ? 'Mueve el círculo para avanzar y arrastra para mirar.' : 'Avanza con W A S D o las flechas y arrastra para mirar.') : ''; if (si) avisoFin = setTimeout(() => (ayuda.textContent = ''), 6000);
  }
  camara.onclick = () => ponerCamara(!vista?.libre);
  let dedo = null; const RADIO = 42;
  const soltar = () => { dedo = null; pomo.style.transform = ''; vista?.mover(0, 0); };
  const llevar = (v) => { const c = palanca.getBoundingClientRect(), x = v.clientX - c.left - c.width / 2, y = v.clientY - c.top - c.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(d, RADIO) / d, m = Math.min(d, RADIO) / RADIO; pomo.style.transform = `translate(${x * k}px, ${y * k}px)`; vista?.mover((x / d) * m, (-y / d) * m); };
  palanca.onpointerdown = (v) => { dedo = v.pointerId; palanca.setPointerCapture(dedo); llevar(v); };
  palanca.onpointermove = (v) => { if (v.pointerId === dedo) llevar(v); };
  palanca.onpointerup = palanca.onpointercancel = soltar;
  const RUMBOS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const andar = (prisa) => { let x = 0, y = 0; for (const t of teclas) { x += RUMBOS[t][0]; y += RUMBOS[t][1]; } const l = Math.hypot(x, y) || 1; vista?.mover(x / l, y / l, prisa); };
  addEventListener('keydown', (v) => {
    if (!vista || forma.contains(v.target) || v.ctrlKey || v.metaKey || v.altKey) return; if (v.key === 'Escape' && vista.libre) return ponerCamara(false);
    if (!RUMBOS[v.code]) return; v.preventDefault(); if (!vista.libre) ponerCamara(true); teclas.add(v.code); andar(v.shiftKey);
  });
  addEventListener('keyup', (v) => { if (teclas.delete(v.code) || v.key === 'Shift') andar(v.shiftKey); });
  addEventListener('blur', () => { teclas.clear(); vista?.mover(0, 0); });

  addEventListener('hashchange', () => ir(location.hash.slice(1)));
  yo = mascotas.find((m) => m.id === location.hash.slice(1)) ?? mascotas[0]; document.title = `${yo.nombre} · Mascotas virtuales`;
  abrir();
}
