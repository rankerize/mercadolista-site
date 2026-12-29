// Páginas de una categoría: su dirección, su título y los enlaces para moverse entre ellas.
// Sin dependencias del servidor: también corre en el navegador.

/**
 * Hasta aquí se le ofrecen a Google: 1.000 productos por categoría. Buena parte de lo que sigue sale
 * también en las subcategorías. Sin tope, Moda sola tendría más de 1.200 páginas.
 */
export const MAX_INDEXABLE = 50;

/** Número de página de la dirección; lo que no sirve cuenta como la primera. */
export function leerPagina(valor: string | null | undefined): number {
  const n = /^\d{1,4}$/.test(valor ?? '') ? Number(valor) : 1;
  return Math.max(n, 1);
}

export const rutaPagina = (ruta: string, n: number) => (n > 1 ? `${ruta}?pagina=${n}` : ruta);

const MARCA = ' · Mercado Lista';
/** «Precios de Arroz · Página 2 · Mercado Lista». Quita el número anterior si ya tenía uno. */
export function tituloPagina(titulo: string, n: number): string {
  const limpio = titulo.replace(/ · Página \d+/, '');
  if (n <= 1) return limpio;
  return limpio.endsWith(MARCA) ? `${limpio.slice(0, -MARCA.length)} · Página ${n}${MARCA}` : `${limpio} · Página ${n}`;
}

/** Primera, última y las vecinas de la actual; null donde se saltan. */
export function numeros(pagina: number, paginas: number): (number | null)[] {
  const out: (number | null)[] = [];
  let anterior = 0;
  for (let n = 1; n <= paginas; n++) {
    if (n !== 1 && n !== paginas && Math.abs(n - pagina) > 2) continue;
    if (n - anterior === 2) out.push(n - 1);
    else if (n - anterior > 2) out.push(null);
    out.push(n);
    anterior = n;
  }
  return out;
}

interface Pager {
  pagina: number;
  paginas: number;
  total: number;
  /** Ruta de la categoría. Sin ella salen botones: con filtros o sin catálogo la página no tiene dirección propia. */
  ruta?: string | null;
}

export function pagerHtml({ pagina, paginas, total, ruta }: Pager): string {
  if (paginas <= 1) return '';
  const ir = (n: number, texto: string, etiqueta: string) =>
    ruta
      ? `<a class="btn-page" href="${rutaPagina(ruta, n)}" data-pagina="${n}" aria-label="${etiqueta}"${n > MAX_INDEXABLE ? ' rel="nofollow"' : ''}>${texto}</a>`
      : `<button type="button" class="btn-page" data-pagina="${n}" aria-label="${etiqueta}">${texto}</button>`;
  const quieto = (texto: string) => `<button type="button" class="btn-page" disabled>${texto}</button>`;
  return [
    pagina > 1 ? ir(pagina - 1, '← Anterior', 'Página anterior') : quieto('← Anterior'),
    '<span class="pager-numeros">',
    ...numeros(pagina, paginas).map((n) =>
      n === null
        ? '<span class="pager-salto" aria-hidden="true">…</span>'
        : n === pagina
          ? `<span class="btn-page is-actual" aria-current="page">${n}</span>`
          : ir(n, String(n), `Página ${n}`)),
    '</span>',
    pagina < paginas ? ir(pagina + 1, 'Siguiente →', 'Página siguiente') : quieto('Siguiente →'),
    `<span class="pager-info">Página ${pagina.toLocaleString('es-CO')} de ${paginas.toLocaleString('es-CO')} · ${total.toLocaleString('es-CO')} productos</span>`,
  ].join('');
}
