// Palabras mal escritas, pegadas o separadas de más en una búsqueda.
// El diccionario sale de los títulos de las tiendas (`scripts/busquedas/vocabulario.mjs`), así que
// conoce las marcas. Aquí solo se propone: `searchCache.ts` decide según lo que encuentre cada una.
import datos from '../data/vocabulario.json';
import { STOPWORDS, stripAccents } from './normalize';

const PALABRAS = new Map<string, number>(Object.entries(datos.palabras));
const PARES = new Map<string, number>(Object.entries(datos.pares));
const CONOCIDAS = new Set<string>(datos.conocidas);

/** Una palabra rara que suena igual que otra mucho más usada es un error: «shampo», «yogurth». */
const VECES_MAS = 20;
const MINIMO_CERCANA = 10;
/** Con dos letras cambiadas hay que estar más seguro. */
const MINIMO_LEJANA = 40;
/** En palabras cortas casi todo se parece a algo: solo se propone lo muy común. */
const MINIMO_CORTA = 300;

const limpia = (palabra: string) => stripAccents(palabra).toLowerCase();

/** Cómo suena en Colombia: «serveza» y «cerveza» dan lo mismo. */
export function sonido(palabra: string): string {
  return palabra
    .replace(/sh/g, 'ch')
    .replace(/ph/g, 'f')
    .replace(/(?<!c)h/g, '')
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/gu(?=[ei])/g, 'g')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/c(?=[ei])|z/g, 's')
    .replace(/c(?!h)|q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/v|w/g, 'b')
    .replace(/ll/g, 'y')
    .replace(/m(?=[pb])/g, 'n')
    .replace(/m$/g, 'n')
    .replace(/(.)\1+/g, '$1');
}

const POR_SONIDO = new Map<string, string>();
const POR_LARGO = new Map<number, string[]>();
// Vienen de más a menos usada: la primera de cada sonido es la buena.
for (const palabra of PALABRAS.keys()) {
  const clave = sonido(palabra);
  if (!POR_SONIDO.has(clave)) POR_SONIDO.set(clave, palabra);
  if (!POR_LARGO.has(palabra.length)) POR_LARGO.set(palabra.length, []);
  POR_LARGO.get(palabra.length)!.push(palabra);
}
const PEGADAS = new Map<string, string>();
for (const par of PARES.keys()) {
  const junta = par.replace(' ', '');
  if (!PEGADAS.has(junta)) PEGADAS.set(junta, par);
}

/** Letras que faltan, sobran, cambian o están al revés. Deja de contar al pasar de `tope`. */
export function distancia(a: string, b: string, tope: number): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let previa2: number[] = [];
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const cambio = a[i - 1] === b[j - 1] ? 0 : 1;
      let valor = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + cambio);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) valor = Math.min(valor, previa2[j - 2] + 1);
      fila.push(valor);
      menor = Math.min(menor, valor);
    }
    if (menor > tope) return tope + 1;
    previa2 = previa;
    previa = fila;
  }
  return previa[b.length];
}

const veces = (palabra: string) => PALABRAS.get(palabra) ?? 0;

/** La conoce tal cual, en singular o en plural. */
function conocida(palabra: string): boolean {
  return CONOCIDAS.has(palabra) || PALABRAS.has(palabra) || PALABRAS.has(`${palabra}s`) || PALABRAS.has(`${palabra}es`)
    || PALABRAS.has(palabra.replace(/s$/, '')) || PALABRAS.has(palabra.replace(/es$/, ''));
}

function parecida(palabra: string): string | null {
  const tope = palabra.length >= 6 ? 2 : 1;
  let mejor: string | null = null;
  let puntaje = 0;
  for (let largo = palabra.length - tope; largo <= palabra.length + tope; largo++) {
    for (const otra of POR_LARGO.get(largo) ?? []) {
      const usos = veces(otra);
      if (usos < MINIMO_CERCANA) break;
      const letras = distancia(palabra, otra, tope);
      if (letras > tope) continue;
      if (letras === 2 && usos < (palabra.length < 8 ? MINIMO_CORTA : MINIMO_LEJANA)) continue;
      if (palabra.length === 4 && usos < MINIMO_CORTA) continue;
      // Una letra menos de diferencia pesa más que ser popular; la primera casi nunca se falla.
      const valor = Math.log2(usos) - letras * 8 - (palabra[0] === otra[0] ? 0 : 4);
      if (mejor === null || valor > puntaje) [mejor, puntaje] = [otra, valor];
    }
  }
  return mejor;
}

function corregirPalabra(palabra: string): string | null {
  if (palabra.length < 4 || /[^a-z]/.test(palabra) || STOPWORDS.has(palabra)) return null;
  const usos = veces(palabra);
  const par = PEGADAS.get(palabra);
  if (par && PARES.get(par)! >= Math.max(1, usos) * 5) return par;
  const suena = POR_SONIDO.get(sonido(palabra));
  if (suena && suena !== palabra && veces(suena) >= Math.max(MINIMO_CERCANA, usos * VECES_MAS) && !(usos === 0 && conocida(palabra))) return suena;
  return conocida(palabra) ? null : parecida(palabra);
}

/** Las dos suenan igual, juntas o separadas: «cocacola» y «coca cola» son lo mismo, no otra palabra. */
export function suenanIgual(a: string, b: string): boolean {
  const junto = (query: string) => sonido(limpia(query).replace(/\s+/g, ''));
  return junto(a) === junto(b);
}

/** ¿Se está terminando de escribir? «deterg» es el comienzo de una palabra, no un error. */
export function aMedias(query: string): boolean {
  const ultima = limpia(query.trim().split(/\s+/).pop() ?? '');
  for (const palabra of PALABRAS.keys()) if (palabra.startsWith(ultima)) return true;
  return false;
}

/** La búsqueda corregida, o null si no hay nada que corregir. */
export function corregir(query: string): string | null {
  const escritas = query.trim().split(/\s+/);
  const salida: string[] = [];
  let cambio = false;
  for (let i = 0; i < escritas.length; i++) {
    const palabra = limpia(escritas[i]);
    const junta = i + 1 < escritas.length ? palabra + limpia(escritas[i + 1]) : '';
    // «lava platos»: juntas son una palabra común y separadas casi no se ven.
    if (junta && veces(junta) >= MINIMO_LEJANA && (PARES.get(`${palabra} ${limpia(escritas[i + 1])}`) ?? 0) < veces(junta)) {
      salida.push(junta);
      cambio = true;
      i++;
      continue;
    }
    const corregida = corregirPalabra(palabra);
    if (corregida) cambio = true;
    salida.push(corregida ?? escritas[i]);
  }
  return cambio ? salida.join(' ') : null;
}
