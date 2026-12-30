// Arma src/data/vocabulario.json: las palabras que usan de verdad los títulos de las tiendas.
// Con él, src/lib/ortografia.ts corrige «detergnte» y separa «cocacola».
//
//   node scripts/busquedas/vocabulario.mjs titulos.txt [más.txt]
//
// Cada archivo trae un título por línea (docs/funciones/buscador.md dice cómo sacarlos del catálogo).
import { readFileSync, writeFileSync } from 'node:fs';

const MIN_PALABRA = 5;
const MIN_PAR = 25;
const SIN_VALOR = new Set(['de', 'la', 'el', 'en', 'para', 'con', 'por', 'del', 'los', 'las', 'un', 'una', 'al', 'su', 'sin', 'und', 'gr', 'ml']);

const titulos = new Set(process.argv.slice(2).flatMap((archivo) => readFileSync(archivo, 'utf8').split('\n')).filter(Boolean));
if (titulos.size < 1000) throw new Error(`Solo hay ${titulos.size} títulos: no alcanza para un diccionario.`);

const palabras = new Map();
const pares = new Map();
const suma = (mapa, clave) => mapa.set(clave, (mapa.get(clave) ?? 0) + 1);
for (const titulo of titulos) {
  const limpio = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+|\d+/g) ?? [];
  for (const palabra of new Set(limpio)) if (palabra.length > 2 && /[a-z]/.test(palabra)) suma(palabras, palabra);
  const vistos = new Set();
  for (let i = 1; i < limpio.length; i++) {
    const [a, b] = [limpio[i - 1], limpio[i]];
    if (a.length < 2 || b.length < 2 || /\d/.test(a + b) || SIN_VALOR.has(a) || SIN_VALOR.has(b)) continue;
    vistos.add(`${a} ${b}`);
  }
  for (const par of vistos) suma(pares, par);
}

const orden = (mapa, minimo) => [...mapa].filter(([, veces]) => veces >= minimo).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
// «Boxeo» o «peluquería» casi no salen en los títulos, pero están bien escritas: se conocen y nunca se proponen.
const arbol = readFileSync(new URL('../../src/data/taxco-tree.json', import.meta.url), 'utf8');
const nombres = [...arbol.matchAll(/"(?:name|query)":\s*"([^"]+)"/g)].map((hallado) => hallado[1]).join(' ');
const delArbol = new Set(nombres.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]{4,}/g) ?? []);
const conocidas = [...delArbol].filter((palabra) => (palabras.get(palabra) ?? 0) < MIN_PALABRA).sort();

const datos = {
  palabras: Object.fromEntries(orden(palabras, MIN_PALABRA)), pares: Object.fromEntries(orden(pares, MIN_PAR)), conocidas,
};
writeFileSync(new URL('../../src/data/vocabulario.json', import.meta.url), `${JSON.stringify(datos)}\n`);
console.log(`${titulos.size} títulos: ${Object.keys(datos.palabras).length} palabras y ${Object.keys(datos.pares).length} pares, ${conocidas.length} más de las categorías`);
