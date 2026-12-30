import { normalize, tokens } from './normalize';

interface CategoryRule {
  // Búsquedas alternas. Un producto cuenta como coincidencia si cumple cualquiera de ellas.
  alternates: string[];
  // Palabras con las que empieza el título de un accesorio (bolso, trípode…).
  // Si el título empieza así, no es el producto de la categoría aunque mencione la cámara.
  accessoryHeads: string[];
}

// La clave es la consulta de la taxonomía (node.query), normalizada.
const RULES: Record<string, CategoryRule> = {
  // Con solo «pan» las tiendas responden primero con la marca P.A.N.; así llega también el pan.
  pan: { alternates: ['pan tajado', 'pan blanco'], accessoryHeads: [] },
  panes: { alternates: ['pan tajado', 'pan blanco'], accessoryHeads: [] },
  // Muchas tiendas solo escriben «shampoo».
  champu: { alternates: ['shampoo'], accessoryHeads: [] },
  // La categoría es un servicio de instalación, pero las tiendas venden los equipos.
  'instalacion de casa inteligente': {
    alternates: ['casa inteligente'],
    accessoryHeads: [],
  },
  'camaras profesionales': {
    alternates: ['camara reflex', 'camara sin espejo'],
    accessoryHeads: [
      'bolso', 'bolsa', 'funda', 'estuche', 'mochila', 'correa', 'microfono', 'micro',
      'monitor', 'tripode', 'flash', 'lente', 'lentes', 'filtro', 'filtros',
      'cargador', 'bateria', 'baterias', 'soporte', 'adaptador', 'gimbal', 'estabilizador',
    ],
  },
};

// Cada tienda lo escribe a su manera y su buscador no los iguala: Jumbo usa «extra virgen».
function variantesEscritura(query: string): string[] {
  if (/extra ?virgen/i.test(query)) {
    return [query.replace(/extra ?virgen/i, /extravirgen/i.test(query) ? 'extra virgen' : 'extravirgen')];
  }
  return [];
}

export function alternatesFor(query: string): string[] {
  return [...(RULES[normalize(query)]?.alternates ?? []), ...variantesEscritura(query)];
}

export function isAccessoryHead(query: string, name: string): boolean {
  const heads = RULES[normalize(query)]?.accessoryHeads;
  if (!heads) return false;
  const first = tokens(name)[0];
  return first !== undefined && heads.includes(first);
}
