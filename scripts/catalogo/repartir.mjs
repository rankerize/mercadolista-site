// Asigna a cada referencia copiada por sync-vtex.mjs su categoría de TaxCo.
// Uso: node scripts/catalogo/repartir.mjs <carpeta>
//
// Lee productos.csv, categorias-tienda.csv y taxonomia/mapeo-<tienda>-taxco.csv.
// Deja categorias-taxco.csv: sku, CatId, slug y nivel (hoja o seccion). No escribe en ninguna base.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { colados, crearRepartidor, esServicio, leerCsv } from './reparto.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('Uso: repartir.mjs <carpeta de sync-vtex.mjs>');
  process.exit(1);
}
const leer = (ruta) => leerCsv(readFileSync(ruta, 'utf8'));
const raizProyecto = join(import.meta.dirname, '..', '..');
const { tienda } = JSON.parse(readFileSync(join(dir, 'resumen.json'), 'utf8'));
const { nodes } = JSON.parse(readFileSync(join(raizProyecto, 'src/data/taxco-tree.json'), 'utf8'));
const { ubicar } = crearRepartidor(nodes);

// id de la tienda → sección. El nombre solo cuenta si la sección se heredó de la madre.
const mapeo = new Map();
for (const [id, ruta, slug, , origen] of leer(join(raizProyecto, 'taxonomia', `mapeo-${tienda}-taxco.csv`)).slice(1)) {
  if (slug) mapeo.set(id, { slug, ruta, nombre: origen === 'heredado' ? ruta.split(' > ').at(-1) : '' });
}
const categoria = new Map(leer(join(dir, 'categorias-tienda.csv')));

const cuenta = { hoja: 0, seccion: 0, sin_seccion: 0, servicio: 0, colado: 0 };
const porHoja = new Map();
const ubicados = [];
for (const [sku, , nombre, , , , , precio] of leer(join(dir, 'productos.csv'))) {
  const destino = mapeo.get(categoria.get(sku));
  const lugar = !esServicio(nombre) && destino ? ubicar(nombre, destino.slug, destino.nombre, destino.ruta) : null;
  if (lugar) ubicados.push({ sku, id: lugar.nodo.id, slug: lugar.nodo.slugPath, nivel: lugar.nivel, nombre, precio: Number(precio) });
  else if (precio) cuenta[esServicio(nombre) ? 'servicio' : 'sin_seccion']++;
}
const fuera = colados(ubicados);
const salida = [];
for (const p of ubicados) {
  if (!fuera.has(p)) salida.push([p.sku, p.id, p.slug, p.nivel].join(','));
  if (!p.precio) continue; // el resumen cuenta solo lo disponible
  cuenta[fuera.has(p) ? 'colado' : p.nivel]++;
  if (p.nivel === 'hoja' && !fuera.has(p)) porHoja.set(p.slug, (porHoja.get(p.slug) ?? 0) + 1);
}
writeFileSync(join(dir, 'categorias-taxco.csv'), salida.map((fila) => `${fila}\n`).join(''));
console.log(JSON.stringify({
  tienda, disponibles: cuenta, hojas: porHoja.size,
  hojas_con_3: [...porHoja.values()].filter((n) => n >= 3).length,
}));
