// Dirección de la página de producto: /producto/cafe-juan-valdez-454-g-7707284458406
// Sin dependencias del servidor: también la usa el código que dibuja tarjetas en el navegador.

/** Código sin ceros iniciales, que es como se comparan entre tiendas. */
const clave = (codigo: unknown) => String(codigo ?? '').replace(/\D/g, '').replace(/^0+/, '');

/** Un código de barras de verdad: con su dígito de control y que no sea interno de una tienda. */
export function eanValido(codigo: unknown): string | null {
  const ean = clave(codigo);
  if (ean.length < 8 || ean.length > 14) return null;
  // Las tiendas usan los que empiezan por 2 para lo que pesan ellas mismas: el mismo número es otra cosa en cada una.
  if (/^2\d{12}$|^2\d{7}$/.test(ean)) return null;
  const suma = [...ean.padStart(14, '0')].reduce((t, d, i) => t + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
  return suma % 10 === 0 ? ean : null;
}

export function slugNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
}

/** null si no hay un código con el cual buscarlo en las demás tiendas. */
export function enlaceProducto(codigo: unknown, nombre: string, ciudad = 'bogota'): string | null {
  const ean = eanValido(codigo);
  if (!ean) return null;
  return `/producto/${[slugNombre(nombre), ean].filter(Boolean).join('-')}${ciudad === 'bogota' ? '' : `?ciudad=${encodeURIComponent(ciudad)}`}`;
}

export function eanDeRuta(ruta: string | undefined): string | null {
  return eanValido(ruta?.match(/(?:^|-)(\d{8,14})$/)?.[1]);
}
