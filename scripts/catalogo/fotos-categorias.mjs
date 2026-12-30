// Escoge una foto por categoría entre los productos que tiene adentro y la guarda en src/data/fotos-categorias.json.
// Uso: node scripts/catalogo/fotos-categorias.mjs <contenedor>      (solo lee la base)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const contenedor = process.argv[2];
if (!contenedor) throw new Error('Falta el contenedor del catálogo');
const leer = (sql) => JSON.parse(
  execFileSync('docker', ['exec', contenedor, 'psql', '-U', 'postgres', '-Atc', `select coalesce(json_agg(t), '[]') from (${sql}) t`], { maxBuffer: 1 << 29 }),
);

const plano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const INTIMO = /durex|lubricante a base|sex|erotic|vibrador|dildo|\banal|\bplug\b|preservativo|condon|lubricante intimo|estimulador|bondage/;

const categorias = leer('select id, madre_id, nombre, slug from categorias');
const productos = leer(`
  select p.categoria_id as cat, p.nombre, count(distinct o.tienda_id) as tiendas,
         (array_agg(o.imagen order by array_position(array['exito','jumbo','carulla','easy','olimpica'], o.tienda_id) nulls last, o.visto_en desc))[1] as foto
  from productos p join ofertas o on o.producto_id = p.id
  where o.activa and o.imagen is not null and p.categoria_id is not null group by p.id`).filter((p) => !INTIMO.test(plano(p.nombre)));

const VACIAS = new Set(['para', 'otros', 'otras', 'accesorios', 'articulos', 'productos', 'demas', 'todo']);
const raices = (t) => plano(t).split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !VACIAS.has(p)).map((p) => p.replace(/(es|s)$/, ''));
const SECUNDARIO = /\b(repuesto|accesorio|funda|combo|kit|soporte|estuche|forro|protector|juguete|set|cable|adaptador)s?\b/;
// Tampoco ropa interior ni vestidos de baño infantiles: las fotos muestran niños.
const RESERVADAS = /(ropa-interior|vestidos-de-bano|pantys?|boxer)[^/]*(nin|beb|infantil)|(nin|beb|infantil).*(ropa-interior|vestidos-de-bano|panty|boxer)|sex|erotic|lubricantes-intimos|preservativo|condon/;

// Nombre del producto que se busca cuando el de la categoría no alcanza o lo que tiene adentro está mal clasificado.
const BUSCAR = {
  'aseo-y-limpieza/accesorios-de-cocina': 'desinfectante frutas',
  'aseo-y-limpieza/aseo-industrial': 'carro limpieza',
  'aseo-y-limpieza/aseo-industrial/cambiadores-de-panales-para-bebe': 'cambiador pared',
  'aseo-y-limpieza/aseo-industrial/carros-de-aseo': 'carro limpieza',
  'aseo-y-limpieza/aseo-industrial/detergentes-y-limpiadores-industriales': 'detergente industrial',
  'aseo-y-limpieza/aseo-industrial/dispensadores': 'dispensador jabon',
  'aseo-y-limpieza/aseo-industrial/escobas-y-palas-industriales': 'escoba',
  'aseo-y-limpieza/aseo-industrial/limpiavidrios-y-plumeros': 'limpiavidrio',
  'aseo-y-limpieza/aseo-industrial/mopas-y-secapisos-industriales': 'mopa',
  'automotriz/motos': 'moto electrica',
  'belleza-higiene-y-salud/salud/equipos-ortopedicos': 'baston muleta',
  'calzado/accesorios-para-calzado': 'plantilla',
  'construccion/protecciones-para-puertas-y-ventanas': 'persiana',
  'deportes-y-aire-libre/ejercicio-y-fitness': 'banda elastica',
  'deportes-y-aire-libre/skate-scooter-y-patines': 'patineta',
  'dormitorio/camas-nido': 'cama nido',
  'electricidad/complementos-para-electricidad': 'caja electrica',
  'electricidad/herramientas-para-el-electricista': 'pelacable',
  'electricidad/herramientas-y-complementos-electricos': 'multimetro',
  'electricidad/portalamparas-y-soquetes': 'plafon',
  'ferreteria/cerraduras-y-herrajes': 'cerradura',
  'ferreteria/cerraduras-y-herrajes/herrajes-para-muebles-y-closet': 'bisagra',
  'ferreteria/ropa-y-proteccion/zapatos-de-seguridad': 'bota seguridad',
  'gasfiteria/canerias-tubos-y-fitting/canerias': 'tubo pvc',
  'gasfiteria/cocina': 'griferia lavaplatos',
  'musica-y-pasatiempos/arte-y-manualidades': 'acuarela',
  'musica-y-pasatiempos/instrumentos-musicales': 'guitarra',
  'tecnologia/fotografia/accesorios-de-fotografia': 'tripode',
};
// Sin productos adentro. Buscar por el nombre de la categoría trae muchos errores: solo se hace en las que ya se revisaron a la vista.
const REVISADAS = new Set(`
accesorios-moda/bolsos/carteras/bolsos-de-mano
accesorios-moda/gorras-y-gorros/gorras-para-ninos
accesorios-moda/mas-accesorios-moda/guantes
accesorios-moda/mas-accesorios-moda/guantes/guantes-para-mujer
accesorios-moda/mas-accesorios-moda/llaveros
accesorios-moda/mas-accesorios-moda/sombreros
accesorios-moda/relojes/relojes-deportivos/relojes-deportivos-para-mujer
accesorios-moda/relojes/relojes-para-nina
accesorios-moda/relojes/relojes-para-ninos
alimentos-y-bebidas/bebidas-y-licores/destilados/pisco
alimentos-y-bebidas/bebidas-y-licores/espumantes/vino-espumoso-moscato
alimentos-y-bebidas/bebidas-y-licores/espumantes/vino-espumoso-rose
alimentos-y-bebidas/congelados/carnes-congeladas/pavo-congelado
alimentos-y-bebidas/congelados/carnes-congeladas/res-congelado/churrasco
aseo-y-limpieza/lavalozas-y-limpiadores/otros-limpiadores
aseo-y-limpieza/limpieza-de-pisos-y-superficies/lustramuebles
automotriz/accesorios-para-carro/accesorios-de-exterior-para-autos/antenas
automotriz/accesorios-para-motos/intercomunicadores
automotriz/audio-y-video-para-carros/pantallas-para-auto
automotriz/herramientas-y-equipos-mecanico/embudos
automotriz/herramientas-y-equipos-mecanico/organizadores-de-herramientas
automotriz/liquidos-y-lubricantes/anticorrosivos
automotriz/repuestos-y-autopartes/inversores-de-corriente
belleza-higiene-y-salud/cuidado-capilar/termoprotectores
belleza-higiene-y-salud/salud/alimentos-nutricionales/aminoacidos
belleza-higiene-y-salud/salud/equipos-e-insumos-medicos/insumos-medicos/jeringa
belleza-higiene-y-salud/salud/equipos-ortopedicos/equipos-de-movilidad/bastones-ortopedicos
belleza-higiene-y-salud/salud/equipos-ortopedicos/soportes-ortopedicos/rodilleras
belleza-higiene-y-salud/salud/equipos-ortopedicos/soportes-ortopedicos/tobilleras
belleza-higiene-y-salud/salud/monitores-de-salud/balanzas
belleza-higiene-y-salud/salud/monitores-de-salud/oximetros
belleza-higiene-y-salud/salud/vitaminas/melatonina
belleza-higiene-y-salud/tecnologia-para-la-belleza/masajeador-facial
calzado-y-tenis/zapatos/zapatos-hombre/botines-hombre
calzado-y-tenis/zapatos/zapatos-hombre/zapatos-casual-hombre
calzado-y-tenis/zapatos/zapatos-mujer/mocasines
calzado-y-tenis/zapatos/zapatos-mujer/zapatos-de-agua
cocina-y-bano/bano/wc-sanitarios/bidet
cocina-y-bano/cocina/muebles-de-cocina/mueble-aereo-de-cocina
construccion/maquinarias-y-herramientas-constructor/llanas
construccion/materiales-de-construccion/materiales-de-obra-pesada/yesos
construccion/materiales-de-construccion/tubos-y-perfiles-metalicos/perfil-c
construccion/materiales-de-construccion/tubos-y-perfiles-metalicos/perfiles-de-aluminio
construccion/pisos-y-revestimientos/molduras-para-pisos-y-techos/cornisas
construccion/pisos-y-revestimientos/mosaicos-y-decorados/mosaicos
construccion/techos-y-aislantes/aislantes-termicos-y-acusticos/espuma-expansiva
decohogar/menaje/menaje-cocina/cuchillos-y-tablas/afilador-de-cuchillos
decohogar/menaje/menaje-cocina/maquinas-de-pasta
decohogar/menaje/menaje-cocina/reposteria/asadera
decohogar/menaje/menaje-cocina/termos/termos
decohogar/menaje/menaje-cocina/termos/termos-de-agua
decohogar/menaje/menaje-comedor/vasos-y-copas/hieleras
deportes-y-aire-libre/ciclismo/accesorios-para-bicicletas/portabicicletas
deportes-y-aire-libre/ciclismo/bicicletas/bicicletas-bmx
deportes-y-aire-libre/ciclismo/bicicletas/bicicletas-todo-terreno
deportes-y-aire-libre/deportes-colectivos/futbol/guayos
deportes-y-aire-libre/deportes-de-raqueta/padel/pelota-de-padel
deportes-y-aire-libre/deportes-de-raqueta/tenis/raqueta-de-tenis
deportes-y-aire-libre/fitness-y-gimnasio-en-casa/multigimnasio/bicicletas-estaticas
deportes-y-aire-libre/fitness/running/tenis-running
deportes-y-aire-libre/outdoor/accesorios-outdoor/binoculares
deportes-y-aire-libre/patinetas-skate-y-patines/skateboard
dormitorio/colchones/colchon-super-king
dormitorio/habitacion-para-ninos/decoracion-infantil/cortinas
dormitorio/habitacion-para-ninos/decoracion-infantil/lamparas-infantiles
dormitorio/habitacion-para-ninos/decoracion-infantil/marcos-de-fotos
dormitorio/habitacion-para-ninos/ropa-de-cama-infantil/mantas-infantiles
electricidad/enchufes/adaptadores
electrohogar/equipamiento-industrial/electrodomesticos-industrial/cafetera-profesional
ferreteria/cerraduras-y-herrajes/chapas-de-puerta-y-cerraduras/cerraduras-de-interior
ferreteria/cerraduras-y-herrajes/llaves
gasfiteria/bombas-de-agua-y-motobombas/bombas-presurizadoras
gasfiteria/bombas-de-agua-y-motobombas/equipos-hidroneumaticos
gasfiteria/herramientas-y-complementos/congeladores
herramientas-y-maquinas/accesorios-de-herramientas-electricas/accesorios-para-taladros-y-atornilladores/sierra-copa
herramientas-y-maquinas/herramientas-electricas-e-inalambricas/esmeriles/esmeril-angular
herramientas-y-maquinas/herramientas-manuales/caimanes
herramientas-y-maquinas/herramientas-manuales/cortatubos
herramientas-y-maquinas/maquinarias-y-complementos/soldadoras-y-complementos/soldadoras
jardin-y-terraza/asadores-y-accesorios/carbon
jardin-y-terraza/herramientas-de-jardin/barretas
jardin-y-terraza/jardin/decoracion-de-exterior/buzones
jardin-y-terraza/jardin/decoracion-de-exterior/follaje-artificial
jardin-y-terraza/maquinaria-de-jardin/accesorios-para-maquinaria-de-jardin/sopladores
jardin-y-terraza/maquinaria-de-jardin/podadoras
jardin-y-terraza/piscinas-spa-e-inflables/bombas-y-equipos-de-piscinas/bombas-de-piscina
jardin-y-terraza/piscinas-spa-e-inflables/inflables-y-juegos-para-piscina/flotadores-e-inflables
jardin-y-terraza/piscinas-spa-e-inflables/toallas-de-playa
muebles-y-organizacion/muebles/living-sala-de-estar/mesas-centro-auxiliares-y-arrimos/mesas-fijas
muebles-y-organizacion/muebles/living-sala-de-estar/sofas-y-sillones/juegos-de-sala
muebles-y-organizacion/muebles/muebles-de-comedor/vitrinas
muebles-y-organizacion/organizacion/organizacion-de-dormitorio/bolsas-al-vacio
muebles-y-organizacion/organizacion/organizacion-de-dormitorio/colgadores
muebles-y-organizacion/organizacion/organizacion-de-dormitorio/relojes-despertadores
mundo-bebe/higiene-y-salud/aspiradores-nasales
mundo-bebe/higiene-y-salud/cepillos-de-dientes-bebe
mundo-bebe/higiene-y-salud/humificadores
mundo-bebe/lactancia-y-alimentacion/accesorios-de-lactancia/calentador-de-teteros
mundo-bebe/lactancia-y-alimentacion/mordedores
musica-y-pasatiempos/arte-y-manualidades/pistola-de-silicona
ninos-y-jugueteria/escolares/uniformes-escolares/uniformes-escolares-ninas/blusas
ninos-y-jugueteria/escolares/uniformes-escolares/uniformes-escolares-ninas/camisetas
ninos-y-jugueteria/escolares/uniformes-escolares/uniformes-escolares-ninas/delantales
ninos-y-jugueteria/escolares/uniformes-escolares/uniformes-escolares-ninos/camisas
ninos-y-jugueteria/escolares/uniformes-escolares/uniformes-escolares-ninos/camisetas
ninos-y-jugueteria/escolares/uniformes-escolares/uniformes-escolares-ninos/chaquetas
ninos-y-jugueteria/juegos-de-exterior/mesas-de-juego
ninos-y-jugueteria/juguetes/alfombras-de-juegos
ninos-y-jugueteria/juguetes/figuras-de-accion-y-coleccionables/figuras-de-animales
ninos-y-jugueteria/juguetes/juegos-de-exterior/billar-ping-pong-y-futbolin/futbolin
ninos-y-jugueteria/juguetes/juegos-de-exterior/patinetas-skate-y-patines/patinetas
ninos-y-jugueteria/juguetes/juguetes-educativos/juguetes-didacticos/cocinas-de-juguete
ninos-y-jugueteria/juguetes/yoyos
ninos-y-jugueteria/moda-infantil/ropa-para-ninas/ropa-interior-ninas/camisetas-nina
servicios-e-intangibles/licencias-y-cd-keys/licencias
tecnologia/audio/accesorios-audio/microfonos
tecnologia/audio/equipos-de-sonido-y-karaokes/grabadoras
tecnologia/audio/hi-fi/microfonos-de-estudio
tecnologia/audio/hi-fi/parlantes-hi-fi
tecnologia/computadores/impresoras-y-tintas/impresoras/impresoras-termicas
tecnologia/smart-home/camaras-de-seguridad-y-vigilancia/camaras-ip-y-wifi
tecnologia/smartwatch/gafas-inteligentes
tecnologia/zona-gamer/computacion-gamer/gabinete-gamer
tecnologia/zona-gamer/computacion-gamer/monitores-gamer
tecnologia/zona-gamer/computacion-gamer/portatiles-gamer
tecnologia/zona-gamer/gaming/consolas-portatiles
`.trim().split('\n'));
// Lo de adentro está mal clasificado y no hay con qué reemplazarlo: se quedan con el ícono.
const SIN_FOTO = new Set([
  'belleza-higiene-y-salud/salud/alimentos-nutricionales/snacks-y-geles',
  'ferreteria/cerraduras-y-herrajes/herrajes-para-muebles-y-closet/accesorios-para-muebles',
  'ferreteria/cerraduras-y-herrajes/herrajes-para-muebles-y-closet/accesorios-para-muebles/accesorios-y-repuestos-para-muebles',
  'ninos-y-jugueteria/juguetes/disfraces/disfraces-mujer',
  'ninos-y-jugueteria/juguetes/disfraces/disfraces-para-ninos',
  'belleza-higiene-y-salud/cuidado-capilar/cuidado-y-coloracion-de-la-barba',
  'ferreteria/seguridad/control-de-acceso',
  'ferreteria/tornillos-clavos-y-fijaciones/conectores-y-accesorios-para-madera',
  'musica-y-pasatiempos/instrumentos-musicales/accesorios-musicales',
]);
const porCategoria = Map.groupBy(productos, (p) => p.cat);
const hijas = Map.groupBy(categorias, (c) => c.madre_id);

/** Los productos que mejor representan la categoría: se llaman como ella y están en más tiendas. */
function propios(c) {
  const claves = raices(c.nombre);
  const secundarioVale = SECUNDARIO.test(plano(c.nombre));
  return (porCategoria.get(c.id) ?? []).map((p) => {
    const nombre = plano(p.nombre);
    const coinciden = claves.filter((k) => nombre.includes(k)).length / (claves.length || 1);
    return {
      foto: p.foto,
      puntos: coinciden * 6 + (claves[0] && nombre.startsWith(claves[0]) ? 3 : 0) + Math.min(p.tiendas, 4) - (!secundarioVale && SECUNDARIO.test(nombre) ? 4 : 0),
    };
  }).sort((a, b) => b.puntos - a.puntos).slice(0, 4).map((p) => p.foto);
}

/** Sin productos adentro: los de toda la base cuyo nombre empieza como la categoría y trae todas sus palabras. */
const conNombre = productos.map((p) => ({ ...p, plano: plano(p.nombre) })).sort((a, b) => b.tiendas - a.tiendas || a.plano.length - b.plano.length);
function parecidos(nombre) {
  const claves = raices(nombre);
  if (!claves.length) return [];
  const palabras = claves.map((k) => new RegExp(`\\b${k}(e?s)?\\b`));
  const vale = SECUNDARIO.test(plano(nombre));
  return conNombre
    .filter((p) => p.plano.startsWith(claves[0]) && palabras.every((r) => r.test(p.plano)) && (vale || !SECUNDARIO.test(p.plano)))
    .slice(0, 4).map((p) => p.foto);
}

const cuenta = new Map();
const contar = (c) => {
  const n = (porCategoria.get(c.id)?.length ?? 0) + (hijas.get(c.id) ?? []).reduce((s, h) => s + contar(h), 0);
  cuenta.set(c.id, n);
  return n;
};
(hijas.get(null) ?? []).forEach(contar);

const pequena = (url) => url.replace(/\/ids\/(\d+)(-\d+-\d+)?\//, '/ids/$1-200-200/');
const vivas = new Map();
async function carga(url) {
  if (!vivas.has(url)) {
    vivas.set(url, fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'Mozilla/5.0' } })
      .then(async (r) => r.ok && /^image\//.test(r.headers.get('content-type') ?? '') && (await r.arrayBuffer()).byteLength > 900)
      .catch(() => false));
  }
  return vivas.get(url);
}

const elegidas = {};
const fijas = new Set();
const cola = categorias.filter((c) => !RESERVADAS.test(c.slug) && !SIN_FOTO.has(c.slug));
await Promise.all(Array.from({ length: 24 }, async () => {
  for (let c; (c = cola.pop());) {
    const buscar = BUSCAR[c.slug];
    const opciones = buscar ? parecidos(buscar) : porCategoria.has(c.id) ? propios(c) : REVISADAS.has(c.slug) ? parecidos(c.nombre) : [];
    for (const foto of opciones.map(pequena)) if (await carga(foto)) { elegidas[c.id] = foto; if (buscar) fijas.add(c.id); break; }
  }
}));

// Una categoría madre muestra la foto de su hija con más productos.
const heredar = (c) => {
  const mejores = [...(hijas.get(c.id) ?? [])].sort((a, b) => cuenta.get(b.id) - cuenta.get(a.id)).map(heredar).filter(Boolean);
  if (mejores[0] && !fijas.has(c.id)) elegidas[c.id] = mejores[0];
  return elegidas[c.id];
};
(hijas.get(null) ?? []).forEach(heredar);

const salida = fileURLToPath(new URL('../../src/data/fotos-categorias.json', import.meta.url));
fs.writeFileSync(salida, JSON.stringify(Object.fromEntries(Object.entries(elegidas).sort(([a], [b]) => (a < b ? -1 : 1))), null, 0).replaceAll('","', '",\n"') + '\n');
const sinBuscada = categorias.filter((c) => BUSCAR[c.slug] && !fijas.has(c.id)).map((c) => c.slug);
if (sinBuscada.length) console.log('Sin producto para lo que se busca a mano:', sinBuscada.join(', '));
console.log(`✓ ${Object.keys(elegidas).length} de ${categorias.length} categorías con foto`);
