// Arma la página completa: ni la compilación ni las demás pruebas notan una variable que no existe.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it, vi } from 'vitest';

const EAN = '7702406000150';
vi.mock('../src/lib/producto', async (original) => {
  const real = await original<typeof import('../src/lib/producto')>();
  const en = (tienda: string, precio: number) => ({
    tienda, nombreTienda: tienda, nombre: 'Azúcar Manuelita 2,5 kg', marca: 'Manuelita', imagenes: ['https://ejemplo.co/a.jpg'],
    datos: [['Marca', 'Manuelita']] as [string, string][], seccion: 'Azúcar', mercado: true, categoria: null, precio,
    url: `https://ejemplo.co/${tienda}`, vendedor: null,
  });
  return {
    ...real,
    buscarProducto: async (ean: string | null) =>
      ean ? { ...real.armarProducto(ean, [en('exito', 9000), en('jumbo', 10000)], [], new Date())!, similares: null } : null,
  };
});

const abrir = async (slug: string) => {
  const { default: Pagina } = await import('../src/pages/producto/[slug].astro');
  const contenedor = await AstroContainer.create();
  return contenedor.renderToResponse(Pagina, { params: { slug }, request: new Request(`https://mercadolista.com/producto/${slug}`), partial: false });
};

it('la página de producto abre con sus precios y el botón de aviso', async () => {
  const res = await abrir(`azucar-manuelita-${EAN}`);
  const html = await res.text();
  expect(res.status).toBe(200);
  expect(html).toContain('Azúcar Manuelita 2,5 kg');
  expect(html).toMatch(new RegExp(`<button[^>]*btn-seguir[^>]*data-ean="${EAN}"`));
  expect(html).toContain('google-adsense-account');
}, 30_000);

it('un producto desconocido responde 404, no 500', async () => {
  expect((await abrir('no-existe')).status).toBe(404);
}, 30_000);
