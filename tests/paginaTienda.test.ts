import fs from 'node:fs';
import { expect, it } from 'vitest';
import { comparadosDe, frenteALasDemas, TIENDAS } from '../src/lib/paginaTienda';
import { STORES } from '../src/lib/providers';
import { SELLOS } from '../src/lib/sellosTienda';

const p = (tienda: string, nombre: string, precio: number) => ({ tienda, nombre, precio, url: `https://${tienda}` });

it('hay una página por cada tienda, con su distintivo y en el sitemap', () => {
  expect(TIENDAS.map((t) => t.id).sort()).toEqual(STORES.map((s) => s.id).sort());
  const generador = fs.readFileSync('scripts/generate-sitemap.mjs', 'utf8');
  for (const t of TIENDAS) {
    expect(SELLOS[t.id]).toBeTruthy();
    expect(t.vende).toBeTruthy();
    expect(generador).toContain(`'${t.id}'`);
  }
});

it('dice cómo queda la tienda frente a la más barata de las otras', () => {
  const precios = [p('jumbo', 'Jumbo', 1000), p('exito', 'Éxito', 1500), p('carulla', 'Carulla', 1500)];
  expect(frenteALasDemas('jumbo', precios)).toMatchObject({ gana: true, nota: '$500 menos que en Éxito y Carulla' });
  expect(frenteALasDemas('exito', precios)).toMatchObject({ gana: false, nota: '$500 más que en Jumbo' });
  expect(frenteALasDemas('exito', precios.slice(1))).toMatchObject({ gana: true, nota: 'Mismo precio en Carulla' });
  expect(frenteALasDemas('jumbo', precios.slice(0, 1))).toBeNull();
  expect(frenteALasDemas('d1', precios)).toBeNull();
});

it('pone primero donde la tienda gana y no repite productos', () => {
  const caro = { ean: '1', nombre: 'Caro', imagen: '', precios: [p('jumbo', 'Jumbo', 1), p('exito', 'Éxito', 2)] };
  const barato = { ean: '2', nombre: 'Barato', imagen: '', precios: [p('exito', 'Éxito', 1), p('jumbo', 'Jumbo', 2)] };
  expect(comparadosDe('exito', [caro, barato, barato]).map((x) => x.nombre)).toEqual(['Barato', 'Caro']);
});
