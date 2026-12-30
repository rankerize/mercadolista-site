import { describe, expect, it } from 'vitest';
import { alternatesFor, cumpleTitulo } from '../src/lib/categorySynonyms';
import { getAllCollections } from '../src/lib/collectionTaxonomy';
import { buildReport } from '../src/lib/ranking';
import type { StoreOutcome } from '../src/lib/types';

// Consulta de la categoría, un producto que debe salir y uno que las tiendas devuelven y sobra.
const CASOS: [string, string, string][] = [
  ['desinfección ambientes', 'Desinfectante LYSOL en aerosol pureza algodón', 'Ambientador en aerosol lavanda'],
  ['barreagua y limpiavidrios', 'Limpiavidrios Mr Músculo 500 ml', 'Limpiador de pisos lavanda'],
  ['menaje navideño navidad', 'Set Mug y Bowl Pinguis en Peltre Navidad', 'Árbol de Navidad 180 cm'],
  ['equipamiento industrial', 'Máquina De Coser Industrial Juki', 'Alcohol Industrial 750 cc'],
  ['destapes y drenajes', 'Destapa Cañerías Diablo Rojo 250 g', 'Ojo De Diablo Aro Azul Rojo'],
  ['fosas y estanques', 'Tanque Almacenamiento Agua Potable 2000 Litros', 'Lanzador Agua Ox Tanque 1180 ml'],
  ['pastelones, adoquines y mulch', 'Adoquín Peatonal Gris 6x10x20cm', 'Adoquin de cadera Llano Alto x 600g'],
  ['macetero de concreto', 'Matera En Cemento Cónica Lisa 42 Cm', 'Matera Plástica Cuadrada Gris Concreto'],
  ['maquinaría de jardín', 'Guadaña a Gasolina 52cc', 'Cadena para Motosierra de 30 cm'],
  ['otras maquinarias de jardín', 'Fumigadora de Espalda 20 Litros', 'Broca para Taladro de Tierra Ahoyador'],
  ['kits de testeo y termómetros', 'Kit Medición Cloro Libre Y Ph 40 Tabletas', 'Termómetro digital de cocina'],
  ['informática y tecnología', 'Ciberseguridad para todos', 'Audífonos Inalámbricos Inteligencia Artificial'],
  ['identificador de maletas', 'Etiqueta para equipaje capybara', 'Coche paseador tipo maleta para bebé marca Priori'],
  ['rodados para niños', 'Triciclo Paseador para Niños', 'Triciclo Para Adulto Sforzo'],
  ['diluyentes, solventes y limpiadores', 'THINNER SAPOLIN SR', 'Bomba Extractora de Solventes Thinner con Manija'],
  ['accesorios wearables', 'Correa Xtreme De Malla Para Apple Watch', 'Reloj Smartwatch Incluye 7 Correas'],
];

function tienda(nombres: string[]): StoreOutcome[] {
  return [{
    store_id: 'exito', store_name: 'Éxito', kind: 'supermercado', error: null,
    offers: nombres.map((name, i) => ({
      store_id: 'exito', store_name: 'Éxito', name, brand: null, price: 1000 + i, list_price: null, savings: null,
      url: `https://www.exito.com/p${i}/p`, image: null, ean: null, categories: [], payment_label: null, payment_price: null,
    })),
  }] as unknown as StoreOutcome[];
}

describe('categorías que agrupan términos', () => {
  const consultas = new Set(getAllCollections().map((c) => c.query));

  it.each(CASOS)('«%s» acepta «%s» y descarta «%s»', (consulta, bueno, malo) => {
    // Si el árbol cambia el texto de la categoría, su grupo dejaría de aplicarse sin avisar.
    expect(consultas.has(consulta)).toBe(true);
    const nombres = buildReport(consulta, tienda([malo, bueno]), 'category').offers.map((o: { name: string }) => o.name);
    expect(nombres).toEqual([bueno]);
  });

  it('no pide demasiadas consultas por visita', () => {
    for (const [consulta] of CASOS) {
      expect(alternatesFor(consulta).length).toBeGreaterThan(0);
      expect(alternatesFor(consulta).length).toBeLessThanOrEqual(6);
    }
  });

  it('no cambia las categorías sin grupo', () => {
    expect(cumpleTitulo('leche entera', 'Cualquier cosa')).toBe(true);
    expect(cumpleTitulo('cámaras profesionales', 'Cámara réflex')).toBe(true);
  });
});
