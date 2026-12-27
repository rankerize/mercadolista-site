// Totales de la canasta del home. Lo usan el servidor (primera vista) y el navegador (al tocar productos).
export interface ItemCanasta {
  ean: string;
  /** Precio por tienda. */
  p: Record<string, number>;
}

export function totales(items: ItemCanasta[], tiendas: { id: string; nombre: string }[]) {
  const filas = tiendas
    .map((t) => ({ ...t, total: items.reduce((s, i) => s + i.p[t.id], 0) }))
    .sort((a, b) => a.total - b.total);
  const mezcla = items.reduce((s, i) => s + Math.min(...tiendas.map((t) => i.p[t.id])), 0);
  return { filas, mezcla, primera: filas[0], ultima: filas.at(-1)! };
}
