// Sube a Marte a los seguidores nuevos con su @, a partir de la descarga de datos de Instagram y/o TikTok (JSON).
//
// Quién entra en cada cohete se decide por la FECHA en que te siguió cada uno:
//   - se descartan los que ya tienen astronauta en estado.json
//   - con --hasta, solo los que siguieron antes de esa hora (la del reel o la del próximo cohete)
//   - se ordenan del más antiguo al más nuevo y entran los primeros hasta llenar el cupo
//     (por defecto: habitantes − astronautas con @, p. ej. 1.256 − 252 = 1.004 en la Emergencia)
//   - los que siguieron después quedan afuera: llegan en el próximo cohete (próximo video)
//
// Uso (sin --escribir solo muestra el resumen, no toca nada):
//   node scripts/marte-seguidores.mjs followers_1.json [user_data_tiktok.json] [--hasta 2026-11-29T20:00-03:00] [--dia 2.5] [--cupo 1004] [--escribir]
//
// Instagram: Centro de cuentas → Tu información y permisos → Descargar tu información → «Seguidores y seguidos», formato JSON
//   (archivo connections/followers_and_following/followers_1.json).
// TikTok: Ajustes → Cuenta → Descargar tus datos → JSON (user_data_tiktok.json, lista «Follower»).
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opcion = (n) => { const k = args.indexOf(n); return k >= 0 ? args[k + 1] : undefined; };
const archivos = args.filter((a, k) => !a.startsWith('--') && !['--hasta', '--dia', '--cupo'].includes(args[k - 1]));
if (!archivos.length) { console.error('Falta el archivo de seguidores (JSON de Instagram o TikTok).'); process.exit(1); }

const rutaEstado = new URL('../public/marte/estado.json', import.meta.url);
const estado = JSON.parse(readFileSync(rutaEstado, 'utf8'));
const norm = (s) => String(s).trim().replace(/^[@＠]+/, '').toLowerCase();

// ---------- leer seguidores (formato de Instagram o TikTok, nuevo o viejo) ----------
const seguidores = new Map(); // usuario -> { ts (ms), red }
function anotar(usuario, ts, red) {
  const u = norm(usuario || '');
  if (!/^[a-z0-9._]{1,30}$/.test(u) || !Number.isFinite(ts)) return;
  const prev = seguidores.get(u);
  if (!prev || ts < prev.ts) seguidores.set(u, { ts, red });
}
function recorrer(x) {
  if (Array.isArray(x)) { x.forEach(recorrer); return; }
  if (!x || typeof x !== 'object') return;
  // Instagram: { title, string_list_data: [{ href, value, timestamp }] }
  if (Array.isArray(x.string_list_data)) {
    for (const d of x.string_list_data) {
      const u = d.value || x.title || (d.href || '').split('/').filter(Boolean).pop();
      anotar(u, Number(d.timestamp) * 1000, 'instagram');
    }
    return;
  }
  // TikTok: { Date: '2026-11-28 21:03:11', UserName: 'x' }
  const u = x.UserName ?? x.userName ?? x.username, f = x.Date ?? x.date;
  if (u && f) { anotar(u, Date.parse(String(f).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(f) ? '' : 'Z')), 'tiktok'); return; }
  Object.values(x).forEach(recorrer);
}
for (const a of archivos) recorrer(JSON.parse(readFileSync(a, 'utf8')));

// ---------- elegir quiénes suben en este cohete ----------
const ya = new Set(estado.astronautas.map((a) => norm(a.at)));
const hasta = opcion('--hasta') ? Date.parse(opcion('--hasta')) : Infinity;
const dia = Number(opcion('--dia') ?? estado.dia);
const cupo = Number(opcion('--cupo') ?? Math.max(0, (estado.habitantes ?? 0) - estado.astronautas.length));
const fecha = (ms) => new Date(ms).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });

const candidatos = [...seguidores].filter(([u]) => !ya.has(u)).sort((a, b) => a[1].ts - b[1].ts);
const antes = candidatos.filter(([, s]) => s.ts <= hasta);
const suben = antes.slice(0, cupo);
const quedan = candidatos.length - suben.length;

console.log(`Seguidores leídos: ${seguidores.size} · ya con astronauta: ${seguidores.size - candidatos.length} · nuevos: ${candidatos.length}`);
if (Number.isFinite(hasta)) console.log(`Siguieron antes del corte (${fecha(hasta)}): ${antes.length}`);
console.log(`Cupo del cohete (día ${dia}): ${cupo} → suben ${suben.length}`);
if (suben.length) console.log(`  primero: @${suben[0][0]} (${fecha(suben[0][1].ts)}) · último: @${suben.at(-1)[0]} (${fecha(suben.at(-1)[1].ts)})`);
if (quedan) console.log(`Quedan para el próximo cohete: ${quedan}${candidatos[suben.length] ? ` (desde @${candidatos[suben.length][0]}, ${fecha(candidatos[suben.length][1].ts)})` : ''}`);
if (suben.length < cupo) console.log(`Ojo: faltan ${cupo - suben.length} para el cupo (dejaron de seguir, o la descarga es de antes del corte). Siguen como astronautas sin @.`);

if (!args.includes('--escribir')) { console.log('\nSolo resumen. Agrega --escribir para guardarlos en estado.json.'); process.exit(0); }

// ---------- guardar ----------
const ROLES = ['constructor', 'carga', 'tecnico', 'explorador', 'constructor', 'carga'];
const COLORES = ['#2EC4B6', '#FFD23F', '#8E7DFF', '#4CC9F0', '#FF5D8F', '#9BE564', '#FF7A1A'];
const h = (s, k) => { let x = 2166136261 ^ k; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x >>> 0) % 997; };
for (const [u] of suben) estado.astronautas.push({ at: `@${u}`, rol: ROLES[h(u, 1) % ROLES.length], color: COLORES[h(u, 2) % COLORES.length], llegada: dia });
writeFileSync(rutaEstado, JSON.stringify(estado, null, 2) + '\n');
console.log(`\nGuardado: ${estado.astronautas.length} astronautas con @ (de ${estado.habitantes} habitantes).`);
