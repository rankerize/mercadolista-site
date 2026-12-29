// Actualiza las copias con las que arranca el home.
// Bogotá: src/data/home-{precios,portales,vitrinas,basicos}.json. Las demás ciudades: src/data/home-<ciudad>.json.
// Uso: npx vite-node scripts/build-home-precios.ts [ciudad…]   (sin ciudades, todas)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CIUDADES_HOME } from '../src/lib/ciudadesHome';
import { consultarPrecios } from '../src/lib/homePrecios';
import { consultarPortales } from '../src/lib/portalesHome';
import { consultarVitrinas, VITRINAS } from '../src/lib/vitrinasHome';
import { consultarBasicos } from '../src/lib/basicosHome';

const ruta = (archivo: string) => fileURLToPath(new URL(`../src/data/${archivo}`, import.meta.url));
const leer = (archivo: string) => JSON.parse(fs.readFileSync(ruta(archivo), 'utf8'));
const guardar = (archivo: string, datos: unknown) => fs.writeFileSync(ruta(archivo), JSON.stringify(datos, null, 2) + '\n');

const pedidas = process.argv.slice(2);
const ajena = pedidas.find((p) => !CIUDADES_HOME.some((c) => c === p));
if (ajena) throw new Error(`Ciudad sin precios en el home: ${ajena}`);

// Una tras otra: varias a la vez hacen que las tiendas respondan con error 500.
for (const ciudad of CIUDADES_HOME.filter((c) => !pedidas.length || pedidas.includes(c))) {
  const bogota = ciudad === 'bogota';
  const precios = await consultarPrecios(ciudad);
  const portales = await consultarPortales(ciudad, bogota ? leer('home-portales.json') : leer(`home-${ciudad}.json`).portales);
  const vitrinas = await consultarVitrinas(ciudad);
  const basicos = await consultarBasicos(ciudad);
  if (bogota) {
    guardar('home-precios.json', precios);
    guardar('home-portales.json', portales);
    guardar('home-vitrinas.json', vitrinas);
    guardar('home-basicos.json', basicos);
  } else guardar(`home-${ciudad}.json`, { precios, portales, vitrinas, basicos });

  const comparados = Object.values(precios.precios).filter((p) => p.length > 1).length;
  console.log(`✓ ${ciudad}: ${comparados} productos en dos tiendas o más`);
  console.log(`  destacados: ${portales.portales.map((p) => `${p.nombre} ${p.productos.length}`).join(', ')}`);
  console.log(`  vitrinas: ${VITRINAS.map((k) => `${k} ${vitrinas[k].length}`).join(', ')}`);
  console.log(`  básicos: ${basicos.basicos.map((b) => `${b.id} ${b.opciones.length}`).join(', ')}`);
}
