// Calcula qué recetas caben en un presupuesto para N personas. Para cada ingrediente
// toma el empaque más barato que cubra la cantidad necesaria (o compra varios
// empaques si ninguno alcanza). Los candidatos vienen de scripts/build-recipe-prices.ts.
import recetasData from '../data/recetas.json';
import preciosData from '../data/ingredientes-precios.json';
import { quantityText } from './units';
import { FORMAT_BASIS } from './shopping';
import type { EmpaqueCandidato } from './precioIngrediente';

interface IngredienteBase {
  nombre: string;
  busqueda: string;
  cantidadBase: number;
  formato: 'unidades' | 'gramos' | 'mililitros';
  notas?: string;
  // Palabras que, si aparecen en el nombre del empaque, descartan el candidato
  excluir?: string[];
}

interface RecetaBase {
  id: string;
  receta: string;
  descripcion: string;
  basePorciones: number;
  consejo: string;
  ingredientes: IngredienteBase[];
}

interface PrecioIngrediente {
  busqueda: string;
  formato: string;
  candidatos: EmpaqueCandidato[];
  error?: string;
}

const recetas = recetasData as RecetaBase[];
const precios = preciosData as {
  generado_en: string;
  ciudad: string;
  ingredientes: Record<string, PrecioIngrediente>;
};

export interface IngredienteCotizado {
  nombre: string;
  cantidad: string;
  empaques: number;
  empaque: string;
  tienda: string;
  precio: number;
  costo: number;
  url: string;
}

export interface RecetaPresupuesto {
  id: string;
  receta: string;
  descripcion: string;
  consejo: string;
  costoEstimado: number;
  cabeEnPresupuesto: boolean;
  diferencia: number;
  costoParcial: boolean;
  faltantes: string[];
  ingredientes: IngredienteCotizado[];
}

export interface ResultadoPresupuesto {
  personas: number;
  presupuesto: number;
  ciudad: string;
  preciosGeneradosEn: string;
  recetas: RecetaPresupuesto[];
}

// Cantidad necesaria redondeada a algo que se pueda comprar o pesar en casa
function redondear(cantidad: number, formato: IngredienteBase['formato']): number {
  if (formato === 'unidades') return Math.max(1, Math.ceil(cantidad));
  if (cantidad < 100) return Math.ceil(cantidad / 5) * 5;
  return Math.round(cantidad / 10) * 10;
}

function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function cotizar(ing: IngredienteBase, necesaria: number): IngredienteCotizado | null {
  const entrada = precios.ingredientes[`${ing.formato}:${ing.busqueda}`];
  const excluir = (ing.excluir ?? []).map(sinAcentos);
  const candidatos = (entrada?.candidatos ?? []).filter(
    (c) => !excluir.some((termino) => sinAcentos(c.nombre).includes(termino))
  );
  if (candidatos.length === 0) return null;

  // Empaque más barato que alcanza con uno solo
  const cubre = candidatos.filter((c) => c.cantidad + 1e-9 >= necesaria);
  let elegido: { candidato: EmpaqueCandidato; empaques: number };
  if (cubre.length > 0) {
    elegido = { candidato: cubre.reduce((a, b) => (b.precio < a.precio ? b : a)), empaques: 1 };
  } else {
    // Ninguno alcanza: el que sale más barato comprando varios
    elegido = candidatos
      .map((candidato) => ({ candidato, empaques: Math.ceil(necesaria / candidato.cantidad) }))
      .reduce((a, b) => (b.candidato.precio * b.empaques < a.candidato.precio * a.empaques ? b : a));
  }

  const { candidato, empaques } = elegido;
  return {
    nombre: ing.nombre,
    cantidad: quantityText(necesaria, FORMAT_BASIS[ing.formato]),
    empaques,
    empaque: `${candidato.nombre} (${quantityText(candidato.cantidad, FORMAT_BASIS[ing.formato])})`,
    tienda: candidato.tienda,
    precio: candidato.precio,
    costo: Math.round(candidato.precio * empaques),
    url: candidato.url,
  };
}

export function calcularRecetasPresupuesto(personas: number, presupuesto: number): ResultadoPresupuesto {
  const calculadas: RecetaPresupuesto[] = recetas.map((receta) => {
    const escala = personas / receta.basePorciones;
    const ingredientes: IngredienteCotizado[] = [];
    const faltantes: string[] = [];

    for (const ing of receta.ingredientes) {
      const necesaria = redondear(ing.cantidadBase * escala, ing.formato);
      const cotizado = cotizar(ing, necesaria);
      if (cotizado) ingredientes.push(cotizado);
      else faltantes.push(ing.nombre);
    }

    const costoEstimado = ingredientes.reduce((suma, i) => suma + i.costo, 0);
    const costoParcial = faltantes.length > 0;
    return {
      id: receta.id,
      receta: receta.receta,
      descripcion: receta.descripcion,
      consejo: receta.consejo,
      costoEstimado,
      cabeEnPresupuesto: !costoParcial && costoEstimado <= presupuesto,
      diferencia: presupuesto - costoEstimado,
      costoParcial,
      faltantes,
      ingredientes,
    };
  });

  // Primero las completas que caben (de mayor a menor costo), luego las completas que
  // no caben (de menor a mayor), y al final las que tienen ingredientes sin precio.
  const rango = (r: RecetaPresupuesto) => (r.costoParcial ? 2 : r.cabeEnPresupuesto ? 0 : 1);
  calculadas.sort((a, b) => {
    if (rango(a) !== rango(b)) return rango(a) - rango(b);
    return rango(a) === 0 ? b.costoEstimado - a.costoEstimado : a.costoEstimado - b.costoEstimado;
  });

  return {
    personas,
    presupuesto,
    ciudad: precios.ciudad,
    preciosGeneradosEn: precios.generado_en,
    recetas: calculadas,
  };
}
