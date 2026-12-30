// Totales de la canasta del home. Lo usan el servidor (primera vista) y el navegador (al tocar productos).
export interface ItemCanasta {
  ean: string;
  /** Precio por tienda. */
  p: Record<string, number>;
}

/** Qué se ahorra comprando cada producto donde está más barato. */
export function textoAhorro(t: ReturnType<typeof totales>, pesos: (n: number) => string) {
  const contraUltima = pesos(t.ultima.total - t.mezcla);
  if (t.ultima.total === t.mezcla) return 'Este mercado cuesta lo mismo en las cuatro tiendas.';
  if (t.primera.total === t.mezcla) return `Hoy todo está más barato en ${t.primera.nombre}: ${contraUltima} menos que en ${t.ultima.nombre}.`;
  return `${pesos(t.primera.total - t.mezcla)} menos que todo en ${t.primera.nombre} y ${contraUltima} menos que todo en ${t.ultima.nombre}.`;
}

export function totales(items: ItemCanasta[], tiendas: { id: string; nombre: string }[]) {
  const filas = tiendas
    .map((t) => ({ ...t, total: items.reduce((s, i) => s + i.p[t.id], 0) }))
    .sort((a, b) => a.total - b.total);
  const mezcla = items.reduce((s, i) => s + Math.min(...tiendas.map((t) => i.p[t.id])), 0);
  return { filas, mezcla, primera: filas[0], ultima: filas.at(-1)! };
}
