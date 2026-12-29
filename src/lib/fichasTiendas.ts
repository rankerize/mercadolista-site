// La ficha de cada tienda: el único lugar donde se describe. De aquí salen el buscador, el inicio,
// el pie, /tiendas, los colores, el sitemap, los textos legales y llms.txt.
// Para sumar una tienda: docs/tecnica/agregar-una-tienda.md. tests/fichasTiendas.test.ts avisa si falta algo.
// Sin importaciones con valor: scripts/generate-sitemap.mjs lo carga directamente con Node.
import type { AlgoliaStoreConfig } from './providers/algolia';
import type { FalabellaStoreConfig } from './providers/falabella';
import type { CanaveralStoreConfig } from './providers/canaveral';
import type { CruzverdeStoreConfig } from './providers/cruzverde';
import type { ElSuperStoreConfig } from './providers/elsuper';
import type { FarmatodoStoreConfig } from './providers/farmatodo';
import type { HomecenterStoreConfig } from './providers/homecenter';
import type { LaVaquitaStoreConfig } from './providers/lavaquita';
import type { MakroStoreConfig } from './providers/makro';
import type { MercamioStoreConfig } from './providers/mercamio';
import type { PricesmartStoreConfig } from './providers/pricesmart';
import type { VtexStoreConfig } from './providers/vtex';

type Propio<T> = Omit<T, 'id' | 'name' | 'kind' | 'site'>;
/** Cómo se consultan sus precios. Un sistema nuevo necesita su conector en `providers/`. */
export type Conexion =
  | ({ type: 'vtex' } & Propio<VtexStoreConfig>)
  | ({ type: 'algolia' } & Propio<AlgoliaStoreConfig>)
  | ({ type: 'falabella' } & Propio<FalabellaStoreConfig>)
  | ({ type: 'pricesmart' } & Propio<PricesmartStoreConfig>)
  | ({ type: 'canaveral' } & Propio<CanaveralStoreConfig>)
  | ({ type: 'cruzverde' } & Propio<CruzverdeStoreConfig>)
  | ({ type: 'elsuper' } & Propio<ElSuperStoreConfig>)
  | ({ type: 'farmatodo' } & Propio<FarmatodoStoreConfig>)
  | ({ type: 'homecenter' } & Propio<HomecenterStoreConfig>)
  | ({ type: 'lavaquita' } & Propio<LaVaquitaStoreConfig>)
  | ({ type: 'makro' } & Propio<MakroStoreConfig>)
  | ({ type: 'mercamio' } & Propio<MercamioStoreConfig>);

/** Distintivo: la inicial con los colores de la marca. No son los logos. */
export interface Sello { letra: string; fondo: string; texto: string }

export interface FichaTienda {
  id: string;
  nombre: string;
  clase: 'supermercado' | 'drogueria' | 'tecnologia' | 'hogar';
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
  /** Tarjeta o club con el que publica un precio aparte. */
  tarjeta?: string;
  /** Qué buscar en su muestra diaria, si lo de su clase (`MUESTRA` en `tiendas.ts`) no le sirve. */
  muestra?: string[];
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

// Tiendas de Makro que venden a cualquier persona, sin pasaporte.
const TIENDAS_MAKRO = { bogota: '08ABO', medellin: '05SJU', cali: '03VLI', barranquilla: '04VSA', cartagena: '10CAR', pereira: '07DQU', cucuta: '15CUC', ibague: '09IBA', 'santa-marta': '14STA', villavicencio: '12VVC' };

const SEDES_MERCAMIO = { cali: '662826745eebe692946dc9a6', bogota: '662806b75eebe692946dc9a4' };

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
    id: 'makro',
    nombre: 'Makro',
    clase: 'supermercado',
    sitio: 'https://tienda.makro.com.co',
    conexion: { type: 'makro', client_id: 'MAKRO', stores: TIENDAS_MAKRO },
    ciudades: Object.keys(TIENDAS_MAKRO),
    sello: { letra: 'Mk', fondo: '#003b71', texto: '#ffd100' },
    resumen: 'Supermercado al detal y por mayor, sin membresía, con precios por ciudad.',
    intro: 'Makro vende mercado, aseo y abarrotes al detal y al por mayor sin necesidad de membresía ni pasaporte, con precios propios por ciudad en Colombia.',
    consejos: [
      ['Compara por gramo, litro o unidad', 'Muchas presentaciones son familiares o multipack: mira el precio unitario para confirmar si realmente ahorras.'],
      ['Revisa promociones por volumen', 'Mercado Lista compara el precio de 1 unidad; en la tienda puedes ver si llevando varias unidades obtienes descuento adicional.'],
    ],
    pregunta: ['¿Necesito pasaporte o membresía para comprar en Makro?', 'No. Makro vende a cualquier comprador tanto por unidad como por volumen, sin membresía.'],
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
    id: 'alkomprar',
    nombre: 'Alkomprar',
    clase: 'tecnologia',
    sitio: 'https://www.alkomprar.com',
    conexion: { type: 'algolia', home_url: 'https://www.alkomprar.com/' },
    sello: { letra: 'Ak', fondo: '#f7d500', texto: '#144014' },
    resumen: 'Celulares, televisores, computadores y electrodomésticos; del grupo de Alkosto y Ktronix.',
    intro: 'Alkomprar es una cadena especializada en celulares, televisores, computadores y electrodomésticos con catálogo nacional del mismo grupo de Alkosto y Ktronix.',
    consejos: [
      ['Compara también con Alkosto y Ktronix', 'Aunque comparten grupo y muchas referencias, las promociones y la disponibilidad pueden variar entre los tres sitios.'],
      ['Verifica la referencia exacta', 'Compara capacidad de almacenamiento, pulgadas y código del modelo antes de comprar.'],
    ],
    pregunta: ['¿Alkomprar tiene los mismos precios que Alkosto?', 'En muchos productos sí, pero no siempre coinciden las promociones o el inventario. Mercado Lista te muestra los precios de ambos lado a lado.'],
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
    id: 'homecenter',
    nombre: 'Homecenter',
    clase: 'hogar',
    sitio: 'https://www.homecenter.com.co',
    conexion: { type: 'homecenter' },
    sinCodigoDeBarras: true,
    promesa: 'rebajas de hoy, herramientas y hogar para comparar con otras tiendas y qué revisar antes de comprar.',
    tarjeta: 'Tarjeta CMR',
    muestra: ['Taladro', 'Silla', 'Pintura', 'Lámpara', 'Nevera', 'Lavadora', 'Escalera', 'Comedor'],
    sello: { letra: 'HC', fondo: '#ffdd00', texto: '#002d72' },
    resumen: 'Mejoramiento del hogar, herramientas, muebles y electrohogar con Tarjeta CMR.',
    intro: 'Homecenter (Sodimac) vende mejoramiento del hogar, ferretería, construcción, muebles, jardín y electrohogar.',
    consejos: [
      ['Revisa si hay precio con Tarjeta CMR', 'Cuando un artículo tiene descuento exclusivo con Tarjeta CMR, Mercado Lista compara con el precio normal y muestra el de tarjeta aparte.'],
      ['Confirma medidas y despacho', 'En herramientas, muebles y materiales de obra, revisa si el envío o el retiro en tienda conviene más.'],
    ],
    pregunta: ['¿Por qué no se dice en qué productos Homecenter es la más barata?', 'Porque su buscador público no expone código de barras EAN para emparejar automáticamente el mismo artículo; busca la referencia exacta para comparar con Easy, Falabella o Alkosto.'],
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
    id: 'farmatodo',
    nombre: 'Farmatodo',
    clase: 'drogueria',
    sitio: 'https://www.farmatodo.com.co',
    conexion: { type: 'farmatodo', app_id: 'VCOJEYD2PO', api_key: 'eb9544fe7bfe7ec4c1aa5e5bf7740feb', index: 'products-colombia' },
    sello: { letra: 'Ft', fondo: '#005cb9', texto: '#ffffff' },
    resumen: 'Droguería, dermocosmética y cuidado personal con precios por ciudad.',
    intro: 'Farmatodo combina droguería, dermocosmética, cuidado personal, bebé y conveniencia con precios diferenciados por ciudad en Colombia.',
    consejos: [
      ['Compara con supermercados y otras droguerías', 'En champú, pañales, protectores solares y medicamentos de venta libre el precio cambia con frecuencia entre Farmatodo, Cruz Verde, La Rebaja y los supermercados.'],
      ['Elige tu ciudad antes de comparar', 'Farmatodo publica precios y disponibilidad según la ciudad elegida en Mercado Lista.'],
    ],
    pregunta: ['¿Farmatodo incluye precios de suscripción Prime en la comparación?', 'No. Mercado Lista usa el precio público disponible para cualquier comprador, sin mezclar precios exclusivos de suscripción.'],
  },
  {
    id: 'cruzverde',
    nombre: 'Cruz Verde',
    clase: 'drogueria',
    sitio: 'https://www.cruzverde.com.co',
    conexion: { type: 'cruzverde', api_root: 'https://api.cruzverde.com.co' },
    sinCodigoDeBarras: true,
    promesa: 'rebajas de hoy, productos de droguería y cuidado personal, y diferencias entre precio público y Club Cruz Verde.',
    tarjeta: 'Club Cruz Verde',
    sello: { letra: 'CV', fondo: '#0c7636', texto: '#ffffff' },
    resumen: 'Droguería y cuidado personal, con precio público y precio Club Cruz Verde.',
    intro: 'Cruz Verde es una red nacional de droguerías con medicamentos, dermocosmética, cuidado personal y bienestar.',
    consejos: [
      ['Distingue precio normal y Club Cruz Verde', 'Algunas rebajas exigen estar inscrito en Club Cruz Verde; Mercado Lista compara con el precio público y muestra el precio Club aparte.'],
      ['Verifica disponibilidad en tu ciudad', 'Consultamos el inventario de la zona correspondiente a la ciudad que elegiste.'],
    ],
    pregunta: ['¿Por qué no se dice en qué productos Cruz Verde es la más barata?', 'Porque su catálogo público en línea no expone código de barras EAN; puedes comparar productos equivalentes buscando por marca y presentación.'],
  },
  {
    id: 'larebaja',
    nombre: 'La Rebaja',
    clase: 'drogueria',
    sitio: 'https://www.larebajavirtual.com',
    conexion: { type: 'vtex', api_root: 'https://www.larebajavirtual.com' },
    sello: { letra: 'LR', fondo: '#d4000d', texto: '#ffffff' },
    resumen: 'Medicamentos, cuidado personal, bebé y aseo.',
    intro: 'La Rebaja es una red nacional de droguerías: vende medicamentos, cuidado personal, bebé, dermocosmética y productos de aseo.',
    consejos: [
      ['Compara cuidado personal con supermercados', 'En champú, pañales y aseo personal el mismo código de barras puede cambiar bastante entre una droguería y un supermercado.'],
      ['Verifica la presentación exacta', 'En medicamentos y suplementos, revisa los miligramos y el número de tabletas o mililitros antes de comparar.'],
    ],
    pregunta: ['¿La Rebaja tiene precios distintos según la ciudad?', 'Sí. Al elegir tu ciudad en Mercado Lista, consultamos el punto de venta asignado a esa zona.'],
  },
  {
    id: 'locatel',
    nombre: 'Locatel',
    clase: 'drogueria',
    sitio: 'https://www.locatelcolombia.com',
    conexion: { type: 'vtex', api_root: 'https://www.locatelcolombia.com' },
    sello: { letra: 'L', fondo: '#007a33', texto: '#ffffff' },
    resumen: 'Droguería, bienestar, nutrición y equipos médicos para el hogar.',
    intro: 'Locatel reúne droguería, cuidado personal, bienestar, nutrición y equipos médicos para el hogar en Colombia.',
    consejos: [
      ['Revisa fórmulas y cuidado del bebé', 'En leches infantiles, pañales y dermocosmética conviene revisar Locatel junto con los supermercados.'],
      ['Confirma si aplica descuento de afiliado', 'Aquí ves el precio publicado para cualquier visitante; confirma en la tienda si tienes beneficios adicionales.'],
    ],
    pregunta: ['¿Qué tipo de productos conviene comparar en Locatel?', 'Cuidado personal, dermocosmética, vitaminas, productos de bebé y equipos de salud en casa, donde muchas veces compite con supermercados y otras droguerías.'],
  },
  {
    id: 'colsubsidio',
    nombre: 'Droguerías Colsubsidio',
    clase: 'drogueria',
    sitio: 'https://www.drogueriascolsubsidio.com',
    conexion: { type: 'vtex', api_root: 'https://www.drogueriascolsubsidio.com' },
    ciudades: ['bogota', 'barranquilla', 'bucaramanga', 'cartagena', 'santa-marta', 'villavicencio', 'manizales'],
    sello: { letra: 'Co', fondo: '#005fa3', texto: '#ffdd00' },
    resumen: 'Medicamentos, cuidado personal y productos para bebé.',
    intro: 'Droguerías Colsubsidio ofrece medicamentos, cuidado personal, dermocosmética y productos para bebé con cobertura en Bogotá y varias ciudades del país.',
    consejos: [
      ['Compara el precio al público', 'Mercado Lista muestra el precio publicado en la tienda en línea para cualquier comprador.'],
      ['Revisa disponibilidad en tu ciudad', 'Su tienda web publica inventario por ciudad; elige la tuya en el selector superior para ver el precio vigente.'],
    ],
    pregunta: ['¿Necesito estar afiliado a Colsubsidio para comprar en su droguería?', 'No para comprar a precio público en línea. Algunos beneficios o convenios adicionales se validan directamente en el portal de la droguería.'],
  },
  {
    id: 'pepeganga',
    nombre: 'Pepe Ganga',
    clase: 'hogar',
    sitio: 'https://www.pepeganga.com',
    conexion: { type: 'vtex', api_root: 'https://www.pepeganga.com' },
    muestra: ['Juguete', 'Coche para bebé', 'Muñeca', 'Freidora de aire', 'Licuadora', 'Olla', 'Sartén', 'Bicicleta'],
    sello: { letra: 'PG', fondo: '#d40028', texto: '#ffffff' },
    resumen: 'Juguetería, bebé, hogar y pequeños electrodomésticos.',
    intro: 'Pepe Ganga es un almacén por departamento enfocado en juguetería, bebé, hogar, cocina, pequeños electrodomésticos y cuidado personal.',
    consejos: [
      ['Compara pequeños electrodomésticos', 'En licuadoras, freidoras de aire y cafeteras suele competir directamente con Alkosto, Éxito y Falabella.'],
      ['Revisa la referencia en juguetería y bebé', 'En coches, sillas y juguetes, confirma el modelo exacto para comparar el mismo artículo.'],
    ],
    pregunta: ['¿Qué categorías se pueden comparar en Pepe Ganga?', 'Electrodomésticos pequeños, cocina, hogar, bebés, juguetería y cuidado personal en todo el país.'],
  },
  {
    id: 'homesentry',
    nombre: 'Home Sentry',
    clase: 'hogar',
    sitio: 'https://www.homesentry.co',
    conexion: { type: 'vtex', api_root: 'https://www.homesentry.co', regional: false },
    muestra: ['Silla', 'Olla', 'Sartén', 'Vajilla', 'Organizador', 'Cortina', 'Lámpara', 'Toalla'],
    sello: { letra: 'HS', fondo: '#1f4e79', texto: '#ffffff' },
    resumen: 'Artículos de hogar, cocina, muebles y organización.',
    intro: 'Home Sentry se especializa en artículos para el hogar, cocina, organización, muebles y decoración con envíos a Colombia.',
    consejos: [
      ['Verifica dimensiones y material', 'En muebles, utensilios y organizadores, compara medidas y materiales además del precio.'],
      ['Incluye el costo de envío', 'En artículos voluminosos el flete puede variar según la ciudad de destino.'],
    ],
    pregunta: ['¿Los precios de Home Sentry cambian por ciudad?', 'Su tienda en línea maneja un catálogo único nacional; el envío y los tiempos de entrega dependen de la dirección final.'],
  },
  {
    id: 'panamericana',
    nombre: 'Panamericana',
    clase: 'tecnologia',
    tipo: 'Librería, oficina y tecnología',
    sitio: 'https://www.panamericana.com.co',
    conexion: { type: 'vtex', api_root: 'https://www.panamericana.com.co', regional: false },
    muestra: ['Cuaderno', 'Audífonos inalámbricos', 'Portátil', 'Impresora', 'Silla de oficina', 'Libro', 'Televisor', 'Colores'],
    sello: { letra: 'P', fondo: '#f36f21', texto: '#1a0a00' },
    resumen: 'Librería, papelería, oficina y tecnología.',
    intro: 'Panamericana combina librería y papelería con tecnología, computadores, audífonos, accesorios de oficina y hogar.',
    consejos: [
      ['Compárala en tecnología y oficina', 'En audífonos, teclados, impresoras y sillas de estudio suele competir con Ktronix, Alkosto y Falabella.'],
      ['Revisa la referencia del fabricante', 'En accesorios y tintas, verifica el código exacto para asegurar compatibilidad.'],
    ],
    pregunta: ['¿En Panamericana solo se comparan libros y papelería?', 'No. También tiene un catálogo amplio de tecnología, audio, oficina y hogar que entra en las comparaciones de Mercado Lista.'],
  },
  {
    id: 'tugo',
    nombre: 'Tugó',
    clase: 'hogar',
    tipo: 'Muebles y decoración',
    sitio: 'https://www.tugo.co',
    conexion: { type: 'vtex', api_root: 'https://www.tugo.co', regional: false },
    sinCodigoDeBarras: true,
    muestra: ['Silla', 'Mesa', 'Escritorio', 'Lámpara', 'Sofá', 'Comedor', 'Cama', 'Cojín'],
    sello: { letra: 'T', fondo: '#222222', texto: '#ffffff' },
    resumen: 'Muebles, sillas, iluminación y decoración.',
    intro: 'Tugó es una tienda especializada en muebles, sillas de oficina, iluminación y decoración para el hogar en Colombia.',
    consejos: [
      ['Compara medidas y armado', 'Antes de decidir por precio, revisa si el mueble viene desarmado y si incluye servicio de ensamble.'],
      ['Mira opciones en Easy y Home Sentry', 'En sillas, escritorios y lámparas conviene comparar el diseño y las dimensiones entre tiendas de hogar.'],
    ],
    pregunta: ['¿Tugó publica códigos de barras para comparar el mismo mueble?', 'La mayoría de sus muebles son referencias propias de la marca, así que conviene comparar por tipo de mueble, medidas y materiales.'],
  },
  {
    id: 'haceb',
    nombre: 'Haceb',
    clase: 'hogar',
    tipo: 'Electrodomésticos',
    sitio: 'https://www.haceb.com',
    conexion: { type: 'vtex', api_root: 'https://www.haceb.com', regional: false },
    sello: { letra: 'H', fondo: '#006d9e', texto: '#ffffff' },
    resumen: 'Tienda oficial de los electrodomésticos Haceb.',
    intro: 'Haceb es la tienda oficial directa del fabricante colombiano de electrodomésticos: neveras, lavadoras, estufas, hornos y calentadores.',
    consejos: [
      ['Compara directo de fábrica frente a minoristas', 'Muchas veces la misma nevera o lavadora Haceb cambia de precio entre la tienda oficial, Alkosto, Éxito y Falabella.'],
      ['Revisa garantía e instalación', 'Verifica si la instalación o el envío están incluidos al comprar directo en la marca.'],
    ],
    pregunta: ['¿Siempre es más barato comprar directo en Haceb?', 'No siempre: en campañas o con descuentos puntuales un almacén minorista puede tener el mismo modelo más barato. Comparar el código de barras te lo confirma al instante.'],
  },
  {
    id: 'megatiendas',
    nombre: 'Megatiendas',
    clase: 'supermercado',
    sitio: 'https://www.megatiendas.co',
    conexion: { type: 'vtex', api_root: 'https://www.megatiendas.co' },
    ciudades: ['cartagena', 'barranquilla', 'santa-marta'],
    sello: { letra: 'M', fondo: '#0a46b4', texto: '#ffffff' },
    resumen: 'Supermercado de la Costa Caribe.',
    intro: 'Megatiendas es una cadena de supermercados de la Costa Caribe. Aquí se comparan los precios que publica para Cartagena, Barranquilla y Santa Marta con los de los demás supermercados.',
    consejos: [
      ['Elige tu ciudad en el buscador', 'Megatiendas aparece en los resultados de Cartagena, Barranquilla y Santa Marta, y los precios pueden cambiar entre ellas.'],
      ['Compara por gramo, mililitro o unidad', 'Así un empaque más pequeño no parece más barato de lo que es.'],
    ],
    pregunta: ['¿En qué ciudades se compara Megatiendas?', 'En Cartagena, Barranquilla y Santa Marta. En otras ciudades el buscador muestra las demás tiendas.'],
  },
  {
    id: 'euro',
    nombre: 'Euro Supermercados',
    clase: 'supermercado',
    sitio: 'https://www.eurosupermercados.com.co',
    conexion: { type: 'vtex', api_root: 'https://www.eurosupermercados.com.co' },
    ciudades: ['medellin'],
    sello: { letra: 'Eu', fondo: '#004b93', texto: '#ffdd00' },
    resumen: 'Supermercado regional de Medellín.',
    intro: 'Euro Supermercados vende mercado, frescos y aseo en Medellín. Aquí se comparan sus precios con los de las cadenas nacionales y con los demás supermercados de la ciudad.',
    consejos: [
      ['Elige Medellín en el buscador', 'Euro solo aparece en los resultados cuando esa es tu ciudad.'],
      ['Compara también con La Vaquita', 'Las dos venden en Medellín y comparten muchas marcas de despensa.'],
    ],
    pregunta: ['¿En qué ciudades se compara Euro Supermercados?', 'Por ahora, solo en Medellín. En otras ciudades el buscador muestra las demás tiendas.'],
  },
  {
    id: 'lavaquita',
    nombre: 'La Vaquita',
    clase: 'supermercado',
    sitio: 'https://vaquitaexpress.com.co',
    conexion: { type: 'lavaquita' },
    ciudades: ['medellin'],
    sello: { letra: 'LV', fondo: '#bf101e', texto: '#ffffff' },
    resumen: 'Supermercado regional de Medellín.',
    intro: 'La Vaquita es un supermercado de Medellín con venta en línea de despensa, lácteos, frescos y aseo. Aquí puedes ver cuándo gana frente a las cadenas grandes.',
    consejos: [
      ['Fíjate en el tamaño del empaque', 'Algunas presentaciones son pequeñas: el precio por gramo o mililitro dice cuál conviene.'],
      ['Elige Medellín en el buscador', 'La Vaquita solo aparece en los resultados cuando esa es tu ciudad.'],
    ],
    pregunta: ['¿La Vaquita aparece en la lista de compras?', 'Sí, cuando tu ciudad es Medellín: entra en la comparación junto con los demás supermercados.'],
  },
  {
    id: 'canaveral',
    nombre: 'Supertiendas Cañaveral',
    clase: 'supermercado',
    sitio: 'https://www.domicilioscanaveral.com',
    conexion: { type: 'canaveral', client_id: 'CANAVERAL', store_reference: '020' },
    ciudades: ['cali'],
    sello: { letra: 'Cñ', fondo: '#007f38', texto: '#ffffff' },
    resumen: 'Supermercado regional de Cali.',
    intro: 'Supertiendas Cañaveral es una cadena de supermercados de Cali. Sus productos empacados publican código de barras, así que se comparan uno a uno con los de las otras tiendas de la ciudad.',
    consejos: [
      ['Compara los empaques grandes por kilo', 'En arroz y leche en polvo suele vender presentaciones familiares: mira el precio por kilo.'],
      ['Revisa también Mercamío', 'Las dos venden en Cali y el precio del mismo producto puede cambiar.'],
    ],
    pregunta: ['¿En qué ciudades se compara Cañaveral?', 'Por ahora, solo en Cali. En otras ciudades el buscador muestra las demás tiendas.'],
  },
  {
    id: 'mercamio',
    nombre: 'Mercamío',
    clase: 'supermercado',
    sitio: 'https://www.mercamio.com',
    conexion: { type: 'mercamio', business_id: 'mercamio', offices: SEDES_MERCAMIO },
    ciudades: Object.keys(SEDES_MERCAMIO),
    sello: { letra: 'Mm', fondo: '#252b79', texto: '#ffffff' },
    resumen: 'Supermercado de Cali con venta también en Bogotá.',
    intro: 'Mercamío es una cadena de supermercados de Cali, con venta también en Bogotá, de mercado, frescos, aseo y despensa diaria.',
    consejos: [
      ['Compáralo en tu lista de mercado', 'En Bogotá y Cali entra automáticamente en la cotización de supermercados para comparar despensa y lácteos.'],
      ['Verifica el peso en frutas y verduras', 'En productos vendidos a granel, confirma el precio por kilo frente a otras tiendas.'],
    ],
    pregunta: ['¿En qué ciudades compara Mercado Lista a Mercamío?', 'En Cali y Bogotá, consultando directamente el inventario y los precios publicados para cada ciudad.'],
  },
  {
    id: 'mercacentro',
    nombre: 'Mercacentro',
    clase: 'supermercado',
    sitio: 'https://www.mercacentro.com',
    conexion: { type: 'vtex', api_root: 'https://www.mercacentro.com', regional: false },
    ciudades: ['ibague', 'bogota'],
    sello: { letra: 'Mc', fondo: '#d71920', texto: '#ffffff' },
    resumen: 'Supermercado regional de Ibagué con venta también en Bogotá.',
    intro: 'Mercacentro es una cadena de supermercados con presencia en Ibagué y Bogotá que vende mercado, aseo, electrodomésticos y hogar con catálogo en línea.',
    consejos: [
      ['Compara su marca propia por gramo o litro', 'En granos, arroz y despensa básica suele tener presentaciones familiares que compiten frente a las marcas tradicionales.'],
      ['Revisa cobertura de entrega', 'Su operación principal está en Ibagué y Bogotá; confirma la zona de domicilio antes de pedir.'],
    ],
    pregunta: ['¿En qué ciudades compara Mercado Lista a Mercacentro?', 'En Ibagué y Bogotá. Cuando eliges cualquiera de esas dos ciudades, Mercacentro entra en el buscador y en la lista de compras.'],
  },
  {
    id: 'mercaldas',
    nombre: 'Mercaldas',
    clase: 'supermercado',
    sitio: 'https://www.mercaldas.com',
    conexion: { type: 'vtex', api_root: 'https://www.mercaldas.com', regional: false },
    ciudades: ['manizales', 'pereira'],
    sello: { letra: 'Ml', fondo: '#ffd100', texto: '#1a1a1a' },
    resumen: 'Supermercado regional del Eje Cafetero.',
    intro: 'Mercaldas es una cadena de supermercados del Eje Cafetero. Aquí se comparan los precios de su tienda en línea con los de las cadenas nacionales en Manizales y Pereira.',
    consejos: [
      ['Confirma la entrega en tu ciudad', 'Su tienda en línea usa un solo catálogo: revisa que el producto se despache a Manizales o a Pereira.'],
      ['Compara por gramo, mililitro o unidad', 'Así un empaque más pequeño no parece más barato de lo que es.'],
    ],
    pregunta: ['¿En qué ciudades se compara Mercaldas?', 'En Manizales y Pereira. En otras ciudades el buscador muestra las demás tiendas.'],
  },
  {
    id: 'elsuper',
    nombre: 'El Súper',
    clase: 'supermercado',
    sitio: 'https://elsuper.com.co',
    conexion: { type: 'elsuper', collection: 'elsuper' },
    ciudades: ['bucaramanga'],
    sello: { letra: 'ES', fondo: '#0d1858', texto: '#fcd116' },
    resumen: 'Supermercado regional de Bucaramanga.',
    intro: 'El Súper es un supermercado de Bucaramanga con venta en línea de mercado, aseo y despensa. Aquí se ve en qué productos cobra menos que las cadenas nacionales.',
    consejos: [
      ['Divide los paquetes entre sus unidades', 'En sixpacks y combos, compara el precio de cada unidad con el del producto suelto.'],
      ['Elige Bucaramanga en el buscador', 'El Súper solo aparece en los resultados cuando esa es tu ciudad.'],
    ],
    pregunta: ['¿En qué ciudades se compara El Súper?', 'Por ahora, solo en Bucaramanga. En otras ciudades el buscador muestra las demás tiendas.'],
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
