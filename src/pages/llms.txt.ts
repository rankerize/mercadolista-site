// Describe el sitio a los asistentes de IA. La lista de tiendas sale de sus fichas.
import type { APIRoute } from 'astro';
import plantilla from '../data/llms.txt?raw';
import { findCity } from '../lib/cities';
import { FICHAS, type FichaTienda } from '../lib/fichasTiendas';

const lista = new Intl.ListFormat('es', { type: 'conjunction' });
const linea = (f: FichaTienda) =>
  `- **${f.nombre}**: ${f.resumen}${f.ciudades ? ` Solo en ${lista.format(f.ciudades.map((c) => findCity(c).name))}.` : ''}`;
const grupo = (titulo: string, clases: FichaTienda['clase'][]) =>
  [`### ${titulo}`, ...FICHAS.filter((f) => clases.includes(f.clase)).map(linea)].join('\n');

export const GET: APIRoute = () =>
  new Response(
    plantilla.replace('{{tiendas}}', () => [grupo('Supermercados y Consumo Masivo', ['supermercado']), grupo('Droguerías y Salud', ['drogueria']), grupo('Tecnología y Hogar', ['tecnologia', 'hogar'])].join('\n\n')),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } },
  );
