// Interfaz de /marte: lee estado.json, pinta el HUD, el buscador, la ficha y el panel, y recién después
// carga la escena 3D con import(). Si no hay WebGL, la página sigue funcionando como lista.
import { horaMarte, alturaSol } from './reloj.js';

const ROL = {
  comandante: 'Comandante', constructor: 'Constructor/a', carga: 'Carga y logística',
  tecnico: 'Técnico/a de estaciones', explorador: 'Explorador/a', guardia: 'Guardia nocturna',
};
const $ = (id) => document.getElementById(id);
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^[@＠]+/, '').trim();
const seguro = (url) => { if (!url) return null; try { const u = new URL(url, location.href); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };

function hayWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export async function iniciar() {
  const raiz = document.querySelector('.marte');
  let estado;
  try {
    const r = await fetch('/marte/estado.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    estado = await r.json();
  } catch (e) {
    console.error('[marte] no se pudo leer estado.json', e);
    $('cargando').textContent = 'No pudimos conectar con la base. Prueba recargando la página.';
    return;
  }

  const astros = estado.astronautas || [];
  let escena = null, elegido = -1, diaVisto = estado.dia;

  // ---------- HUD ----------
  const historial = (estado.historial || []).slice().sort((a, b) => a.dia - b.dia);
  const hoy = { dia: estado.dia, astronautas: astros.length, piezas: estado.estacion.piezas, meta: estado.estacion.meta, combustible: estado.combustible, resumen: historial.find((h) => h.dia === estado.dia)?.resumen };
  function pintarHUD(d) {
    $('h-dia').textContent = d.dia;
    $('h-astro').textContent = d.astronautas ?? astros.filter((a) => (a.llegada ?? 1) <= d.dia).length;
    $('h-fuel').textContent = `${Math.round(d.combustible ?? 0)} %`;
    $('h-obra').textContent = estado.estacion.nombre;
    const meta = d.meta ?? estado.estacion.meta, piezas = Math.min(d.piezas ?? 0, meta);
    $('h-piezas').textContent = `${piezas}/${meta}`;
    $('h-barra').style.width = `${(piezas / meta) * 100}%`;
    $('p-dia').textContent = d.dia;
    $('p-resumen').textContent = d.resumen || '';
  }
  pintarHUD(hoy);

  const hora = (h) => {
    const e = alturaSol(h.fase), icono = e > 0.3 ? '☀️' : e > -0.06 ? (h.fase < 0.5 ? '🌅' : '🌇') : '🌙';
    $('h-hora').textContent = `${icono} ${h.texto}`;
  };
  hora(horaMarte());

  // ---------- cuenta regresiva del próximo cohete ----------
  const prueba = new URLSearchParams(location.search).get('cohete'); // ?cohete=600: aterriza en 600 s (solo para probar)
  const llegada = prueba !== null ? new Date(Date.now() + Number(prueba) * 1000) : estado.proximoCohete ? new Date(estado.proximoCohete) : null;
  if (llegada && !Number.isNaN(llegada.getTime())) {
    const chip = $('h-cuenta'), txt = $('h-cuenta-t'), panelC = $('p-cohete');
    const dosD = (n) => String(n).padStart(2, '0');
    const cuando = llegada.toLocaleString('es-CL', { weekday: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
    chip.hidden = false; panelC.hidden = false;
    const tic = () => {
      const s = Math.floor((llegada.getTime() - Date.now()) / 1000);
      if (s <= 0) {
        chip.classList.add('ya'); txt.textContent = '¡Aterrizó! Mira el reel de hoy';
        panelC.textContent = '🛬 El cohete ya aterrizó: los astronautas nuevos salen en el reel de hoy y aparecen aquí cuando se actualice la base.';
        clearInterval(reloj); return;
      }
      const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, sg = s % 60;
      const t = d > 0 ? `${d} d ${dosD(h)} h ${dosD(m)} min` : `${dosD(h)}:${dosD(m)}:${dosD(sg)}`;
      txt.textContent = `Próximo cohete ${t}`;
      chip.title = `El próximo cohete aterriza el ${cuando}`;
      panelC.innerHTML = '';
      panelC.append('🚀 El próximo cohete aterriza en ', Object.assign(document.createElement('b'), { textContent: t }),
        ` (${cuando}). Trae a todos los que sigan la página antes de esa hora.`);
      escena?.nave?.(s);
    };
    const reloj = setInterval(tic, 1000); tic();
  }

  // evento del día
  if (estado.evento?.titulo) {
    const av = $('aviso'); av.hidden = false;
    av.textContent = estado.evento.titulo;
    if (estado.evento.texto) { const s = document.createElement('small'); s.textContent = estado.evento.texto; av.append(s); }
  }

  // ---------- panel ----------
  const reel = seguro(estado.reel?.url);
  if (reel) { const a = $('p-reel'); a.href = reel; a.hidden = false; if (estado.reel.titulo) a.title = estado.reel.titulo; }
  if (estado.votacion?.opciones?.length) {
    $('p-voto').hidden = false; $('p-pregunta').textContent = estado.votacion.pregunta || 'Vota';
    for (const o of estado.votacion.opciones) {
      const li = document.createElement('li'), em = document.createElement('span');
      em.textContent = o.emoji || ''; em.setAttribute('aria-hidden', 'true'); li.append(em, o.texto); $('p-opciones').append(li);
    }
  }
  if (historial.length > 1) {
    const nav = $('dias'); nav.hidden = false;
    for (const h of historial) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = `Día ${h.dia}`; b.dataset.dia = h.dia;
      b.setAttribute('aria-pressed', String(h.dia === estado.dia));
      b.addEventListener('click', () => verDia(h.dia === estado.dia ? hoy : h));
      nav.append(b);
    }
  }
  function verDia(h) {
    diaVisto = h.dia;
    pintarHUD(h);
    for (const b of $('dias').children) b.setAttribute('aria-pressed', String(Number(b.dataset.dia) === h.dia));
    escena?.mostrarDia(h);
    pintarLista();
  }

  function pintarLista() {
    const ul = $('p-lista'); ul.textContent = '';
    astros.forEach((a, i) => {
      if ((a.llegada ?? 1) > diaVisto) return;
      const li = document.createElement('li'), b = document.createElement('button'), p = document.createElement('span'), s = document.createElement('small');
      b.type = 'button'; p.className = 'punto'; p.style.setProperty('--c', a.color); s.textContent = ROL[a.rol] || a.rol;
      b.append(p, a.at, s); b.addEventListener('click', () => elegir(i, { cerrarPanel: matchMedia('(max-width: 899px)').matches }));
      li.append(b); ul.append(li);
    });
  }
  pintarLista();

  const panel = $('panel'), bPanel = $('b-panel');
  const abrirPanel = (si) => { panel.hidden = !si; bPanel.setAttribute('aria-expanded', String(si)); if (si && matchMedia('(max-width: 899px)').matches) cerrarFicha(); };
  bPanel.addEventListener('click', () => abrirPanel(panel.hidden));
  $('p-cerrar').addEventListener('click', () => { abrirPanel(false); bPanel.focus(); });

  // ---------- ficha ----------
  const ficha = $('ficha');
  let timerTarea = 0;
  function elegir(i, { volar = true, cerrarPanel = false } = {}) {
    const a = astros[i]; if (!a) return;
    elegido = i;
    if (cerrarPanel) abrirPanel(false);
    ficha.style.setProperty('--c', a.color); $('f-punto').style.setProperty('--c', a.color);
    $('f-at').textContent = a.at; $('f-rol').textContent = ROL[a.rol] || a.rol;
    $('f-llegada').textContent = a.llegada ? `llegó el Día ${a.llegada}` : 'en la base';
    const bq = $('f-bitacora'); bq.textContent = '';
    if (a.bitacora) { const s = document.createElement('small'); s.textContent = `Bitácora · Día ${estado.dia}`; bq.append(s, a.bitacora); bq.hidden = false; } else bq.hidden = true;
    ficha.hidden = false;
    const tarea = () => { $('f-tarea').textContent = escena ? escena.tarea(i) : 'En la base'; };
    tarea(); clearInterval(timerTarea); timerTarea = setInterval(tarea, 1000);
    escena?.seleccionar(i, { volar });
    try { const u = new URL(location.href); u.searchParams.set('a', norm(a.at)); history.replaceState(null, '', u); } catch { /* sin URL */ }
  }
  function cerrarFicha() {
    if (ficha.hidden) return;
    ficha.hidden = true; elegido = -1; clearInterval(timerTarea); escena?.soltar();
    try { const u = new URL(location.href); u.searchParams.delete('a'); history.replaceState(null, '', u); } catch { /* sin URL */ }
  }
  $('f-cerrar').addEventListener('click', cerrarFicha);
  $('f-base').addEventListener('click', () => { cerrarFicha(); escena?.verBase(); });
  $('f-compartir').addEventListener('click', async () => {
    const a = astros[elegido]; if (!a) return;
    const url = new URL('/marte', location.origin); url.searchParams.set('a', norm(a.at));
    const datos = { title: 'Vamos a Marte', text: `Mira a ${a.at} en la base de Marte`, url: url.href };
    try {
      if (navigator.share) await navigator.share(datos);
      else { await navigator.clipboard.writeText(url.href); $('f-compartir').textContent = 'Enlace copiado'; setTimeout(() => { $('f-compartir').textContent = 'Compartir'; }, 1800); }
    } catch { /* el usuario canceló */ }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!panel.hidden && matchMedia('(max-width: 899px)').matches) abrirPanel(false); else cerrarFicha(); } });

  // ---------- buscador ----------
  const q = $('q'), sug = $('sugerencias');
  let marcada = 0, resultados = [];
  function buscar() {
    const t = norm(q.value);
    resultados = t ? astros.map((a, i) => [a, i]).filter(([a]) => norm(a.at).includes(t) && (a.llegada ?? 1) <= diaVisto)
      .sort((x, y) => norm(x[0].at).indexOf(t) - norm(y[0].at).indexOf(t)).slice(0, 6) : [];
    sug.textContent = ''; marcada = 0;
    if (!t) { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
    if (!resultados.length) {
      const li = document.createElement('li'); li.className = 'nada';
      li.textContent = 'Todavía no está en Marte. Sigue la página y llegas en el próximo cohete.'; sug.append(li);
    }
    resultados.forEach(([a, i], k) => {
      const li = document.createElement('li'), p = document.createElement('span'), s = document.createElement('small');
      li.id = `sug-${k}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(k === 0));
      p.className = 'punto'; p.style.setProperty('--c', a.color); s.textContent = ROL[a.rol] || a.rol;
      li.append(p, a.at, s);
      li.addEventListener('pointerdown', (e) => { e.preventDefault(); escoger(i); });
      sug.append(li);
    });
    sug.hidden = false; q.setAttribute('aria-expanded', 'true');
    q.setAttribute('aria-activedescendant', resultados.length ? 'sug-0' : '');
  }
  function escoger(i) { q.value = astros[i].at; sug.hidden = true; q.setAttribute('aria-expanded', 'false'); q.blur(); elegir(i); }
  q.addEventListener('input', buscar);
  q.addEventListener('focus', () => { if (q.value) buscar(); });
  q.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); }, 120));
  q.addEventListener('keydown', (e) => {
    if (!resultados.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); marcada = (marcada + (e.key === 'ArrowDown' ? 1 : -1) + resultados.length) % resultados.length;
      [...sug.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === marcada)));
      q.setAttribute('aria-activedescendant', `sug-${marcada}`);
    }
  });
  $('buscar').addEventListener('submit', (e) => { e.preventDefault(); if (resultados[marcada]) escoger(resultados[marcada][1]); });

  // ---------- escena 3D (carga diferida) ----------
  const pedido = (() => { try { return norm(new URLSearchParams(location.search).get('a') || ''); } catch { return ''; } })();
  const inicial = pedido ? astros.findIndex((a) => norm(a.at) === pedido) : -1;

  if (!hayWebGL() || new URLSearchParams(location.search).has('sin3d')) { // ?sin3d: probar el respaldo
    raiz.dataset.estado = 'sin3d'; abrirPanel(true);
    setInterval(() => hora(horaMarte()), 30_000);
    if (inicial >= 0) elegir(inicial);
    return;
  }
  try {
    const { crearEscena } = await import('./escena3d.js');
    escena = await crearEscena($('lienzo'), estado, { alElegir: (i) => elegir(i, { volar: false }), alCambiarHora: hora });
    raiz.dataset.estado = 'listo';
    window.__marte = escena; // para revisar desde la consola
    if (matchMedia('(min-width: 900px)').matches && inicial < 0) abrirPanel(true);
    if (inicial >= 0) elegir(inicial);
  } catch (e) {
    console.error('[marte] la escena 3D no pudo iniciar; queda la lista.', e);
    raiz.dataset.estado = 'sin3d'; abrirPanel(true);
    if (inicial >= 0) elegir(inicial);
  }
}
