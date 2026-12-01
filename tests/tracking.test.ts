import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  session: { user: { id: 'u1' } } as unknown,
  insert: vi.fn(async () => ({ error: null as null | { code?: string; message?: string } })),
  from: vi.fn(),
}));

vi.mock('../src/lib/supabaseAuth', () => ({
  getSupabaseClient: async () => ({
    auth: { getSession: async () => ({ data: { session: db.session } }) },
    from: (table: string) => { db.from(table); return { insert: db.insert }; },
  }),
}));

import { followOffer, latestPrice, toTrackedRow } from '../src/lib/tracking';

const offer = { store_id: 'd1', store_name: 'D1', name: ' Leche ', brand: '', ean: null,
  url: 'https://tienda.prueba.test/leche', image: 'javascript:alert(1)', price: 4000 };

beforeEach(() => {
  vi.clearAllMocks();
  db.session = { user: { id: 'u1' } };
  db.insert.mockResolvedValue({ error: null });
});

describe('toTrackedRow', () => {
  it('limpia los datos y descarta imágenes que no son web', () => {
    expect(toTrackedRow(offer, 'medellin')).toEqual({
      store_id: 'd1', store_name: 'D1', product_name: 'Leche', brand: null, ean: null,
      url: offer.url, image: null, city: 'medellin', initial_price: 4000,
    });
  });
  it('nunca manda user_id: lo pone la base', () => {
    expect(toTrackedRow({ ...offer, user_id: 'otro' } as never, 'bogota')).not.toHaveProperty('user_id');
  });
  it.each([{ url: 'javascript:alert(1)' }, { url: '' }, { price: 0 }, { price: Number.NaN }, { name: '   ' }, { store_id: '' }])(
    'rechaza %o', (bad) => {
      expect(() => toTrackedRow({ ...offer, ...bad }, 'bogota')).toThrow(/datos necesarios/);
    });
});

describe('followOffer', () => {
  it('guarda en tracked_products', async () => {
    expect(await followOffer(offer, 'bogota')).toBe('followed');
    expect(db.from).toHaveBeenCalledWith('tracked_products');
    expect(db.insert).toHaveBeenCalledOnce();
  });
  it('sin sesión no intenta guardar', async () => {
    db.session = null;
    expect(await followOffer(offer, 'bogota')).toBe('login-required');
    expect(db.insert).not.toHaveBeenCalled();
  });
  it('reconoce un producto que ya se sigue', async () => {
    db.insert.mockResolvedValue({ error: { code: '23505' } });
    expect(await followOffer(offer, 'bogota')).toBe('already');
  });
  it('explica que faltan las tablas', async () => {
    db.insert.mockResolvedValue({ error: { code: 'PGRST205' } });
    await expect(followOffer(offer, 'bogota')).rejects.toThrow(/tablas de seguimiento/);
  });
});

describe('latestPrice', () => {
  it('toma el más reciente, venga en el orden que venga', () => {
    expect(latestPrice({ initial_price: 10, price_history: [
      { price: 8, list_price: null, checked_at: '2026-12-02T00:00:00Z' },
      { price: 10, list_price: null, checked_at: '2026-12-01T00:00:00Z' },
    ] })).toBe(8);
  });
});
