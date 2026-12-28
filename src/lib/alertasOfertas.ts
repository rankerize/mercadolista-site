// Qué ofertas entran en el correo de alertas: las de menor precio por kilo, litro o unidad.
import { normalize, tokens } from './normalize';
import { parseName } from './presentation';
import { TAX } from './taxonomy';

export const PRODUCTOS_POR_CATEGORIA = 5;

export interface Oferta {
  store_name: string;
  name: string;
  price: number;
  url: string;
}

export interface OfertaResumen extends Oferta {
  /** Precio comparable, p. ej. { precio: 3500, por: 'el litro' }. Falta si se ordena por precio. */
  unitario?: { precio: number; por: string };
}

interface Regla {
  /** Búsqueda propia cuando la de la categoría trae otra cosa. */
  consulta?: string;
  /** Con qué se compara. Por defecto, gramos o mililitros: lo que más publiquen las tiendas. */
  base?: 'unidad' | 'precio';
  /** Cómo empieza el nombre del producto. Por defecto, con el sustantivo de la búsqueda. */
  nombre?: RegExp;
  excluye?: RegExp;
}

// Los patrones se aplican al nombre en minúsculas y sin tildes.
const REGLAS: Record<string, Regla> = {
  'lacteos/leche': { excluye: /condensada|conden|saborizad|sabor|chocolate|polvo/ },
  'lacteos/huevos': { base: 'unidad' },
  'lacteos/mantequilla': { excluye: /mani|cacahuate|almendra|corporal|cacao/ },
  'despensa/leguminosas': { consulta: 'frijol', nombre: /^(frijol|lenteja|garbanzo|arveja)/, excluye: /semillas|enlatad|lata/ },
  'despensa/sal': { consulta: 'sal', nombre: /^sal\b/, excluye: /bano|epsom|frutas|ganad/ },
  'despensa/pasta': { nombre: /^(pastas?|espaguetis?|spaghetti)\b/, excluye: /rubbing|maquina|dental/ },
  'despensa/atun': { nombre: /^(atun|lomitos de atun)/ },
  'carnes/pollo': {
    consulta: 'pechuga pollo',
    nombre: /^(pechugas?|pollo|(contra)?muslos?|piernas?|perniles|pernil|alas|alitas|filetes? de pechuga)\b/,
    excluye: /apanad|rostizad|asado|mayonesa|visceras|bartolo|bbq|ahumad/,
  },
  'carnes/res': {
    consulta: 'carne molida res',
    nombre: /^(carne|res|pecho|lomo|posta|costilla|bola)\b/,
    excluye: /cerdo|pollo|pavo|cordero|fusion|vegetal|soya|hamburguesa|molino|cereales/,
  },
  'carnes/cerdo': { nombre: /^(costillas?|cerdo|lomo|chuletas?|pierna)\b/, excluye: /ahumad/ },
  'carnes/pescado': { consulta: 'filete pescado', nombre: /^(filetes?|pescado|salmon|tilapia|trucha|basa|merluza|mojarra)\b/, excluye: /pollo|res\b|cerdo|apanad/ },
  // Se venden sueltos: casi ninguna tienda publica el peso.
  'frutas/aguacate': { base: 'precio' },
  'frutas/banano': { base: 'precio' },
  'frutas/platano': { excluye: /chips|tajad|natuchips|monterojo|vitad|ricas|cuisine/ },
  'frutas/papa': { excluye: /margarita|chips|frita|yupi|fosforito/ },
  'frutas/zanahoria': { excluye: /mini|baby|organic/ },
  'aseo/lavaplatos': { consulta: 'lavaplatos' },
  'aseo/papel-higienico': { base: 'unidad' },
  'cuidado/champu': { consulta: 'shampoo', nombre: /^(shampoo|champu)\b/, excluye: /carro|auto|alfombra/ },
  'cuidado/jabon': { consulta: 'jabon tocador', excluye: /liquido/ },
  'cuidado/desodorante': { excluye: /\bpies\b|ambiental/ },
  'tecnologia/televisores': { base: 'precio', nombre: /^(televisor|tv|smart tv)\b/, excluye: /portatil|base|mesa|soporte/ },
  'tecnologia/celulares': { base: 'precio', nombre: /^(celular|smartphone|telefono)\b/ },
  'tecnologia/laptops': { base: 'precio', nombre: /^(portatil|laptop|computador|notebook)\b/, excluye: /base|mesa|morral/ },
  'tecnologia/freidoras-de-aire': { base: 'precio' },
  'tecnologia/audifonos': { base: 'precio' },
  'tecnologia/licuadoras': { base: 'precio' },
};

const MASCOTAS = /\b(perros?|gatos?|gatitos|cachorros?|mascotas?|gatsy|dogourmet|donkan|chunky|cat chow|dog chow|purina|pedigree|whiskas)\b/;
/** Veinte veces más barato que lo normal es una medida mal publicada (kilos por gramos), no una ganga. */
const FRACCION_CREIBLE = 0.05;

export function consultaDe(categoria: string): string {
  return REGLAS[categoria]?.consulta ?? TAX[categoria].query;
}

const raiz = (palabra: string) => palabra.replace(/e?s$/, '');

function corresponde(categoria: string, nombre: string): boolean {
  const { nombre: patron, excluye } = REGLAS[categoria] ?? {};
  const texto = normalize(nombre);
  if (MASCOTAS.test(texto) || excluye?.test(texto)) return false;
  if (patron) return patron.test(texto);
  // «Arroz Diana» y «Oferta avena», pero no «Crema de pollo» ni «Maní con sal».
  const sustantivo = raiz(tokens(consultaDe(categoria))[0]);
  return texto.split(/\s+/).slice(0, 2).some((palabra) => raiz(palabra) === sustantivo);
}

const mediana = (valores: number[]) => [...valores].sort((a, b) => a - b)[Math.floor(valores.length / 2)];

/** Las mejores ofertas de una categoría. El precio máximo se compara con lo que se paga en caja. */
export function seleccionarOfertas(
  categoria: string,
  ofertas: Oferta[],
  precioMax: number | null,
  limite = PRODUCTOS_POR_CATEGORIA
): OfertaResumen[] {
  const validas = ofertas.filter((o) => o.price > 0 && !parseName(o.name).combo && corresponde(categoria, o.name));
  const base = REGLAS[categoria]?.base;

  let elegidas: { oferta: OfertaResumen; orden: number; contenido: number }[] = [];
  if (base !== 'precio') {
    const medidas = validas.map((oferta) => {
      const { unit, size, count } = parseName(oferta.name);
      if (base === 'unidad') return { oferta, unidad: 'unidad', contenido: count };
      // En «110 g x 4» o «x25 tajadas x400 g» no se sabe si el peso es de cada una o del
      // total: sin esa certeza no se publica un precio por kilo.
      return { oferta, unidad: unit, contenido: count === 1 ? size ?? 0 : 0 };
    });
    const cuantas = (u: string) => medidas.filter((m) => m.unidad === u).length;
    const unidad = base ?? (cuantas('g') >= cuantas('ml') ? 'g' : 'ml');
    const comparables = medidas.filter((m) => m.unidad === unidad && m.contenido > (base ? 1 : 0));

    if (comparables.length > 0) {
      const porUnidad = comparables.map((m) => m.oferta.price / m.contenido);
      const piso = mediana(porUnidad) * FRACCION_CREIBLE;
      // En productos pequeños (crema dental, desodorante) el kilo o el litro no dicen nada.
      const grande = mediana(comparables.map((m) => m.contenido)) >= 400;
      const [factor, por] =
        base === 'unidad' ? [1, 'la unidad']
        : grande ? [1000, unidad === 'g' ? 'el kilo' : 'el litro']
        : [100, `cada 100 ${unidad}`];
      elegidas = comparables
        .map((m, i) => ({
          oferta: { ...m.oferta, unitario: { precio: porUnidad[i] * factor, por } },
          orden: porUnidad[i],
          contenido: m.contenido,
        }))
        .filter((e) => e.orden >= piso);
    }
  }
  // Tecnología, frutas sueltas o categorías donde nadie publica el contenido.
  if (elegidas.length === 0) elegidas = validas.map((oferta) => ({ oferta, orden: oferta.price, contenido: 0 }));

  const vistos = new Set<string>();
  return elegidas
    .filter((e) => precioMax === null || e.oferta.price <= precioMax)
    .sort((a, b) => a.orden - b.orden || a.oferta.price - b.oferta.price)
    .filter(({ oferta, contenido }) => {
      // El mismo producto en Éxito y Carulla, o el mismo detergente en otro aroma, sale una vez.
      const claves = [normalize(oferta.name), `${oferta.store_name}|${oferta.price}|${contenido}`];
      if (claves.some((c) => vistos.has(c))) return false;
      claves.forEach((c) => vistos.add(c));
      return true;
    })
    .slice(0, limite)
    .map((e) => e.oferta);
}
