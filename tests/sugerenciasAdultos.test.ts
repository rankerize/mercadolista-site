import { describe, expect, it } from 'vitest';
import { getSuggestions } from '../src/lib/suggestions';

const urls = (q: string) => getSuggestions(q).map((s) => s.url).join(' ');

describe('contenido sexual en las sugerencias', () => {
  it('no aparece al buscar algo que no lo pide', () => {
    for (const q of ['juguetes', 'aceites', 'disfraces', 'lubricantes', 'lenceria', 'kits', 'muebles', 'gadgets', 'anal']) {
      expect(urls(q), q).not.toMatch(/sex-shop|erotic/);
    }
  });

  it('aparece si se pide expresamente', () => {
    for (const q of ['sex shop', 'juguetes sexuales', 'vibrador', 'lencería erótica']) {
      expect(urls(q), q).toMatch(/sex-shop/);
    }
  });
});
