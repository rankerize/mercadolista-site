import { categoriaPorDefecto, searchCollections } from './collectionTaxonomy';
import { KEYWORD_COLLECTIONS } from './keywordCollections';
import { stripAccents } from './normalize';
import { aMedias, corregir } from './ortografia';

export type SuggestionType = 'buscar' | 'coleccion' | 'categoria' | 'pagina';

export interface Suggestion {
  type: SuggestionType;
  label: string;
  sublabel?: string;
  icono: string;
  url: string;
}

const MAX_SUGGESTIONS = 10;

// Páginas fijas del sitio que se sugieren por nombre o por palabra clave
const PAGES: Array<{ label: string; url: string; icono: string; terms: string[] }> = [
  { label: 'Black Friday 2026', url: '/page/black-friday', icono: '🛍️', terms: ['black friday', 'ofertas', 'descuentos'] },
  { label: 'Asistente de compras', url: '/asistente', icono: '🧑‍🍳', terms: ['asistente', 'receta', 'recetas', 'cocinar'] },
  { label: 'Todas las categorías', url: '/categoria', icono: '🗂️', terms: ['categoria', 'categorias', 'explorar'] },
  { label: 'Mi perfil y listas', url: '/perfil', icono: '👤', terms: ['perfil', 'mis listas', 'cuenta'] },
];

function norm(text: string): string {
  return stripAccents(text).toLowerCase().trim();
}

export function getSuggestions(rawQuery: string): Suggestion[] {
  const query = rawQuery.trim().replace(/\s+/g, ' ');
  if (query.length < 2) return [];

  // Con un error de escritura se sugiere lo corregido, y lo escrito queda de último por si estaba bien.
  const corregida = aMedias(query) ? null : corregir(query);
  if (corregida) {
    const [buscar, ...resto] = sugerir(corregida);
    return [
      { ...buscar, sublabel: `¿Quisiste decir «${corregida}»?` },
      ...resto.slice(0, MAX_SUGGESTIONS - 2),
      { ...sugerir(query)[0], sublabel: 'Buscar tal cual', url: `/search/?query=${encodeURIComponent(query)}&literal=1` },
    ];
  }
  return sugerir(query);
}

function sugerir(query: string): Suggestion[] {

  const q = norm(query);
  const suggestions: Suggestion[] = [
    {
      type: 'buscar',
      label: `Buscar "${query}"`,
      sublabel: 'Ver precios en todas las tiendas',
      icono: '🔍',
      url: `/search/?query=${encodeURIComponent(query)}`,
    },
  ];

  // 1. Colecciones de keywords puntuales (ej. iPhone 16)
  for (const c of KEYWORD_COLLECTIONS) {
    if (norm(c.nombre).includes(q) || norm(c.query).includes(q)) {
      suggestions.push({
        type: 'coleccion',
        label: c.nombre,
        sublabel: 'Colección de precios',
        icono: '⭐',
        url: `/collection/${c.slug}`,
      });
    }
  }

  // 2. Categorías del árbol TaxCo (ej. Celulares y Teléfonos)
  // La primera es la que se abre al dar Enter sin elegir.
  const principal = categoriaPorDefecto(query);
  if (principal) {
    suggestions.splice(1, 0, {
      type: 'categoria',
      label: principal.name,
      sublabel: principal.parentName ? `en ${principal.parentName}` : 'Categoría',
      icono: principal.icono,
      url: principal.url,
    });
  }
  for (const node of searchCollections(query, 5)) {
    if (principal?.url === `/categoria/${node.slugPath}`) continue;
    const parent = node.breadcrumb.length > 1 ? node.breadcrumb[node.breadcrumb.length - 2] : undefined;
    suggestions.push({
      type: 'categoria',
      label: node.name,
      sublabel: parent ? `en ${parent}` : 'Categoría',
      icono: node.icono || '🏷️',
      url: `/categoria/${node.slugPath}`,
    });
  }

  // 3. Páginas del sitio
  for (const p of PAGES) {
    if (norm(p.label).includes(q) || p.terms.some((t) => t.includes(q) || q.includes(t))) {
      suggestions.push({ type: 'pagina', label: p.label, sublabel: 'Página', icono: p.icono, url: p.url });
    }
  }

  return suggestions.slice(0, MAX_SUGGESTIONS);
}
