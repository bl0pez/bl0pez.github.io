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
const num = (n) => Number(n).toLocaleString('es-CL');
const opcional = (url) => fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

function hayWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export async function iniciar() {
  const raiz = document.querySelector('.marte');
  let estado, skins, indiceFotos;
  try {
    const [r, s, f] = await Promise.all([fetch('/marte/estado.json', { cache: 'no-cache' }), opcional('/marte/skins.json'), opcional('/marte/fotos/indice.json')]);
    if (!r.ok) throw new Error(r.status);
    estado = await r.json(); skins = s; indiceFotos = f;
  } catch (e) {
    console.error('[marte] no se pudo leer estado.json', e);
    $('cargando').textContent = 'No pudimos conectar con la base. Prueba recargando la página.';
    return;
  }

  const astros = estado.astronautas || [];
  let escena = null, elegido = -1, diaVisto = estado.dia;
  const monPorAt = new Map(); // norm(at) -> { at, grupo, norm }
  let monLista = [], elegidoMon = null, enMonumento = false;

  // skins.json: quién lleva qué (la escena las dibuja; la ficha las nombra)
  const catalogo = { ...(skins?.catalogo || {}), ...(skins?.accesorios || {}) };
  const porAt = new Map(astros.map((a) => [norm(a.at), a]));
  for (const s of skins?.asignadas || []) {
    const a = porAt.get(norm(s.at)); if (!a) continue;
    if (s.skin && skins.catalogo?.[s.skin]) { a.skin = s.skin; if (s.color) a.color = s.color; if (s.nombreColor) a.nombreColor = s.nombreColor; if (s.traje) a.traje = s.traje; }
    if (s.accesorios?.length) a.accesorios = s.accesorios.filter((x) => catalogo[x]);
  }
  // fotos de perfil: solo las que existen (fotos/indice.json); el resto queda con el punto de color
  const fotos = new Set((Array.isArray(indiceFotos) ? indiceFotos : indiceFotos?.fotos || []).map(norm));
  const fotoDe = (a) => (fotos.has(norm(a.at)) ? `/marte/fotos/${encodeURIComponent(norm(a.at))}.webp` : null);
  const habitantes = estado.habitantes ?? astros.length;

  // ---------- HUD ----------
  const historial = (estado.historial || []).slice().sort((a, b) => a.dia - b.dia);
  // «Día N», o el nombre del especial (p. ej. «🚨 Emergencia», dia 2.5 entre el Día 2 y el Día 3)
  const etiquetaDe = (d) => (d === estado.dia && estado.etiqueta) || historial.find((h) => h.dia === d)?.etiqueta || `Día ${d}`;
  const sinEmoji = (t) => t.replace(/^[^\p{L}\p{N}]+/u, '');
  const llegoEn = (d) => { const t = etiquetaDe(d); return /^Día /.test(t) ? `llegó el ${t}` : `llegó en la ${sinEmoji(t)}`; };
  const hoy = { dia: estado.dia, astronautas: habitantes, piezas: estado.estacion.piezas, meta: estado.estacion.meta, combustible: estado.combustible, estacion: estado.estacion.nombre, resumen: historial.find((h) => h.dia === estado.dia)?.resumen };
  function pintarHUD(d) {
    $('h-dia').textContent = etiquetaDe(d.dia).toUpperCase();
    $('h-dia').parentElement.classList.toggle('especial', !/^Día /.test(etiquetaDe(d.dia)));
    $('h-astro').textContent = num(d.astronautas ?? astros.filter((a) => (a.llegada ?? 1) <= d.dia).length);
    $('h-fuel').textContent = `${Math.round(d.combustible ?? 0)} %`;
    $('h-fuel').parentElement.title = d.combustible > 100 ? `Combustible: ${Math.floor(d.combustible / 100)} cohetes llenos` : 'Combustible del cohete';
    $('h-obra').textContent = d.estacion ?? estado.estacion.nombre;
    const meta = d.meta ?? estado.estacion.meta, piezas = Math.min(d.piezas ?? 0, meta);
    $('h-piezas').textContent = `${num(piezas)}/${num(meta)}`;
    $('h-barra').style.width = `${(piezas / meta) * 100}%`;
    $('h-o2').hidden = !(d.dia === estado.dia && estado.reservaOxigeno != null);
    $('p-dia').textContent = etiquetaDe(d.dia);
    $('p-resumen').textContent = d.resumen || '';
  }
  if (estado.reservaOxigeno != null) {
    $('h-o2-t').textContent = `${estado.reservaOxigeno} ${estado.reservaOxigeno === 1 ? 'día' : 'días'}`;
    $('h-o2').classList.toggle('poco', estado.reservaOxigeno <= 3);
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
  // La emergencia ya la dice el chip «EMERGENCIA» del HUD: su texto va como título del chip y no como cartel
  // flotante (tapaba la escena, sobre todo en el celular)
  let plegarAviso = () => {};
  if (estado.evento?.titulo && estado.evento.tipo === 'emergencia') {
    $('h-dia').parentElement.title = [estado.evento.titulo, estado.evento.texto].filter(Boolean).join(' · ');
  } else if (estado.evento?.titulo) {
    const av = $('aviso'); av.hidden = false; av.dataset.tipo = estado.evento.tipo || 'otro';
    av.textContent = ''; av.style.pointerEvents = 'auto';
    const btn = document.createElement('button'); btn.type = 'button';
    btn.style.cssText = 'display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:0;margin:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;';
    const tit = document.createElement('span'); tit.textContent = estado.evento.titulo;
    const ico = document.createElement('span'); ico.setAttribute('aria-hidden', 'true'); ico.style.flex = 'none'; ico.hidden = true;
    btn.append(tit, ico); av.append(btn);
    let avSmall = null;
    if (estado.evento.texto) { avSmall = document.createElement('small'); avSmall.textContent = estado.evento.texto; av.append(avSmall); }
    let plegado = false, enVistaMon = false;
    const aplicarAviso = () => {
      if (avSmall) avSmall.hidden = plegado;
      btn.setAttribute('aria-expanded', String(!plegado));
      ico.hidden = !enVistaMon && !plegado;
      ico.textContent = plegado ? '▾' : '▴';
      av.style.padding = plegado ? '5px 12px' : '';
      av.style.fontSize = plegado ? '0.84rem' : '';
      av.style.borderRadius = plegado ? '999px' : '';
      av.style.maxWidth = plegado ? 'min(100%, 280px)' : '';
      tit.style.overflow = plegado ? 'hidden' : '';
      tit.style.textOverflow = plegado ? 'ellipsis' : '';
      tit.style.whiteSpace = plegado ? 'nowrap' : '';
    };
    btn.addEventListener('click', () => { if (!enVistaMon && !avSmall) return; plegado = !plegado; aplicarAviso(); });
    plegarAviso = (enMon) => { enVistaMon = enMon; plegado = enMon; aplicarAviso(); };
    aplicarAviso();
  }

  // ---------- panel ----------
  const reel = seguro(estado.reel?.url);
  if (reel) { const a = $('p-reel'); a.href = reel; a.hidden = false; if (estado.reel.titulo) a.title = estado.reel.titulo; }
  if (estado.votacion?.resultado?.texto) {
    const p = $('p-resultado'); p.hidden = false;
    p.append(Object.assign(document.createElement('b'), { textContent: estado.votacion.resultado.texto }));
    if (estado.votacion.resultado.detalle) p.append(` · ${estado.votacion.resultado.detalle}`);
  }
  if (estado.votacion?.pregunta && !estado.votacion.opciones?.length) {
    $('p-voto').hidden = false; $('p-pregunta').textContent = estado.votacion.pregunta;
    $('p-opciones').hidden = true; $('p-voto-txt').textContent = 'Respóndelo comentando en el último reel.';
  }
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
      const b = document.createElement('button'); b.type = 'button'; b.textContent = etiquetaDe(h.dia); b.dataset.dia = h.dia;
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

  // skins del día y pedidos para los próximos
  if (skins?.asignadas?.length) {
    const ul = $('p-skins'), cuenta = {};
    for (const a of astros) { if (a.skin) cuenta[a.skin] = (cuenta[a.skin] || 0) + 1; for (const x of a.accesorios || []) cuenta[x] = (cuenta[x] || 0) + 1; }
    for (const [id, n] of Object.entries(cuenta).sort((x, y) => (skins.catalogo?.[x[0]] ? 0 : 1) - (skins.catalogo?.[y[0]] ? 0 : 1))) {
      const li = document.createElement('li'), quien = astros.filter((a) => a.skin === id || a.accesorios?.includes(id)).map((a) => a.at);
      li.append(Object.assign(document.createElement('b'), { textContent: catalogo[id]?.nombre || id }), ` · ${n}`);
      const s = document.createElement('small'); s.textContent = quien.join(' · '); li.append(s); ul.append(li);
    }
    if (skins.pendientes?.length) {
      const p = $('p-pendientes'); p.hidden = false;
      p.textContent = `Pedidas para los próximos cohetes: ${skins.pendientes.map((x) => `${x.pide} (${x.at})`).join(', ')}.`;
    }
    $('p-skins-sec').hidden = !ul.children.length;
  }

  function pintarLista() {
    const ul = $('p-lista'); ul.textContent = '';
    const resto = (diaVisto === estado.dia ? habitantes : (historial.find((h) => h.dia === diaVisto)?.astronautas ?? 0)) - astros.filter((a) => (a.llegada ?? 1) <= diaVisto).length;
    $('p-multitud').hidden = resto <= 0;
    if (resto > 0) $('p-multitud').textContent = `👥 ${num(resto)} astronautas más llegaron en los ${estado.cohetes || 1} cohetes. Comenta en el reel y tu astronauta lleva tu @.`;
    astros.forEach((a, i) => {
      if ((a.llegada ?? 1) > diaVisto) return;
      const li = document.createElement('li'), b = document.createElement('button'), p = document.createElement('span'), s = document.createElement('small');
      b.type = 'button'; p.className = 'punto'; p.style.setProperty('--c', a.color); s.textContent = a.oficio || ROL[a.rol] || a.rol;
      b.append(p, a.at, s); b.addEventListener('click', () => elegir(i, { cerrarPanel: matchMedia('(max-width: 899px)').matches }));
      li.append(b); ul.append(li);
    });
  }
  pintarLista();

  const ponerUrlMonumento = () => {
    try {
      const u = new URL(location.href);
      u.searchParams.delete('a'); u.searchParams.delete('nombre'); u.searchParams.delete('monumento');
      const qs = u.searchParams.toString();
      history.replaceState(null, '', `${u.pathname}?${qs ? `${qs}&` : ''}monumento${u.hash}`);
    } catch { /* sin URL */ }
  };
  const limpiarUrlMonumento = () => {
    try { const u = new URL(location.href); if (u.searchParams.has('monumento')) { u.searchParams.delete('monumento'); history.replaceState(null, '', u); } } catch { /* sin URL */ }
  };

  const panel = $('panel'), bPanel = $('b-panel');
  const abrirPanel = (si) => { panel.hidden = !si; bPanel.setAttribute('aria-expanded', String(si)); if (si && matchMedia('(max-width: 899px)').matches) cerrarFicha(); };
  bPanel.addEventListener('click', () => {
    if (escena?.modo() === 'monumento') { cerrarFicha(); escena.verBase(); limpiarUrlMonumento(); return; }
    abrirPanel(panel.hidden);
  });
  $('p-cerrar').addEventListener('click', () => { abrirPanel(false); bPanel.focus(); });

  // ---------- ficha ----------
  const ficha = $('ficha'), bMon = $('f-monumento');
  let timerTarea = 0;
  function actualizarBotonMonumento(at) {
    if (!bMon) return;
    const en = at ? monPorAt.get(norm(at)) : null;
    bMon.hidden = !en;
    bMon.dataset.at = en ? en.at : '';
  }
  function irAlMonumento(at) {
    if (!at) return;
    enMonumento = true;
    clearInterval(timerTarea);
    $('f-tarea').textContent = 'En el Monumento a los Pioneros';
    if (matchMedia('(max-width: 899px)').matches) abrirPanel(false);
    escena?.enfocarMonumento?.(at);
    try { const u = new URL(location.href); u.searchParams.delete('a'); u.searchParams.delete('monumento'); u.searchParams.set('nombre', at); history.replaceState(null, '', u); } catch { /* sin URL */ }
  }
  function elegirMonumento(entry, { cerrarPanel = false, enfocar = true } = {}) {
    if (!entry) return;
    pasar(-1); clearInterval(timerTarea);
    elegido = -1; elegidoMon = entry; enMonumento = true;
    if (cerrarPanel) abrirPanel(false);
    const col = '#FFD23F';
    ficha.style.setProperty('--c', col); $('f-punto').style.setProperty('--c', col);
    $('f-at').textContent = entry.at; $('f-rol').textContent = 'Pionero/a de Marte';
    $('f-llegada').textContent = entry.grupo || 'en el monumento';
    ponerFoto($('f-foto'), { color: col, foto: fotoDe({ at: entry.at }), inicial: norm(entry.at).charAt(0).toUpperCase() });
    $('f-skin').hidden = true; $('f-skin').textContent = '';
    const bq = $('f-bitacora'); bq.textContent = '';
    const s = document.createElement('small'); s.textContent = 'Monumento a los Pioneros';
    bq.append(s, `Nombre grabado en los muros de basalto${entry.grupo ? ` (${entry.grupo})` : ''}.`);
    bq.hidden = false;
    $('f-compartir').hidden = false;
    $('f-tarea').textContent = 'En el Monumento a los Pioneros';
    actualizarBotonMonumento(entry.at);
    ficha.hidden = false;
    if (enfocar) escena?.enfocarMonumento?.(entry.at);
    try { const u = new URL(location.href); u.searchParams.delete('a'); u.searchParams.delete('monumento'); u.searchParams.set('nombre', entry.at); history.replaceState(null, '', u); } catch { /* sin URL */ }
  }
  // Datos para mostrar de cualquier astronauta de la escena: los que tienen ＠ (astros) y el gentío «por identificar».
  function quien(i) {
    const n = escena?.anon?.(i);
    if (n) {
      return {
        anon: true, at: `Astronauta ${n.numero}`, corto: n.numero, color: n.color, rol: 'Astronauta', llegada: llegoEn(estado.dia), foto: null, inicial: '?', skin: '',
        bitacora: `Llegó en uno de los ${estado.cohetes || 1} cohetes de la ${sinEmoji(etiquetaDe(estado.dia))}, como todos los que siguieron la página. Si comentas en el reel, este astronauta puede llevar tu ＠.`,
      };
    }
    const a = astros[i]; if (!a) return null;
    const sk = [a.skin && (catalogo[a.skin]?.nombre + (a.nombreColor ? ` ${a.nombreColor}` : '')), ...(a.accesorios || []).map((x) => catalogo[x]?.nombre)].filter(Boolean);
    return {
      at: a.at, corto: a.at, color: a.color, rol: a.oficio || ROL[a.rol] || a.rol, llegada: a.llegada ? llegoEn(a.llegada) : 'en la base',
      foto: fotoDe(a), inicial: norm(a.at).charAt(0).toUpperCase(), skin: sk.length ? `Skin: ${sk.join(' + ')}` : '', bitacora: a.bitacora,
    };
  }
  function ponerFoto(el, d) {
    el.textContent = ''; el.style.setProperty('--c', d.color);
    if (d.foto) { const img = new Image(); img.alt = ''; img.decoding = 'async'; img.src = d.foto; img.onerror = () => { img.remove(); el.textContent = d.inicial; }; el.append(img); }
    else el.textContent = d.inicial;
  }
  function elegir(i, { volar = true, cerrarPanel = false } = {}) {
    const a = quien(i); if (!a) return;
    pasar(-1);
    elegido = i; elegidoMon = null; enMonumento = false;
    if (cerrarPanel) abrirPanel(false);
    ficha.style.setProperty('--c', a.color); $('f-punto').style.setProperty('--c', a.color);
    $('f-at').textContent = a.at; $('f-rol').textContent = a.rol;
    $('f-llegada').textContent = a.llegada;
    ponerFoto($('f-foto'), a);
    $('f-skin').hidden = !a.skin; $('f-skin').textContent = a.skin;
    const bq = $('f-bitacora'); bq.textContent = '';
    if (a.bitacora) { const s = document.createElement('small'); s.textContent = a.anon ? '¿Quién será?' : `Bitácora · ${sinEmoji(etiquetaDe(estado.dia))}`; bq.append(s, a.bitacora); bq.hidden = false; } else bq.hidden = true;
    $('f-compartir').hidden = !!a.anon;
    actualizarBotonMonumento(a.anon ? null : a.at);
    ficha.hidden = false;
    const tarea = () => { $('f-tarea').textContent = escena ? escena.tarea(i) : 'En la base'; };
    tarea(); clearInterval(timerTarea); timerTarea = setInterval(tarea, 1000);
    escena?.seleccionar(i, { volar });
    if (!a.anon) try { const u = new URL(location.href); u.searchParams.delete('nombre'); u.searchParams.delete('monumento'); u.searchParams.set('a', norm(a.at)); history.replaceState(null, '', u); } catch { /* sin URL */ }
  }
  function cerrarFicha() {
    if (ficha.hidden) return;
    ficha.hidden = true; elegido = -1; elegidoMon = null; enMonumento = false; clearInterval(timerTarea); escena?.soltar();
    try { const u = new URL(location.href); u.searchParams.delete('a'); u.searchParams.delete('nombre'); history.replaceState(null, '', u); } catch { /* sin URL */ }
  }
  bMon?.addEventListener('click', () => { if (bMon.dataset.at) irAlMonumento(bMon.dataset.at); });
  $('f-cerrar').addEventListener('click', cerrarFicha);
  $('f-base').addEventListener('click', () => { cerrarFicha(); escena?.verBase(); limpiarUrlMonumento(); });
  $('f-compartir').addEventListener('click', async () => {
    const a = astros[elegido];
    const atMon = enMonumento ? (elegidoMon?.at || a?.at) : null;
    if (!a && !atMon) return;
    const url = new URL('/marte', location.origin);
    if (atMon) url.searchParams.set('nombre', atMon); else url.searchParams.set('a', norm(a.at));
    const datos = atMon
      ? { title: 'Vamos a Marte · Monumento a los Pioneros', text: `Mira el nombre de ${atMon} grabado en el Monumento a los Pioneros de Marte`, url: url.href }
      : { title: 'Vamos a Marte', text: `Mira a ${a.at} en la base de Marte`, url: url.href };
    try {
      if (navigator.share) await navigator.share(datos);
      else { await navigator.clipboard.writeText(url.href); $('f-compartir').textContent = 'Enlace copiado'; setTimeout(() => { $('f-compartir').textContent = 'Compartir'; }, 1800); }
    } catch { /* el usuario canceló */ }
  });
  addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const editando = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
    if (!editando && escena?.modo() === 'monumento' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      escena.moverPanelMonumento(e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (e.key === 'Escape') {
      if (!ficha.hidden) cerrarFicha();
      else if (!panel.hidden && matchMedia('(max-width: 899px)').matches) abrirPanel(false);
      else if (escena?.modo() === 'monumento') { escena.verBase(); limpiarUrlMonumento(); }
    }
  });

  // ---------- buscador ----------
  const q = $('q'), sug = $('sugerencias');
  let marcada = 0, resultados = [];
  function buscar() {
    const t = norm(q.value);
    resultados = [];
    if (t) {
      const vistos = new Set();
      const hitsA = astros.map((a, i) => [a, i]).filter(([a]) => norm(a.at).includes(t) && (a.llegada ?? 1) <= diaVisto)
        .sort((x, y) => norm(x[0].at).indexOf(t) - norm(y[0].at).indexOf(t)).slice(0, 6);
      for (const [a, i] of hitsA) { vistos.add(norm(a.at)); resultados.push({ tipo: 'astro', a, i }); }
      if (resultados.length < 6 && monLista.length) {
        const pref = [], resto = [], faltan = 6 - resultados.length;
        for (let k = 0; k < monLista.length && pref.length < faltan; k++) {
          const m = monLista[k];
          if (vistos.has(m.norm)) continue;
          const pos = m.norm.indexOf(t);
          if (pos === 0) pref.push(m);
          else if (pos > 0 && resto.length < faltan) resto.push(m);
        }
        for (const entry of [...pref, ...resto].slice(0, faltan)) resultados.push({ tipo: 'mon', entry });
      }
    }
    sug.textContent = ''; marcada = 0;
    if (!t) { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
    if (!resultados.length) {
      const li = document.createElement('li'); li.className = 'nada';
      li.textContent = habitantes > astros.length
        ? 'No tiene cartel todavía. Si seguiste la página, estás en la multitud junto a los cohetes: comenta en el reel y te ganas tu cartel con tu @.'
        : 'Todavía no está en Marte. Sigue la página y llegas en el próximo cohete.';
      sug.append(li);
    }
    resultados.forEach((r, k) => {
      const li = document.createElement('li'), p = document.createElement('span'), s = document.createElement('small');
      li.id = `sug-${k}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(k === 0));
      p.className = 'punto';
      if (r.tipo === 'astro') {
        p.style.setProperty('--c', r.a.color);
        s.textContent = r.a.oficio || ROL[r.a.rol] || r.a.rol;
        li.append(p, r.a.at, s);
      } else {
        p.style.setProperty('--c', '#FFD23F');
        s.textContent = `🏛️ ${r.entry.grupo || 'Monumento'}`;
        li.append(p, r.entry.at, s);
      }
      li.addEventListener('pointerdown', (e) => { e.preventDefault(); escoger(r); });
      sug.append(li);
    });
    sug.hidden = false; q.setAttribute('aria-expanded', 'true');
    q.setAttribute('aria-activedescendant', resultados.length ? 'sug-0' : '');
  }
  function escoger(r) {
    if (!r) return;
    q.value = r.tipo === 'astro' ? r.a.at : r.entry.at;
    sug.hidden = true; q.setAttribute('aria-expanded', 'false'); q.blur();
    if (r.tipo === 'astro') elegir(r.i);
    else elegirMonumento(r.entry);
  }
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
  $('buscar').addEventListener('submit', (e) => { e.preventDefault(); if (resultados[marcada]) escoger(resultados[marcada]); });

  // ---------- mini ficha al pasar el mouse por un astronauta o el Oxxo ----------
  const tip = $('tip');
  let tipDe = -2;
  function pasar(i, x, y) {
    if (i == null || i === -1) { tip.hidden = true; tipDe = -2; return; }
    if (typeof i === 'object' && i.sitio === 'monumento') {
      const nNom = monLista.length || 6039;
      const keyTip = `monumento:${nNom}`;
      if (tipDe !== keyTip) {
        tipDe = keyTip;
        tip.style.setProperty('--c', '#FFD23F');
        const tf = $('tip-foto'); tf.textContent = '🏛️'; tf.style.setProperty('--c', '#E8B84B');
        $('tip-at').textContent = `🏛️ Monumento a los Pioneros · ${num(nNom)} nombres · clic para ver`;
        $('tip-rol').textContent = ''; $('tip-skin').textContent = ''; $('tip-tarea').textContent = '';
      }
      tip.hidden = false;
      const r = raiz.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      const left = Math.min(r.width - w - 8, x - r.left + 16), top = Math.max(8, Math.min(r.height - h - 8, y - r.top - h - 12));
      tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      return;
    }
    if (typeof i === 'object' && i.sitio === 'oxxo') {
      if (tipDe !== 'oxxo') {
        tipDe = 'oxxo';
        tip.style.setProperty('--c', '#FFD23F');
        const tf = $('tip-foto'); tf.textContent = '🏪'; tf.style.setProperty('--c', '#C81D25');
        $('tip-at').textContent = 'Oxxo de Marte · gerente @luisitomtz228 · mascota de @abrahamisrael7416';
        $('tip-rol').textContent = ''; $('tip-skin').textContent = ''; $('tip-tarea').textContent = '';
      }
      tip.hidden = false;
      const r = raiz.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      const left = Math.min(r.width - w - 8, x - r.left + 16), top = Math.max(8, Math.min(r.height - h - 8, y - r.top - h - 12));
      tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      return;
    }
    if (i < 0) { tip.hidden = true; tipDe = -2; return; }
    if (i !== tipDe) {
      const d = quien(i); if (!d) { tip.hidden = true; return; }
      tipDe = i;
      tip.style.setProperty('--c', d.color); ponerFoto($('tip-foto'), d);
      $('tip-at').textContent = d.corto;
      $('tip-rol').textContent = `${d.rol} · ${d.llegada}`;
      $('tip-skin').textContent = d.skin;
    }
    $('tip-tarea').textContent = escena ? escena.tarea(i) : '';
    tip.hidden = false;
    const r = raiz.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const left = Math.min(r.width - w - 8, x - r.left + 16), top = Math.max(8, Math.min(r.height - h - 8, y - r.top - h - 12));
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  // ---------- escena 3D (carga diferida) ----------
  const params = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(); } })();
  const pedido = norm(params.get('a') || '');
  const nombrePedido = norm(params.get('nombre') || '');
  const monPedido = params.has('monumento');
  const inicial = pedido ? astros.findIndex((a) => norm(a.at) === pedido) : -1;

  // monumento.json se pide aparte después de que la base ya se ve (no bloquea la carga inicial)
  function cargarMonumentoDiferido() {
    opcional('/marte/monumento.json').then((datos) => {
      if (!datos || !Array.isArray(datos.grupos)) return;
      monPorAt.clear();
      const lista = [];
      for (const gr of datos.grupos) {
        for (const at of gr.nombres || []) {
          const k = norm(at);
          if (!k || monPorAt.has(k)) continue;
          const item = { at, grupo: gr.etiqueta || '', norm: k };
          monPorAt.set(k, item);
          lista.push(item);
        }
      }
      monLista = lista;
      escena?.cargarMonumento?.(datos);
      if (!ficha.hidden && elegido >= 0 && astros[elegido]) actualizarBotonMonumento(astros[elegido].at);
      if (nombrePedido) {
        const en = monPorAt.get(nombrePedido);
        if (en) {
          const idx = astros.findIndex((a) => norm(a.at) === nombrePedido);
          if (idx >= 0) { elegir(idx, { volar: false, cerrarPanel: true }); irAlMonumento(en.at); }
          else elegirMonumento(en, { cerrarPanel: true, enfocar: true });
        }
      }
      if (document.activeElement === q && q.value) buscar();
    });
  }

  if (!hayWebGL() || new URLSearchParams(location.search).has('sin3d')) { // ?sin3d: probar el respaldo
    raiz.dataset.estado = 'sin3d'; abrirPanel(true);
    setInterval(() => hora(horaMarte()), 30_000);
    if (inicial >= 0) elegir(inicial);
    cargarMonumentoDiferido();
    return;
  }
  try {
    const { crearEscena } = await import('./escena3d.js');
    const bPlaneta = $('b-planeta'), bMonBarra = $('b-monumento'), monNav = $('mon-nav'), monRotulo = $('m-rotulo');
    const alCambiarPanel = (info) => {
      if (!info || !monRotulo) return;
      monRotulo.textContent = info.grupo
        ? `${info.grupo} · panel ${info.numero} de ${info.total}`
        : `Monumento · panel ${info.numero} de ${info.total}`;
    };
    const alCambiarModo = (m) => {
      bPlaneta.textContent = m === 'planeta' ? '🏠 La colonia' : '🪐 Planeta';
      bPlaneta.title = m === 'planeta' ? 'Volver a la base' : 'Ver Marte entero, a escala real';
      raiz.dataset.vista = m;
      if (bMonBarra) bMonBarra.setAttribute('aria-pressed', String(m === 'monumento'));
      if (monNav) monNav.hidden = m !== 'monumento';
      plegarAviso(m === 'monumento');
      if (m === 'planeta') cerrarFicha();
      if (m === 'monumento') {
        abrirPanel(false);
        if (!enMonumento) { cerrarFicha(); ponerUrlMonumento(); }
      } else {
        limpiarUrlMonumento();
      }
    };
    escena = await crearEscena($('lienzo'), estado, { alElegir: (i) => elegir(i, { volar: false }), alPasar: pasar, alCambiarHora: hora, alCambiarModo, alCambiarPanel, fotos });
    bPlaneta.hidden = false;
    bPlaneta.addEventListener('click', () => (escena.modo() === 'planeta' ? escena.verColonia() : escena.verPlaneta()));
    if (bMonBarra && escena.tieneMonumento?.()) {
      bMonBarra.hidden = false;
      bMonBarra.addEventListener('click', () => { cerrarFicha(); abrirPanel(false); escena.verMonumento({ anim: true }); });
    }
    $('m-ant')?.addEventListener('click', () => escena?.moverPanelMonumento(-1));
    $('m-sig')?.addEventListener('click', () => escena?.moverPanelMonumento(1));
    raiz.dataset.estado = 'listo';
    window.__marte = escena; // para revisar desde la consola
    if (matchMedia('(min-width: 900px)').matches && inicial < 0 && !nombrePedido && !monPedido) abrirPanel(true);
    if (inicial >= 0) elegir(inicial);
    else if (monPedido && !nombrePedido) escena.verMonumento({ anim: false });
    cargarMonumentoDiferido();
  } catch (e) {
    console.error('[marte] la escena 3D no pudo iniciar; queda la lista.', e);
    raiz.dataset.estado = 'sin3d'; abrirPanel(true);
    if (inicial >= 0) elegir(inicial);
    cargarMonumentoDiferido();
  }
}
