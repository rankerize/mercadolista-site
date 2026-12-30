import { describe, expect, it } from 'vitest';
import { armarBasico, cantidadDe, cumple, desayunoPrimero, REGLAS } from '../src/lib/basicosHome';
import { armarFichas, candidatos, es32, esCelular, esTvGrande, fichasIphone, modeloIphone } from '../src/lib/vitrinasHome';
import type { EnTienda } from '../src/lib/homePrecios';
import type { Articulo } from '../src/lib/tiendasHome';

const art = (ean: string, nombre: string, precio = 1000, marca = 'X'): Articulo => ({ ean, nombre, precio, marca, categoria: '', imagen: 'i', url: 'u' });
const regla = (id: string) => REGLAS.find((r) => r.id === id)!;

describe('básicos', () => {
  it('lee la cantidad como la escribe cada tienda', () => {
    expect(cantidadDe('Leche entera (1100  ml)')).toEqual({ unidad: 'ml', valor: 1100 });
    expect(cantidadDe('Leche Entera Colanta Pasteurizada x1lt')).toEqual({ unidad: 'ml', valor: 1000 });
    expect(cantidadDe('Arroz Integral Diana 1.000 G')).toEqual({ unidad: 'g', valor: 1000 });
    expect(cantidadDe('Azúcar Manuelita 2,5 Kg')).toEqual({ unidad: 'g', valor: 2500 });
    expect(cantidadDe('Huevo Kikes Rojo AA X30 Unds')).toEqual({ unidad: 'und', valor: 30 });
  });
  it('no toma un paquete de varios por una unidad', () => {
    expect(cantidadDe('Leche Colanta Uht Entera 1000 Ml X6 Unds')).toBeNull();
    expect(cantidadDe('Leche Entera Colanta Bolsa x6 Und x1000ml')).toBeNull();
  });
  it('no mezcla los tipos de huevo', () => {
    expect(cumple('Huevos AA KIKES Rojo Pet (30  und)', regla('huevos-aa'))).toBe(true);
    expect(cumple('Huevos AAA PROMOCION rojo (30  und)', regla('huevos-aa'))).toBe(false);
    expect(cumple('Huevo Tipo A Sol Naciente 30 Und', regla('huevos-a'))).toBe(true);
    expect(cumple('Huevos AAA KIKES rojo pet (15  und)', regla('huevos-aaa'))).toBe(false);
  });
  it('deja por fuera leche en polvo y deslactosada', () => {
    expect(cumple('Leche en Polvo Entera Latti 1000 Grs', regla('leche-litro'))).toBe(false);
    expect(cumple('Leche entera deslactosada 1000 ml', regla('leche-litro'))).toBe(false);
  });
  it('toma lo más barato de cada tienda y ordena', () => {
    const b = armarBasico(regla('arroz'), [
      { id: 'jumbo', nombre: 'Jumbo', articulos: [art('1', 'Arroz Diana 500 g', 2390)] },
      { id: 'd1', nombre: 'D1', articulos: [art('1', 'Arroz Diana 500 g', 2100), art('2', 'Arroz Albar 500 Grs', 1750)] },
    ]);
    expect(b.opciones.map((o) => [o.tienda, o.precio])).toEqual([['d1', 1750], ['jumbo', 2390]]);
  });
});

describe('vitrinas', () => {
  it('separa televisores de 32 de los más grandes', () => {
    expect(es32('TV TCL 32" 32S5K')).toBe(true);
    expect(es32('Televisor CAIXUN 32 pulgadas QLED')).toBe(true);
    expect(esTvGrande('TV TCL 32" 32S5K')).toBe(false);
    expect(esTvGrande('TV LG 70" NANO')).toBe(true);
    expect(es32('Soporte para TV 32"')).toBe(false);
  });
  it('no toma reacondicionados como celulares nuevos', () => {
    expect(esCelular('Celular SAMSUNG Galaxy A27')).toBe(true);
    expect(esCelular('iPhone reacondicionado 18 Pro')).toBe(false);
  });
  it('pone primero lo que está en más tiendas', () => {
    expect(candidatos([[art('1', 'a'), art('2', 'b')], [art('02', 'b')]], () => true).map((a) => a.ean)).toEqual(['2', '1']);
  });
  it('exige dos tiendas y máximo tres por marca', () => {
    const eans = ['1', '2', '3', '4', '5'];
    const mapa = (l: string[]) => new Map(l.map((e) => [e, { precio: 1, url: 'u' }]));
    const tiendas: EnTienda[] = [['a', 'A', mapa(eans)], ['b', 'B', mapa(eans.slice(1))]];
    expect(armarFichas(eans.map((e) => art(e, e)), tiendas).map((f) => f.nombre)).toEqual(['2', '3', '4']);
  });
});

describe('iPhone 18', () => {
  it('une los nombres de cada tienda en un modelo', () => {
    const pro = 'iPhone 18 Pro, 256\u00a0GB';
    expect(modeloIphone('iPhone 18 Pro, 256GB, 5G, Borgoña')).toBe(pro);
    expect(modeloIphone('Celular APPLE iPhone 18 Pro 256 GB 12 GB RAM Plata')).toBe(pro);
    expect(modeloIphone('Celular Iphone 18 Pro 5G 12GB Ram/256GB Plata')).toBe(pro);
    expect(modeloIphone('iPhone 18 Pro Max, 2 Teras')).toBe('iPhone 18 Pro Max, 2\u00a0TB');
  });
  it('descarta accesorios, reacondicionados y otros modelos', () => {
    for (const n of ['Funda iPhone 18 Pro 256GB', 'iPhone reacondicionado 18 Pro 256GB', 'IPhone Duo 256GB', 'iPhone 17 256GB']) expect(modeloIphone(n)).toBeNull();
  });
  it('deja el color más barato de cada tienda', () => {
    const o = (tienda: string, precio: number) => ({ tienda, nombreTienda: tienda, nombre: 'iPhone 18 Pro 256GB', imagen: 'i', precio, url: 'u' });
    expect(fichasIphone([o('a', 5), o('a', 4), o('b', 6)])[0].precios.map((p) => p.precio)).toEqual([4, 6]);
  });
});

it('en los básicos va primero el desayuno y no se pierde ninguno', () => {
  const ids = desayunoPrimero(REGLAS).map((r) => r.id);
  expect(ids.slice(0, 4)).toEqual(['leche-litro', 'huevos-aa', 'pan', 'cafe']);
  expect(ids.slice(-4).sort()).toEqual(['aceite', 'arroz', 'lentejas', 'spaghetti']);
  expect(ids).toHaveLength(REGLAS.length);
});
