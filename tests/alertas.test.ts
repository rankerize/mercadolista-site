import { describe, it, expect } from 'vitest';
import {
  validarSuscripcion,
  idSuscriptor,
  hashToken,
  tokensIguales,
  armarCorreoOfertas,
} from '../src/lib/alertas';
import { seleccionarOfertas } from '../src/lib/alertasOfertas';
import { MAX_CATEGORIAS } from '../src/lib/alertasLimites';

const base = {
  email: 'Persona@Example.com ',
  categorias: ['lacteos/leche'],
  precioMax: '5000',
  consentimiento: true,
};

describe('validarSuscripcion', () => {
  it('normaliza correo y convierte precio máximo', () => {
    const r = validarSuscripcion(base);
    expect(r).toEqual({
      ok: true,
      valor: { email: 'persona@example.com', categorias: ['lacteos/leche'], precioMax: 5000 },
    });
  });

  it('acepta precio máximo vacío como null', () => {
    const r = validarSuscripcion({ ...base, precioMax: '' });
    expect(r.ok && r.valor.precioMax).toBe(null);
  });

  it('rechaza sin consentimiento', () => {
    const r = validarSuscripcion({ ...base, consentimiento: false });
    expect(r.ok).toBe(false);
  });

  it('rechaza correos inválidos', () => {
    expect(validarSuscripcion({ ...base, email: 'no-es-correo' }).ok).toBe(false);
    expect(validarSuscripcion({ ...base, email: '' }).ok).toBe(false);
  });

  it('rechaza categorías inexistentes o demasiadas', () => {
    expect(validarSuscripcion({ ...base, categorias: ['no/existe'] }).ok).toBe(false);
    expect(validarSuscripcion({ ...base, categorias: [] }).ok).toBe(false);
    const muchas = Array.from({ length: MAX_CATEGORIAS + 1 }, (_, i) => `cat-${i}`);
    expect(validarSuscripcion({ ...base, categorias: muchas }).ok).toBe(false);
  });

  it('rechaza precios no positivos o absurdos', () => {
    expect(validarSuscripcion({ ...base, precioMax: '0' }).ok).toBe(false);
    expect(validarSuscripcion({ ...base, precioMax: '-5' }).ok).toBe(false);
    expect(validarSuscripcion({ ...base, precioMax: 'abc' }).ok).toBe(false);
    expect(validarSuscripcion({ ...base, precioMax: '99999999999' }).ok).toBe(false);
  });
});

describe('idSuscriptor y tokens', () => {
  it('el id es estable sin importar mayúsculas y no contiene el correo', () => {
    expect(idSuscriptor('A@b.co')).toBe(idSuscriptor('a@b.co'));
    expect(idSuscriptor('a@b.co')).not.toContain('a@b.co');
    expect(idSuscriptor('a@b.co')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('hashToken es determinista y tokensIguales compara bien', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
    expect(tokensIguales('secreto', 'secreto')).toBe(true);
    expect(tokensIguales('secreto', 'secret0')).toBe(false);
    expect(tokensIguales('corto', 'mucho-mas-largo')).toBe(false);
  });
});

describe('seleccionarOfertas', () => {
  const o = (name: string, price: number, store_name = 'D1') => ({ store_name, name, price, url: 'https://x.test' });
  const nombres = (categoria: string, ofertas: ReturnType<typeof o>[], max: number | null = null) =>
    seleccionarOfertas(categoria, ofertas, max).map((r) => r.name);

  it('ordena por precio por litro, no por el empaque más barato', () => {
    const r = seleccionarOfertas('lacteos/leche', [o('Leche Entera 200 ml', 1500), o('Leche Entera 900 ml', 3150)], null);
    expect(r.map((x) => x.name)).toEqual(['Leche Entera 900 ml', 'Leche Entera 200 ml']);
    expect(r[0].unitario).toEqual({ precio: 3500, por: 'el litro' });
  });

  it('compara huevos por unidad y tecnología por precio', () => {
    const huevos = seleccionarOfertas('lacteos/huevos', [o('Huevos x 12 und', 9000), o('Huevos x 30 und', 15000)], null);
    expect(huevos[0].unitario).toEqual({ precio: 500, por: 'la unidad' });
    const celulares = seleccionarOfertas('tecnologia/celulares', [o('Celular B 4G', 400000), o('Celular A 5G', 300000)], null);
    expect(celulares.map((x) => x.name)).toEqual(['Celular A 5G', 'Celular B 4G']);
    expect(celulares[0].unitario).toBeUndefined();
  });

  it('no publica precio por kilo si no se sabe a qué corresponde el peso', () => {
    const r = nombres('despensa/arroz', [o('Arroz Roa 10 x2.5kg', 8632), o('Arroz Diana 1 kg', 4000)]);
    expect(r).toEqual(['Arroz Diana 1 kg']);
  });

  it('descarta productos que solo mencionan la categoría', () => {
    const r = nombres('carnes/pollo', [
      o('Crema de Pollo Rico 42 G', 1600),
      o('Nuggets de Pollo 300 g', 7850),
      o('Alimento para gatos pollo 500 g', 6000),
      o('Pechuga de Pollo x900g', 22980),
    ]);
    expect(r).toEqual(['Pechuga de Pollo x900g']);
  });

  it('el precio máximo es el del empaque y descarta precios no válidos', () => {
    const r = nombres('despensa/arroz', [o('Arroz A 5 kg', 15000), o('Arroz B 1 kg', 4000), o('Arroz C 1 kg', 0)], 5000);
    expect(r).toEqual(['Arroz B 1 kg']);
  });

  it('no repite el mismo producto de dos tiendas y muestra máximo cinco', () => {
    const r = seleccionarOfertas('despensa/arroz', [
      o('Arroz A 1 kg', 3000, 'Éxito'), o('Arroz A 1 kg', 3100, 'Carulla'),
      ...['B', 'C', 'D', 'E', 'F', 'G'].map((l, i) => o(`Arroz ${l} 1 kg`, 4000 + i)),
    ], null);
    expect(r).toHaveLength(5);
    expect(r.filter((x) => x.name === 'Arroz A 1 kg')).toHaveLength(1);
  });

  it('si ninguna tienda publica el contenido, ordena por precio', () => {
    expect(nombres('lacteos/leche', [o('Leche A', 4000), o('Leche B', 3000)])).toEqual(['Leche B', 'Leche A']);
  });
});

describe('armarCorreoOfertas', () => {
  it('escapa HTML del nombre del producto y omite categorías vacías', () => {
    const correo = armarCorreoOfertas(
      [
        { titulo: 'Leche', ofertas: [{ store_name: 'D1', name: '<img src=x onerror=alert(1)>', price: 3000, url: 'https://x.test', unitario: { precio: 3500, por: 'el litro' } }] },
        { titulo: 'Vacía', ofertas: [] },
      ],
      'https://mercadolista.com/api/alertas/baja?token=t',
      'https://mercadolista.com'
    );
    expect(correo.html).not.toContain('<img src=x');
    expect(correo.html).toContain('&lt;img');
    expect(correo.html).not.toContain('Vacía');
    expect(correo.html).toMatch(/3\.500 el litro/);
    expect(correo.html).toContain('darse de baja');
    expect(correo.text).toContain('Para darte de baja: https://mercadolista.com/api/alertas/baja?token=t');
  });
});
