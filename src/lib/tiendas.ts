// Páginas /tiendas y /tiendas/{tienda}: qué se encuentra en cada tienda y dónde sale más barata.
// Todo sale de los precios guardados cada día (search_pages):
// abrir una de estas páginas nunca consulta a las tiendas.
import { eanValido, enlaceProducto } from './enlaceProducto';
import type { ContenidoSeo } from './guiasDepartamentos';
import { PREGUNTA_PRECIOS } from './guiasDepartamentos';
import { cop } from './normalize';
import { STORE_CARD_NAMES } from './payments';
import { atiende, STORES } from './providers';
import { cacheConfig } from './searchCache';
import { seedSlug } from './searchKeys';
import { SEEDS } from './searchSeeds';
import { isProduct } from './searchSnapshot';
import type { Offer } from './types';

export interface Tienda {
  id: string;
  nombre: string;
  tipo: string;
  sitio: string;
}

const TIPOS: Record<string, string> = {
  supermercado: 'Supermercado',
  drogueria: 'Droguería y salud',
  tecnologia: 'Tecnología y hogar',
  hogar: 'Hogar y construcción',
};

// Las páginas de tienda usan los precios guardados de Bogotá: solo entran las que venden allí.
export const TIENDAS: Tienda[] = STORES.filter((s) => atiende(s, 'bogota')).map((s) => ({
  id: s.id, nombre: s.name, tipo: s.id === 'ktronix' ? 'Tecnología' : TIPOS[s.kind], sitio: s.site,
}));

/** Texto propio de cada tienda. Nada que caduque: los números se calculan con los precios del día. */
const TEXTOS: Record<string, { intro: string; consejos: [string, string][]; pregunta: [string, string] }> = {
  exito: {
    intro: 'Éxito reúne mercado, aseo, tecnología y electrodomésticos en un mismo sitio, así que sirve para comparar tanto una bolsa de arroz como un televisor.',
    consejos: [
      ['Compara también con Carulla', 'Son del mismo grupo y muchos productos cuestan igual en las dos.'],
      ['Mira quién vende', 'Algunos productos los vende y despacha otro comercio dentro del sitio. La ficha lo indica.'],
    ],
    pregunta: ['¿Éxito y Carulla tienen los mismos precios?', 'En muchos productos sí, porque son del mismo grupo, pero no siempre. Abre el producto en Mercado Lista para ver los dos precios juntos.'],
  },
  carulla: {
    intro: 'Carulla es un supermercado con buena variedad de frescos, quesos, panadería y vinos. Aquí se ve cuándo cobra lo mismo que las demás y cuándo conviene mirar otra tienda.',
    consejos: [
      ['Revisa el mismo producto en Éxito', 'Son del mismo grupo: si el precio es igual, decide por el envío.'],
      ['Compara los frescos por peso', 'En carnes, quesos y frutas, mira el precio por gramo o por kilo.'],
    ],
    pregunta: ['¿Carulla es más cara que los demás supermercados?', 'Depende del producto. Las marcas que venden todos se pueden comparar una por una; en los productos propios o de selección, compara por peso con uno parecido.'],
  },
  jumbo: {
    intro: 'Jumbo combina supermercado con hogar, electrodomésticos y tecnología. Varias de sus ofertas tienen dos precios: el normal y otro con la tarjeta de la tienda.',
    consejos: [
      ['Separa los dos precios', 'Mira cuál aplica a cualquier medio de pago y cuál exige la tarjeta.'],
      ['Compara los paquetes por unidad', 'En promociones por cantidad, divide el total entre las unidades que recibes.'],
    ],
    pregunta: ['¿Jumbo y Easy son la misma empresa?', 'Las dos marcas son de Cencosud y comparten tarjeta, pero son tiendas distintas: Jumbo es supermercado y Easy se dedica al hogar y la construcción.'],
  },
  olimpica: {
    intro: 'Olímpica vende mercado, aseo, cuidado personal y electrodomésticos. Sus rebajas cambian con frecuencia, por eso conviene comparar el precio del día.',
    consejos: [
      ['Confirma si es por kilo o por unidad', 'En frutas y verduras, un mismo producto puede venderse de las dos formas.'],
      ['Compara el precio final', 'Un descuento grande no siempre deja el precio más bajo: míralo frente a las otras tiendas.'],
    ],
    pregunta: ['¿Los precios de Olímpica cambian según la ciudad?', 'Pueden cambiar. Los de esta página son de Bogotá; en el buscador puedes elegir otra ciudad.'],
  },
  d1: {
    intro: 'D1 trabaja con un surtido corto y muchas marcas propias. Por eso casi no comparte códigos de barras con las demás tiendas: la comparación justa es por contenido y tipo de producto.',
    consejos: [
      ['Compara por gramo, mililitro o unidad', 'Las marcas propias vienen en tamaños distintos a los de las marcas conocidas.'],
      ['Lee la etiqueta', 'Revisa los ingredientes y el contenido antes de cambiar tu marca habitual.'],
    ],
    pregunta: ['¿Por qué D1 aparece en menos productos?', 'Porque su surtido es más corto que el de un hipermercado y muchas de sus marcas solo se venden allí.'],
  },
  alkosto: {
    intro: 'Alkosto es una de las tiendas para comparar televisores, celulares, computadores y electrodomésticos. Casi todo su catálogo tiene código de barras, así que se puede comparar el mismo modelo.',
    consejos: [
      ['Compara la referencia exacta', 'Dos equipos con nombre parecido pueden cambiar en memoria, tamaño o año.'],
      ['Revisa también Ktronix', 'Son de la misma empresa y suelen tener el mismo precio; puede cambiar la disponibilidad.'],
    ],
    pregunta: ['¿Alkosto y Ktronix tienen los mismos precios?', 'En la mayoría de los productos que comparten, sí: son de la misma empresa. Aun así, revisa los dos, porque pueden cambiar la promoción o la disponibilidad.'],
  },
  ktronix: {
    intro: 'Ktronix se especializa en tecnología: celulares, computadores, audio, video y videojuegos. Aquí puedes ver qué ofrece hoy y si otra tienda tiene el mismo modelo por menos.',
    consejos: [
      ['Confirma la capacidad y la conexión', 'En celulares y portátiles, revisa memoria, almacenamiento y si es 4G o 5G.'],
      ['Compara la garantía', 'Pregunta cuánto dura, quién responde y qué necesitas para reclamarla.'],
    ],
    pregunta: ['¿Qué diferencia hay entre Ktronix y Alkosto?', 'Son de la misma empresa. Ktronix se enfoca en tecnología y Alkosto suma electrodomésticos, hogar y otras categorías.'],
  },
  falabella: {
    intro: 'Falabella vende tecnología, hogar, electrodomésticos, moda y belleza, propia y de otros comercios. Muchos productos muestran un precio normal y otro con su tarjeta.',
    consejos: [
      ['Mira quién vende y despacha', 'En los productos de otros comercios pueden cambiar el envío y la forma de hacer una devolución.'],
      ['No confundas los precios', 'El más bajo puede exigir la Tarjeta CMR. Mercado Lista compara con el precio para cualquier medio de pago.'],
    ],
    pregunta: ['¿Por qué no se dice en qué productos Falabella es la más barata?', 'Porque no publica el código de barras en sus listados y sin él no se puede asegurar que sea el mismo producto. Busca el modelo exacto para comparar sus precios con los de las otras tiendas.'],
  },
  pricesmart: {
    intro: 'PriceSmart es un club de compras: para comprar necesitas su membresía. Vende mercado, aseo, tecnología y hogar, muchas veces en empaques grandes.',
    consejos: [
      ['Compara por unidad, no por empaque', 'Sus paquetes suelen traer más cantidad: mira el precio por gramo, mililitro o unidad.'],
      ['Suma la membresía', 'Ten en cuenta cuánto cuesta y cuánto compras al año antes de decidir.'],
    ],
    pregunta: ['¿Necesito membresía para comprar en PriceSmart?', 'Sí. PriceSmart vende a sus socios, así que para comprar a los precios que ves aquí necesitas una membresía vigente.'],
  },
  easy: {
    intro: 'Easy se dedica al hogar, la construcción, la ferretería y el jardín, y también vende electrodomésticos y productos de aseo.',
    consejos: [
      ['Revisa las medidas', 'En muebles, pisos y accesorios, confirma el tamaño antes de comparar el precio.'],
      ['Suma el envío y la instalación', 'En productos grandes pueden cambiar cuál tienda conviene.'],
    ],
    pregunta: ['¿En Easy se consigue mercado?', 'No es un supermercado. Tiene aseo y algunos productos para la casa; para alimentos, compara en Éxito, Carulla, Jumbo, Olímpica y D1.'],
  },
  mercacentro: {
    intro: 'Mercacentro es una cadena de supermercados con presencia en Ibagué y Bogotá que vende mercado, aseo, electrodomésticos y hogar con catálogo en línea.',
    consejos: [
      ['Compara su marca propia por gramo o litro', 'En granos, arroz y despensa básica suele tener presentaciones familiares que compiten frente a las marcas tradicionales.'],
      ['Revisa cobertura de entrega', 'Su operación principal está en Ibagué y Bogotá; confirma la zona de domicilio antes de pedir.'],
    ],
    pregunta: ['¿En qué ciudades compara Mercado Lista a Mercacentro?', 'En Ibagué y Bogotá. Cuando eliges cualquiera de esas dos ciudades, Mercacentro entra en el buscador y en la lista de compras.'],
  },
  larebaja: {
    intro: 'La Rebaja es una de las redes de droguerías con mayor cobertura en Colombia: vende medicamentos, cuidado personal, bebé, dermocosmética y productos de aseo.',
    consejos: [
      ['Compara cuidado personal con supermercados', 'En champú, pañales y aseo personal el mismo código de barras puede cambiar bastante entre una droguería y un supermercado.'],
      ['Verifica la presentación exacta', 'En medicamentos y suplementos, revisa los miligramos y el número de tabletas o mililitros antes de comparar.'],
    ],
    pregunta: ['¿La Rebaja tiene precios distintos según la ciudad?', 'Sí. Al elegir tu ciudad en Mercado Lista, consultamos el punto de venta asignado a esa zona.'],
  },
  locatel: {
    intro: 'Locatel reúne droguería, cuidado personal, bienestar, nutrición y equipos médicos para el hogar en Colombia.',
    consejos: [
      ['Revisa fórmulas y cuidado del bebé', 'En leches infantiles, pañales y dermocosmética conviene revisar Locatel junto con los supermercados.'],
      ['Confirma si aplica descuento de afiliado', 'Aquí ves el precio publicado para cualquier visitante; confirma en la tienda si tienes beneficios adicionales.'],
    ],
    pregunta: ['¿Qué tipo de productos conviene comparar en Locatel?', 'Cuidado personal, dermocosmética, vitaminas, productos de bebé y equipos de salud en casa, donde muchas veces compite con supermercados y otras droguerías.'],
  },
  colsubsidio: {
    intro: 'Droguerías Colsubsidio ofrece medicamentos, cuidado personal, dermocosmética y productos para bebé con cobertura en Bogotá y varias ciudades del país.',
    consejos: [
      ['Compara el precio al público', 'Mercado Lista muestra el precio publicado en la tienda en línea para cualquier comprador.'],
      ['Revisa disponibilidad en tu ciudad', 'Su tienda web publica inventario por ciudad; elige la tuya en el selector superior para ver el precio vigente.'],
    ],
    pregunta: ['¿Necesito estar afiliado a Colsubsidio para comprar en su droguería?', 'No para comprar a precio público en línea. Algunos beneficios o convenios adicionales se validan directamente en el portal de la droguería.'],
  },
  pepeganga: {
    intro: 'Pepe Ganga es un almacén por departamento enfocado en juguetería, bebé, hogar, cocina, pequeños electrodomésticos y cuidado personal.',
    consejos: [
      ['Compara pequeños electrodomésticos', 'En licuadoras, freidoras de aire y cafeteras suele competir directamente con Alkosto, Éxito y Falabella.'],
      ['Revisa la referencia en juguetería y bebé', 'En coches, sillas y juguetes, confirma el modelo exacto para comparar el mismo artículo.'],
    ],
    pregunta: ['¿Qué categorías se pueden comparar en Pepe Ganga?', 'Electrodomésticos pequeños, cocina, hogar, bebés, juguetería y cuidado personal en todo el país.'],
  },
  homesentry: {
    intro: 'Home Sentry se especializa en artículos para el hogar, cocina, organización, muebles y decoración con envíos a Colombia.',
    consejos: [
      ['Verifica dimensiones y material', 'En muebles, utensilios y organizadores, compara medidas y materiales además del precio.'],
      ['Incluye el costo de envío', 'En artículos voluminosos el flete puede variar según la ciudad de destino.'],
    ],
    pregunta: ['¿Los precios de Home Sentry cambian por ciudad?', 'Su tienda en línea maneja un catálogo único nacional; el envío y los tiempos de entrega dependen de la dirección final.'],
  },
  panamericana: {
    intro: 'Panamericana combina librería y papelería con tecnología, computadores, audífonos, accesorios de oficina y hogar.',
    consejos: [
      ['Compárala en tecnología y oficina', 'En audífonos, teclados, impresoras y sillas de estudio suele competir con Ktronix, Alkosto y Falabella.'],
      ['Revisa la referencia del fabricante', 'En accesorios y tintas, verifica el código exacto para asegurar compatibilidad.'],
    ],
    pregunta: ['¿En Panamericana solo se comparan libros y papelería?', 'No. También tiene un catálogo amplio de tecnología, audio, oficina y hogar que entra en las comparaciones de Mercado Lista.'],
  },
  tugo: {
    intro: 'Tugó es una tienda especializada en muebles, sillas de oficina, iluminación y decoración para el hogar en Colombia.',
    consejos: [
      ['Compara medidas y armado', 'Antes de decidir por precio, revisa si el mueble viene desarmado y si incluye servicio de ensamble.'],
      ['Mira opciones en Easy y Home Sentry', 'En sillas, escritorios y lámparas conviene comparar el diseño y las dimensiones entre tiendas de hogar.'],
    ],
    pregunta: ['¿Tugó publica códigos de barras para comparar el mismo mueble?', 'La mayoría de sus muebles son referencias propias de la marca, así que conviene comparar por tipo de mueble, medidas y materiales.'],
  },
  haceb: {
    intro: 'Haceb es la tienda oficial directa del fabricante colombiano de electrodomésticos: neveras, lavadoras, estufas, hornos y calentadores.',
    consejos: [
      ['Compara directo de fábrica frente a minoristas', 'Muchas veces la misma nevera o lavadora Haceb cambia de precio entre la tienda oficial, Alkosto, Éxito y Falabella.'],
      ['Revisa garantía e instalación', 'Verifica si la instalación o el envío están incluidos al comprar directo en la marca.'],
    ],
    pregunta: ['¿Siempre es más barato comprar directo en Haceb?', 'No siempre: en campañas o con descuentos puntuales un almacén minorista puede tener el mismo modelo más barato. Comparar el código de barras te lo confirma al instante.'],
  },
  alkomprar: {
    intro: 'Alkomprar es una cadena especializada en celulares, televisores, computadores y electrodomésticos con catálogo nacional del mismo grupo de Alkosto y Ktronix.',
    consejos: [
      ['Compara también con Alkosto y Ktronix', 'Aunque comparten grupo y muchas referencias, las promociones y la disponibilidad pueden variar entre los tres sitios.'],
      ['Verifica la referencia exacta', 'Compara capacidad de almacenamiento, pulgadas y código del modelo antes de comprar.'],
    ],
    pregunta: ['¿Alkomprar tiene los mismos precios que Alkosto?', 'En muchos productos sí, pero no siempre coinciden las promociones o el inventario. Mercado Lista te muestra los precios de ambos lado a lado.'],
  },
  homecenter: {
    intro: 'Homecenter (Sodimac) es la tienda líder en mejoramiento del hogar, ferretería, construcción, muebles, jardín y electrohogar en Colombia.',
    consejos: [
      ['Revisa si hay precio con Tarjeta CMR', 'Cuando un artículo tiene descuento exclusivo con Tarjeta CMR, Mercado Lista compara con el precio normal y muestra el de tarjeta aparte.'],
      ['Confirma medidas y despacho', 'En herramientas, muebles y materiales de obra, revisa si el envío o el retiro en tienda conviene más.'],
    ],
    pregunta: ['¿Por qué no se dice en qué productos Homecenter es la más barata?', 'Porque su buscador público no expone código de barras EAN para emparejar automáticamente el mismo artículo; busca la referencia exacta para comparar con Easy, Falabella o Alkosto.'],
  },
  farmatodo: {
    intro: 'Farmatodo combina droguería, dermocosmética, cuidado personal, bebé y conveniencia con precios diferenciados por ciudad en Colombia.',
    consejos: [
      ['Compara con supermercados y otras droguerías', 'En champú, pañales, protectores solares y medicamentos de venta libre el precio cambia con frecuencia entre Farmatodo, Cruz Verde, La Rebaja y los supermercados.'],
      ['Elige tu ciudad antes de comparar', 'Farmatodo publica precios y disponibilidad según la ciudad elegida en Mercado Lista.'],
    ],
    pregunta: ['¿Farmatodo incluye precios de suscripción Prime en la comparación?', 'No. Mercado Lista usa el precio público disponible para cualquier comprador, sin mezclar precios exclusivos de suscripción.'],
  },
  cruzverde: {
    intro: 'Cruz Verde es una de las principales redes de droguerías de Colombia, con medicamentos, dermocosmética, cuidado personal y bienestar.',
    consejos: [
      ['Distingue precio normal y Club Cruz Verde', 'Algunas rebajas exigen estar inscrito en Club Cruz Verde; Mercado Lista compara con el precio público y muestra el precio Club aparte.'],
      ['Verifica disponibilidad en tu ciudad', 'Consultamos el inventario de la zona correspondiente a la ciudad que elegiste.'],
    ],
    pregunta: ['¿Por qué no se dice en qué productos Cruz Verde es la más barata?', 'Porque su catálogo público en línea no expone código de barras EAN; puedes comparar productos equivalentes buscando por marca y presentación.'],
  },
  makro: {
    intro: 'Makro vende mercado, aseo y abarrotes al detal y al por mayor sin necesidad de membresía ni pasaporte, con precios propios por ciudad en Colombia.',
    consejos: [
      ['Compara por gramo, litro o unidad', 'Muchas presentaciones son familiares o multipack: mira el precio unitario para confirmar si realmente ahorras.'],
      ['Revisa promociones por volumen', 'Mercado Lista compara el precio de 1 unidad; en la tienda puedes ver si llevando varias unidades obtienes descuento adicional.'],
    ],
    pregunta: ['¿Necesito pasaporte o membresía para comprar en Makro?', 'No. Makro vende a cualquier comprador tanto por unidad como por volumen, sin membresía.'],
  },
  mercamio: {
    intro: 'Mercamío es una cadena de supermercados con fuerte presencia en Cali y sede en Bogotá, enfocada en mercado, frescos, aseo y despensa diaria.',
    consejos: [
      ['Compáralo en tu lista de mercado', 'En Bogotá y Cali entra automáticamente en la cotización de supermercados para comparar despensa y lácteos.'],
      ['Verifica el peso en frutas y verduras', 'En productos vendidos a granel, confirma el precio por kilo frente a otras tiendas.'],
    ],
    pregunta: ['¿En qué ciudades compara Mercado Lista a Mercamío?', 'En Cali y Bogotá, consultando directamente el inventario y los precios publicados para cada ciudad.'],
  },
};

export interface Ficha {
  nombre: string;
  imagen: string | null;
  precio: number;
  /** Precio anterior que anuncia la tienda. */
  antes: number | null;
  descuento: number;
  /** Página de producto, o la tienda si no hay código de barras. */
  enlace: string;
  externo: boolean;
  /** La siguiente tienda más barata con el mismo código de barras. */
  otra?: { nombre: string; precio: number };
}

export interface ResumenTienda {
  productos: number;
  /** Con el mismo código de barras en otra tienda: en cuántos gana, empata o pierde. */
  comparables: number;
  gana: number;
  empata: number;
  masBarata: Ficha[];
  rebajas: Ficha[];
  /** Sin rebajas anunciadas se muestra una selección del surtido. */
  seleccion: Ficha[];
  colecciones: { slug: string; titulo: string; cuenta: number }[];
}

export interface ResumenTiendas {
  fecha: string;
  tiendas: Record<string, ResumenTienda>;
}

export interface FilaGuardada {
  slug: string;
  title: string;
  offers: Offer[];
  refreshed_at: string;
}

const POR_SECCION = 12;
/** Más del triple suele ser un saldo o un error de la tienda, igual que en las categorías. */
const DIFERENCIA_MAX = 3;
/** Por encima, el «antes» no es creíble. */
const DESCUENTO_MAX = 70;
const semillas = new Map(SEEDS.map((s) => [seedSlug(s), s]));

interface Producto { oferta: Offer; coleccion: string }

const claveDe = (o: Offer) => eanValido(o.ean) ?? o.url;
const descuentoDe = (o: Offer) =>
  o.list_price && o.list_price > o.price ? Math.round((100 * (o.list_price - o.price)) / o.list_price) : 0;

/** Los mejores, sin que una sola colección llene la sección: primero uno de cada una. */
function variados(lista: Producto[]): Offer[] {
  const vueltas = new Map<string, number>();
  return lista
    .map((p, orden) => {
      const vuelta = vueltas.get(p.coleccion) ?? 0;
      vueltas.set(p.coleccion, vuelta + 1);
      return { oferta: p.oferta, vuelta, orden };
    })
    .sort((a, b) => a.vuelta - b.vuelta || a.orden - b.orden)
    .slice(0, POR_SECCION)
    .map((p) => p.oferta);
}

export function resumirTiendas(filas: FilaGuardada[]): ResumenTiendas {
  // Una oferta por tienda y producto: el mismo artículo sale en «Leche» y en «Leche entera».
  const porTienda = new Map<string, Map<string, Producto>>();
  const porEan = new Map<string, Map<string, Offer>>();
  const colecciones = new Map<string, ResumenTienda['colecciones']>();

  for (const fila of filas) {
    const semilla = semillas.get(fila.slug);
    const cuenta = new Map<string, number>();
    for (const oferta of fila.offers) {
      // Sin esto, lo más rebajado de «Celular» son estuches.
      if (!(oferta.price > 0) || (semilla && !isProduct(semilla, oferta))) continue;
      cuenta.set(oferta.store_id, (cuenta.get(oferta.store_id) ?? 0) + 1);
      const productos = porTienda.get(oferta.store_id) ?? new Map<string, Producto>();
      porTienda.set(oferta.store_id, productos);
      const clave = claveDe(oferta);
      const previo = productos.get(clave);
      if (!previo || oferta.price < previo.oferta.price) {
        productos.set(clave, { oferta, coleccion: previo?.coleccion ?? fila.slug });
      }
      const ean = eanValido(oferta.ean);
      if (!ean) continue;
      const tiendas = porEan.get(ean) ?? new Map<string, Offer>();
      porEan.set(ean, tiendas);
      const vista = tiendas.get(oferta.store_id);
      if (!vista || oferta.price < vista.price) tiendas.set(oferta.store_id, oferta);
    }
    for (const [tienda, n] of cuenta) {
      const lista = colecciones.get(tienda) ?? [];
      colecciones.set(tienda, lista);
      if (n >= 3) lista.push({ slug: fila.slug, titulo: fila.title, cuenta: n });
    }
  }

  const tiendas: Record<string, ResumenTienda> = {};
  for (const { id } of TIENDAS) {
    const productos = [...(porTienda.get(id)?.values() ?? [])];
    let comparables = 0;
    let empata = 0;
    let gana = 0;
    const ganados: (Producto & { rival: Offer; ahorro: number })[] = [];
    for (const p of productos) {
      const ean = eanValido(p.oferta.ean);
      const rivales = ean ? [...porEan.get(ean)!.values()].filter((o) => o.store_id !== id) : [];
      if (rivales.length === 0) continue;
      comparables++;
      const rival = rivales.reduce((a, b) => (b.price < a.price ? b : a));
      if (p.oferta.price === rival.price) empata++;
      if (p.oferta.price >= rival.price) continue;
      gana++;
      if (rival.price <= p.oferta.price * DIFERENCIA_MAX) {
        ganados.push({ ...p, rival, ahorro: 1 - p.oferta.price / rival.price });
      }
    }
    ganados.sort((a, b) => b.ahorro - a.ahorro);
    const rivalDe = new Map(ganados.map((g) => [g.oferta, g.rival]));

    const ficha = (o: Offer): Ficha => {
      const producto = enlaceProducto(o.ean, o.name);
      const rival = rivalDe.get(o);
      const descuento = descuentoDe(o);
      const creible = descuento > 0 && descuento <= DESCUENTO_MAX;
      return {
        nombre: o.name, imagen: o.image, precio: o.price,
        antes: creible ? o.list_price : null, descuento: creible ? descuento : 0,
        enlace: producto ?? o.url, externo: !producto,
        otra: rival && { nombre: rival.store_name, precio: rival.price },
      };
    };

    const masBarata = variados(ganados);
    const mostrados = new Set(masBarata);
    const rebajados = productos
      .filter((p) => !mostrados.has(p.oferta) && descuentoDe(p.oferta) >= 5 && descuentoDe(p.oferta) <= DESCUENTO_MAX)
      .sort((a, b) => descuentoDe(b.oferta) - descuentoDe(a.oferta));
    const rebajas = variados(rebajados);

    tiendas[id] = {
      productos: productos.length, comparables, gana, empata,
      masBarata: masBarata.map(ficha),
      rebajas: rebajas.map((o) => ({ ...ficha(o), otra: undefined })),
      seleccion: rebajas.length > 0 ? [] : variados(productos.filter((p) => !mostrados.has(p.oferta))).map(ficha),
      colecciones: (colecciones.get(id) ?? []).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')),
    };
  }

  const fecha = filas.reduce((min, f) => (f.refreshed_at < min ? f.refreshed_at : min), filas[0]?.refreshed_at ?? '');
  return { fecha, tiendas };
}

const num = (n: number) => n.toLocaleString('es-CO');

export function contenidoTienda(tienda: Tienda, r: ResumenTienda | null, fecha: string | null): ContenidoSeo {
  const { nombre, id } = tienda;
  const texto = TEXTOS[id];
  const tarjeta = STORE_CARD_NAMES[id];
  const parrafos = [texto.intro];
  const faqs = [{ question: texto.pregunta[0], answer: texto.pregunta[1] }];

  if (r && fecha && r.comparables >= 10) {
    const pierde = r.comparables - r.gana - r.empata;
    const mejor = r.masBarata[0];
    faqs.unshift({
      question: `¿${nombre} es más barata que las otras tiendas?`,
      answer:
        `Depende del producto. El ${fecha}, en Bogotá, comparamos ${num(r.comparables)} productos de ${nombre} con el mismo código de barras en otra tienda: ` +
        `tuvo el precio más bajo en ${num(r.gana)}, empató en ${num(r.empata)} y otra tienda fue más barata en ${num(pierde)}.` +
        (mejor?.otra ? ` Por ejemplo, ${mejor.nombre} costaba ${cop(mejor.precio)} en ${nombre} y ${cop(mejor.otra.precio)} en ${mejor.otra.nombre}.` : ''),
    });
  }
  faqs.push(
    tarjeta
      ? { question: `¿Necesito la ${tarjeta} para tener estos precios?`, answer: `No para los que se comparan aquí: son los que ${nombre} cobra con cualquier medio de pago. Cuando hay un precio menor con la ${tarjeta}, el buscador lo muestra aparte.` }
      : { question: `¿${nombre} tiene un precio especial con tarjeta?`, answer: `En los precios que consultamos, ${nombre} no publica uno aparte. Lo que ves es el precio normal.` },
    { question: `¿Puedo comprar en ${nombre} desde Mercado Lista?`, answer: `No. Mercado Lista es un comparador independiente: te muestra el precio y te lleva al sitio de ${nombre}, donde se hacen la compra, el envío y los reclamos.` },
    PREGUNTA_PRECIOS,
  );

  return {
    titulo: `Cómo comparar precios en ${nombre}`, tema: nombre, parrafos,
    consejos: texto.consejos.map(([titulo, t]) => ({ titulo, texto: t })), faqs,
  };
}

// La respuesta pesa unos 7 MB: se pide una vez por hora y solo se conserva el resumen.
const HORA = 3_600_000;
let memoria: { vence: number; datos: Promise<ResumenTiendas | null> } | null = null;
let ultimo: ResumenTiendas | null = null;

async function leer(): Promise<ResumenTiendas | null> {
  const config = cacheConfig();
  if (!config) return null;
  const res = await fetch(
    `${config.url}/rest/v1/search_pages?city=eq.bogota&indexable=is.true&order=slug&limit=1000&select=slug,title,offers,refreshed_at`,
    { headers: { apikey: config.key, Authorization: `Bearer ${config.key}` }, signal: AbortSignal.timeout(10_000) },
  );
  if (!res.ok) throw new Error(String(res.status));
  const filas = (await res.json()) as FilaGuardada[];
  return filas.length > 0 ? resumirTiendas(filas) : null;
}

/** null si no hay precios guardados; si la base falla, lo último que se leyó. */
export function resumenTiendas(): Promise<ResumenTiendas | null> {
  if (memoria && memoria.vence > Date.now()) return memoria.datos;
  const entrada = { vence: Date.now() + HORA, datos: Promise.resolve(ultimo) };
  entrada.datos = leer().then(
    (r) => (ultimo = r ?? ultimo),
    (err) => {
      console.error('Tiendas: no se leyeron los precios guardados:', err instanceof Error ? err.message : err);
      entrada.vence = Date.now() + 60_000;
      return ultimo;
    },
  );
  memoria = entrada;
  return entrada.datos;
}
