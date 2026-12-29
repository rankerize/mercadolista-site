import { describe, expect, it } from 'vitest';
import { STORES } from '../src/lib/providers';
import { SELLOS } from '../src/lib/sellosTienda';

const luz = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe('distintivos de tienda', () => {
  it('hay uno por cada tienda que comparamos', () => {
    expect(STORES.map((s) => s.id).filter((id) => !SELLOS[id])).toEqual([]);
  });
  it('la letra se lee sobre su color', () => {
    for (const { fondo, texto } of Object.values(SELLOS)) {
      const [a, b] = [luz(fondo), luz(texto)].sort((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05)).toBeGreaterThan(4);
    }
  });
});
