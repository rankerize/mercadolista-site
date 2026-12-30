// Orden de los resultados de una búsqueda. Sin dependencias: también corre en el navegador.
// El grupo de cada oferta se decide en el servidor (`orden.ts`): 0 es lo que se pidió.

interface ConGrupo {
  grupo?: number;
}

/** Primero lo que se pidió; dentro de cada grupo, lo más barato. */
export function porLoPedido(a: ConGrupo & { price?: number }, b: ConGrupo & { price?: number }): number {
  return (a.grupo ?? 0) - (b.grupo ?? 0) || (a.price || 0) - (b.price || 0);
}

/** Las ofertas del producto pedido: solo entre ellas se puede decir cuál es la más barata. */
export function soloLoPedido<T extends ConGrupo>(offers: T[]): T[] {
  const primero = Math.min(...offers.map((offer) => offer.grupo ?? 0));
  return offers.filter((offer) => (offer.grupo ?? 0) === primero);
}
