import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { categoriaPorDefecto, getCollectionNode } from '../src/lib/collectionTaxonomy';

// Un atajo a una categoría que ya no existe manda a la lista general: pasó con «detergente» y «shampoo».
describe('los atajos escritos a mano llevan a categorías que existen', () => {
  const existe = (ruta: string) => getCollectionNode(ruta)?.slugPath === ruta;

  it('los del buscador', () => {
    const fuente = readFileSync('src/lib/collectionTaxonomy.ts', 'utf8');
    const rutas = [...fuente.matchAll(/slugPath: '([^']+)'/g)].map((hallado) => hallado[1]);
    expect(rutas.length).toBeGreaterThan(20);
    expect(rutas.filter((ruta) => !existe(ruta))).toEqual([]);
  });

  it('los de /categoria/leche y parecidos', () => {
    const fuente = readFileSync('src/pages/categoria/[categoria].astro', 'utf8');
    const rutas = [...fuente.matchAll(/^  '[^']+': '\/categoria\/([^']+)'/gm)].map((hallado) => hallado[1]);
    expect(rutas.length).toBeGreaterThan(10);
    expect(rutas.filter((ruta) => !existe(ruta))).toEqual([]);
  });

  it.each(['detergente', 'shampoo', 'champú', 'yogurt', 'mantequilla', 'atún'])('Enter con «%s»', (palabra) => {
    expect(existe(categoriaPorDefecto(palabra)!.url.replace('/categoria/', ''))).toBe(true);
  });
});
