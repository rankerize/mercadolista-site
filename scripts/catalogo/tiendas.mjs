// Tiendas VTEX que se copian al catálogo. Mismos ids y direcciones que STORES en
// src/lib/providers/index.ts: Éxito y Carulla se consultan fuera de su dominio público.
//
// filtro: limita la copia. Éxito informa 1.055.051 productos: 768.692 sin precio, unos
// 243.000 de vendedores externos y 43.210 que vende directamente (vendedor 1). Carulla
// informa 970.227 y vende directamente 44.152.
export const TIENDAS_VTEX = {
  exito: { nombre: 'Éxito', sitio: 'https://www.exito.com', api: 'https://exitocol.vtexcommercestable.com.br', filtro: 'sellerId:1' },
  carulla: { nombre: 'Carulla', sitio: 'https://www.carulla.com', api: 'https://carulla.vtexcommercestable.com.br', filtro: 'sellerId:1' },
  jumbo: { nombre: 'Jumbo', sitio: 'https://www.jumbocolombia.com' },
  olimpica: { nombre: 'Olímpica', sitio: 'https://www.olimpica.com' },
  d1: { nombre: 'D1', sitio: 'https://www.d1.com.co' },
  easy: { nombre: 'Easy', sitio: 'https://www.easy.com.co' },
};
