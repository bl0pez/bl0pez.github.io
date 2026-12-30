# blopezdev.com · Tutoriales de IA

Sitio de tutoriales, consejos y prompts para crear videos, juegos y webs con inteligencia artificial, en español.

- Hecho con [Astro](https://astro.build); el único JavaScript en el cliente es el botón "Copiar" (y la página `/marte`, que carga su 3D solo ahí).
- Se publica en https://blopezdev.com (GitHub Pages) con cada push a `main` (`.github/workflows/deploy.yml`).

## Agregar un tutorial

1. Crea la página en `src/pages/tutoriales/<slug>.astro` (usa `short-3d-con-ia.astro` como plantilla).
2. Agrégalo a su categoría en `src/data/tutoriales.ts`. La portada y `/tutoriales/` lo muestran solos.

## Vamos a Marte en vivo (`/marte`)

La base de la serie de Reels, en 3D y en tiempo real: los astronautas (un seguidor = un astronauta) trabajan según su
rol, de noche se van a dormir y la hora sigue el día marciano (24 h 39 min). Todo sale de un archivo:
[`public/marte/estado.json`](public/marte/estado.json) (esquema en `public/marte/estado.schema.json`; VS Code lo
autocompleta).

### Actualizarlo cada día

Con el `conteo.json` del video del día (repo videos-final, `producciones/NN_marte_dia_N/`):

1. `dia` y `actualizado` (AAAA-MM-DD).
2. `astronautas`: agrega uno por seguidor nuevo, con su @ público y nada más.
   - `rol`: `constructor`, `carga`, `tecnico`, `explorador`, `guardia` o `comandante` (decide su rutina).
   - `color`: el mismo color de acento del video (`#RRGGBB`).
   - `llegada`: el día en que llegó.
   - `bitacora`: una o dos frases del día, máximo 220 caracteres. Cámbiala cada día para los que salgan en el video.
3. `estacion`: `id` (`refugio`, `energia`, `oxigeno`, `agua`, `invernadero` o `comunicaciones`), `nombre`, `piezas`
   (me gusta acumulados) y `meta`. Cuando se termine, pasa el `id` a `completadas` y pon la siguiente.
4. `combustible`: porcentaje del cohete (compartidos).
5. `proximoCohete`: fecha y hora en que sale el próximo reel, con zona horaria (`2026-11-30T12:15:00-03:00`). La página
   muestra la cuenta regresiva y una nave que se acerca en el cielo durante las últimas 24 h. Si ya pasó, dice
   «¡Aterrizó! Mira el reel de hoy».
6. `votacion`: la pregunta y las opciones del comentario fijado.
7. `reel.url`: el enlace al último reel (si es `null`, el botón no aparece).
8. `evento`: `null`, o por ejemplo `{ "tipo": "tormenta", "titulo": "Tormenta de polvo", "texto": "Todos al refugio" }`.
   Con `tormenta` todos se refugian y sube la niebla de polvo.
9. `historial`: agrega el día con `resumen`, `astronautas`, `piezas`, `meta` y `combustible` (la línea de tiempo lo
   muestra al haber dos días o más).

Haz commit y push a `main`: GitHub Pages lo publica solo. La página pide `estado.json` sin caché, así que el cambio se
ve al recargar.

Para el video: `blopezdev.com/marte?a=usuario` abre la página con la cámara sobre ese astronauta.

### Revisar la escena

`pnpm build && pnpm preview` y abre `/marte` con estos parámetros (solo para probar):
`?hora=0.74` (0 = medianoche, 0.25 amanecer, 0.75 atardecer azul), `?tormenta`, `?cohete=600` (aterriza en 600 s), `?multitud=400` (astronautas de
prueba), `?sin3d` (respaldo sin WebGL). En la consola, `__marte.estadoRender()` muestra la calidad y el número de
astronautas.

### Modelos GLB (Tripo + Blender)

Cada pieza se puede cambiar por un GLB sin tocar código: deja el archivo en `public/marte/modelos/` y agrégalo a
`modelos` en `estado.json`, por ejemplo `"modelos": { "cohete": "/marte/modelos/cohete.glb" }`. Escala real
(1 unidad = 1 m), origen en la base de la pieza, mirando a +Z. Si el GLB falla, queda la pieza hecha por código. Los
astronautas siguen siendo instancias por código (para que escalen a cientos).

### Código

`src/pages/marte.astro` (HUD, ficha, buscador y panel) y `src/scripts/marte/`: `main.js` (interfaz; carga el 3D con
`import()`), `escena3d.js` (render, cámara con camera-controls + gsap, postproceso, etiquetas troika),
`mundo.js` (terreno y estaciones, portado de la escena de los videos), `ia.js` (yuka: estados, A*, separación),
`multitud.js` (InstancedMesh + LOD), `cielo.js` y `reloj.js` (sol marciano, atardecer azul, polvo).

## Mascotas virtuales (`/mascotas`)

El mundo 3D donde viven Milo, Rambo y Lupe: cada mascota con su nombre encima, buscador, sonido ambiente y cámara libre. Quién vive ahí está en `src/data/mascotas.json`.

- Tocar una mascota (su nombre o su cuerpo) abre su perfil. La foto va en `src/assets/mascotas/perfil/<id>.jpg` (cuadrada, sin metadatos) y Astro la optimiza; sin foto se ve la inicial.
- Las mascotas nuevas llegan por los comentarios de las redes y se suman con `agregar.mjs` del repo `blopez-api` (guía: `docs/mascotas.md` de ese repo).
- `src/scripts/mascotas/nucleo` y `vista` son una copia de `blopez-api`: no se editan aquí.
- El sonido se hace en el navegador, sin archivos. Empieza con el primer toque (antes, el navegador no lo permite) y recuerda si lo apagaste.
- Cámara libre: palanca y arrastrar en el teléfono; W A S D o flechas y arrastrar en la PC. Esc vuelve con la mascota.
- Para revisar de día o de noche: `/mascotas/?hora=10`, `/mascotas/?hora=23`.

## Desarrollo

```bash
pnpm install
pnpm dev
```

## Contexto de diseño

- `PRODUCT.md`: a quién le habla el sitio y qué se puede publicar.
- `DESIGN.md`: sistema visual (formato design.md).
- Buenas prácticas web: skill modern-web-guidance (botón copiar con Invoker Commands, tarjetas, migas, modo oscuro).

## SEO y anuncios

- Cada página nueva necesita `title` y `description` propios; un juego nuevo, además, va en la lista de `astro.config.mjs` para salir en el mapa del sitio.
- Antes de pedir AdSense: tener la privacidad al día (`/privacidad/`) y resolver los anuncios de Monetag de los juegos y `public/sw.js`.
- Al tener la cuenta: `public/ads.txt` con la línea que entrega AdSense, el script en `src/layouts/Base.astro` (ahí llega a todas las páginas, no a los juegos), el aviso de consentimiento de Google activado en AdSense y la sección «Publicidad» de `/privacidad/` cambiada.
- Anuncios dentro de un juego: solo con el programa H5 Games Ads, entre carreras y nunca sobre la partida.
