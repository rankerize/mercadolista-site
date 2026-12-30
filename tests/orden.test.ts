import { describe, expect, it } from 'vitest';
import { porLoPedido, soloLoPedido } from '../src/lib/grupo';
import { grupos } from '../src/lib/orden';
import { pertinente } from '../src/lib/pertinencia';
import { buildReport } from '../src/lib/ranking';
import { MAX_SHOWN, reportFromOffers } from '../src/lib/searchSnapshot';
import { verdictCard } from '../src/lib/verdictCard';
import type { Offer } from '../src/lib/types';

type Fila = [nombre: string, precio: number, marca?: string];

const oferta = ([name, price, brand]: Fila, i: number, store = 'exito'): Offer => ({
  store_id: store, store_name: store, name, price, brand: brand ?? null, url: `https://${store}.com/${i}`,
  list_price: null, savings: null, image: null, ean: null, categories: [],
}) as unknown as Offer;

/** Los títulos en el orden en que los vería la persona. */
function enOrden(query: string, filas: Fila[]): string[] {
  const lugares = grupos(query, filas.map((fila, i) => oferta(fila, i)));
  return filas.map(([name, price], i) => ({ name, price, grupo: lugares[i] })).sort(porLoPedido).map((o) => o.name);
}

describe('lo que se pidió va primero', () => {
  it('nevera: las neveras antes que la jarra, el bombillo y la de icopor', () => {
    const orden = enOrden('nevera', [
      ['Jarra Puerta Nevera Vaquita VANYPLAS 23408', 8300, 'VANYPLAS'],
      ['Bombillo Led Nevera E14 Luz Blanca', 10500],
      ['Nevera portátil blanco 10L Thermopor', 21000],
      ['Nevera MABE No Frost 250 Litros', 1500000, 'MABE'],
      ['Samsung Nevera Side by Side 600 L', 4500000, 'Samsung'],
      ['Refrigerador HACEB 220 Litros', 1200000, 'HACEB'],
    ]);
    expect(orden.slice(0, 3)).toEqual([
      'Refrigerador HACEB 220 Litros', 'Nevera MABE No Frost 250 Litros', 'Samsung Nevera Side by Side 600 L',
    ]);
  });

  it('iphone 15: los celulares antes que vidrios y fundas, y el 15 antes que el 14', () => {
    const orden = enOrden('iphone 15', [
      ['Vidrio Protector Premium Og Compatible Iphone 15', 9900],
      ['Case Transparente Rigido Para Iphone 15', 19900],
      ['Forro Acrílico Space Iphone 15 Pro', 25000],
      ['Celular iPhone 14 128GB +15 meses de garantía', 2000000, 'APPLE'],
      ['iPhone 15 128GB Negro', 2959900, 'APPLE'],
      ['Celular Apple iPhone 15 Pro', 3900000, 'APPLE'],
    ]);
    expect(orden.slice(0, 3)).toEqual([
      'iPhone 15 128GB Negro', 'Celular Apple iPhone 15 Pro', 'Celular iPhone 14 128GB +15 meses de garantía',
    ]);
  });

  it('aceite de girasol: el atún en aceite va al final', () => {
    const orden = enOrden('aceite de girasol', [
      ['Atún Mercacentro en Aceite Girasol x 160 g', 4500],
      ['Lomitos de atún ZENU en aceite de girasol', 6400, 'ZENU'],
      ['Aceite de Girasol Nonapepa x 760 ml', 6487],
      ['Aceite Girasol Premier 1000 ml', 12000, 'PREMIER'],
      ['ACEITE GIRASOL OLEOCALI 900ML', 9000],
    ]);
    expect(orden.slice(3)).toEqual(['Atún Mercacentro en Aceite Girasol x 160 g', 'Lomitos de atún ZENU en aceite de girasol']);
  });

  it('pañales etapa 3: primero la 3, incluida la 3/4', () => {
    const orden = enOrden('pañales etapa 3', [
      ['Pañal Suppra Care Baby Etapa 2 M X16 Unds', 11550],
      ['Pañal Suppra Care Baby Etapa 3 G X16 Unds', 11890],
      ['PAÑAL WINNY SEC ETAPA 1/P', 14900],
      ['Pañales Huggies Etapa 3/4 x 30', 40000, 'HUGGIES'],
    ]);
    expect(orden.slice(0, 2)).toEqual(['Pañal Suppra Care Baby Etapa 3 G X16 Unds', 'Pañales Huggies Etapa 3/4 x 30']);
  });

  it('la marca puede ir antes del producto, y los cortes siguen siendo el producto', () => {
    expect(grupos('detergente ariel', [
      ['Ariel Doble Poder Detergente En Polvo 450 g', 6400, 'ARIEL'],
      ['Detergente Ariel Azul 450 gr', 6490, 'ARIEL'],
      ['Detergente Líquido Ariel 1.2 L', 20000, 'ARIEL'],
    ].map((f, i) => oferta(f as Fila, i)))).toEqual([0, 0, 0]);
    expect(grupos('atun', [
      ['Lomitos de atún FRESCAMPO en agua', 5000, 'FRESCAMPO'],
      ['Atún Van Camps en aceite', 6000],
      ['Filete de Atún Pietran 420 G', 30000, 'PIETRAN'],
    ].map((f, i) => oferta(f as Fila, i)))).toEqual([0, 0, 0]);
  });

  it('una marca sola no separa por el nombre: «Gaseosa Coca-Cola» y «Coca Cola» valen igual', () => {
    expect(grupos('coca cola', [
      ['Gaseosa Coca-Cola Original 400 ml', 2500, 'COCA-COLA'],
      ['Coca Cola Zero 300 ml', 2000, 'Coca Cola'],
      ['Gaseosa COCA COLA sin azúcar', 1500, 'COCA COLA'],
    ].map((f, i) => oferta(f as Fila, i)))).toEqual([0, 0, 0]);
  });

  it('el iPhone 16e no es el 16, y quien busca el 16e lo encuentra primero', () => {
    const filas: Fila[] = [['iPhone 16e 128GB', 2899010, 'APPLE'], ['iPhone 16 128GB', 2985899, 'APPLE'], ['iPhone 16 Pro', 4000000, 'APPLE']];
    expect(enOrden('iphone 16', filas)[0]).toBe('iPhone 16 128GB');
    expect(enOrden('iphone 16e', filas)[0]).toBe('iPhone 16e 128GB');
  });

  it('si se busca el accesorio, el accesorio es lo pedido', () => {
    expect(enOrden('funda iphone 15', [
      ['iPhone 15 128GB', 2900000, 'APPLE'],
      ['Funda para iPhone 15 Azul', 30000],
      ['Funda Silicona iPhone 15', 25000],
      ['Funda Magsafe iPhone 15', 90000],
    ])[0]).toBe('Funda Silicona iPhone 15');
    expect(grupos('nevera portatil', [oferta(['Nevera portátil 10L Thermopor', 21000], 0)])).toEqual([0]);
    expect(grupos('shampoo para perros', [oferta(['Shampoo Para Perros Canamor', 21000], 0)])).toEqual([0]);
  });

  it('en mercado una unidad barata no se manda atrás', () => {
    const cervezas: Fila[] = Array.from({ length: 12 }, (_, i) => [`Cerveza Poker paca x24 ${i}`, 60000]);
    expect(enOrden('cerveza', [...cervezas, ['Cerveza Poker lata 330 ml', 2500]])[0]).toBe('Cerveza Poker lata 330 ml');
  });
});

describe('televisor por pulgadas', () => {
  it('«32S55» es de 32, no de 55', () => {
    const tv = (name: string) => pertinente('televisor 55 pulgadas', { name, brand: null });
    expect(tv('Televisor iFFALCON 32 Pulgadas HD Smart TV LED 32S55')).toBe(false);
    expect(tv('Televisor HYUNDAI 55 pulgadas QLED')).toBe(true);
    expect(tv('Televisor LG 55" 4K')).toBe(true);
    expect(tv('Televisor Samsung UN55DU7000')).toBe(true);
  });
});

describe('el resultado', () => {
  const tiendas = ['exito', 'jumbo'].map((id) => ({ id, name: id, kind: 'vtex', count: 0, error: null }));
  const fundas = Array.from({ length: 200 }, (_, i) => oferta([`Funda para iPhone 15 modelo ${i}`, 10000 + i], i));
  const celulares = Array.from({ length: 5 }, (_, i) => oferta(['iPhone 15 128GB', 2900000 + i, 'APPLE'], 500 + i, 'jumbo'));

  it('los accesorios no le quitan el cupo al producto', () => {
    const report = reportFromOffers('iphone 15', [...fundas, ...celulares], tiendas);
    expect(report.offers).toHaveLength(MAX_SHOWN);
    expect(report.offers.slice(0, 5).every((o: any) => o.name === 'iPhone 15 128GB' && o.grupo === 0)).toBe(true);
    expect(report.verdict.name).toBe('iPhone 15 128GB');
  });

  it('el recuadro no ofrece una funda como «algo más barato»', () => {
    const report = reportFromOffers('iphone 15', [...fundas, ...celulares], tiendas);
    expect(verdictCard(report.verdict, report.offers)).toMatchObject({ tag: 'MENOR PRECIO HOY', cheaper: null });
  });

  it('con precio de tarjeta tampoco compara contra una funda', () => {
    const conTarjeta = celulares.map((o) => ({ ...o, payment_label: 'Tarjeta Cencosud', payment_price: 2800000 }));
    const report = reportFromOffers('iphone 15', [...fundas, ...conTarjeta], tiendas);
    expect(verdictCard(report.verdict, report.offers)).toMatchObject({ best: { price: 2800000 }, cheaper: null });
  });

  it('las páginas de categoría no se reordenan', () => {
    const outcomes = [{ store_id: 'exito', store_name: 'exito', kind: 'vtex', error: null, offers: [
      oferta(['Nevera portátil 10L Thermopor', 21000], 1), oferta(['Nevera MABE 250 L', 1500000], 2),
    ] }] as any;
    expect(buildReport('neveras', outcomes, 'category').offers.map((o: any) => o.grupo)).toEqual([0, 0]);
  });

  it('soloLoPedido usa el mejor grupo que haya', () => {
    expect(soloLoPedido([{ grupo: 2, n: 1 }, { grupo: 1, n: 2 }])).toEqual([{ grupo: 1, n: 2 }]);
    expect(soloLoPedido([{ n: 1 }, { n: 2 }])).toHaveLength(2);
    expect(soloLoPedido([])).toEqual([]);
  });
});

describe('lavadora con kilos', () => {
  const titulos = [
    'Lavadora/Secadora SAMSUNG Carga Frontal 12 Kilos WD12FG5B34BECO Blanca',
    'Lavadora Samsung Carga Superior 13 Kilos Wa70f13e4cco Gris',
    'Lavadora Samsung Carga Superior 12 Kg Gris',
    'Lavadora Samsung Carga Superior 17 Kilos Gris',
  ];
  const ofertas = titulos.map((name) => ({ name, brand: 'Samsung', price: 1_500_000 }));

  it('deja la secadora al final y reconoce «12 Kg» como 12 kilos', () => {
    expect(grupos('lavadora samsung 12 kilos', ofertas)).toEqual([2, 1, 0, 1]);
  });

  it('sin 12 kilos exactos destaca la capacidad más cercana', () => {
    const filas: Offer[] = ([['13', 1_400_000, 'a'], ['17', 1_600_000, 'exito'], ['17', 1_600_000, 'carulla']] as const)
      .map(([kilos, price, store], i) => ({
        ...oferta([`Lavadora Samsung Carga Superior ${kilos} Kilos`, price, 'Samsung'], i, store),
        ean: kilos === '17' ? '8806095000017' : '8806095000013',
      }));
    const informe = buildReport('lavadora samsung 12 kilos', filas.map((o) => ({
      store_id: o.store_id, store_name: o.store_name, offers: [o], ok: true,
    })) as any);
    expect(informe.verdict.name).toContain('13 Kilos');
  });

  it('si se pide lavadora secadora, sí es lo buscado', () => {
    expect(grupos('lavadora secadora samsung 12 kg', ofertas)[0]).toBe(0);
  });
});
