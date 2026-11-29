// Copia las fotos de perfil de los astronautas a public/marte/fotos/ (128 px, webp) y escribe el índice que lee la web.
// Uso: node scripts/marte-fotos.mjs "D:\videos final\producciones\46_marte_dia_3\escena\fotos"
// Solo entran fotos de astronautas con cartel en estado.json (nombre de archivo = usuario sin @, p. ej. fran_hkj.jpg).
// Sin carpeta o sin fotos, el índice queda vacío y la web muestra el punto de color con la inicial (el hueco).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, parse } from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const raiz = new URL('../public/marte/', import.meta.url);
const destino = new URL('fotos/', raiz);
const origen = process.argv[2];
mkdirSync(destino, { recursive: true });

const estado = JSON.parse(readFileSync(new URL('estado.json', raiz), 'utf8'));
const conCartel = new Set(estado.astronautas.map((a) => a.at.replace(/^[@＠]+/, '').toLowerCase()));

const listas = [];
if (origen && existsSync(origen)) {
  // LISTA.txt (si está) marca los avatares genéricos de Instagram: esos quedan con el punto de color
  const lista = existsSync(join(origen, 'LISTA.txt')) ? readFileSync(join(origen, 'LISTA.txt'), 'utf8') : '';
  const genericos = new Set(lista.split(/\r?\n/).filter((l) => l.includes('[avatar genérico]')).map((l) => l.trim().split(/\s+/)[0].toLowerCase()));
  for (const f of readdirSync(origen)) {
    const { name, ext } = parse(f);
    const u = name.toLowerCase();
    if (!/^\.(jpe?g|png|webp)$/i.test(ext) || !conCartel.has(u) || genericos.has(u)) continue;
    try {
      // foto de un solo color (negra o vacía): no aporta nada, queda el punto de color
      const { channels } = await sharp(join(origen, f)).stats();
      if (channels.slice(0, 3).every((c) => c.stdev < 4)) { console.log(`lisa, sin foto: ${u}`); continue; }
      await sharp(join(origen, f)).resize(128, 128, { fit: 'cover' }).webp({ quality: 72 }).toFile(fileURLToPath(new URL(`${u}.webp`, destino)));
      listas.push(u);
    } catch (e) { console.warn(`saltada ${f}: ${e.message}`); }
  }
}
listas.sort();
writeFileSync(new URL('indice.json', destino), JSON.stringify({ $comment: 'Usuarios con foto de perfil en esta carpeta (lo genera scripts/marte-fotos.mjs).', fotos: listas }, null, 2) + '\n');
console.log(`${listas.length} fotos en public/marte/fotos/ (${conCartel.size} astronautas con cartel)`);
