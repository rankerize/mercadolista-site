import { normalize, tokens } from './normalize';

interface CategoryRule {
  // Búsquedas alternas. Un producto cuenta como coincidencia si cumple cualquiera de ellas.
  alternates: string[];
  // Palabras con las que empieza el título de un accesorio (bolso, trípode…).
  // Si el título empieza así, no es el producto de la categoría aunque mencione la cámara.
  accessoryHeads: string[];
  // Cómo debe llamarse el producto, en minúsculas y sin tildes. Los términos agrupados traen también
  // otras cosas: «adoquín» es un corte de carne y «correa smartwatch» trae relojes.
  titulo?: RegExp;
}

/** Categoría que junta varias cosas o usa un nombre que las tiendas no usan: se busca por sus términos. */
const grupo = (alternates: string[], titulo: RegExp): CategoryRule => ({ alternates, accessoryHeads: [], titulo });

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

  // Grupos de términos. Cada uno es una consulta más a todas las tiendas: pocos y que traigan productos.
  'desinfeccion ambientes': grupo(
    ['desinfectante aerosol', 'lysol', 'desinfectante superficies'],
    /desinfectante/,
  ),
  'barreagua y limpiavidrios': grupo(['limpiavidrios', 'limpia vidrios'], /limpia ?vidrios/),
  'menaje navideno navidad': grupo(
    ['plato navidad', 'vaso navidad', 'mug navidad', 'mantel navidad'],
    /^(?=.*navid)(set |juego de )?(platos?|vasos?|mugs?|manteles|mantel|vajilla)\b/,
  ),
  'equipamiento industrial': grupo(
    ['licuadora industrial', 'horno industrial', 'maquina coser industrial', 'freidora industrial', 'estufa industrial'],
    /^(licuadora|horno|maquina de coser|freidora|estufa)\b.*industrial/,
  ),
  'destapes y drenajes': grupo(
    ['destapa cañerías', 'destapador cañería', 'sonda destapacaños', 'rejilla piso', 'sifón'],
    /^(destapa|sonda destapa|bomba manual destapa|limpiador destapa|rejilla|sifon)/,
  ),
  'fosas y estanques': grupo(
    ['tanque agua', 'tanque almacenamiento agua', 'pozo séptico', 'trampa grasa'],
    /^(tanque|trampa (de|para) grasa|septic|pozo septic)/,
  ),
  'pastelones, adoquines y mulch': grupo(
    ['adoquín', 'corteza pino', 'gravilla', 'piedra decorativa jardín'],
    /^(adoquin(?! de cadera)|corteza|gravilla|piedra)/,
  ),
  'macetero de concreto': grupo(
    ['matera concreto', 'matera cemento'],
    /^(?!.*(plastic|polipropileno))(matera|maceta|macetero)\b.*(concreto|cemento|beton)/,
  ),
  'maquinaria de jardin': grupo(
    ['guadaña', 'cortasetos', 'cortacésped', 'podadora césped', 'motosierra', 'sopladora hojas'],
    /^(mini )?(guadan|cortaset|cortacesped|cortadora de cesped|podadora|motosierra|soplador)/,
  ),
  'otras maquinarias de jardin': grupo(
    ['fumigadora', 'ahoyador', 'sopladora hojas'],
    /^((taladro |combo )?ahoyador|fumigador|soplador)/,
  ),
  'kits de testeo y termometros': grupo(
    ['termómetro piscina', 'kit cloro ph', 'medidor ph piscina'],
    /^(termometro.*piscina|(kit|medidor|pastillas).*cloro)/,
  ),
  'informatica y tecnologia': grupo(
    ['programación python', 'ciberseguridad', 'inteligencia artificial', 'libro informática'],
    /^(ciberseguridad|python|inteligencia \(?artificial|((curso de|introduccion a la) )?programacion\b|libro.*informatica)/,
  ),
  'identificador de maletas': grupo(
    ['etiqueta maleta', 'etiqueta equipaje', 'marca maletas'],
    /^(etiquetas?|identificador(es)?|marca) (de |para )?(maleta|equipaje)/,
  ),
  'rodados para ninos': grupo(
    ['triciclo', 'bicicleta niño', 'bicicleta balance', 'carro montable', 'patineta niño', 'patines niño'],
    /^(?!.*adult)(triciclo|bicicleta|carro|patineta|patines|monopatin|scooter)\b/,
  ),
  'diluyentes, solventes y limpiadores': grupo(
    ['thinner', 'varsol', 'disolvente', 'diluyente', 'removedor pintura'],
    /^(?!bomba|disco|pintura|esmalte).*(thinner|varsol|disolvente|diluyente|removedor)/,
  ),
  'accesorios wearables': grupo(
    ['correa smartwatch', 'correa apple watch', 'pulso smartwatch', 'cargador smartwatch', 'protector smartwatch'],
    /^(\d+ )?(correas?|pulsos?|manillas?|cargador|protector(es)?)\b/,
  ),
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

/** false si la categoría dice cómo se llaman sus productos y este se llama distinto. */
export function cumpleTitulo(query: string, name: string): boolean {
  return RULES[normalize(query)]?.titulo?.test(normalize(name).trim()) ?? true;
}
