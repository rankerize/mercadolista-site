import { describe, expect, it } from 'vitest';
import { getCollectionNode, getCollectionChildren } from '../src/lib/collectionTaxonomy';
import { fotoCategoria } from '../src/lib/fotosCategorias';
import fotos from '../src/data/fotos-categorias.json';

describe('fotos de las categorías', () => {
  it('las familias de Aseo y limpieza tienen foto de un producto', () => {
    const aseo = getCollectionNode('aseo-y-limpieza')!;
    const sinFoto = getCollectionChildren(aseo.id).filter((c) => !fotoCategoria(c)).map((c) => c.name);
    expect(sinFoto).toEqual([]);
  });

  it('una categoría sin foto devuelve undefined y se ve el ícono', () => {
    expect(fotoCategoria({ id: 'no-existe', slugPath: 'no/existe' })).toBeUndefined();
  });

  it('todas las fotos son direcciones https', () => {
    expect(Object.values(fotos).filter((f) => !f.startsWith('https://'))).toEqual([]);
  });
});
