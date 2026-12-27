// Actualiza las copias con las que arranca el home: src/data/home-{precios,portales,vitrinas,basicos}.json.
// Uso: npx vite-node scripts/build-home-precios.ts
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { consultarPrecios } from '../src/lib/homePrecios';
import { consultarPortales, type CopiaPortales } from '../src/lib/portalesHome';
import { consultarVitrinas, VITRINAS } from '../src/lib/vitrinasHome';
import { consultarBasicos } from '../src/lib/basicosHome';
import previa from '../src/data/home-portales.json';

const guardar = (archivo: string, datos: unknown) =>
  fs.writeFileSync(fileURLToPath(new URL(`../src/data/${archivo}`, import.meta.url)), JSON.stringify(datos, null, 2) + '\n');

// Una tras otra: varias a la vez hacen que las tiendas respondan con error 500.
const copia = await consultarPrecios();
const portales = await consultarPortales(previa as CopiaPortales);
const vitrinas = await consultarVitrinas();
const basicos = await consultarBasicos();
guardar('home-precios.json', copia);
guardar('home-portales.json', portales);
guardar('home-vitrinas.json', vitrinas);
guardar('home-basicos.json', basicos);
for (const [ean, precios] of Object.entries(copia.precios)) {
  if (precios.length < 4) console.log(`Solo en ${precios.length} tiendas: ${ean}`);
}
console.log(`✓ ${Object.keys(copia.precios).length} productos en comparación`);
for (const p of portales.portales) console.log(`  ${p.nombre}: ${p.productos.length} destacados`);
for (const k of VITRINAS) console.log(`  ${k}: ${vitrinas[k].length}`);
for (const b of basicos.basicos) console.log(`  ${b.nombre} ${b.medida}: ${b.opciones.length} tiendas`);
