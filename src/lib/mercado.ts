// Cuando lo buscado es de mercado solo se muestran supermercados: «pan» traía tornillos de Easy
// («cabeza pan»).
import { categoriaPorDefecto } from './collectionTaxonomy';
import { STORES } from './providers';
import { normalize } from './normalize';

// Se calcula al usarlo: así las pruebas pueden simular las tiendas sin declarar la lista.
const supermercados = () => new Set(STORES.filter((s) => s.kind === 'supermercado').map((s) => s.id));

const CATEGORIAS_DE_MERCADO =
  /^\/categoria\/(alimentos-y-bebidas|aseo-y-limpieza|belleza-higiene-y-salud\/cuidado-del-cabello|mundo-bebe\/higiene-y-salud)(\/|$)/;

// Básicos que por sí solos no tienen una categoría sugerida.
const BASICOS = new Set(['leche', 'aceite', 'tomate', 'cebolla', 'papa', 'fruta', 'verdura', 'jabon', 'yogur', 'yogurt']);

export function esDeMercado(query: string): boolean {
  const texto = normalize(query).trim();
  const [primera = ''] = texto.split(/\s+/);
  // La frase completa manda; si no dice nada, la primera palabra («pan bimbo» → pan).
  const categoria = categoriaPorDefecto(query) ?? categoriaPorDefecto(query.trim().split(/\s+/)[0] ?? '');
  if (categoria) return CATEGORIAS_DE_MERCADO.test(categoria.url);
  return BASICOS.has(primera);
}

/** Qué tiendas se muestran para una búsqueda. */
export function tiendasPara(query: string): (storeId: string) => boolean {
  if (!esDeMercado(query)) return () => true;
  const ids = supermercados();
  return (id) => ids.has(id);
}
