// Foto de una categoría: primero las del inicio, elegidas a mano; si no, la de un producto que está adentro
// (src/data/fotos-categorias.json, que escribe scripts/catalogo/fotos-categorias.mjs).
import deProductos from '../data/fotos-categorias.json';
import { DEPARTAMENTOS, fotoDe } from './categoriasHome';

const elegidas = new Map<string, string>();
for (const d of DEPARTAMENTOS) for (const [ruta] of d.hijas) elegidas.set(`${d.ruta}/${ruta}`, fotoDe(d.ruta, ruta));
// Una categoría madre usa la primera foto elegida de sus hijas.
for (const [ruta, foto] of [...elegidas]) {
  for (let madre = ruta; (madre = madre.slice(0, madre.lastIndexOf('/'))).includes('/');) if (!elegidas.has(madre)) elegidas.set(madre, foto);
}
for (const d of DEPARTAMENTOS) elegidas.set(d.ruta, fotoDe(d.ruta, d.hijas[0][0]));

export const fotoCategoria = (c: { id: string; slugPath: string }): string | undefined =>
  elegidas.get(c.slugPath) ?? (deProductos as Record<string, string>)[c.id];

/** Agrega la foto a cada enlace de la cinta de subcategorías. */
export const conFotos = <T extends { id: string; url: string }>(enlaces: T[]) =>
  enlaces.map((e) => ({ ...e, foto: fotoCategoria({ id: e.id, slugPath: e.url.replace('/categoria/', '') }) }));
