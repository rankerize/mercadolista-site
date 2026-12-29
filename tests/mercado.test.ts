import { describe, expect, it } from 'vitest';
import { esDeMercado, tiendasPara } from '../src/lib/mercado';

describe('búsquedas de mercado', () => {
  it.each(['pan', 'Pan Bimbo', 'leche entera', 'aceite oliva extravirgen', 'arroz', 'huevos', 'detergente', 'papel higienico', 'pañales', 'cerveza'])(
    '«%s» solo consulta supermercados',
    (q) => {
      expect(esDeMercado(q)).toBe(true);
      expect(['exito', 'd1', 'easy', 'ktronix', 'falabella'].filter(tiendasPara(q))).toEqual(['exito', 'd1']);
    },
  );

  it.each(['televisor', 'nevera', 'celular samsung', 'taladro', 'tornillos', 'olla', 'colchon'])(
    '«%s» consulta todas las tiendas',
    (q) => expect(esDeMercado(q)).toBe(false),
  );
});
