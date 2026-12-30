// Qué dice el recuadro lateral de las PLP. Sin dependencias del servidor: también corre en el navegador.
//
// El veredicto compara UN producto entre tiendas, así que en la lista puede haber otros más
// baratos. En ese caso el recuadro no puede anunciarse como «menor precio».

import { soloLoPedido } from './grupo';

export interface CardOffer {
  price: number;
  name: string;
  store_name: string;
  url?: string;
  ean?: string | null;
  store_id?: string;
  /** 0 es lo que se pidió; una funda no es «algo más barato» que el celular. */
  grupo?: number;
  payment_price?: number | null;
  payment_label?: string | null;
}

export interface CardVerdict {
  price: number;
  name: string;
  headline?: string;
  same_product?: boolean;
  store_name?: string;
  url?: string;
  card_offer?: { price: number; label: string; store_name: string; url: string } | null;
}

export interface VerdictCard {
  tag: string;
  title: string;
  /** El precio en grande: con la tarjeta si así sale más barato. */
  best?: { price: number; store_name: string; url: string; label: string };
  /** La oferta más barata de la lista, solo si cuesta menos que la del recuadro. */
  cheaper: CardOffer | null;
}

/** `incompleta`: la lista no trae las más baratas (página 2, otro orden) y no se puede afirmar que lo sea. */
export function verdictCard(verdict: CardVerdict, offers: CardOffer[] = [], incompleta = false): VerdictCard {
  const best = verdict.card_offer ?? undefined;
  const enGrande = best?.price ?? verdict.price;
  let cheaper: CardOffer | null = null;
  for (const offer of soloLoPedido(offers)) {
    if (offer.price > 0 && offer.price < enGrande && (!cheaper || offer.price < cheaper.price)) cheaper = offer;
  }
  // El titular nombra las tiendas del precio normal: con tarjeta el precio en grande es de otra cuenta.
  if (!cheaper && !incompleta) {
    return { tag: 'MENOR PRECIO HOY', title: (!best && verdict.headline) || verdict.name, ...(best && { best }), cheaper: null };
  }
  // «El mejor precio está en…» sería falso aquí: se nombra el producto que se está comparando.
  return { tag: verdict.same_product ? 'MISMO PRODUCTO, MEJOR PRECIO' : 'OFERTA DESTACADA', title: verdict.name, ...(best && { best }), cheaper };
}
