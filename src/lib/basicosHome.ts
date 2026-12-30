// Mercado básico del home: leche, huevos, pan… Aquí se compara el mismo tipo y tamaño, no la misma marca:
// de cada tienda queda la opción más barata, con su nombre a la vista.
import copiaInicial from '../data/home-basicos.json';
import { copiaPorCiudad, type CiudadHome } from './ciudadesHome';
import { listaVtex, VTEX, type Articulo } from './tiendasHome';

export interface OpcionBasico {
  ean?: string;
  tienda: string;
  nombre: string;
  producto: string;
  imagen: string;
  precio: number;
  url: string;
}
export interface Basico {
  id: string;
  nombre: string;
  medida: string;
  buscar: string;
  opciones: OpcionBasico[];
}
export interface CopiaBasicos {
  medido_en: string;
  basicos: Basico[];
}

type Unidad = 'g' | 'ml' | 'und';
interface Regla {
  id: string;
  nombre: string;
  medida: string;
  buscar: string;
  /** Cantidad aceptada, de menor a mayor. */
  cantidad: [Unidad, number, number];
  es: RegExp;
  no?: RegExp;
}

const HUEVO = /^huevos?\b/;
const NO_HUEVO = /codorniz|gallina feliz|libre|jaula|campesin|pastoreo|organic/;
export const REGLAS: Regla[] = [
  { id: 'leche-litro', nombre: 'Leche entera', medida: '1 litro', buscar: 'leche entera', cantidad: ['ml', 1000, 1100], es: /^leche\b.*\bentera\b/, no: /polvo|deslactosad|condensad|saborizad/ },
  { id: 'huevos-aa', nombre: 'Huevos AA', medida: '30 unidades', buscar: 'huevos', cantidad: ['und', 30, 30], es: /^huevos?\b.*\baa\b/, no: NO_HUEVO },
  { id: 'pan', nombre: 'Pan tajado', medida: '450 a 500 g', buscar: 'pan tajado', cantidad: ['g', 450, 500], es: /^pan\b.*\btajado\b/, no: /sin gluten|masa madre|artesanal|gourmet|brioche/ },
  { id: 'huevos-aaa', nombre: 'Huevos AAA', medida: '30 unidades', buscar: 'huevos aaa', cantidad: ['und', 30, 30], es: /^huevos?\b.*\baaa\b/, no: NO_HUEVO },
  { id: 'arroz', nombre: 'Arroz blanco', medida: '500 g', buscar: 'arroz', cantidad: ['g', 500, 500], es: /^arroz\b/, no: /integral|parbo|chocolat|chino|arborio|sushi|basmati|jazmin|harina|mezcla/ },
  { id: 'huevos-a', nombre: 'Huevos tipo A', medida: '30 unidades', buscar: 'huevos', cantidad: ['und', 30, 30], es: /^huevos?\b.*\ba\b/, no: NO_HUEVO },
  { id: 'aceite', nombre: 'Aceite de girasol', medida: '900 ml', buscar: 'aceite girasol', cantidad: ['ml', 900, 900], es: /^aceite\b.*\bgirasol\b/ },
  { id: 'leche-900', nombre: 'Leche entera', medida: '900 ml', buscar: 'leche entera', cantidad: ['ml', 900, 900], es: /^leche\b.*\bentera\b/, no: /polvo|deslactosad|condensad|saborizad/ },
  { id: 'azucar', nombre: 'Azúcar', medida: '1 kg', buscar: 'azucar', cantidad: ['g', 1000, 1000], es: /^azucar\b/, no: /organic|pulveriz|light|stevia/ },
  { id: 'cafe', nombre: 'Café molido', medida: '500 g', buscar: 'cafe molido', cantidad: ['g', 500, 500], es: /^cafe\b.*\b(molido|mol)\b/ },
  { id: 'lentejas', nombre: 'Lentejas', medida: '500 g', buscar: 'lenteja', cantidad: ['g', 500, 500], es: /^lentejas?\b/ },
  { id: 'panela', nombre: 'Panela pulverizada', medida: '500 g', buscar: 'panela pulverizada', cantidad: ['g', 500, 500], es: /^panela\b.*\bpulverizada\b/, no: /organic|limon/ },
  { id: 'spaghetti', nombre: 'Espaguetis', medida: '500 g', buscar: 'spaghetti', cantidad: ['g', 500, 500], es: /^(pastas?|spaghetti)\b.*\bspaghetti\b|^spaghetti\b/, no: /integral|salsa|arroz|sin gluten/ },
  { id: 'mantequilla', nombre: 'Mantequilla', medida: '250 g', buscar: 'mantequilla', cantidad: ['g', 250, 250], es: /^mantequilla\b/, no: /mani|clarificada|ghee/ },
];

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const DESAYUNO = ['leche-litro', 'huevos-aa', 'pan', 'cafe', 'mantequilla', 'panela', 'huevos-aaa', 'leche-900', 'azucar', 'huevos-a'];

/** La franja se titula «El desayuno perfecto»: lo del desayuno va antes que el arroz o las lentejas. */
export function desayunoPrimero<T extends { id: string }>(basicos: T[]): T[] {
  const turno = (id: string) => (DESAYUNO.indexOf(id) + 1 || DESAYUNO.length + 1);
  return [...basicos].sort((a, b) => turno(a.id) - turno(b.id));
}

/** Cantidad del título. null si no la dice o si es un paquete de varios. */
export function cantidadDe(nombre: string): { unidad: Unidad; valor: number } | null {
  const n = plano(nombre).replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2');
  const peso = [...n.matchAll(/(\d+(?:\.\d+)?)\s*(kg|kilos?|grs?|gramos|g|ml|litros?|lts?|l)\b/g)];
  const und = [...n.matchAll(/(\d+)\s*(?:unds?|un|unidades|u)\b/g)];
  if (peso.length > 1 || und.length > 1) return null;
  if (peso.length) {
    if (und.length || /\b(paca|pack|paquete|bandeja)\b|\bx\s?\d+\s*x/.test(n)) return null;
    const [, valor, u] = peso[0];
    const factor = /^(k|l)/.test(u) ? 1000 : 1;
    return { unidad: /^(m|l)/.test(u) ? 'ml' : 'g', valor: Math.round(Number(valor) * factor) };
  }
  return und.length ? { unidad: 'und', valor: Number(und[0][1]) } : null;
}

export function cumple(nombre: string, r: Regla): boolean {
  const n = plano(nombre);
  if (!r.es.test(n) || r.no?.test(n) || n.includes('+')) return false;
  const c = cantidadDe(nombre);
  const [unidad, min, max] = r.cantidad;
  return !!c && c.unidad === unidad && c.valor >= min && c.valor <= max;
}

/** La opción más barata de cada tienda, de menor a mayor. */
export function armarBasico(r: Regla, porTienda: { id: string; nombre: string; articulos: Articulo[] }[]): Basico {
  const opciones = porTienda.flatMap(({ id, nombre, articulos }): OpcionBasico[] => {
    const a = articulos.filter((x) => cumple(x.nombre, r)).sort((x, y) => x.precio - y.precio)[0];
    return a ? [{ ean: a.ean, tienda: id, nombre, producto: a.nombre, imagen: a.imagen, precio: a.precio, url: a.url }] : [];
  });
  return { id: r.id, nombre: r.nombre, medida: r.medida, buscar: r.buscar, opciones: opciones.sort((a, b) => a.precio - b.precio) };
}

export async function consultarBasicos(ciudad: CiudadHome): Promise<CopiaBasicos> {
  const tiendas = VTEX.filter((s) => s.id !== 'easy'); // Easy no vende mercado
  const busquedas = [...new Set(REGLAS.map((r) => r.buscar))];
  const leidas = new Map(
    await Promise.all(
      busquedas.map(async (b) => [b, await Promise.all(tiendas.map(async (s) => ({
        id: s.id, nombre: s.name, articulos: await listaVtex(s, `ft=${encodeURIComponent(b)}&O=OrderByTopSaleDESC`, ciudad),
      })))] as const),
    ),
  );
  const basicos = REGLAS.map((r) => armarBasico(r, leidas.get(r.buscar)!)).filter((b) => b.opciones.length > 1);
  if (basicos.length < 4) throw new Error('Las tiendas no devolvieron suficientes básicos');
  return { medido_en: new Date().toISOString(), basicos };
}

export const basicosHome = copiaPorCiudad('los básicos', 'basicos', copiaInicial as CopiaBasicos, consultarBasicos);
