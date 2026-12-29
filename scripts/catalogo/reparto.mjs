// Ubica un producto en TaxCo: la categoría de la tienda fija la sección (taxonomia/mapeo-*.csv)
// y el título baja a la hoja. Ante la duda el producto se queda en la sección: una PLP con
// menos productos es mejor que una con productos equivocados.

const STOP = new Set('de la el y en para los las del con a o por sin al un una e su otros otras otro otra mas tipo led'.split(' '));
// Sin prototipo: «constructor» en un título devolvía la función interna de JavaScript.
const VARIANTES = {
  __proto__: null,
  champu: 'shampoo', smarphone: 'smartphone',
  dama: 'mujer', caballero: 'hombre', masculino: 'hombre', femenino: 'mujer',
  dog: 'perro', cachorro: 'perro', cachorros: 'perro', canino: 'perro',
  cat: 'gato', gatito: 'gato', gatitos: 'gato', felino: 'gato',
};
// Cómo llaman las tiendas a lo que TaxCo nombra de otra forma.
const ALIAS = {
  'tecnologia/telefonia/celulares-y-telefonos/smartphones': ['celular', 'iphone'],
  'mascotas/perros': ['perro'],
  'mascotas/gatos': ['gato'],
};
// Títulos que nombran la hoja pero son otra cosa: la pasta de tomate es una salsa.
const EXCLUYE = {
  'alimentos-y-bebidas/despensa/pastas-y-salsas/pastas': /^pasta\b.*\b(tomate|ajo|curry)\b/i,
  'automotriz/accesorios-para-motos/cascos-motos': /^(visor|visera|spoiler|pinlock|cachetera|mecanismo|tornillos|bolso|maleta|candado)\b/i,
};
// «Otros accesorios» coincide con cualquier cosa.
const GENERICA = /^(otros|otras|mas)\b|accesorios$/i;
const ENLACES = /\s+[yeo]\s+|,|\//i;

function raiz(palabra) {
  let w = palabra;
  if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.endsWith('z')) w = `${w.slice(0, -1)}c`;
  if (w.length > 5 && /(ic|ad|id|os|iv)[oa]$/.test(w)) w = w.slice(0, -1);
  return w;
}

export function palabras(texto) {
  return String(texto ?? '')
    .normalize('NFD').replace(/[^\x00-\x7f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w))
    .map((w) => raiz(VARIANTES[w] ?? w));
}

const PUBLICO = new Set(palabras('perro gato niño niña hombre mujer bebe adulto'));

// «Collares y correas para perros» → dos bases posibles con el mismo calificador. Si la sección
// ya dice toda la base («Bicicletas para niños» en Bicicletas), el calificador es obligatorio.
function alternativas(nombre, implicitas) {
  const limpio = nombre.replace(/\s+/g, ' ');
  const corte = limpio.indexOf(' para ');
  const base = corte < 0 ? limpio : limpio.slice(0, corte);
  // «Tenis hombre» y «Tenis para hombre» son lo mismo: el público siempre califica.
  const calificador = [...new Set([...(corte < 0 ? [] : palabras(limpio.slice(corte + 6))), ...palabras(base).filter((t) => PUBLICO.has(t))])]
    .filter((t) => !implicitas.has(t));
  const propias = [];
  const implicadas = [];
  for (const parte of base.split(ENLACES)) {
    const todas = palabras(parte).filter((t) => !PUBLICO.has(t));
    const nuevas = todas.filter((t) => !implicitas.has(t));
    if (nuevas.length) propias.push({ base: nuevas, calificador, obligatorio: false });
    else if (todas.length && calificador.length) implicadas.push({ base: todas, calificador, obligatorio: true });
  }
  // En Tenis, «Tenis y zapatillas urbanas» se distingue por lo de urbanas, no por «tenis».
  return propias.length ? propias : implicadas;
}

export function crearRepartidor(nodos) {
  const porSlug = new Map();
  for (const n of Object.values(nodos)) if (!porSlug.has(n.slugPath)) porSlug.set(n.slugPath, n);

  // En cuántas hojas de TaxCo aparece cada palabra: «crema» o «base» solas no dicen nada.
  const frecuencia = new Map();
  for (const n of Object.values(nodos)) {
    if (n.childIds.length) continue;
    for (const t of new Set(palabras(n.name))) frecuencia.set(t, (frecuencia.get(t) ?? 0) + 1);
  }

  const descendientes = (n) => n.childIds.filter((id) => nodos[id]).flatMap((id) => [nodos[id], ...descendientes(nodos[id])]);

  const cache = new Map();
  function candidatas(seccion, conHijos) {
    const clave = `${seccion.id}:${conHijos}`;
    if (cache.has(clave)) return cache.get(clave);
    const implicitas = new Set(palabras(seccion.breadcrumb.join(' ')));
    const lista = [];
    for (const hoja of descendientes(seccion)) {
      if (hoja.childIds.length > 0 !== conHijos) continue;
      if (GENERICA.test(hoja.name)) continue;
      const intermedias = [];
      for (let n = nodos[hoja.parentId]; n && n.id !== seccion.id; n = nodos[n.parentId]) intermedias.push(new Set(palabras(n.name)));
      const nombres = alternativas(hoja.name, implicitas);
      for (const alias of ALIAS[hoja.slugPath] ?? []) nombres.push({ base: palabras(alias), calificador: [], obligatorio: false });
      lista.push({ hoja, nombres, intermedias });
    }
    const repetidas = new Map();
    for (const { nombres } of lista) {
      for (const t of new Set(nombres.flatMap((a) => a.base))) repetidas.set(t, (repetidas.get(t) ?? 0) + 1);
    }
    cache.set(clave, { lista, repetidas });
    return cache.get(clave);
  }

  function puntaje({ base, calificador, obligatorio }, { hoja, intermedias }, repetidas, titulo, enTitulo, tienda, prueba) {
    if (!base.every((t) => enTitulo.has(t) || prueba.has(t))) return 0;
    const posiciones = base.filter((t) => enTitulo.has(t)).map((t) => titulo.indexOf(t));
    const posicion = posiciones.length ? Math.min(...posiciones) : 0;
    if (posicion > 2) return 0; // tarde en el título suele ser sabor, uso o material

    const calificado = calificador.every((t) => enTitulo.has(t) || tienda.has(t));
    if (calificador.length && !calificado && (obligatorio || calificador.some((t) => PUBLICO.has(t)))) return 0;

    const contexto = new Set([...enTitulo, ...tienda, ...base]);
    // Una hoja de niñas exige que el título o la categoría de la tienda digan «niña».
    const publico = [...palabras(hoja.name), ...intermedias.flatMap((nivel) => [...nivel])].filter((t) => PUBLICO.has(t));
    if (publico.length && !publico.some((t) => enTitulo.has(t) || tienda.has(t))) return 0;

    const apoyo = !intermedias.length || intermedias.some((nivel) => [...nivel].some((t) => contexto.has(t)));
    if (!apoyo && base.every((t) => (frecuencia.get(t) ?? 0) >= 4)) return 0;

    let puntos = base.length + base.reduce((suma, t) => suma + 1 / repetidas.get(t), 0) + [1.5, 0.5, 0][posicion];
    if (calificador.length) puntos += calificado ? 0.5 : -0.25;
    return apoyo ? puntos : puntos - 0.5;
  }

  /**
   * @param {string} titulo nombre del producto
   * @param {string} slugPath sección de TaxCo que fijó la categoría de la tienda
   * @param {string} categoriaTienda nombre de esa categoría, solo si la sección se heredó de su madre
   * @param {string} rutaTienda ruta completa en la tienda: de ella solo cuenta el público (hombre, niña…)
   * @returns {{ nodo: object, nivel: 'hoja' | 'seccion' } | null}
   */
  function ubicar(titulo, slugPath, categoriaTienda = '', rutaTienda = '') {
    const seccion = porSlug.get(slugPath);
    if (!seccion) return null;
    if (!seccion.childIds.length) return { nodo: seccion, nivel: 'hoja' };

    const enOrden = palabras(titulo);
    const enTitulo = new Set(enOrden);
    const nombre = new Set(palabras(categoriaTienda));
    const tienda = new Set([...nombre, ...palabras(rutaTienda).filter((t) => PUBLICO.has(t))]);
    // La categoría de la tienda solo prueba algo si nombra una sola cosa: «Vino», no «Arroz y Granos».
    const prueba = /\s[yeo]\s|,/i.test(categoriaTienda) ? new Set() : nombre;

    const elegir = (conHijos) => {
      const { lista, repetidas } = candidatas(seccion, conHijos);
      let mejor = { puntos: 0 };
      let segundo = 0;
      for (const candidata of lista) {
        if (EXCLUYE[candidata.hoja.slugPath]?.test(titulo)) continue;
        const puntos = Math.max(0, ...candidata.nombres.map((a) => puntaje(a, candidata, repetidas, enOrden, enTitulo, tienda, prueba)));
        if (puntos > mejor.puntos) {
          segundo = mejor.puntos;
          mejor = { puntos, nodo: candidata.hoja };
        } else if (puntos > segundo) segundo = puntos;
      }
      // Los nombres de subsección son más generales: «esmalte efecto gel» no es «Snacks y geles».
      return mejor.puntos >= (conHijos ? 2.5 : 1.5) && (segundo === 0 || mejor.puntos - segundo >= 0.35) ? mejor.nodo : null;
    };
    const hoja = elegir(false);
    if (hoja) return { nodo: hoja, nivel: 'hoja' };
    // Sin hoja clara, al menos la subsección: unos tenis de hombre van a «Tenis hombre», no a Calzado.
    return { nodo: elegir(true) ?? seccion, nivel: 'seccion' };
  }

  return { ubicar, porSlug };
}

// Las tiendas publican la garantía extendida como un producto más de la categoría; en Jumbo se
// llama «6M Ge Tv Plasma Lcd Led 1 Hasta 800.000».
export const esServicio = (titulo) => /^\s*(garant[ií]a|\d+\s?m ge)\b/i.test(titulo);

// Secciones donde lo muy barato que no empieza por el nombre del aparato está mal ubicado: Jumbo tiene
// una botella para salsas en «Celulares», y al ordenar por precio salía de primera. No sirve para todo:
// en parlantes o ropa lo barato sí es real.
const APARATOS = [
  'tecnologia/telefonia/celulares-y-telefonos', 'tecnologia/televisores-y-video/smart-tv',
  'tecnologia/computadores/computadores-portatiles', 'tecnologia/computadores/monitores-para-pc',
  'tecnologia/computadores/tablets', 'electrohogar/linea-blanca/refrigeracion/neveras', 'electrohogar/linea-blanca/lavado',
];

/** Productos ({ nombre, slug, precio }) que no son el aparato de su sección. Necesita la tienda entera. */
export function colados(productos) {
  const fuera = new Set();
  for (const seccion of APARATOS) {
    const dentro = productos.filter((p) => p.precio && (p.slug === seccion || p.slug.startsWith(`${seccion}/`)) && !/repuesto|accesorio|prepago/.test(p.slug));
    if (dentro.length < 10) continue;
    const mediana = dentro.map((p) => p.precio).sort((a, b) => a - b)[Math.floor(dentro.length / 2)];
    for (const p of dentro) {
      const aparato = new Set(palabras(p.slug.split('/').slice(2).join(' ').replace(/-/g, ' ')));
      if (p.precio < mediana * 0.15 && !aparato.has(palabras(p.nombre)[0])) fuera.add(p);
    }
  }
  return fuera;
}

// Corta por tramos en vez de sumar letra por letra: con Carulla (32 MB) lo otro pedía más de 400 MB
// y en el VPS el contenedor tiene 768 en total.
export function leerCsv(texto) {
  const filas = [];
  let fila = [];
  let i = 0;
  while (i < texto.length) {
    let celda = '';
    // Una celda entre comillas puede traer comas, saltos y comillas dobles escapadas.
    while (texto[i] === '"') {
      const fin = texto.indexOf('"', i + 1);
      const hasta = fin === -1 ? texto.length : fin;
      celda += texto.slice(i + 1, hasta);
      i = hasta + 1;
      if (texto[i] === '"') celda += '"';
    }
    let fin = i;
    while (fin < texto.length && texto[fin] !== ',' && texto[fin] !== '\n') fin++;
    if (fin > i) celda += texto.slice(i, fin);
    const cierra = texto[fin] !== ',';
    fila.push(cierra ? celda.replace(/\r$/, '') : celda);
    if (cierra) { filas.push(fila); fila = []; }
    i = fin + 1;
  }
  if (fila.length) { fila.push(''); filas.push(fila); }
  return filas;
}
