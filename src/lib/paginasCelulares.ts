// Páginas donde tienen sentido la guía y las preguntas sobre comprar un celular.

const RAICES = [
  'tecnologia/telefonia/celulares-y-telefonos',
  'tecnologia/celulares',
  'tecnologia/celular-smartphone-128gb',
];

// Cuelgan de las anteriores, pero no son celulares o los consejos no les aplican.
const EXCLUIDAS = [
  'tecnologia/telefonia/celulares-y-telefonos/celulares-basicos',
  'tecnologia/telefonia/celulares-y-telefonos/repuestos-de-celulares',
  'tecnologia/celulares/accesorios',
  'tecnologia/celulares/audifonos',
  'tecnologia/celulares/smartwatches',
];

const dentroDe = (ruta: string, base: string) => ruta === base || ruta.startsWith(`${base}/`);

/** `ruta` va sin `/categoria/`: «tecnologia/celulares/samsung». */
export function esPaginaDeCelulares(ruta: string): boolean {
  if (ruta === 'tecnologia/telefonia') return true;
  return RAICES.some((r) => dentroDe(ruta, r)) && !EXCLUIDAS.some((e) => dentroDe(ruta, e));
}
