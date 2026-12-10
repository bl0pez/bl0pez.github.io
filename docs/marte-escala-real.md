# Marte a escala real + órbita: investigación y plan

Fecha: 2026-11-29. Estado actual medido en `/marte` (nivel «bajo», de noche): 252 astronautas con ＠ + 350 del gentío,
**~738 000 triángulos y 136 draw calls**, cuadro ≈ 1,3 ms CPU, IA ≈ 1,5 ms.

## 1. Datos reales de Marte

| Dato | Valor |
|---|---|
| Radio ecuatorial / polar / medio | 3 396,2 km / 3 376,2 km / 3 389,5 km |
| Sol (día solar) | 88 775,244 s (ya en `reloj.js` → `SOL_MS`) |
| Día sidéreo | 88 642,66 s |
| Inclinación del eje (oblicuidad) | 25,19° |
| Semieje mayor `a` | 1,523 679 UA = 227 939 200 km |
| Excentricidad `e` | 0,0934 |
| Inclinación `i` (sobre la eclíptica) | 1,850° |
| Longitud del nodo ascendente Ω | 49,558° |
| Argumento del perihelio ω | 286,502° |
| Anomalía media en J2000 M₀ | 19,412° |
| Período orbital | 686,98 días terrestres = 668,6 soles |
| Lunas | Fobos (a = 9 376 km, 11,1 × 22,2 km, 7 h 39 m) · Deimos (a = 23 463 km, 30,3 h) |
| Relieve | MOLA (NASA/USGS): DEM global 463 m/px; Olympus Mons +21,9 km; Hellas −8,2 km |

Fuentes: NASA Mars Fact Sheet (nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html), JPL «Approximate Positions of
the Planets» (ssd.jpl.nasa.gov/planets/approx_pos.html), USGS Astrogeology MOLA MEGDR.

### Posición en la órbita (Kepler, suficiente para una web)
```js
// t: días desde J2000 (2000-01-01 12:00 TT)
const M = rad(19.412 + 0.5240208 * t);           // anomalía media (360° / 686.98 d)
let E = M; for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); // Newton
const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E); // en el plano orbital
// rotar por ω, i, Ω → coordenadas eclípticas heliocéntricas
```
La Tierra con los mismos 6 elementos sirve para dibujar las dos órbitas y la distancia Tierra–Marte del día.

## 2. El problema de la escala: precisión float32

Three.js manda posiciones a la GPU en float32 (~7 dígitos). A 3 396 km del centro la resolución es ~0,25 m:
los astronautas (1,8 m) temblarían. A escala de órbita (2,3·10¹¹ m) es peor. Soluciones, de la que más conviene a la que menos:

1. **Origen flotante / render relativo a la cámara** (la que usan Cesium, Google Earth, Outerra, Kerbal):
   las posiciones «de verdad» viven en la CPU en float64 (números JS normales); cada cuadro se le resta la posición
   de la cámara y la escena three.js queda centrada en (0,0,0). La colonia actual ya está en coordenadas locales
   cerca del origen: basta con poner **todo el grupo de la colonia en un `Group` cuyo origen es un punto de la
   superficie** y mover el planeta/órbita alrededor de ella, no al revés.
2. **Escenas por escala** (lo más simple y robusto): 3 escenas/cámaras con su propio near/far, dibujadas en
   orden con `renderer.autoClear = false` y `clearDepth()` entre ellas:
   órbita (unidad = 1 000 km) → planeta (unidad = 1 km) → colonia (unidad = 1 m, la actual).
3. `logarithmicDepthBuffer: true` arregla el z‑fighting (near 0,1 m / far 10⁸ m) pero **desactiva early‑Z** y cuesta
   en celulares; usarlo solo en la escena de órbita. Reversed‑Z solo está fácil con `WebGPURenderer`.

## 3. El planeta

- **Lejos (órbita / planeta entero):** esfera de cubo (cube‑sphere, 6 caras) con textura MOLA en color +
  normal map, sin geometría de relieve; atmósfera con un shader de dispersión barato (rim/fresnel naranja‑rosado,
  azul en el terminador al atardecer, igual que el cielo actual).
- **Cerca (bajando a la base):** quadtree por cara del cubo; cada nodo es una malla de 33×33 con
  alturas del DEM y **faldas** (skirts) para tapar grietas entre niveles. Se subdivide según distancia/error en
  pantalla. Librerías de referencia: `three-geospatial` (takram), `@here/harp`, ejemplo «Quadtree planet» de
  SimonDev (YouTube/GitHub) — estudiar, no copiar.
- **La colonia** queda como está (terreno de 700 m): la curvatura real en 350 m es d²/2R ≈ 1,8 cm, invisible.
  Solo hay que mezclar el borde del terreno local con el tile del planeta y elegir un sitio real
  (p. ej. Jezero 18,4° N 77,5° E o Utopia Planitia) para que desde arriba la base caiga donde corresponde.
- **Transición superficie → órbita:** una sola variable `altitud` gobierna todo: <2 km se ve la colonia con
  niebla; 2–200 km aparece el planeta y se apaga la niebla; >5 000 km se ve el disco entero y las lunas;
  >1 M km cambia a la escena de órbita (Sol, órbitas de Tierra y Marte, posición del día). CameraControls ya
  soporta `minDistance`/`maxDistance`: se reemplaza `setBoundary` por esta máquina de escalas.

## 4. Optimización three.js (lo que aplica a este proyecto)

| Qué | Hoy | Recomendación |
|---|---|---|
| Gentío | 350–1 100 `InstancedMesh` con varias partes (cuerpo, piernas, brazos…) | **impostores**: a >45 m un solo quad/billboard instanciado o una sola malla fusionada por astronauta; el gentío lejano es la mayor parte de los 738 k triángulos |
| Draw calls | 136 | objetivo < 100: `BatchedMesh` para los edificios procedurales (muchas mallas pequeñas con pocos materiales) |
| Carteles | DOM, máx. 10–18, colisión en pantalla | ya es la técnica correcta (pool + prioridad + AABB en pantalla). Si se quieren cientos: `troika-three-text` instanciado o atlas SDF |
| Sombras | mapa dinámico, se baja si va lento | sombras solo de edificios + «blob shadow» (decal) bajo cada astronauta |
| Resolución | dpr adaptable | ✔ ya existe |
| Texturas/GLB | — | KTX2 (Basis) para la textura del planeta; meshopt para GLB |
| Planeta | — | LOD por quadtree; nunca una esfera de millones de triángulos |
| Medición | `estadoRender()` | ✔; agregar `renderer.info.memory` y `stats-gl` en `?debug` |

## 5. Plan sugerido (por pasos chicos)

1. `planeta.js`: constantes reales + `posicionOrbital(fecha)` + `sitio = { lat, lon }` (sin UI).
2. Escenas por escala + cámara con `altitud`; planeta como esfera de cubo con textura MOLA (sin LOD).
3. Zoom continuo superficie ↔ planeta con fundido de niebla; lunas.
4. Vista de órbita (Sol, Tierra, Marte en su posición del día, cohete en tránsito).
5. Quadtree LOD con relieve DEM (solo si el paso 3 se ve plano de cerca).
6. Impostores del gentío para bajar triángulos.

## Estado 2026-12-10 — Marte como un solo mundo

Hecho (pasos 2, 3 y 5 del plan, con relieve procedural en vez de MOLA):

- **`relieve.js` (nuevo, JS puro sin three):** ruido, `altura()` de la colonia (salió de `mundo.js`, que la
  reexporta) y el relieve del planeta entero: dicotomía norte/sur, accidentes reales con su lat/lon (Tharsis,
  Olympus, Hellas, Argyre, Isidis, Utopia, Elysium, Valles Marineris, Jezero), campos de cráteres por celdas,
  casquetes polares y manchas de albedo. `crearRelieve(SITIO)` da el marco de la base (E, U, N), y la altura `H()`
  está **pegada a la colonia**: dentro del cuadro de 700 m es la `altura()` de siempre más la curvatura, hundida
  30 m (el terreno local tapa al planeta), y en 1,8 km se mezcla con el relieve natural (sin escalón).
  `construirNodo()` arma un trozo de 33×33 con faldón, en coordenadas relativas a su centro.
- **`planeta.worker.js` (nuevo):** los trozos se arman en un Web Worker (respaldo: 1 por cuadro en el hilo principal).
- **`planeta.js`:** `crearPlaneta()` es una esfera de cubo con quadtree (nivel máx. 14 en escritorio ≈ 10 m entre
  vértices, 13 en celular, 12 en equipos bajos), división por distancia con histéresis (une a 1,35×), el padre
  se dibuja hasta que llegan los 4 hijos, recorte por horizonte, por niebla y por cono de cámara, y un pozo de
  mallas con `dispose()` real. Un material para todos los trozos (con niebla y tonemapping de three). Atmósfera
  de fresnel y marca «La base · Cráter Jezero» desde > 25 km. `crearVuelo()` es el control de cámara del
  planeta: arrastrar el globo, rueda/pellizco hacia el cursor, giro con dos dedos o clic derecho, vuelos
  animados (subir–bajar en escala logarítmica) y choque con el suelo.
- **Precisión:** sin origen flotante explícito. Cada trozo guarda sus vértices relativos a su centro y three
  arma `modelViewMatrix` en float64 en la CPU (render relativo a la cámara de hecho), con `near`/`far`
  dinámicos según la altitud. No hizo falta `reversedDepthBuffer`.
- **`escena3d.js`:** la colonia es un grupo (`colonia ⊃ obras ⊃ gente`) en el plano tangente de Jezero.
  Una sola `altitud` decide qué se dibuja: gente < 2 km (y a < 4 km de la base), edificios < 4 km, terreno local
  < 150 km, polvo < 500 m, sombras < 2 km; la niebla se adelgaza al subir y se apaga entre 20 y 80 km; el cielo
  pasa a espacio negro con estrellas entre 4 y 60 km (`cielo.js`, uniform `espacio`). La hora del cielo es la
  del lugar que se mira (al este de la base es más tarde) y el Sol alumbra el lado de día del planeta aunque en
  la base sea de noche. La rueda/pellizco al tope de la colonia sigue subiendo sin corte hasta la órbita;
  al bajar cerca de la base (< 150 m y a < 1,5 km) vuelve a la colonia. 🪐 = vuelo animado de ida y vuelta.
  Monumento y selección de astronauta bajan primero a la colonia.
- **Optimización:** las piezas quietas se funden (`fundirEstatico` en `mundo.js`: una malla por material y,
  las de color liso, una sola malla con color por vértice; `matrixAutoUpdate = false`); las partes vacías del
  gentío salen de la lista de dibujo (`visible = false` cuando `count = 0`). `__marte.medir(n)` mide n
  cuadros seguidos esperando a la GPU (sirve aunque la pestaña esté oculta).

Medido (1024×768, nivel alto, 7 558 astronautas / 375×812, nivel medio):

| | Draw calls antes → después | Triángulos | Geometrías |
|---|---|---|---|
| Escritorio, colonia | 178 → 92–101 | 817 k → 815–828 k | 255 → 103–117 |
| Escritorio, disco entero | (vista aparte: 3) → 22 | 53 k → 56 k | — |
| Escritorio, a 400 m en otro punto | — | 114 k (46 calls) | ~290 |
| Celular, colonia | 112 → 49 | 119 k → 128 k | 220 → 79 |
| Celular, disco entero | 3 → 14 | 53 k → 36 k | — |

Memoria estable: tras dos idas y vueltas colonia ↔ disco ↔ otro punto, las geometrías vuelven a ~190–210.
Los ms por cuadro del panel de pruebas no son confiables (la pestaña oculta, y la IA del gentío se pone al día).

Pendiente:
- Triángulos en la colonia (~820 k en escritorio): son el terreno local (180 k) y el gentío cercano.
  Faltan impostores más agresivos o un LOD del terreno local.
- El monumento y el barrio no se funden (tienen resaltado y detección por malla); el refugio tampoco (se muestra por partes).
- Lejos de la base, abajo de ~4 km, el degradado del cielo sigue orientado con el «arriba» de la colonia.
- Sin lunas ni vista de órbita (paso 4) ni textura MOLA real.

### Segunda pasada (2026-12-10)

- **Terreno local con LOD** (`mundo.js`): la tabla de alturas para `suelo` sigue siendo uniforme, pero la malla
  que se dibuja usa paso variable: paso fino en el núcleo de la colonia y paso de hasta 8 celdas lejos de él.
  Las faldas del quadtree tapan el borde.
- **Gentío**: la distancia de impostor se ajusta sola para que no haya más de 150 astronautas en 3D (70 en
  celular). Hay un mínimo de 15 m (11 m en celular), así que de cerca no se nota.
- **Monumento**: las piezas quietas se funden. Los paneles de detalle son mallas ocultas que siguen siendo
  clicables y de lejos se dibujan como un `InstancedMesh`. Al acercarse, cada panel vuelve a su malla con
  textura. Pasa de 44 a 12 llamadas.
- **Refugio**: las 20 partes son 2 mallas, la sólida con color por vértice y la fantasma en alambre. `mostrar(n)`
  usa `drawRange`.
- **Barrio**: entra en la fusión general de lo quieto.
- **Cielo lejos de la base**: entre 3 y 40 km de la base, el degradado, el disco del Sol y la altura del Sol
  pasan a usar el cenit local, que es la normal bajo la cámara (uniform `cenit` en `cielo.js`).
- **Fobos y Deimos** (`lunas.js`):
  - Datos reales: semieje, período, los tres radios y órbita ecuatorial. Fobos sale por el oeste; Deimos casi
    acompaña la rotación.
  - Muestran siempre la misma cara a Marte y se ocultan tras el planeta o bajo el horizonte.
  - Si quedan más allá del `far`, se dibujan a 0,9·far con la escala reducida en la misma proporción. Nunca
    bajan de ~2 px de radio.
- **Vista de órbita** (`orbita.js`):
  - Aparece al pasar de 300 000 km y está completa a los 2 millones de km. Muestra el Sol, las órbitas de la
    Tierra y de Marte (`posicionOrbital`), sus posiciones de hoy y la línea Tierra–Marte con la distancia del día.
  - Se dibuja encima del compositor, con la cámara del vuelo trasladada a la eclíptica mediante la rotación real
    del polo de Marte. Al alejarse, la cámara sube a 50° sobre la eclíptica.
  - El tope de la rueda sube a 4,5·10¹¹ m (unas 3 UA). Con la rueda se vuelve sin cortes hasta la colonia: con
    el cursor al centro hay una zona muerta, y lejos no se corre el blanco.
- **MOLA, cargador listo pero sin datos**:
  - Archivo: `public/marte/mola_alturas.img`, el MEGDR global del PDS tal cual se publica. Son enteros de 16 bits
    con signo, big-endian, en metros sobre el areoide. Fila 0 = 90° N; columna 0 = 0° E, creciendo al este.
  - La resolución se deduce del tamaño: ancho = 2 × alto, múltiplo de 360.
  - `marte.astro` revisa en el build si el archivo existe (`data-mola`). Si no existe, no se pide nada.
  - Si existe: se activa `rel.usarMola` en el hilo principal y en el worker y se rearman las 6 raíces. El mapa
    reemplaza la dicotomía, los accidentes, Valles Marineris y las octavas mayores que un píxel; el procedural
    queda solo para el detalle fino. Un desnivel fijo deja la base a la misma altura, así que la colonia no se
    mueve.
  - Recomendado: `https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg004/megt90n000cb.img`
    (4 px/grado, 1440×720, ~2 MB). Alternativa: `.../meg016/megt90n000eb.img` (16 px/grado, 5760×2880, ~33 MB).

Medido después de la segunda pasada (escritorio 1024×768, alto / celular 375×812, medio):

| | Antes (1.ª pasada) | Después |
|---|---|---|
| Escritorio, colonia de noche | ~101 calls / 828 k tri | 46–51 calls / 304–328 k tri, 74–79 geometrías |
| Escritorio, colonia de día (con sombras) | — | 95 calls / 507 k tri |
| Escritorio, monumento | 44 mallas en el monumento | 39–41 calls / 205–210 k tri (12 mallas en el monumento) |
| Escritorio, disco entero | 22 calls / 56 k | 25 calls / 57 k (con lunas) |
| Escritorio, 1.500 km de la base a 200 m | 46 calls / 114 k | 39 calls / 48 k |
| Escritorio, órbita (3 UA) | — | 14 calls / 3 k |
| Celular, colonia de día | 49 calls / 128 k | 36 calls / 159 k |
| Celular, monumento | — | 27 calls / 40 k |
| Celular, órbita | — | 15 calls / 2,6 k |

Queda:
- No hay datos MOLA (falta el permiso para descargar el archivo).
- Las estrellas de la cúpula no giran con la vista de órbita; se nota poco.
- De día, las sombras duplican las llamadas de la colonia: unos 36 objetos proyectan sombra, entre ellos el gentío cercano.
