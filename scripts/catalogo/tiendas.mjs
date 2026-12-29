// Tiendas VTEX que se copian al catálogo. Mismos ids y direcciones que STORES en
// src/lib/providers/index.ts: Éxito y Carulla se consultan fuera de su dominio público.
//
// filtro: limita la copia. Éxito informa 1.055.051 productos: 768.692 sin precio, unos
// 243.000 de vendedores externos y 43.210 que vende directamente (vendedor 1). Carulla
// informa 970.227 y vende directamente 44.152.
//
// soloConPrecio: Easy tiene 18.288 fichas sin precio de 34.687, y no caben en una consulta.
export const TIENDAS_VTEX = {
  exito: { nombre: 'Éxito', sitio: 'https://www.exito.com', api: 'https://exitocol.vtexcommercestable.com.br', filtro: 'sellerId:1' },
  carulla: { nombre: 'Carulla', sitio: 'https://www.carulla.com', api: 'https://carulla.vtexcommercestable.com.br', filtro: 'sellerId:1' },
  jumbo: { nombre: 'Jumbo', sitio: 'https://www.jumbocolombia.com' },
  olimpica: { nombre: 'Olímpica', sitio: 'https://www.olimpica.com' },
  d1: { nombre: 'D1', sitio: 'https://www.d1.com.co' },
  easy: { nombre: 'Easy', sitio: 'https://www.easy.com.co', soloConPrecio: true },
};

// Alkosto y Ktronix publican su catálogo en Algolia (sync-algolia.mjs).
export const TIENDAS_ALGOLIA = {
  alkosto: { nombre: 'Alkosto', sitio: 'https://www.alkosto.com' },
  ktronix: { nombre: 'Ktronix', sitio: 'https://www.ktronix.com' },
};

// PriceSmart publica su catálogo en Bloomreach (sync-bloomreach.mjs). Mismos datos que STORES en
// src/lib/providers/index.ts. Se copia el club de Salitre, el de Bogotá.
export const TIENDAS_BLOOMREACH = {
  pricesmart: {
    nombre: 'PriceSmart (socios)',
    sitio: 'https://www.pricesmart.com',
    club: '6105',
    buscador: { account_id: '7024', auth_key: 'ev7libhybjg5h1d1', domain_key: 'pricesmart_bloomreach_io_es' },
  },
};

// Falabella es sobre todo vendedores externos. Como en Éxito y Carulla, se copia solo lo que vende
// directamente (unos 29.800 productos). Las categorías madre salen de los filtros de su buscador:
// si abre una nueva, hay que agregarla aquí.
export const TIENDAS_FALABELLA = {
  falabella: {
    nombre: 'Falabella',
    sitio: 'https://www.falabella.com.co',
    vendedor: 'FALABELLA',
    categorias: {
      cat900969: 'Moda',
      CATG36378: 'Accesorios Moda',
      cat5440960: 'Belleza',
      CATG36088: 'Calzado y tenis',
      cat50609: 'Deportes y aire libre',
      cat50745: 'Decohogar',
      cat50480: 'Dormitorio',
      CATG27371: 'Niños y Juguetería',
      CATG36235: 'Ferretería',
      cat50868: 'Tecnología',
      CATG36646: 'Salud',
      cat591073: 'Libros, papelería y celebraciones',
      CATG34915: 'Maletería y viajes',
      CATG36645: 'Cuidado Personal',
      CATG27367: 'Automotriz',
      CATG36647: 'Tecnología para la Belleza',
      CATG36256: 'Herramientas y máquinas',
      cat10270963: 'Muebles y Organización',
      CATG27366: 'Aseo y limpieza',
      cat50511: 'Mundo Bebé',
      cat10490957: 'Música y Pasatiempos',
      CATG27368: 'Cocina y Baño',
      CATG27370: 'Jardín y terraza',
      cat50623: 'Electrohogar',
      CATG27369: 'Construcción',
      cat10781023: 'Alimentos y bebidas',
      cat6890975: 'Mascotas',
      CATG36600: 'Suplementación y Nutrición',
      CATG27373: 'Especiales',
      CATG36255: 'Gasfitería',
      CATG36572: 'Electricidad',
      CATG36257: 'Pinturas',
    },
  },
};

const conMotor = (tiendas, motor) => Object.entries(tiendas).map(([id, tienda]) => [id, { ...tienda, motor }]);
export const TIENDAS = Object.fromEntries([
  ...conMotor(TIENDAS_VTEX, 'vtex'), ...conMotor(TIENDAS_ALGOLIA, 'algolia'), ...conMotor(TIENDAS_FALABELLA, 'falabella'),
  ...conMotor(TIENDAS_BLOOMREACH, 'bloomreach'),
]);
