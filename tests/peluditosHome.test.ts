import { describe, expect, it } from 'vitest';
import { comparado, elegirPeluditos, peluditosHome } from '../src/lib/peluditosHome';

const producto = (nombre: string, tiendas: string[], precios: number[]) => ({
  nombre, imagen: 'https://x/y.jpg', ean: null, tienda_id: 'jumbo', tienda: tiendas[0], url: 'https://x/p',
  precio: precios[0], todas_tiendas: tiendas, todos_precios: precios,
});

describe('Para mis Peluditos', () => {
  it('compara contra la tienda más cara', () => {
    expect(comparado(producto('Arena gato', ['Jumbo', 'Olímpica', 'Éxito'], [8000, 9000, 10000])))
      .toMatchObject({ precio: 8000, otraTienda: 'Éxito', otroPrecio: 10000 });
  });

  it('descarta lo que no sirve para comparar', () => {
    expect(comparado(producto('Solo una', ['Jumbo'], [8000]))).toBeNull();
    expect(comparado(producto('Mismo grupo', ['Éxito', 'Carulla'], [8000, 10000]))).toBeNull();
    expect(comparado(producto('Casi igual', ['Jumbo', 'Éxito'], [9900, 10000]))).toBeNull();
    expect(comparado(producto('Error de precio', ['Jumbo', 'Éxito'], [1000, 10000]))).toBeNull();
  });

  it('turna perros, gatos y lo demás', () => {
    const nombres = elegirPeluditos([
      producto('Comida perro A', ['Jumbo', 'Éxito'], [5000, 10000]),
      producto('Comida perro B', ['Jumbo', 'Éxito'], [6000, 10000]),
      producto('Arena gato', ['Jumbo', 'Éxito'], [8000, 10000]),
      producto('Alimento aves', ['Jumbo', 'Éxito'], [9000, 10000]),
    ]).map((p) => p.nombre);
    expect(nombres).toEqual(['Comida perro A', 'Arena gato', 'Alimento aves', 'Comida perro B']);
  });

  it('con el catálogo apagado no muestra nada', async () => {
    delete process.env.CATALOGO;
    delete process.env.CATALOGO_URL;
    expect(await peluditosHome()).toEqual([]);
  });
});
