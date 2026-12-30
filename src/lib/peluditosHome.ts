// «Para mis Peluditos»: productos de mascotas del catálogo propio (docs/CATALOGO_PROPIO.md) que venden
// dos o más cadenas, con la mayor diferencia de precio primero. No consulta las tiendas.
import taxco from '../data/taxco-tree.json';
import { conexion, consultar } from './catalogoPlp';
import { rebaja } from './ofertasHome';

export interface Peludito {
  nombre: string;
  imagen: string;
  ean: string | null;
  tienda_id: string;
  tienda: string;
  url: string;
  precio: number;
  /** La cadena más cara que lo vende: contra ella se cuenta la diferencia. */
  otraTienda: string;
  otroPrecio: number;
}

const CATEGORIA = (taxco.pathToId as Record<string, string>)['mascotas'];
const CUANTOS = 16;
const POR_PAGINA = 60;
const MAX_PAGINAS = 30;
const VIGENCIA_MS = 6 * 3_600_000;
const CADUCA_MS = 24 * 3_600_000;
const REINTENTO_MS = 10 * 60_000;

// Son del mismo grupo y casi siempre tienen el mismo precio: no cuentan como comparación.
const cadena = (tienda: string) => (tienda === 'Carulla' ? 'Éxito' : tienda);

/** El producto, si lo venden dos cadenas y la diferencia vale la pena. */
export function comparado(p: any): Peludito | null {
  const tiendas: string[] = p.todas_tiendas ?? [];
  const precios: number[] = p.todos_precios ?? [];
  // La base entrega las tiendas de la más barata a la más cara.
  const cara = precios.length - 1;
  if (!p.imagen || cara < 1 || new Set(tiendas.map(cadena)).size < 2) return null;
  // Más del triple suele ser un error de la tienda o un saldo que no dura.
  if (precios[cara] > p.precio * 3) return null;
  if (rebaja({ precios: [{ precio: p.precio }, { precio: precios[cara] }] as any }) < 5) return null;
  return {
    nombre: p.nombre, imagen: p.imagen, ean: p.ean ?? null, tienda_id: p.tienda_id, tienda: p.tienda,
    url: p.url, precio: p.precio, otraTienda: tiendas[cara], otroPrecio: precios[cara],
  };
}

/** Las mayores diferencias primero, turnando perros, gatos y lo demás para que no salga uno solo. */
export function elegirPeluditos(productos: any[], cuantos = CUANTOS): Peludito[] {
  const mayores = productos
    .map(comparado)
    .filter((p): p is Peludito => p !== null)
    .sort((a, b) => a.precio / a.otroPrecio - b.precio / b.otroPrecio || a.nombre.localeCompare(b.nombre));
  const grupos = [/\b(perros?|canin[oa]s?|cachorros?|dog)\b/i, /\b(gatos?|felin[oa]s?|cat)\b/i]
    .map((es) => mayores.filter((p) => es.test(p.nombre)));
  grupos.push(mayores.filter((p) => !grupos.flat().includes(p)));
  const turnados = Array.from({ length: mayores.length }, (_, i) => grupos.flatMap((g) => g[i] ?? [])).flat();
  return [...new Set(turnados)].slice(0, cuantos);
}

async function traer(): Promise<Peludito[]> {
  const todos: any[] = [];
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const data = await consultar({
      p_categoria: CATEGORIA, p_ciudad: 'bogota', p_orden: 'name-asc', p_pagina: pagina, p_por_pagina: POR_PAGINA,
    });
    todos.push(...data.productos);
    if (data.productos.length === 0 || todos.length >= data.total) break;
  }
  return elegirPeluditos(todos);
}

let guardado: { productos: Peludito[]; hecho: number } | null = null;
let pidiendo: Promise<void> | null = null;
let reintentarDesde = 0;

/**
 * Vacío con el catálogo apagado o caído: la sección no sale. El inicio espera como mucho `esperaMs`;
 * la consulta sigue y la próxima visita ya la encuentra.
 */
export async function peluditosHome(esperaMs = 1500): Promise<Peludito[]> {
  if (conexion() === null) return [];
  const ahora = Date.now();
  if ((!guardado || ahora - guardado.hecho > VIGENCIA_MS) && ahora >= reintentarDesde) {
    pidiendo ??= traer()
      .then((productos) => { guardado = { productos, hecho: Date.now() }; })
      .catch((err) => {
        reintentarDesde = Date.now() + REINTENTO_MS;
        console.error('Peluditos no disponibles:', err instanceof Error ? err.message : err);
      })
      .finally(() => { pidiendo = null; });
    // Con una copia anterior no hace falta esperar.
    if (!guardado) {
      let reloj: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([pidiendo, new Promise<void>((resolve) => { reloj = setTimeout(resolve, esperaMs); })]);
      clearTimeout(reloj);
    }
  }
  return guardado && Date.now() - guardado.hecho < CADUCA_MS ? guardado.productos : [];
}
