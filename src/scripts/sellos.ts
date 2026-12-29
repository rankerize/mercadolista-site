// Los distintivos que el servidor deja en la página (`<script id="sellos">` en index.astro):
// así el navegador no descarga las fichas completas de las tiendas.
import type { Sello } from '../lib/fichasTiendas';

const datos = document.querySelector('#sellos')?.textContent;
const SELLOS: Record<string, Sello> = datos ? JSON.parse(datos) : {};

export const selloDe = (tienda: string): Sello => SELLOS[tienda] ?? { letra: '·', fondo: '#0e6a45', texto: '#ffffff' };
