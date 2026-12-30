import type { Offer, StoreOutcome } from './types';
import { categoryMatches, cop, nombraProducto, normalize, relevance, requiredMatchRatio, tokenMatches, tokens, unitPrice } from './normalize';
import { buscaTelevisor, pertinente } from './pertinencia';
import { deCapacidadCercana, grupos, type Grupo } from './orden';
import { findBestCategoryHelp } from './collectionTaxonomy';
import { alternatesFor, cumpleTitulo, isAccessoryHead } from './categorySynonyms';

function offerPayload(offer: Offer, score: number, categoryHit: boolean, grupo: Grupo = 0): Record<string, any> {
  const measured = unitPrice(offer.name, offer.price);
  return {
    store_id: offer.store_id,
    store_name: offer.store_name,
    name: offer.name,
    brand: offer.brand,
    price: offer.price,
    list_price: offer.list_price,
    savings: offer.savings,
    url: offer.url,
    image: offer.image,
    ean: offer.ean,
    relevance: Number(score.toFixed(2)),
    category_match: categoryHit,
    // 0 es lo que se pidió; lo demás va después aunque cueste menos (`orden.ts`).
    grupo,
    unit_price: measured ? measured.amount : null,
    unit_label: measured ? measured.per : null,
    payment_label: offer.payment_label,
    payment_price: offer.payment_price,
  };
}

export function dedupe(offers: Offer[]): Offer[] {
  const best = new Map<string, Offer>();
  for (const offer of offers) {
    const key = `${offer.store_id}:${offer.url || offer.name}`;
    const current = best.get(key);
    if (!current || offer.price < current.price) {
      best.set(key, offer);
    }
  }
  return Array.from(best.values());
}

function sameProduct(scored: [Offer, number, boolean][], masBarato = false): [Offer, number, boolean][] | null {
  const groups = new Map<string, [Offer, number, boolean][]>();
  for (const item of scored) {
    const ean = item[0].ean;
    if (ean) {
      if (!groups.has(ean)) groups.set(ean, []);
      groups.get(ean)!.push(item);
    }
  }

  const candidates: { score: number; categoryHits: number; count: number; unique: [Offer, number, boolean][] }[] = [];
  for (const items of groups.values()) {
    const byStore = new Map<string, [Offer, number, boolean]>();
    for (const item of items) {
      const storeId = item[0].store_id;
      const current = byStore.get(storeId);
      if (!current || item[0].price < current[0].price) {
        byStore.set(storeId, item);
      }
    }
    const unique = Array.from(byStore.values());
    if (unique.length < 2) continue;

    const score = Math.max(...unique.map((i) => i[1]));
    const categoryHits = unique.filter((i) => i[2]).length;
    candidates.push({ score, categoryHits, count: unique.length, unique });
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    // Entre televisores que están en varias tiendas gana el más barato, no el que está en más.
    if (masBarato) return Math.min(...a.unique.map((i) => i[0].price)) - Math.min(...b.unique.map((i) => i[0].price));
    if (a.categoryHits !== b.categoryHits) return b.categoryHits - a.categoryHits;
    return b.count - a.count;
  });

  const top = candidates[0];
  if (top.score < 0.67) return null;

  top.unique.sort((a, b) => a[0].price - b[0].price);
  return top.unique;
}

function pickSingle(scored: [Offer, number, boolean][]): [Offer, number, boolean] {
  const withCategory = scored.filter((i) => i[2]);
  const pool = withCategory.length > 0 ? withCategory : scored;
  pool.sort((a, b) => {
    if (a[1] !== b[1]) return b[1] - a[1];
    return a[0].price - b[0].price;
  });
  return pool[0];
}

function joinNames(names: string[]): string {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} y ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

function verdictCopy(
  winner: Offer,
  same: [Offer, number, boolean][] | null,
  scored: [Offer, number, boolean][]
): [string, string] {
  if (same) {
    const offers = same.map((i) => i[0]);
    const tied = offers.filter((o) => o.price === winner.price);
    const higher = offers.filter((o) => o.price > winner.price);
    const names = joinNames(tied.map((o) => o.store_name));
    const headline = `El mejor precio está en ${names}`;
    const verb = tied.length === 1 ? 'cobra' : 'cobran';
    let detail = `El mismo producto, código ${winner.ean}, está en ${offers.length} tiendas. ${names} ${verb} ${cop(winner.price)}`;
    if (higher.length > 0) {
      const compared = higher.map((o) => `${o.store_name} (${cop(o.price)})`).join(', ');
      detail += `, por debajo de ${compared}`;
    }
    detail += '.';
    const cheaperOther = scored.map((i) => i[0]).filter((o) => o.price < winner.price && o.ean !== winner.ean);
    if (cheaperOther.length > 0) {
      cheaperOther.sort((a, b) => a.price - b.price);
      const other = cheaperOther[0];
      detail += ` Hay algo más barato (${other.name} en ${other.store_name} a ${cop(other.price)}), pero no es el mismo producto.`;
    }
    return [headline, detail];
  }

  const headline = `El mejor precio está en ${winner.store_name}`;
  const detail = `${winner.name} sale a ${cop(winner.price)} en ${winner.store_name}. Es la oferta más barata parecida a tu búsqueda. No apareció el mismo código de barras en otra tienda, así que revisa marca y tamaño.`;
  return [headline, detail];
}

/** La oferta que, pagando con la tarjeta de la tienda, baja del precio normal más barato. */
function cardOffer(offers: Offer[], shelf: number) {
  const [best] = offers
    .filter((o) => o.payment_label && o.payment_price && o.payment_price + 0.5 < shelf)
    .sort((a, b) => a.payment_price! - b.payment_price!);
  return best
    ? { price: best.payment_price!, label: best.payment_label!, store_name: best.store_name, url: best.url }
    : null;
}

export function paymentNote(offers: Offer[]): string | null {
  const priced = offers.filter((o) => o.payment_label && o.payment_price);
  if (priced.length === 0) return null;

  priced.sort((a, b) => {
    if (a.payment_price !== b.payment_price) return (a.payment_price || 0) - (b.payment_price || 0);
    return a.price - b.price;
  });
  const best = priced[0];
  const discounted = priced.filter((o) => o.payment_price! + 0.5 < o.price);

  if (discounted.length === 0) {
    const distinctLabels = Array.from(new Set(priced.map((o) => o.payment_label!))).sort();
    const labels = joinNames(distinctLabels);
    return `Con ${labels} el precio publicado es el mismo que el normal.`;
  }

  const saving = best.price - best.payment_price!;
  let text = `Con ${best.payment_label} en ${best.store_name} queda en ${cop(best.payment_price!)}`;
  if (saving > 0.5) {
    text += `, ${cop(saving)} menos que el precio normal de esa tienda`;
  }

  const sortedByPrice = [...offers].sort((a, b) => a.price - b.price);
  const shelf = sortedByPrice[0];
  if (best.payment_price! + 0.5 < shelf.price && best.store_id !== shelf.store_id) {
    text += `. Así queda por debajo del precio normal de ${shelf.store_name} (${cop(shelf.price)})`;
  }
  return `${text}.`;
}

// Puntaje de coincidencia. Si la consulta principal no alcanza su umbral, un sinónimo
// de categoría que sí lo alcance cuenta como coincidencia completa (1).
function matchScore(query: string, alternates: string[], offer: Offer): number {
  if (!cumpleTitulo(query, offer.name)) return 0;
  const score = relevance(query, offer.name, offer.brand);
  if (alternates.length === 0) return score;
  if (score > 0 && score + 1e-9 >= requiredMatchRatio(query)) return score;
  if (isAccessoryHead(query, offer.name)) return score;
  for (const alternate of alternates) {
    const alt = relevance(alternate, offer.name, offer.brand);
    if (alt > 0 && alt + 1e-9 >= requiredMatchRatio(alternate)) return 1;
  }
  return score;
}

// La búsqueda libre exige todas las palabras (o dos tercios). Las páginas de categoría
// aceptan la mitad: la taxonomía usa términos que no siempre aparecen en el título.
export type MatchMode = 'search' | 'category';
const CATEGORY_MATCH_RATIO = 0.5;
const TEMA_RATIO = 0.2;

// Palabras genéricas que no describen el producto ("líquidos y accesorios" busca líquidos).
const CATEGORY_GENERIC = new Set(['accesorios', 'accesorio', 'productos', 'producto', 'varios', 'otros', 'otras', 'general']);

// El título debe nombrar el sustantivo principal (p. ej. "zapatos" en "zapatos para tenis").
// Solo modificadores (p. ej. "perros" en "collares para perros") traía comida y juguetes.
function headMatches(query: string, offer: Offer): boolean {
  const content = tokens(query).filter((t) => !CATEGORY_GENERIC.has(t));
  const head = (content.length > 0 ? content : tokens(query))[0];
  if (!head) return true;
  const blob = `${offer.name} ${offer.brand || ''}`;
  const productTokens = new Set(tokens(blob));
  const productText = normalize(blob);
  if (tokenMatches(head, productTokens, productText)) return true;
  // Singular o plural: «tiras» y «tira», «zapatos» y «zapato».
  const singular = head.endsWith('s') && head.length >= 4 ? head.slice(0, -1) : null;
  return singular !== null && tokenMatches(singular, productTokens, productText);
}

// «PAN» es una marca de harinas y atún, pero quien busca «pan» busca pan. Cuando otras marcas
// venden productos que se llaman así (dos títulos que empiezan por la palabra), se descarta lo de
// la marca homónima que no sea ese producto. Sin esos títulos, la palabra es una marca y no se toca.
export function sinMarcaHomonima(query: string, offers: Offer[]): Offer[] {
  const content = tokens(query).filter((t) => !CATEGORY_GENERIC.has(t));
  const head = content[0];
  if (!head) return offers;
  const formas = new Set([head, head.replace(/(?<=..[^aeiou])es$|(?<=..[aeiou])s$/, '')]);
  const esMarca = (o: Offer) => formas.has(normalize(o.brand || '').replace(/[^a-z0-9]/g, ''));
  const esElProducto = (o: Offer) => formas.has(tokens(o.name)[0] ?? '');
  if (offers.filter((o) => !esMarca(o) && esElProducto(o)).length < 2) return offers;
  return offers.filter((o) => !esMarca(o) || esElProducto(o));
}

export function buildReport(query: string, outcomes: StoreOutcome[], mode: MatchMode = 'search'): Record<string, any> {
  const allOffers = outcomes.flatMap((o) => o.offers);
  const collected = sinMarcaHomonima(query, dedupe(allOffers)).filter((offer) => pertinente(query, offer));

  const alternates = alternatesFor(query);
  const threshold = mode === 'category' ? CATEGORY_MATCH_RATIO : requiredMatchRatio(query);
  const alcanza = (score: number) => score > 0 && score + 1e-9 >= threshold;

  const scores = collected.map((offer) => {
    const score = matchScore(query, alternates, offer);
    // En categorías, un producto parcial debe nombrar el sustantivo principal.
    return mode === 'category' && score < 1 && !headMatches(query, offer) ? 0 : score;
  });

  // «Arroz» nombra un producto; «Salud» o «Tecnología» son temas y casi ningún título empieza así.
  // Si el nombre sirve para muy pocos de los que lo mencionan, la regla no aplica.
  const nombrados = mode === 'category' ? collected.map((offer) => nombraProducto(query, offer.name)) : [];
  const esTema = nombrados.includes(false)
    && nombrados.filter(Boolean).length < scores.filter(alcanza).length * TEMA_RATIO;
  const scored: [Offer, number, boolean][] = collected.map((offer, i) => {
    const nombra = nombrados[i] ?? null;
    const score = nombra === null || esTema ? scores[i] : nombra ? 1 : 0;
    return [offer, score, categoryMatches(query, offer.categories, offer.name)];
  });

  let strict = scored.filter((item) => alcanza(item[1]));
  let relaxed = esTema;

  if (strict.length === 0 && scored.length > 0) {
    relaxed = true;
    strict = scored.filter((item) => item[1] >= 0.5);
    if (strict.length === 0) strict = scored.filter((item) => item[1] > 0);
  }

  // Las páginas de categoría ya filtran con sus propias reglas y no se reordenan.
  const lugares = mode === 'search' ? grupos(query, strict.map((item) => item[0])) : strict.map((): Grupo => 0);
  const grupoDe = new Map(strict.map((item, i) => [item, lugares[i]]));
  // El producto destacado sale de lo que se pidió, no de lo que solo lo menciona.
  const mejorGrupo = lugares.length > 0 ? Math.min(...lugares) : 0;
  const delGrupo = strict.filter((item) => grupoDe.get(item) === mejorGrupo);
  // Sin la capacidad exacta, se destaca la más cercana y no la que esté en más tiendas.
  const pedidas = deCapacidadCercana(query, delGrupo, (item) => item[0].name);

  const same = pedidas.length > 0 ? sameProduct(pedidas, buscaTelevisor(query)) : null;
  const winnerItem = same ? same[0] : (pedidas.length > 0 ? pickSingle([...pedidas]) : null);

  const offersSorted = [...strict].sort((a, b) => {
    if (grupoDe.get(a) !== grupoDe.get(b)) return grupoDe.get(a)! - grupoDe.get(b)!;
    if (a[0].price !== b[0].price) return a[0].price - b[0].price;
    return b[1] - a[1];
  });

  let verdict: Record<string, any> | null = null;
  if (winnerItem) {
    const winner = winnerItem[0];
    const described = same
      ? [...same].sort((a, b) => b[0].name.length - a[0].name.length)[0][0]
      : winner;

    const [headline, detail] = verdictCopy(winner, same, pedidas);
    verdict = {
      store_id: winner.store_id,
      store_name: winner.store_name,
      price: winner.price,
      name: described.name,
      url: winner.url,
      image: described.image || winner.image,
      ean: winner.ean,
      headline,
      detail,
      same_product: same !== null,
      payment_note: paymentNote(same ? same.map((i) => i[0]) : [winner]),
      card_offer: cardOffer(same ? same.map((i) => i[0]) : [winner], winner.price),
    };
  }

  let samePayload: Record<string, any> | null = null;
  if (same) {
    const cheapest = same[0][0].price;
    const described = [...same].sort((a, b) => b[0].name.length - a[0].name.length)[0][0];
    samePayload = {
      ean: described.ean,
      name: described.name,
      offers: same.map(([offer, score, categoryHit]) => ({
        ...offerPayload(offer, score, categoryHit),
        difference: Number((offer.price - cheapest).toFixed(2)),
      })),
    };
  }

  const categoryHelp = findBestCategoryHelp(query);

  return {
    query,
    relaxed,
    verdict,
    same_product: samePayload,
    category_suggestion: categoryHelp,
    offers: offersSorted.map((item) => offerPayload(...item, grupoDe.get(item))),
    stores: outcomes.map((outcome) => ({
      id: outcome.store_id,
      name: outcome.store_name,
      kind: outcome.kind,
      count: outcome.offers.length,
      error: outcome.error || null,
    })),
  };
}
