// El mundo de las mascotas. No hay servidor: la vida de cada una se calcula en el navegador desde el día en que llegó,
// así que siempre es la misma historia y sigue avanzando aunque nadie la mire.
import publicas from '../../data/mascotas.json';
import { gatosDePrueba } from './gatos-prueba.js';
import { encargar } from './vista/encargos.js';

const mascotas = [...publicas, ...gatosDePrueba(new URLSearchParams(location.search).get('gatos'))];
const MINUTOS_DIA = 8; // lo que tarda en pasar un día entero en la pantalla: empieza a la hora de quien mira
const huso = -new Date().getTimezoneOffset() / 60, $ = (id) => document.getElementById(id);
const LUGARES = { parque: 'En el parque', bosque: 'En el bosque', playa: 'En la playa', pradera: 'En la pradera', jardin: 'En el jardín', montana: 'En la montaña', isla: 'En la isla' };
const llano = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(), lim = (x, a, b) => Math.min(b, Math.max(a, x));

const vecinasDe = (m) => mascotas.filter((o) => o !== m && o.lugar === m.lugar);
/** Quiénes están hoy en el lugar. Si son más de las que caben, cada día le toca a un grupo distinto; la que se busca está siempre. */
function queViven(yo, cuantas, ahora) {
  const hoy = Math.floor((ahora + huso * 36e5) / 864e5), turno = (id) => { let h = hoy; for (const l of id) h = Math.imul(h ^ l.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; }, otras = vecinasDe(yo);
  return [yo, ...(otras.length < cuantas ? otras : otras.sort((a, b) => turno(a.id) - turno(b.id)).slice(0, cuantas - 1))];
}
/** Lo que vivió hasta ahora, calculado fuera de la página. */
const vidaDe = async (m, ahora, urgente) => ({ apariencia: m.apariencia, numero: mascotas.indexOf(m), estado: await encargar('vida', { m, vecinas: vecinasDe(m).slice(0, 24), ahora, huso }, urgente) });

/** Llama a `hacer` al soltar solo si fue un toque: el dedo no se movió y no hubo otro. Un arrastre no cuenta. */
function siEsToque(v, hacer) {
  let quieto = true; const fin = new AbortController(), en = (tipo, f) => addEventListener(tipo, f, { capture: true, signal: fin.signal });
  en('pointerdown', () => (quieto = false)); en('pointercancel', (u) => { if (u.pointerId === v.pointerId) fin.abort(); });
  en('pointermove', (u) => { if (u.pointerId === v.pointerId && Math.hypot(u.clientX - v.clientX, u.clientY - v.clientY) > 8) quieto = false; });
  en('pointerup', (u) => { if (u.pointerId !== v.pointerId) return; fin.abort(); if (quieto) hacer(u); });
}

/** Un nombre no estorba al gesto: el dedo pasa al mundo, que gira o acerca. Si era un toque, elige a la mascota. */
function toque(v, elegir) {
  document.querySelector('#lienzo canvas')?.dispatchEvent(new PointerEvent('pointerdown', v));
  siEsToque(v, elegir);
}

/** Nombre de cada mascota flotando sobre ella. Solo cambia `transform`, para no costar fluidez. */
function crearNombres(caja, alElegir) {
  const hechos = new Map();
  return {
    boton: (id) => hechos.get(id),
    limpiar() { hechos.clear(); caja.replaceChildren(); },
    mover(lista) {
      const W = innerWidth, H = innerHeight;
      for (const n of lista) {
        let b = hechos.get(n.id);
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.textContent = n.nombre; b.setAttribute('aria-label', `Ver el perfil de ${n.nombre}`); b.onclick = (v) => { if (v.detail === 0) alElegir(n.id, true); }; b.onpointerdown = (v) => { v.preventDefault(); toque(v, () => alElegir(n.id)); }; caja.append(b); hechos.set(n.id, b); }
        if (b.hidden === n.visible) b.hidden = !n.visible;
        if (n.visible) b.style.transform = `translate3d(${lim(n.x, 44, W - 44).toFixed(2)}px, ${lim(n.y, 108, H - 84).toFixed(2)}px, 0) translate(-50%, -100%) scale(${lim(1.12 - n.dist * 0.045, 0.78, 1).toFixed(3)})`;
      }
    },
  };
}

export function iniciar() {
  const marco = $('mundo'), estado = $('estado'), ayuda = $('ayuda'), params = new URLSearchParams(location.search);
  let vista, vez = 0, yo = mascotas[0], alivio = 0;
  const nombres = crearNombres($('nombres'), (id, conTeclado) => tocar(id, conTeclado));

  // Lo que este equipo aguantó la última vez: así no vuelve a empezar de más. Cada visita prueba un paso mejor, por si aquel día estaba ocupado.
  const claveAlivio = 'mascotas-alivio', anotar = () => { if (vista) try { localStorage.setItem(claveAlivio, vista.alivio()); } catch { /* sin permiso para guardar */ } };
  try { alivio = lim((Number(localStorage.getItem(claveAlivio)) || 0) - 1, 0, 8); } catch { /* igual */ }
  addEventListener('pagehide', anotar); document.addEventListener('visibilitychange', () => { if (document.hidden) anotar(); });

  // ---------- la mascota que se mira
  async function abrir() {
    const mia = ++vez, lienzo = document.createElement('canvas'); alivio = vista?.alivio() ?? alivio; avanzo('Preparando el lugar', 0.06);
    vista?.cerrar(); vista = null; nombres.limpiar(); marco.dataset.estado = 'cargando'; ponerCamara(false);
    lienzo.setAttribute('role', 'img'); lienzo.setAttribute('aria-label', 'Un lugar en 3D donde las mascotas viven por su cuenta'); $('lienzo').replaceChildren(lienzo);
    try {
      const { crearVista, cuantasCaben, nivelSugerido } = await import('./vista/viva.js'); if (mia !== vez) return;
      const nivel = params.get('nivel') ?? nivelSugerido(), ahora = Date.now(), [primera, ...otras] = queViven(yo, cuantasCaben(nivel), ahora).map((m) => vidaDe(m, ahora, m === yo)); otras.forEach((o) => o.catch(() => {})); const animales = [await primera, ...otras]; if (mia !== vez) return;
      const nueva = await crearVista({ lienzo, animales, nivel, alivio, hora: params.has('hora') ? Number(params.get('hora')) : undefined, dia: params.has('dia') ? Number(params.get('dia')) : params.has('hora') ? 0 : MINUTOS_DIA, margen: () => ({ abajo: innerWidth < innerHeight ? 36 : 0 }), alDibujar: nombres.mover, alAvanzar: (t, parte) => mia === vez && avanzo(t, parte) });
      if (mia !== vez) return nueva.cerrar();
      vista = nueva; if (params.has('prueba')) window.__vista = vista;
      if (audio && suena) vista.sonar(audio);
      marco.dataset.estado = 'listo'; estado.textContent = '';
    } catch (e) {
      if (mia !== vez) return;
      console.error(e); marco.dataset.estado = 'sin3d'; estado.textContent = 'Este dispositivo no puede mostrar el 3D.';
    }
  }
  function avanzo(texto, parte) { estado.textContent = `${texto}…`; $('avance').style.transform = `scaleX(${parte})`; }
  async function ir(id) {
    const m = mascotas.find((o) => o.id === id) ?? mascotas[0], otra = m !== yo, aqui = m.lugar === yo.lugar; yo = m;
    if (!perfil.hidden && perfil.dataset.id !== m.id) cerrarPerfil();
    if (otra || location.hash) history.replaceState(null, '', `#${yo.id}`);
    if (vista?.vistas[yo.id]) { vista.seguir(yo.id); ponerCamara(false); return; }
    if (!vista || !aqui) { if (otra || !vista) abrir(); return; }
    const v = vista; try { await v.sumar(await vidaDe(m, Date.now(), true)); if (v === vista && yo === m) { v.seguir(m.id); ponerCamara(false); } } catch (e) { console.error(e); } // vive en este lugar pero todavía no había llegado
  }

  // ---------- perfil: foto y nombre. La foto se pide recién al abrirlo
  const perfil = $('perfil'), marcoFoto = $('perfil-marco'), foto = $('perfil-foto'), inicial = $('perfil-inicial'), cerrar = $('perfil-cerrar'), fotos = JSON.parse(marco.dataset.fotos); let porTeclado = false;
  function verPerfil(id, conTeclado = false) {
    const m = mascotas.find((o) => o.id === id), f = fotos[id]; porTeclado = conTeclado;
    if (perfil.hidden || perfil.dataset.id !== id) {
      perfil.dataset.id = id; $('perfil-nombre').textContent = m.nombre; foto.removeAttribute('srcset'); foto.removeAttribute('src'); foto.hidden = !f; inicial.hidden = !!f;
      inicial.textContent = f ? '' : [...m.nombre][0]; marcoFoto.style.background = f ? '' : m.apariencia.colores.base;
      if (f) { foto.alt = `Foto de ${m.nombre}`; foto.srcset = f.srcset; foto.src = f.src; }
      perfil.hidden = false;
    }
    if (conTeclado) cerrar.focus();
  }
  /** `volver`: lo cerraron a propósito; si se abrió con el teclado, el foco vuelve al nombre. */
  function cerrarPerfil(volver = perfil.contains(document.activeElement)) {
    if (perfil.hidden) return; perfil.hidden = true;
    if (volver && porTeclado) nombres.boton(perfil.dataset.id)?.focus();
  }
  function tocar(id, conTeclado) { ir(id); verPerfil(id, conTeclado); }
  cerrar.onclick = () => cerrarPerfil(true);

  // ---------- tocar el cuerpo de una mascota
  const caja = $('lienzo'), mascotaBajo = (v) => { const c = v.target.getBoundingClientRect(); return vista?.mascotaEn(v.clientX - c.left, v.clientY - c.top); };
  caja.addEventListener('pointerdown', (v) => {
    if (!v.isTrusted || !v.isPrimary || v.button !== 0) return; // `toque` reenvía aquí un pointerdown propio
    const lienzo = v.target; lienzo.style.cursor = '';
    siEsToque(v, (u) => { const id = mascotaBajo({ target: lienzo, clientX: u.clientX, clientY: u.clientY }); if (id) tocar(id); else cerrarPerfil(); });
  });
  let raton = null; // con el mouse suelto, la mano señala que se puede tocar; una comprobación por cuadro
  caja.addEventListener('pointermove', (v) => {
    if (v.pointerType !== 'mouse') return; const pendiente = raton; raton = v; if (pendiente) return;
    requestAnimationFrame(() => { const u = raton; raton = null; u.target.style.cursor = !u.buttons && mascotaBajo(u) ? 'pointer' : ''; });
  });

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
    if (si) cerrarPerfil();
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
    if (v.key === 'Escape' && !perfil.hidden && !forma.contains(v.target)) return cerrarPerfil(true);
    if (!vista || forma.contains(v.target) || v.ctrlKey || v.metaKey || v.altKey) return; if (v.key === 'Escape' && vista.libre) return ponerCamara(false);
    if (!RUMBOS[v.code]) return; v.preventDefault(); if (!vista.libre) ponerCamara(true); teclas.add(v.code); andar(v.shiftKey);
  });
  addEventListener('keyup', (v) => { if (teclas.delete(v.code) || v.key === 'Shift') andar(v.shiftKey); });
  addEventListener('blur', () => { teclas.clear(); vista?.mover(0, 0); });

  addEventListener('hashchange', () => ir(location.hash.slice(1)));
  yo = mascotas.find((m) => m.id === location.hash.slice(1)) ?? mascotas[0];
  abrir();
}
