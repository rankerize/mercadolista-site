// Lo que comparte palabras con la búsqueda pero no es lo que se pidió.
import type { Offer } from './types';
import { normalize } from './normalize';

const REACONDICIONADO = /\b(reacondicionad[oa]s?|remanufacturad[oa]s?|refurbished|renewed|open box|segunda mano)\b/;

const PIDE_TV = /\b(tv|televisor(es)?|television)\b/;
// Si la búsqueda nombra una de estas cosas, se quiere eso y no el televisor.
const COSA_PARA_TV = /\b(mueble|panel|mesa|rack|centro de entretenimiento|soporte|base|repisa|control|cable|antena|protector|forro|funda|box|stick|decodificador|convertidor|adaptador|parlante|barra|proyector)(s|es)?\b/;
const EMPIEZA_COMO_TV = /^\W*(combo\s+)?(televisor|television|smart\s*tv|smart|tv(?!\s*(box|stick)))\b/;

// Quien escribe una de estas marcas no quiere las demás.
const MARCAS = [
  'samsung', 'lg', 'sony', 'tcl', 'hisense', 'challenger', 'caixun', 'kalley', 'hyundai', 'xiaomi',
  'motorola', 'huawei', 'honor', 'lenovo', 'asus', 'acer',
];

/** La búsqueda pide el televisor, no algo para él. */
export function buscaTelevisor(query: string): boolean {
  const q = normalize(query);
  return PIDE_TV.test(q) && !COSA_PARA_TV.test(q);
}

export function pertinente(query: string, offer: Pick<Offer, 'name' | 'brand'>): boolean {
  const q = normalize(query);
  const name = normalize(offer.name);
  if (REACONDICIONADO.test(name) && !REACONDICIONADO.test(q)) return false;

  const texto = `${name} ${normalize(offer.brand || '')}`;
  const marcas = MARCAS.filter((marca) => new RegExp(`\\b${marca}\\b`).test(q));
  if (marcas.length && !marcas.some((marca) => new RegExp(`\\b${marca}\\b`).test(texto))) return false;

  if (!buscaTelevisor(query)) return true;
  if (!EMPIEZA_COMO_TV.test(name) && COSA_PARA_TV.test(name)) return false;
  // «televisor 55»: el número son las pulgadas, y uno de 50 no sirve.
  const pulgadas = q.match(/(?<![\w.,])(2[4-9]|[3-9]\d)(?![\w.,])/)?.[1];
  if (!pulgadas) return true;
  // «iFFALCON 32 Pulgadas … 32S55» es de 32: si el título dice el tamaño, manda sobre el modelo.
  const dichas = [...name.matchAll(/(?<![\w.,])(\d{2})\s*(?:"|''|”|″|pulgadas?\b|pulg\b)/g)].map((hallado) => hallado[1]);
  if (dichas.length) return dichas.includes(pulgadas);
  return new RegExp(`(?<![0-9])${pulgadas}(?![0-9])`).test(name);
}
