// Actualiza las copias con las que arranca el home: home-precios.json y home-portales.json.
// Uso: npx vite-node scripts/build-home-precios.ts
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { consultarPrecios } from '../src/lib/homePrecios';
import { consultarPortales } from '../src/lib/portalesHome';

const guardar = (archivo: string, datos: unknown) =>
  fs.writeFileSync(fileURLToPath(new URL(`../src/data/${archivo}`, import.meta.url)), JSON.stringify(datos, null, 2) + '\n');

const [copia, portales] = await Promise.all([consultarPrecios(), consultarPortales()]);
guardar('home-precios.json', copia);
guardar('home-portales.json', portales);
for (const [ean, precios] of Object.entries(copia.precios)) {
  if (precios.length < 4) console.log(`Solo en ${precios.length} tiendas: ${ean}`);
}
console.log(`✓ ${Object.keys(copia.precios).length} productos, ${portales.alkosto.productos.length} de Alkosto, ${portales.falabella.productos.length} de Falabella`);
