// Actualiza src/data/home-precios.json, la copia con la que arranca el home.
// Uso: npx vite-node scripts/build-home-precios.ts
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { consultarPrecios } from '../src/lib/homePrecios';

const copia = await consultarPrecios();
const destino = fileURLToPath(new URL('../src/data/home-precios.json', import.meta.url));
fs.writeFileSync(destino, JSON.stringify(copia, null, 2) + '\n');
for (const [ean, precios] of Object.entries(copia.precios)) {
  if (precios.length < 4) console.log(`Solo en ${precios.length} tiendas: ${ean}`);
}
console.log(`✓ ${Object.keys(copia.precios).length} productos, ${copia.medido_en}`);
