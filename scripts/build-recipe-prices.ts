// Busca los empaques de cada ingrediente del catálogo de recetas y guarda los
// candidatos en src/data/ingredientes-precios.json. Cada ingrediente se busca una
// sola vez aunque aparezca en varias recetas.
//
// Uso: npx vite-node scripts/build-recipe-prices.ts [--ciudad bogota]

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import recetas from '../src/data/recetas.json';
import { findCity } from '../src/lib/cities';
import { buscarEmpaques, type FormatoIngrediente } from '../src/lib/precioIngrediente';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, '..', 'src', 'data', 'ingredientes-precios.json');

const ciudadArg = process.argv.indexOf('--ciudad');
const ciudad = findCity(ciudadArg >= 0 ? process.argv[ciudadArg + 1] : 'bogota');

// Pausa entre búsquedas para no saturar las tiendas
const PAUSA_MS = 3000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const unicos = new Map<string, { busqueda: string; formato: FormatoIngrediente }>();
for (const receta of recetas) {
  for (const ing of receta.ingredientes) {
    const clave = `${ing.formato}:${ing.busqueda}`;
    if (!unicos.has(clave)) {
      unicos.set(clave, { busqueda: ing.busqueda, formato: ing.formato as FormatoIngrediente });
    }
  }
}

const ingredientes: Record<string, unknown> = {};
let idx = 0;
for (const [clave, { busqueda, formato }] of unicos) {
  idx += 1;
  process.stdout.write(`[${idx}/${unicos.size}] ${busqueda} (${formato}) ... `);
  try {
    const candidatos = await buscarEmpaques(busqueda, formato, ciudad);
    ingredientes[clave] = { busqueda, formato, candidatos };
    console.log(`${candidatos.length} empaques`);
  } catch (err) {
    ingredientes[clave] = { busqueda, formato, candidatos: [], error: String(err) };
    console.log('error');
  }
  if (idx < unicos.size) await sleep(PAUSA_MS);
}

fs.writeFileSync(
  outPath,
  JSON.stringify({ generado_en: new Date().toISOString(), ciudad: ciudad.id, ingredientes }, null, 2) + '\n',
  'utf8'
);
console.log(`✓ ${outPath}`);
