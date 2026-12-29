import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
// @ts-expect-error módulo de scripts sin tipos
import { colados, crearRepartidor, esServicio, leerCsv } from '../scripts/catalogo/reparto.mjs';
import taxco from '../src/data/taxco-tree.json';

const { ubicar, porSlug } = crearRepartidor((taxco as any).nodes);
const hoja = (titulo: string, seccion: string, categoria = '', ruta = '') => {
  const lugar = ubicar(titulo, seccion, categoria, ruta);
  return lugar?.nivel === 'hoja' ? lugar.nodo.slugPath.split('/').at(-1) : lugar?.nivel ?? null;
};

describe('Reparto por título', () => {
  it('baja a la hoja cuando el título la nombra', () => {
    expect(hoja('Arroz Diana x500g', 'alimentos-y-bebidas/despensa')).toBe('arroz');
    expect(hoja('Champú para perro 250ml', 'mascotas/perros')).toBe('shampoo-para-perros');
    expect(hoja('Forro Samsung A15 silicona', 'tecnologia/telefonia')).toBe('forros-y-carcasas-para-celulares');
    expect(hoja('Celular Motorola Edge 70 256GB', 'tecnologia/telefonia/celulares-y-telefonos')).toBe('smartphones');
  });

  it('se queda en la sección si no hay una hoja clara', () => {
    expect(hoja('Café Águila Roja x125g', 'alimentos-y-bebidas/desayunos/cafe')).toBe('seccion');
    expect(hoja('Lenteja Diana x500g', 'alimentos-y-bebidas/despensa', 'Arroz Y Granos')).toBe('seccion');
    expect(hoja('Crema Dental Colgate 100ml', 'belleza-higiene-y-salud/cuidado-personal', 'Cuidado Oral')).toBe('seccion');
    expect(hoja('Escritorio Toronto Color Duna', 'muebles-y-organizacion/muebles/oficina-y-escritorio/escritorios')).toBe('seccion');
    expect(hoja('Bicicleta GW Lynx Aluminio Rin 27.5', 'deportes-y-aire-libre/ciclismo/bicicletas')).toBe('seccion');
    expect(ubicar('Esmalte Efecto Gel Vogue 14ml', 'belleza-higiene-y-salud').nodo.slugPath).not.toContain('snacks');
    expect(hoja('Panel LED Redondo 18W', 'decohogar/iluminacion')).toBe('seccion');
  });

  it('usa el público que dice la categoría de la tienda', () => {
    expect(hoja('Tenis Nike Revolution', 'calzado-y-tenis')).toBe('seccion');
    expect(hoja('Sandalia plana ARKITECT', 'calzado-y-tenis/zapatos', '', 'Moda > Zapatos para mujer > Sandalias de mujer')).toBe('sandalias');
    expect(ubicar('Tenis Nike LeBron Hombre', 'calzado-y-tenis').nodo.slugPath).toBe('calzado-y-tenis/tenis/tenis-hombre');
    expect(hoja('Collar Ondas XS', 'mascotas', '', 'Mascotas > Perros > Accesorios')).toBe('collares-para-perros');
  });

  it('separa perros de gatos y no confunde salsas con pastas', () => {
    expect(ubicar('Alimento Para Perro PURINA DOG CHOW Cachorro', 'mascotas').nodo.slugPath).toMatch(/^mascotas\/perros/);
    expect(ubicar('Comida para gatos NUTRISS salmón', 'mascotas').nodo.slugPath).toMatch(/^mascotas\/gatos/);
    expect(hoja('Pasta Fruco de Tomate 200 G', 'alimentos-y-bebidas/despensa')).not.toBe('pastas');
    expect(hoja('Pasta Doria Espagueti 250 G', 'alimentos-y-bebidas/despensa')).toBe('pastas');
  });

  it('un visor o un spoiler no es un casco de moto', () => {
    const motos = 'automotriz/accesorios-para-motos';
    expect(hoja('Casco Moto KONTROL Trooper Abatible Talla L', motos, 'Cascos')).toBe('cascos-motos');
    expect(hoja('Visor Casco KONTROL M65 Iridium Azul', motos, 'Cascos')).not.toBe('cascos-motos');
  });

  it('respeta la sección que ya es hoja y descarta las que no existen', () => {
    expect(hoja('Queso mozzarella Colanta x250g', 'alimentos-y-bebidas/lacteos-y-frescos/quesos')).toBe('quesos');
    expect(ubicar('Arroz', 'no/existe')).toBeNull();
  });

  it('reconoce garantías y lee CSV con comas y comillas', () => {
    expect(esServicio('Garantía Extendida 24 Meses')).toBe(true);
    expect(esServicio('6M Ge Tv Plasma Lcd Led 1 Hasta 800.000')).toBe(true);
    expect(esServicio('Nevera Haceb 24 meses de garantía')).toBe(false);
    expect(esServicio('Estufa de empotrar GE 60 cms')).toBe(false);
    expect(leerCsv('"1","TV 55"" LG, negro",\n2,b,c\n')).toEqual([['1', 'TV 55" LG, negro', ''], ['2', 'b', 'c']]);
  });

  it('los mapeos de tiendas solo apuntan a nodos que existen', () => {
    const archivos = readdirSync('taxonomia').filter((f) => /^mapeo-.*-taxco\.csv$/.test(f));
    expect(archivos.length).toBeGreaterThan(0);
    for (const f of archivos) {
      const rotos = leerCsv(readFileSync(`taxonomia/${f}`, 'utf8')).slice(1).filter((r: string[]) => r[2] && !porSlug.has(r[2]));
      expect(rotos, f).toEqual([]);
    }
  });
});

describe('leerCsv', () => {
  it('respeta comas, saltos y comillas dentro de una celda', () => {
    expect(leerCsv('1,"Arroz, 500g","TV 32"" LG"\r\n"dos\nlíneas",,""\n')).toEqual([['1', 'Arroz, 500g', 'TV 32" LG'], ['dos\nlíneas', '', '']]);
  });

  it('lee la última fila aunque no termine en salto', () => {
    expect(leerCsv('a,b')).toEqual([['a', 'b']]);
    expect(leerCsv('a,')).toEqual([['a', '']]);
    expect(leerCsv('')).toEqual([]);
  });
});

describe('colados', () => {
  const celulares = 'tecnologia/telefonia/celulares-y-telefonos';
  const lote = (slug: string, nombre: string, precio: number) =>
    Array.from({ length: 12 }, (_, i) => ({ slug, nombre: `${nombre} ${i}`, precio }));

  it('saca lo barato que no es el aparato de la sección', () => {
    const botella = { slug: celulares, nombre: 'Botella Cubo Salsas Grande', precio: 24990 };
    const seguro = { slug: celulares, nombre: 'Seguro para celular', precio: 19900 };
    const barato = { slug: celulares, nombre: 'Celular básico Nokia 105', precio: 69900 };
    const fuera = colados([botella, seguro, barato, ...lote(`${celulares}/smartphones`, 'Celular Samsung', 900000)]);
    expect([...fuera]).toEqual([botella, seguro]);
  });

  it('no toca repuestos ni secciones donde lo barato es real', () => {
    const repuesto = { slug: `${celulares}/repuestos-de-celulares`, nombre: 'Pantalla iPhone 8', precio: 30000 };
    const bocina = { slug: 'tecnologia/audio/parlantes-bluetooth', nombre: 'Bocina Maxell', precio: 39900 };
    expect(colados([repuesto, bocina, ...lote(celulares, 'Celular', 900000), ...lote('tecnologia/audio/parlantes-bluetooth', 'Parlante JBL', 600000)]).size).toBe(0);
  });

  it('reconoce la garantía extendida de Jumbo', () => {
    expect(esServicio('6M Ge Tv Plasma Lcd Led 1 Hasta 800.000')).toBe(true);
    expect(esServicio('Televisor LG 55 pulgadas')).toBe(false);
  });
});
