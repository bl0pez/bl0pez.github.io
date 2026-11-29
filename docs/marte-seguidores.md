# Subir a Marte a los seguidores nuevos (procedimiento para una IA con la extensión de Chrome)

Cada video de «Vamos a Marte» trae un cohete: los que empezaron a seguir la cuenta antes de la hora del cohete
llegan a la base con su @. Este procedimiento lo puede hacer un modelo barato con Claude in Chrome.
Repo: `C:\Users\blope\OneDrive\Escritorio\bl0pez.github.io`. Cuenta de Instagram: **vamosamarte__**.

## Reglas
- La contraseña de Instagram la escribe **siempre la persona**, nunca la IA. Si aparece «vuelve a escribir la contraseña», pedírsela y esperar.
- No tocar otros perfiles de la cuenta de Meta (mantengalacalma_, turnomedianoche_, miniclipsnew, brlopez_…).
- Sin `--escribir` el script no cambia nada: correrlo así primero y mostrar el resumen antes de guardar.

## 1. Pedir la exportación (Chrome)
1. Abrir `https://accountscenter.instagram.com/info_and_permissions/dyi/` → **Crear exportación**.
2. Perfil: **vamosamarte__ (Instagram)** → **Exportar al dispositivo**.
3. **Información que se incluirá** → hay 8 secciones con «Borrar todo»: pulsar cada «Borrar todo» con clic real
   (los clics por JavaScript no funcionan) y marcar solo **Seguidores y siguiendo** (sección «Conexiones») → Guardar.
   Comprobar: `document.querySelector('[role=dialog]').querySelectorAll('input[type=checkbox]:checked').length === 1`.
4. **Intervalo de fechas** → **Cualquier fecha** (radio `ALL_TIME`) → Guardar.
5. **Formato** → **JSON** → Guardar.
6. Debe decir: «Seguidores y siguiendo · Cualquier fecha · JSON» → **Iniciar exportación** → la persona escribe su contraseña.

## 2. Descargar (cuando avise el correo, unos minutos u horas; vence en 4 días)
1. Volver a la misma página → **Exportar tu información** → la exportación lista → **Descargar** (puede pedir contraseña otra vez).
2. Descomprimir el .zip; el archivo es `connections/followers_and_following/followers_1.json`.

## 3. Correr el script (PowerShell, en el repo)
```powershell
cd "C:\Users\blope\OneDrive\Escritorio\bl0pez.github.io"
node scripts/marte-seguidores.mjs "<ruta>\followers_1.json"                     # resumen, no guarda
node scripts/marte-seguidores.mjs "<ruta>\followers_1.json" --escribir          # guarda en estado.json
```
- Ordena por la fecha en que siguió cada uno y sube a los primeros hasta el cupo
  (`habitantes − astronautas con @` de `public/marte/estado.json`). Los demás quedan para el próximo cohete.
- Próximos videos: `--dia <n> --hasta <hora del cohete, campo proximoCohete> --cupo <cuántos llegaron>`.
- Si el resumen dice «faltan N para el cupo», son los que dejaron de seguir: quedan como astronautas sin @.

## 4. YouTube (sin exportación: a mano)
El canal tiene pocos suscriptores y YouTube no da su lista. Los que comentan sí cuentan:
YouTube Studio → Contenido → Shorts → el video → Comentarios (quitar el filtro «Sin responder») → agregar sus @ a
`estado.json` con `llegada` = el día del cohete y `"red": "youtube"`, sin repetir los que ya están.

## 5. Publicar
```powershell
git add public/marte/estado.json; git commit -m "Marte: suben los seguidores del cohete"; git push
```
GitHub Actions («Publicar en GitHub Pages») despliega solo. Verificar en `/marte` buscando un @ nuevo.
