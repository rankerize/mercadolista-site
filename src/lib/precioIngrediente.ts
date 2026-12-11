// Busca los empaques de un ingrediente en las tiendas y los deja como candidatos.
// Un empaque sirve si su tamaño es de la misma magnitud que el ingrediente (gramos,
// mililitros o unidades). El cálculo de cuántos empaques se necesitan se hace al
// consultar el presupuesto, en recetasPresupuesto.ts.
import type { City } from './types';
import { searchStores } from './providers';
import { measureOffer } from './units';
import { dedupe } from './ranking';
import { relevance, requiredMatchRatio } from './normalize';
import { FORMAT_BASIS } from './shopping';

export interface EmpaqueCandidato {
  tienda: string;
  nombre: string;
  precio: number;
  cantidad: number;
  unidad: string;
  url: string;
}

export type FormatoIngrediente = 'gramos' | 'mililitros' | 'unidades';

const MAX_CANDIDATOS = 25;

export async function buscarEmpaques(
  busqueda: string,
  formato: FormatoIngrediente,
  city: City
): Promise<EmpaqueCandidato[]> {
  const outcomes = await searchStores(busqueda, city);
  const basis = FORMAT_BASIS[formato];
  const threshold = requiredMatchRatio(busqueda);
  const offers = dedupe(outcomes.flatMap((outcome) => outcome.offers));

  const candidatos: EmpaqueCandidato[] = [];
  for (const offer of offers) {
    if (relevance(busqueda, offer.name, offer.brand) + 1e-9 < threshold) continue;
    const medida = measureOffer(offer);
    if (!medida || medida.basis !== basis || !(medida.quantity > 0)) continue;

    candidatos.push({
      tienda: offer.store_name,
      nombre: offer.name,
      precio: medida.compared_price,
      cantidad: medida.quantity,
      unidad: basis,
      url: offer.url,
    });
  }

  candidatos.sort((a, b) => a.precio - b.precio);
  return candidatos.slice(0, MAX_CANDIDATOS);
}
