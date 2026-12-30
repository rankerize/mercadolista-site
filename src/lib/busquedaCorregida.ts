// Busca lo escrito y, si parece un error, también lo corregido; se queda con lo que de verdad encuentra algo.
import type { City } from './types';
import { corregir, suenanIgual } from './ortografia';
import { getResults, type LiveOptions, type SearchResult } from './searchCache';

export interface Correccion {
  /** Lo que se escribió. */
  escrita: string;
  /** Lo que se buscó en su lugar. */
  usada: string;
}

export type ResultadoCorregido = SearchResult & { correccion: Correccion | null };

type Oferta = { store_id: string };

/** Tres ofertas en dos tiendas: lo escrito existe y no se toca, aunque el diccionario no lo conozca. */
function encontro(result: SearchResult): boolean {
  const ofertas: Oferta[] = result.report.offers;
  return !result.report.relaxed && ofertas.length >= 3 && new Set(ofertas.map((o) => o.store_id)).size >= 2;
}

/** Si es la misma palabra escrita de otra forma, gana la que encuentra muchas más. */
const MUCHAS_MAS = 5;
/** Con lo corregido ya en la mano, lo que se espera a la búsqueda original. */
const ESPERA_MS = 1200;

export async function buscarCorregido(
  query: string,
  city: City,
  options: LiveOptions & { /** «Buscar tal cual»: no se corrige. */ literal?: boolean } = {},
): Promise<ResultadoCorregido> {
  const { literal, ...resto } = options;
  const usada = literal || resto.mode === 'category' ? null : corregir(query);
  if (!usada) return { ...(await getResults(query, city, resto)), correccion: null };

  // A la vez: esperar a que falle la primera duplicaría la demora.
  const pendiente = getResults(query, city, resto);
  const [tal, corregida] = [pendiente.catch(() => null), getResults(usada, city, resto).catch(() => null)];
  const mejor = await corregida;
  if (mejor && encontro(mejor)) {
    const original = await Promise.race([tal, new Promise<null>((listo) => { setTimeout(listo, ESPERA_MS, null); })]);
    const igual = suenanIgual(query, usada) && original !== null
      && mejor.report.offers.length >= original.report.offers.length * MUCHAS_MAS;
    if (!original || !encontro(original) || igual) return { ...mejor, correccion: { escrita: query, usada } };
    return { ...original, correccion: null };
  }
  return { ...(await pendiente), correccion: null };
}
