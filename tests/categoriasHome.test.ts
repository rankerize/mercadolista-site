import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DEPARTAMENTOS, fotoDe } from '../src/lib/categoriasHome';
import { getCollectionNode } from '../src/lib/collectionTaxonomy';

const rutas = DEPARTAMENTOS.flatMap((d) => d.hijas.map(([r]) => [d.ruta, r] as const));

it('cada carrusel lleva a categorías que existen y no se repiten', () => {
  const malas = [...DEPARTAMENTOS.map((d) => d.ruta), ...rutas.map((r) => r.join('/'))].filter((r) => getCollectionNode(r)?.slugPath !== r);
  expect(malas).toEqual([]);
  expect(new Set(rutas.map((r) => r.join('/'))).size).toBe(rutas.length);
});

it('cada subcategoría tiene su foto y no sobran fotos', () => {
  const fotos = rutas.map(([d, r]) => fotoDe(d, r));
  expect(fotos.filter((f) => !existsSync(`public${f}`))).toEqual([]);
  expect(readdirSync('public/categorias').length).toBe(rutas.length);
});
