// Cuando lo buscado es de mercado solo se muestran supermercados: «pan» traía tornillos de Easy
// («cabeza pan»). En aseo, cabello y bebé entran también las droguerías.
import { categoriaPorDefecto } from './collectionTaxonomy';
import { STORES } from './providers';
import { normalize } from './normalize';

// Se calcula al usarlo: así las pruebas pueden simular las tiendas sin declarar la lista.
const deClase = (...clases: string[]) => new Set(STORES.filter((s) => clases.includes(s.kind)).map((s) => s.id));

const CATEGORIAS_DE_MERCADO =
  /^\/categoria\/(alimentos-y-bebidas|aseo-y-limpieza|belleza-higiene-y-salud\/cuidado-capilar\/shampoo-y-acondicionador|mundo-bebe\/higiene-y-salud)(\/|$)/;

// Básicos que por sí solos no tienen una categoría sugerida.
const BASICOS = new Set(['leche', 'aceite', 'tomate', 'cebolla', 'papa', 'fruta', 'verdura', 'jabon', 'yogur', 'yogurt']);

// La frase completa manda; si no dice nada, la primera palabra («pan bimbo» → pan).
const categoriaDe = (query: string) =>
  categoriaPorDefecto(query) ?? categoriaPorDefecto(query.trim().split(/\s+/)[0] ?? '');

export function esDeMercado(query: string): boolean {
  const texto = normalize(query).trim();
  const [primera = ''] = texto.split(/\s+/);
  const categoria = categoriaDe(query);
  if (categoria) return CATEGORIAS_DE_MERCADO.test(categoria.url);
  return BASICOS.has(primera);
}

/** Qué tiendas se muestran para una búsqueda. */
export function tiendasPara(query: string): (storeId: string) => boolean {
  if (!esDeMercado(query)) return () => true;
  // Sin categoría es un básico de `BASICOS`: casi todos son alimentos.
  const esAlimento = (categoriaDe(query)?.url ?? '/categoria/alimentos-y-bebidas').startsWith('/categoria/alimentos-y-bebidas');
  const ids = esAlimento ? deClase('supermercado') : deClase('supermercado', 'drogueria');
  return (id) => ids.has(id);
}
