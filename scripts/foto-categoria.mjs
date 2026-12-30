// Guarda la foto de una subcategoría del inicio, en el tamaño en que se muestra.
// Uso: node scripts/foto-categoria.mjs <departamento/ruta> <dirección de la foto>
// También acepta un JSON con varias: node scripts/foto-categoria.mjs fotos.json   ({ "departamento/ruta": "https://…" })
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [primero, direccion] = process.argv.slice(2);
if (!primero) throw new Error('Falta la subcategoría o el archivo JSON');
const fotos = direccion ? { [primero]: direccion } : JSON.parse(fs.readFileSync(primero, 'utf8'));
const carpeta = fileURLToPath(new URL('../public/categorias/', import.meta.url));
fs.mkdirSync(carpeta, { recursive: true });

await Promise.all(Object.entries(fotos).map(async ([ruta, url]) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${ruta}: HTTP ${res.status}`);
  await sharp(Buffer.from(await res.arrayBuffer()))
    .flatten({ background: '#fff' })
    .resize(260, 220, { fit: 'contain', background: '#fff' })
    .webp({ quality: 78 })
    .toFile(`${carpeta}${ruta.replaceAll('/', '--')}.webp`);
}));
console.log(`✓ ${Object.keys(fotos).length} fotos`);
