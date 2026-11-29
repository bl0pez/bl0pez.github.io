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
