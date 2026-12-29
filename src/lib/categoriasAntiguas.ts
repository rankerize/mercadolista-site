// Las categorías de mercado de la primera estructura (lacteos, despensa, frutas…) se unieron con la
// nueva: cada una lleva con un 301 a la página que la reemplaza. La lista es un JSON para que el
// generador de sitemaps también la use.
import destinos from '../data/categorias-antiguas.json';

export const CATEGORIAS_ANTIGUAS: Record<string, string> = destinos;

/** A dónde lleva una ruta antigua, sin «/categoria/»; una desconocida va a donde vaya su sección. */
export function destinoAntiguo(ruta: string): string | null {
  const partes = ruta.split('/').filter(Boolean);
  for (; partes.length > 0; partes.pop()) {
    const clave = partes.join('/');
    if (Object.hasOwn(CATEGORIAS_ANTIGUAS, clave)) return CATEGORIAS_ANTIGUAS[clave];
  }
  return null;
}
