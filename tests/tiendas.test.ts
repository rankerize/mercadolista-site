import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORES } from '../src/lib/providers';
import { TIENDAS, contenidoTienda, resumirTiendas, type FilaGuardada } from '../src/lib/tiendas';
import type { Offer } from '../src/lib/types';

const EAN = '7702001041510';
const oferta = (store_id: string, price: number, extra: Partial<Offer> = {}): Offer => ({
  store_id, store_name: STORES.find((s) => s.id === store_id)!.name, name: 'Leche entera Marca 1 L', brand: 'Marca',
  price, list_price: null, url: `https://${store_id}.test/${extra.ean ?? extra.name ?? 'leche'}`, image: null, ean: null, categories: [], ...extra,
});
const fila = (slug: string, offers: Offer[], title = slug): FilaGuardada => ({ slug, title, offers, refreshed_at: '2026-12-29T09:07:47Z' });

describe('resumirTiendas', () => {
  it('cuenta en qué gana, empata y pierde cada tienda con el mismo código de barras', () => {
    const { tiendas } = resumirTiendas([fila('leche', [
      oferta('exito', 4000, { ean: EAN }), oferta('jumbo', 5000, { ean: EAN }), oferta('olimpica', 4000, { ean: EAN }),
    ])]);
    expect(tiendas.exito).toMatchObject({ comparables: 1, gana: 0, empata: 1 });
    expect(tiendas.jumbo).toMatchObject({ comparables: 1, gana: 0, empata: 0 });
    const solo = resumirTiendas([fila('leche', [oferta('exito', 4000, { ean: EAN }), oferta('jumbo', 5000, { ean: EAN })])]);
    expect(solo.tiendas.exito).toMatchObject({ gana: 1 });
    expect(solo.tiendas.exito.mejor?.others[0]).toMatchObject({ store_name: 'Jumbo', price: 5000 });
    expect(solo.tiendas.exito.mejor?.ahorro).toBeCloseTo(0.2);
  });

  it('no repite un producto que sale en dos búsquedas', () => {
    const o = [oferta('exito', 4000, { ean: EAN }), oferta('jumbo', 5000, { ean: EAN })];
    expect(resumirTiendas([fila('leche', o), fila('leche-entera', o)]).tiendas.exito).toMatchObject({ productos: 1, gana: 1 });
  });

  it('no compara códigos internos ni muestra diferencias de más del triple', () => {
    const interno = resumirTiendas([fila('leche', [oferta('exito', 1, { ean: '2000000000015' }), oferta('jumbo', 2, { ean: '2000000000015' })])]);
    expect(interno.tiendas.exito.comparables).toBe(0);
    const saldo = resumirTiendas([fila('leche', [oferta('exito', 1000, { ean: EAN }), oferta('jumbo', 9000, { ean: EAN })])]);
    expect(saldo.tiendas.exito.mejor).toBeNull();
    expect(saldo.tiendas.exito.lista[0].ahorro).toBe(0);
  });

  it('deja fuera los accesorios y los descuentos que no son creíbles', () => {
    const { tiendas } = resumirTiendas([fila('celular', [
      oferta('falabella', 10_000, { name: 'Estuche para celular', list_price: 20_000 }),
      oferta('falabella', 900_000, { name: 'Celular Marca X 128 GB', list_price: 1_000_000 }),
      oferta('falabella', 100_000, { name: 'Celular Marca Y 64 GB', list_price: 1_000_000 }),
    ])]);
    expect(tiendas.falabella.lista.map((p) => [p.name, p.list_price])).toEqual([['Celular Marca X 128 GB', 1_000_000], ['Celular Marca Y 64 GB', null]]);
  });
});

describe('páginas de tienda', () => {
  it('cada tienda tiene texto propio y sale en el sitemap', () => {
    // El sitemap se rehace al compilar: lo que cuenta es la lista del generador.
    const sitemap = readFileSync('scripts/generate-sitemap.mjs', 'utf8');
    const intros = TIENDAS.map((t) => {
      expect(sitemap).toContain(`'${t.id}'`);
      const contenido = contenidoTienda(t, null, null);
      expect(contenido.faqs.length).toBeGreaterThanOrEqual(4);
      return contenido.parrafos[0];
    });
    expect(new Set(intros).size).toBe(TIENDAS.length);
  });
});
