// La ficha de cada tienda: el único lugar donde se describe. De aquí salen el buscador, el inicio,
// el pie, /tiendas, los colores, el sitemap, los textos legales y llms.txt.
// Para sumar una tienda: docs/tecnica/agregar-una-tienda.md. tests/fichasTiendas.test.ts avisa si falta algo.
// Sin importaciones con valor: scripts/generate-sitemap.mjs lo carga directamente con Node.
import type { AlgoliaStoreConfig } from './providers/algolia';
import type { FalabellaStoreConfig } from './providers/falabella';
import type { PricesmartStoreConfig } from './providers/pricesmart';
import type { VtexStoreConfig } from './providers/vtex';

type Propio<T> = Omit<T, 'id' | 'name' | 'kind' | 'site'>;
/** Cómo se consultan sus precios. Un sistema nuevo necesita su conector en `providers/`. */
export type Conexion =
  | ({ type: 'vtex' } & Propio<VtexStoreConfig>)
  | ({ type: 'algolia' } & Propio<AlgoliaStoreConfig>)
  | ({ type: 'falabella' } & Propio<FalabellaStoreConfig>)
  | ({ type: 'pricesmart' } & Propio<PricesmartStoreConfig>);

/** Distintivo: la inicial con los colores de la marca. No son los logos. */
export interface Sello { letra: string; fondo: string; texto: string }

export interface FichaTienda {
  id: string;
  nombre: string;
  clase: 'supermercado' | 'tecnologia' | 'hogar';
  /** Reemplaza el nombre de la clase en su página. */
  tipo?: string;
  sitio: string;
  conexion: Conexion;
  /** Ids de `cities.ts` donde vende. Sin lista, la tienda es nacional. */
  ciudades?: readonly string[];
  /** Exige membresía para comprar. */
  soloSocios?: boolean;
  /** No publica el código de barras: no se puede afirmar que sea el mismo producto de otra tienda. */
  sinCodigoDeBarras?: boolean;
  /** Tarjeta con la que publica un precio aparte. */
  tarjeta?: string;
  sello: Sello;
  /** Una línea para llms.txt. */
  resumen: string;
  /** Final de la descripción de su página en Google. */
  promesa?: string;
  /** Texto propio de su página. Nada que caduque: los números se calculan con los precios del día. */
  intro: string;
  consejos: [titulo: string, texto: string][];
  pregunta: [pregunta: string, respuesta: string];
}

// Un club por ciudad. En Bogotá, Salitre; en Cali, Cañasgordas; en Medellín, Las Américas.
const CLUBES_PRICESMART = {
  bogota: '6105', medellin: '6106', cali: '6102', barranquilla: '6101', bucaramanga: '6109', pereira: '6104',
};

export const FICHAS: readonly FichaTienda[] = [
  {
    id: 'exito',
    nombre: 'Éxito',
    clase: 'supermercado',
    sitio: 'https://www.exito.com',
    conexion: { type: 'vtex', api_root: 'https://exitocol.vtexcommercestable.com.br', region_root: 'https://exitocol.vtexcommercestable.com.br' },
    tarjeta: 'Tarjeta Éxito',
    sello: { letra: 'É', fondo: '#fce40b', texto: '#1a1a1a' },
    resumen: 'Catálogo completo de supermercado y promociones con Tarjeta Éxito / Tuya.',
    intro: 'Éxito reúne mercado, aseo, tecnología y electrodomésticos en un mismo sitio, así que sirve para comparar tanto una bolsa de arroz como un televisor.',
    consejos: [
      ['Compara también con Carulla', 'Son del mismo grupo y muchos productos cuestan igual en las dos.'],
      ['Mira quién vende', 'Algunos productos los vende y despacha otro comercio dentro del sitio. La ficha lo indica.'],
    ],
    pregunta: ['¿Éxito y Carulla tienen los mismos precios?', 'En muchos productos sí, porque son del mismo grupo, pero no siempre. Abre el producto en Mercado Lista para ver los dos precios juntos.'],
  },
  {
    id: 'carulla',
    nombre: 'Carulla',
    clase: 'supermercado',
    sitio: 'https://www.carulla.com',
    conexion: { type: 'vtex', api_root: 'https://carulla.vtexcommercestable.com.br', region_root: 'https://carulla.vtexcommercestable.com.br' },
    tarjeta: 'Tarjeta Carulla',
    sello: { letra: 'C', fondo: '#8dc739', texto: '#14300a' },
    resumen: 'Productos frescos, licores y ofertas con Tarjeta Carulla / Mastercard.',
    intro: 'Carulla es un supermercado con buena variedad de frescos, quesos, panadería y vinos. Aquí se ve cuándo cobra lo mismo que las demás y cuándo conviene mirar otra tienda.',
    consejos: [
      ['Revisa el mismo producto en Éxito', 'Son del mismo grupo: si el precio es igual, decide por el envío.'],
      ['Compara los frescos por peso', 'En carnes, quesos y frutas, mira el precio por gramo o por kilo.'],
    ],
    pregunta: ['¿Carulla es más cara que los demás supermercados?', 'Depende del producto. Las marcas que venden todos se pueden comparar una por una; en los productos propios o de selección, compara por peso con uno parecido.'],
  },
  {
    id: 'jumbo',
    nombre: 'Jumbo',
    clase: 'supermercado',
    sitio: 'https://www.jumbocolombia.com',
    conexion: { type: 'vtex', api_root: 'https://www.jumbocolombia.com' },
    tarjeta: 'Tarjeta Cencosud',
    sello: { letra: 'J', fondo: '#0a8920', texto: '#ffffff' },
    resumen: 'Del grupo Cencosud. Descuentos regulares y precios especiales con Tarjeta Cencosud.',
    intro: 'Jumbo combina supermercado con hogar, electrodomésticos y tecnología. Varias de sus ofertas tienen dos precios: el normal y otro con la tarjeta de la tienda.',
    consejos: [
      ['Separa los dos precios', 'Mira cuál aplica a cualquier medio de pago y cuál exige la tarjeta.'],
      ['Compara los paquetes por unidad', 'En promociones por cantidad, divide el total entre las unidades que recibes.'],
    ],
    pregunta: ['¿Jumbo y Easy son la misma empresa?', 'Las dos marcas son de Cencosud y comparten tarjeta, pero son tiendas distintas: Jumbo es supermercado y Easy se dedica al hogar y la construcción.'],
  },
  {
    id: 'olimpica',
    nombre: 'Olímpica',
    clase: 'supermercado',
    sitio: 'https://www.olimpica.com',
    conexion: { type: 'vtex', api_root: 'https://www.olimpica.com' },
    tarjeta: 'Tarjeta Olímpica',
    sello: { letra: 'O', fondo: '#e2000b', texto: '#ffffff' },
    resumen: 'Precios locales y promociones con Tarjeta Olímpica.',
    intro: 'Olímpica vende mercado, aseo, cuidado personal y electrodomésticos. Sus rebajas cambian con frecuencia, por eso conviene comparar el precio del día.',
    consejos: [
      ['Confirma si es por kilo o por unidad', 'En frutas y verduras, un mismo producto puede venderse de las dos formas.'],
      ['Compara el precio final', 'Un descuento grande no siempre deja el precio más bajo: míralo frente a las otras tiendas.'],
    ],
    pregunta: ['¿Los precios de Olímpica cambian según la ciudad?', 'Pueden cambiar. Los de esta página son de Bogotá; en el buscador puedes elegir otra ciudad.'],
  },
  {
    id: 'd1',
    nombre: 'D1',
    clase: 'supermercado',
    sitio: 'https://www.d1.com.co',
    conexion: { type: 'vtex', api_root: 'https://www.d1.com.co' },
    // No anuncia precios anteriores.
    promesa: 'en qué productos sale más barata que otras tiendas, qué vende y cómo comparar sus marcas.',
    sello: { letra: 'D1', fondo: '#e2000f', texto: '#fff27a' },
    resumen: 'Precios bajos en marcas propias y productos de canasta familiar.',
    intro: 'D1 trabaja con un surtido corto y muchas marcas propias. Por eso casi no comparte códigos de barras con las demás tiendas: la comparación justa es por contenido y tipo de producto.',
    consejos: [
      ['Compara por gramo, mililitro o unidad', 'Las marcas propias vienen en tamaños distintos a los de las marcas conocidas.'],
      ['Lee la etiqueta', 'Revisa los ingredientes y el contenido antes de cambiar tu marca habitual.'],
    ],
    pregunta: ['¿Por qué D1 aparece en menos productos?', 'Porque su surtido es más corto que el de un hipermercado y muchas de sus marcas solo se venden allí.'],
  },
  {
    id: 'alkosto',
    nombre: 'Alkosto',
    clase: 'tecnologia',
    sitio: 'https://www.alkosto.com',
    conexion: { type: 'algolia', home_url: 'https://www.alkosto.com/' },
    tarjeta: 'Tarjeta Alkosto',
    sello: { letra: 'A', fondo: '#e95e27', texto: '#1a0a03' },
    resumen: 'Ofertas en electrodomésticos, cómputo y tecnología con Tarjeta Alkosto.',
    intro: 'Alkosto es una de las tiendas para comparar televisores, celulares, computadores y electrodomésticos. Casi todo su catálogo tiene código de barras, así que se puede comparar el mismo modelo.',
    consejos: [
      ['Compara la referencia exacta', 'Dos equipos con nombre parecido pueden cambiar en memoria, tamaño o año.'],
      ['Revisa también Ktronix', 'Son de la misma empresa y suelen tener el mismo precio; puede cambiar la disponibilidad.'],
    ],
    pregunta: ['¿Alkosto y Ktronix tienen los mismos precios?', 'En la mayoría de los productos que comparten, sí: son de la misma empresa. Aun así, revisa los dos, porque pueden cambiar la promoción o la disponibilidad.'],
  },
  {
    id: 'ktronix',
    nombre: 'Ktronix',
    clase: 'tecnologia',
    sitio: 'https://www.ktronix.com',
    conexion: { type: 'algolia', home_url: 'https://www.ktronix.com/' },
    tipo: 'Tecnología',
    tarjeta: 'Tarjeta Ktronix',
    sello: { letra: 'K', fondo: '#003780', texto: '#ffffff' },
    resumen: 'Especialistas en tecnología y telefonía.',
    intro: 'Ktronix se especializa en tecnología: celulares, computadores, audio, video y videojuegos. Aquí puedes ver qué ofrece hoy y si otra tienda tiene el mismo modelo por menos.',
    consejos: [
      ['Confirma la capacidad y la conexión', 'En celulares y portátiles, revisa memoria, almacenamiento y si es 4G o 5G.'],
      ['Compara la garantía', 'Pregunta cuánto dura, quién responde y qué necesitas para reclamarla.'],
    ],
    pregunta: ['¿Qué diferencia hay entre Ktronix y Alkosto?', 'Son de la misma empresa. Ktronix se enfoca en tecnología y Alkosto suma electrodomésticos, hogar y otras categorías.'],
  },
  {
    id: 'falabella',
    nombre: 'Falabella',
    clase: 'tecnologia',
    sitio: 'https://www.falabella.com.co',
    conexion: { type: 'falabella' },
    sinCodigoDeBarras: true,
    promesa: 'rebajas de hoy, productos para comparar con otras tiendas y qué revisar antes de comprar.',
    tarjeta: 'Tarjeta CMR',
    sello: { letra: 'f', fondo: '#aad500', texto: '#1f2a00' },
    resumen: 'Precios normales, ofertas web y precios exclusivos con Tarjeta CMR Falabella.',
    intro: 'Falabella vende tecnología, hogar, electrodomésticos, moda y belleza, propia y de otros comercios. Muchos productos muestran un precio normal y otro con su tarjeta.',
    consejos: [
      ['Mira quién vende y despacha', 'En los productos de otros comercios pueden cambiar el envío y la forma de hacer una devolución.'],
      ['No confundas los precios', 'El más bajo puede exigir la Tarjeta CMR. Mercado Lista compara con el precio para cualquier medio de pago.'],
    ],
    pregunta: ['¿Por qué no se dice en qué productos Falabella es la más barata?', 'Porque no publica el código de barras en sus listados y sin él no se puede asegurar que sea el mismo producto. Busca el modelo exacto para comparar sus precios con los de las otras tiendas.'],
  },
  {
    id: 'easy',
    nombre: 'Easy',
    clase: 'hogar',
    sitio: 'https://www.easy.com.co',
    conexion: { type: 'vtex', api_root: 'https://www.easy.com.co' },
    tarjeta: 'Tarjeta Cencosud',
    sello: { letra: 'e', fondo: '#d8141c', texto: '#ffffff' },
    resumen: 'Hogar, construcción y remodelación con Tarjeta Cencosud.',
    intro: 'Easy se dedica al hogar, la construcción, la ferretería y el jardín, y también vende electrodomésticos y productos de aseo.',
    consejos: [
      ['Revisa las medidas', 'En muebles, pisos y accesorios, confirma el tamaño antes de comparar el precio.'],
      ['Suma el envío y la instalación', 'En productos grandes pueden cambiar cuál tienda conviene.'],
    ],
    pregunta: ['¿En Easy se consigue mercado?', 'No es un supermercado. Tiene aseo y algunos productos para la casa; para alimentos, compara en Éxito, Carulla, Jumbo, Olímpica y D1.'],
  },
  {
    id: 'megatiendas',
    nombre: 'Megatiendas',
    clase: 'supermercado',
    sitio: 'https://www.megatiendas.co',
    conexion: { type: 'vtex', api_root: 'https://www.megatiendas.co' },
    ciudades: ['cartagena'],
    sello: { letra: 'M', fondo: '#0a46b4', texto: '#ffffff' },
    resumen: 'Supermercado de la Costa Caribe.',
    intro: 'Megatiendas es una cadena de supermercados de la Costa Caribe. Aquí se comparan los precios que publica para Cartagena con los de los demás supermercados de la ciudad.',
    consejos: [
      ['Elige Cartagena en el buscador', 'Megatiendas solo aparece en los resultados cuando esa es tu ciudad.'],
      ['Compara por gramo, mililitro o unidad', 'Así un empaque más pequeño no parece más barato de lo que es.'],
    ],
    pregunta: ['¿En qué ciudades se compara Megatiendas?', 'Por ahora, solo en Cartagena. En otras ciudades el buscador muestra las demás tiendas.'],
  },
  {
    id: 'pricesmart',
    nombre: 'PriceSmart',
    clase: 'supermercado',
    sitio: 'https://www.pricesmart.com',
    // Datos públicos del buscador de la tienda.
    conexion: { type: 'pricesmart', account_id: '7024', auth_key: 'ev7libhybjg5h1d1', domain_key: 'pricesmart_bloomreach_io_es', clubs: CLUBES_PRICESMART },
    ciudades: Object.keys(CLUBES_PRICESMART),
    soloSocios: true,
    sinCodigoDeBarras: true,
    promesa: 'qué vende, qué tiene rebajado, cómo comparar sus empaques grandes y qué saber de la membresía.',
    sello: { letra: 'PS', fondo: '#00508f', texto: '#ffffff' },
    resumen: 'Club de compras; requiere membresía.',
    intro: 'PriceSmart es un club de compras: para comprar necesitas su membresía. Vende mercado, aseo, tecnología y hogar, muchas veces en empaques grandes.',
    consejos: [
      ['Compara por unidad, no por empaque', 'Sus paquetes suelen traer más cantidad: mira el precio por gramo, mililitro o unidad.'],
      ['Suma la membresía', 'Ten en cuenta cuánto cuesta y cuánto compras al año antes de decidir.'],
    ],
    pregunta: ['¿Necesito membresía para comprar en PriceSmart?', 'Sí. PriceSmart vende a sus socios, así que para comprar a los precios que ves aquí necesitas una membresía vigente.'],
  },
];
