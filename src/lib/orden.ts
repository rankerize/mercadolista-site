// Qué sale primero en una búsqueda: lo que se pidió, y después lo que solo lo menciona.
//
// Ordenar solo por precio ponía una jarra de primera en «nevera» y una funda en «iPhone 15»,
// porque un accesorio casi siempre cuesta menos. Aquí cada oferta recibe un grupo y el precio
// ordena dentro de cada uno. Nada se borra: lo que solo menciona el producto queda al final.
import type { Offer } from './types';
import { SYNONYMS, normalize } from './normalize';

/** 0: es lo que se pidió. 1: es el producto, pero le falta algo de lo escrito. 2: solo lo menciona. */
export type Grupo = 0 | 1 | 2;

type Nombre = Pick<Offer, 'name' | 'brand'>;

/** Con menos ofertas que estas el nombre no distingue nada («Apple», «Salud») y no se separa. */
const MINIMO = 3;
const PROPORCION = 0.1;
/** Desde aquí se entiende que lo escrito es una marca. */
const MARCA = 0.3;

// Unen palabras: lo que va después dice para qué sirve o qué trae, no qué es.
const CORTE = new Set(['para', 'compatible', 'compatibles', 'con', 'sin', 'sabor', 'en', 'tipo', 'marca', 'a']);
const ENLACE = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'x', 'por', 'un', 'una', 'al', 'su', 'lo', 'e', 'o']);

// Delante del producto no cambian lo que es: «Combo televisor», «Cubeta huevos», «Mini nevera».
const NEUTRAS = new Set([
  'combo', 'oferta', 'promo', 'promocion', 'pack', 'pague', 'lleve', 'gratis', 'nuevo', 'nueva', 'original',
  'mini', 'super', 'smart', 'gran', 'maxi', 'ultra', 'premium', 'doble', 'triple', 'baby', 'bebe',
  'bandeja', 'cubeta', 'paca', 'paquete', 'sixpack', 'six', 'docena', 'rollo', 'rollos', 'lata', 'botella', 'garrafa', 'frasco',
  'unidad', 'unidades', 'und', 'libra', 'kilo', 'duo', 'preventa', 'reacondicionado', 'apple',
  'cm', 'mm', 'm', 'pulgada', 'pulgadas', 'pulg', 'l', 'lt', 'lts', 'ml', 'kg', 'g', 'gr', 'w',
  'led', 'oled', 'qled', 'uhd', 'fhd', 'hd', 'full',
  'jarabe', 'tabletas', 'tableta', 'capsulas',
  'lomo', 'lomos', 'lomito', 'lomitos', 'filete', 'filetes', 'trozos', 'tajada', 'tajadas', 'porcion', 'porciones',
]);

// De quien busca: no dicen qué producto es.
const RELLENO = new Set([
  'pulgadas', 'pulgada', 'pulg', 'precio', 'precios', 'barato', 'barata', 'baratos', 'baratas', 'mejor', 'mejores',
  'comprar', 'oferta', 'ofertas', 'economico', 'economica',
]);

// Cosas que se venden para otro producto. Solo cuentan si la búsqueda no las nombra.
const ACCESORIOS = new Set([
  'accesorio', 'accesorios', 'adaptador', 'adhesivo', 'antena', 'base', 'bateria', 'bombillo', 'cable', 'cargador', 'carcasa',
  'bolsa', 'canastilla', 'case', 'control', 'cuchilla', 'correa', 'cover', 'cubierta', 'empaque', 'estuche', 'filtro', 'forro', 'funda', 'garantia', 'jarra',
  'lamina', 'limpiador', 'manija', 'manilla', 'mica', 'mueble', 'organizador', 'protector', 'pulso', 'repuesto', 'soporte', 'sticker', 'tapa',
  'termostato', 'valvula', 'vidrio', 'glass',
].map(raiz));

// Las tiendas escriben «Celular iPhone 15» y también «iPhone 15» a secas. La clave va en singular.
const CLASE: Record<string, string[]> = {
  iphone: ['celular', 'smartphone', 'telefono'],
  smartwatch: ['reloj', 'watch'],
  microonda: ['horno'],
  audifono: ['airpods', 'earpods', 'diadema'],
  pasta: ['espagueti', 'spaghetti', 'macarrones', 'fideos'],
  comida: ['alimento', 'concentrado'],
  tv: ['televisor', 'smart', 'pantalla'],
  televisor: ['tv', 'smart', 'pantalla'],
  portatil: ['computador', 'laptop', 'notebook', 'macbook', 'chromebook'],
  shampoo: ['champu'],
  champu: ['shampoo'],
  yogurt: ['yogur', 'yoghurt'],
};

// Se llaman igual pero son otra cosa. Van después, salvo que la búsqueda diga alguna de estas palabras.
const OTRO_USO: Record<string, RegExp> = {
  nevera: /\b(portatil(es)?|icopor|thermopor|camping|playa|cava|cooler|plegable|medicamentos|maquillaje|juguete|termo|qty|qt|estra|igloo|coleman|tolybrands)\b/,
  // La lavadora secadora es otro aparato: cuesta más y no es lo que pide «lavadora».
  lavadora: /\b(brochas?|maquillaje|juguete|portatil(es)?|autos?|carros?|secadora|lavasecadora|lava seca)\b/,
  microonda: /\b(juguete|sonido|ninos?|ninas?)\b/,
  celular: /\b(kids|juguete|infantil)\b/,
  aspiradora: /\b(infantil|juguete|carros?|autos?)\b/,
  shampoo: /\b(alfombras?|muebles|tapiceria|carros?|autos?|vehiculos?|perros?|gatos?|mascotas?|canino|felino)\b/,
  panal: /\b(adultos?|tena|plenitud|incontinencia|mascotas?|perros?)\b/,
  ventilador: /\b(vapor|bbq|juguete|infantil|coche|carros?|autos?)\b/,
  licuadora: /\b(juguete)\b/,
  portatil: /\b(kit|cepillo|nevera|lavadora|licuadora|ventilador|parlante)\b/,
};
OTRO_USO.champu = OTRO_USO.shampoo;
OTRO_USO.refrigerador = OTRO_USO.nevera;

function raiz(palabra: string): string {
  return palabra.replace(/(?<=..[^aeiou])es$|(?<=..[aeiou])s$/, '').replace(/z$/, 'c');
}

const palabras = (texto: string): string[] => normalize(texto).match(/[a-z0-9]+/g) ?? [];
const conCifra = (palabra: string) => /\d/.test(palabra);

interface Pedido {
  /** Lo que nombra el producto, con sus equivalentes: va antes de «para». */
  nombre: Set<string>;
  /** Todo lo que debería aparecer en el título. */
  todas: string[];
}

function pedido(query: string): Pedido {
  const escritas = palabras(query);
  const corte = escritas.findIndex((p, i) => i > 0 && (p === 'para' || p === 'con'));
  const utiles = (lista: string[]) => lista.filter((p) => !ENLACE.has(p) && !CORTE.has(p) && !RELLENO.has(p));
  const antes = utiles(corte > 0 ? escritas.slice(0, corte) : escritas).filter((p) => !conCifra(p));
  const nombre = new Set<string>();
  for (const palabra of antes) {
    for (const igual of equivalentes(palabra)) nombre.add(igual);
  }
  return { nombre, todas: utiles(escritas) };
}

function equivalentes(palabra: string): string[] {
  const base = raiz(palabra);
  const sinonimos = Object.hasOwn(SYNONYMS, palabra) ? SYNONYMS[palabra] : Object.hasOwn(SYNONYMS, base) ? SYNONYMS[base] : [];
  const clase = Object.hasOwn(CLASE, base) ? CLASE[base] : [];
  return [palabra, ...sinonimos, ...clase].map(raiz);
}

function esSuMarca(nombre: Set<string>, offer: Nombre): boolean {
  const marca = palabras(offer.brand || '').map(raiz);
  return marca.length > 0 && ([...nombre].every((palabra) => marca.includes(palabra)) || [...nombre].join('') === marca.join(''));
}

/** ¿El título nombra el producto pedido, o solo lo menciona? */
function loNombra(buscado: Pedido, offer: Nombre): boolean {
  const { nombre } = buscado;
  const marca = new Set(palabras(offer.brand || ''));
  // «Coca Cola» es solo marca: vale todo lo de ella que no sea un accesorio.
  if (esSuMarca(nombre, offer)) return !esAccesorio(buscado, offer);
  // «Hero Gen 4 - Smartwatch», «JVC | Televisor»: el modelo puede ir antes de la raya.
  const partes = offer.name.split(/\s[-–]\s|\|/);
  return partes.some((parte, i) => (i === 0 || !esAccesorio(buscado, offer)) && empiezaPor(nombre, marca, parte));
}

function empiezaPor(nombre: Set<string>, marca: Set<string>, texto: string): boolean {
  let trasMarca = false;
  for (const palabra of palabras(texto)) {
    const base = raiz(palabra);
    if (nombre.has(base)) {
      // «Samsung soporte…» en «televisor samsung»: la marca sola no dice qué es.
      if (!marca.has(palabra) || nombre.size === 1) return true;
      trasMarca = true;
      continue;
    }
    if (CORTE.has(palabra)) return trasMarca;
    if (ENLACE.has(palabra) || NEUTRAS.has(palabra) || marca.has(palabra) || conCifra(palabra)) continue;
    if (ACCESORIOS.has(base)) return false;
    // «Ariel Doble Poder Detergente»: empieza por la marca pedida y el producto viene después.
    if (!trasMarca) return false;
  }
  return trasMarca;
}

function esAccesorio({ nombre, todas }: Pedido, offer: Nombre): boolean {
  const pedidas = new Set(todas.map(raiz));
  for (const palabra of palabras(offer.name)) {
    const base = raiz(palabra);
    if (ACCESORIOS.has(base) && !pedidas.has(base)) return true;
    if (nombre.has(base)) return false;
    if (palabra === 'para' || palabra === 'compatible') return true;
  }
  return false;
}

function otroUso({ nombre, todas }: Pedido, offer: Nombre): boolean {
  const pedidas = todas.join(' ');
  const titulo = normalize(offer.name);
  return todas.some((palabra) => {
    const regla = nombre.has(raiz(palabra)) && Object.hasOwn(OTRO_USO, raiz(palabra)) ? OTRO_USO[raiz(palabra)] : null;
    return regla !== null && !regla.test(pedidas.replace(palabra, '')) && regla.test(titulo.replace(palabra, ''));
  });
}

/** «iPhone 14» y «etapa 3»: el número va pegado a la palabra; en otro sitio son gigas, unidades o meses. El 16e no es el 16. */
const CON_NUMERO = new Set(['iphone', 'etapa', 'talla', 'paso', 'playstation', 'ps', 'xbox', 'redmi', 'note', 'galaxy']);

function otroNumero({ todas }: Pedido, titulo: string): boolean {
  return todas.some((palabra, i) => {
    const antes = todas[i - 1];
    if (!antes || !/^\d+$/.test(palabra) || !CON_NUMERO.has(antes)) return false;
    const vistos = [...titulo.matchAll(new RegExp(`\\b${antes}\\s*(\\d+e(?![a-z0-9])|\\d+)(?:\\s*[-/ya]\\s*(\\d+)\\b)?`, 'g'))]
      .flatMap((hallado) => [hallado[1], hallado[2]].filter(Boolean));
    return !vistos.includes(palabra);
  });
}

const UNIDAD_KILO = /^(kg|kgs|kilos?)$/;

const kilosPedidos = (todas: string[]) =>
  todas.find((palabra, i) => /^\d+$/.test(palabra) && UNIDAD_KILO.test(todas[i + 1] ?? ''));

const kilosDichos = (texto: string) =>
  [...texto.matchAll(/(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(?:kg|kgs|kilos?)(?![a-z])/g)].map((m) => m[1]);

/** «12 kilos» y «12 Kg» son lo mismo. null si no se pidieron kilos o el título no los dice. */
function mismosKilos(todas: string[], texto: string): boolean | null {
  const pedidos = kilosPedidos(todas);
  if (!pedidos) return null;
  const dichos = kilosDichos(texto);
  return dichos.length ? dichos.includes(pedidos) : null;
}

/** De estas ofertas, las de capacidad más cercana a la pedida; todas si no se pidieron kilos. */
export function deCapacidadCercana<T>(query: string, items: T[], nombre: (item: T) => string): T[] {
  const pedidos = kilosPedidos(pedido(query).todas);
  if (!pedidos) return items;
  const lejos = items.map((item) =>
    Math.min(...kilosDichos(normalize(nombre(item))).map((k) => Math.abs(Number(k.replace(',', '.')) - Number(pedidos)))));
  const menor = Math.min(...lejos);
  return Number.isFinite(menor) ? items.filter((_, i) => lejos[i] === menor) : items;
}

function completo(buscado: Pedido, offer: Nombre): boolean {
  const { todas } = buscado;
  const texto = normalize(`${offer.name} ${offer.brand || ''}`);
  if (otroNumero(buscado, texto)) return false;
  const titulo = new Set(palabras(texto).map(raiz));
  const kilos = mismosKilos(todas, texto);
  if (kilos === false) return false;
  return todas.every((palabra) => {
    if (kilos && UNIDAD_KILO.test(palabra)) return true;
    if (/^\d+$/.test(palabra)) return new RegExp(`(?<![0-9])${palabra}(?![0-9])`).test(texto);
    return equivalentes(palabra).some((igual) => titulo.has(igual)) || (palabra.length >= 5 && texto.includes(raiz(palabra)));
  });
}

/**
 * En aparatos caros, lo que vale menos de la décima parte de lo normal es otra cosa: una nevera de
 * icopor de $20.000, una lavadora plegable. En mercado no aplica: una unidad sí vale la décima parte de la paca.
 */
const APARATO_DESDE = 300_000;

function precioMinimo(precios: number[]): number {
  if (precios.length < 8) return 0;
  const mitad = [...precios].sort((a, b) => a - b)[Math.floor(precios.length / 2)];
  return mitad >= APARATO_DESDE ? mitad / 10 : 0;
}

/** El grupo de cada oferta, en el mismo orden en que llegan. */
export function grupos(query: string, offers: (Nombre & Pick<Offer, 'price'>)[]): Grupo[] {
  const buscado = pedido(query);
  if (buscado.nombre.size === 0) return offers.map(() => 0);
  const nombran = offers.map((offer) => loNombra(buscado, offer));
  const cuantas = nombran.filter(Boolean).length;
  // «Apple» o «Águila Light» son marcas: el título empieza por lo que es, no por ellas.
  const suyas = offers.map((offer) => esSuMarca(buscado.nombre, offer));
  const esMarca = suyas.filter(Boolean).length >= offers.length * MARCA;
  const distingue = !esMarca && cuantas >= MINIMO && cuantas >= offers.length * PROPORCION;
  const lista = offers.map((offer, i): Grupo => {
    if ((distingue ? !nombran[i] : esAccesorio(buscado, offer)) || otroUso(buscado, offer)) return 2;
    // El vodka «Green Apple» no es de Apple.
    if (esMarca && !suyas[i] && offer.brand && !nombran[i]) return 1;
    return completo(buscado, offer) ? 0 : 1;
  });
  const minimo = esMarca ? 0 : precioMinimo(offers.filter((_, i) => lista[i] === 0).map((offer) => offer.price));
  return lista.map((grupo, i) => (grupo === 0 && offers[i].price < minimo ? 1 : grupo));
}
