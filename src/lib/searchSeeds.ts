/**
 * Productos que se actualizan todos los días aunque nadie los haya buscado todavía.
 * `queries` son las consultas que se hacen a las tiendas; juntarlas da más presentaciones.
 * `heads` es con qué palabra empieza el nombre del producto de verdad: así «extractor de
 * leche» o «galletas de leche» no cuentan como leche.
 */
export interface Seed {
  name: string;
  queries: string[];
  heads: string[];
  exclude: string[];
  /** Solo los de mercado tienen presentaciones (litros, libras, pacas). */
  grocery: boolean;
}

type Row = [name: string, queries?: string[], heads?: string[], exclude?: string[]];

const GROCERY: Row[] = [
  ['Leche', ['leche', 'leche entera', 'leche deslactosada', 'leche six pack'], ['leche'], ['condensada', 'polvo', 'evaporada', 'magnesia', 'corporal', 'shampoo', 'pelo', 'capilar', 'limpiadora', 'silencio']],
  ['Leche entera', ['leche entera'], ['leche'], ['polvo', 'condensada']],
  ['Leche deslactosada', ['leche deslactosada'], ['leche'], ['polvo']],
  ['Leche en polvo'],
  ['Leche de almendras', ['leche de almendras'], ['leche', 'bebida', 'alimento']],
  ['Huevos', ['huevos', 'huevos aa', 'huevos aaa'], ['huevo', 'huevos'], ['sorpresa', 'organizador']],
  ['Arroz', ['arroz', 'arroz blanco'], ['arroz']],
  ['Arroz integral'],
  ['Aceite', ['aceite', 'aceite vegetal', 'aceite de girasol'], ['aceite'], ['motor', 'motul', 'capilar', 'esencial']],
  ['Aceite de oliva', ['aceite de oliva'], ['aceite']],
  ['Azúcar', ['azucar'], ['azucar']],
  ['Panela'],
  ['Sal', ['sal refinada', 'sal marina'], ['sal']],
  ['Harina de trigo', ['harina de trigo'], ['harina']],
  ['Harina de maíz', ['harina de maiz', 'harina pan'], ['harina']],
  ['Pasta', ['pasta', 'espagueti'], ['pasta', 'espagueti', 'spaghetti']],
  ['Atún', ['atun', 'atun lomitos'], ['atun', 'lomitos', 'filete'], ['churu', 'gato']],
  ['Frijol', ['frijol', 'frijoles'], ['frijol', 'frijoles']],
  ['Lentejas', ['lentejas'], ['lenteja', 'lentejas']],
  ['Garbanzos', ['garbanzos'], ['garbanzo', 'garbanzos']],
  ['Café', ['cafe', 'cafe molido', 'cafe instantaneo'], ['cafe'], ['cafetera']],
  ['Chocolate de mesa', ['chocolate de mesa'], ['chocolate']],
  ['Avena', ['avena', 'avena en hojuelas'], ['avena']],
  ['Galletas', ['galletas', 'galletas saltin'], ['galleta', 'galletas']],
  ['Pan tajado', ['pan tajado'], ['pan']],
  ['Queso', ['queso', 'queso campesino', 'queso mozzarella'], ['queso']],
  ['Queso campesino', ['queso campesino'], ['queso']],
  ['Queso mozzarella', ['queso mozzarella'], ['queso']],
  ['Yogur', ['yogurt', 'yogur griego'], ['yogurt', 'yogur']],
  ['Mantequilla'],
  ['Crema de leche', ['crema de leche'], ['crema']],
  ['Pechuga de pollo', ['pechuga de pollo'], ['pechuga', 'filete']],
  ['Muslos de pollo', ['muslos de pollo'], ['muslo', 'muslos', 'contramuslo', 'pierna']],
  ['Carne molida', ['carne molida'], ['carne']],
  ['Costilla de cerdo', ['costilla de cerdo'], ['costilla']],
  ['Tomate', ['tomate chonto'], ['tomate']],
  ['Cebolla', ['cebolla cabezona'], ['cebolla']],
  ['Papa', ['papa pastusa', 'papa criolla'], ['papa']],
  ['Aguacate'],
  ['Plátano', ['platano'], ['platano']],
  ['Banano'],
  ['Manzana'],
  ['Limón', ['limon tahiti'], ['limon']],
  ['Zanahoria'],
  ['Gaseosa', ['gaseosa'], ['gaseosa']],
  ['Coca Cola', ['coca cola'], ['gaseosa', 'coca', 'bebida'], ['balsamo']],
  ['Cerveza', ['cerveza', 'cerveza six pack'], ['cerveza']],
  ['Agua', ['agua sin gas', 'agua con gas'], ['agua']],
  ['Jugo', ['jugo'], ['jugo']],
  ['Detergente', ['detergente', 'detergente liquido', 'detergente en polvo'], ['detergente']],
  ['Detergente líquido', ['detergente liquido'], ['detergente']],
  ['Detergente en polvo', ['detergente en polvo'], ['detergente']],
  ['Suavizante', ['suavizante de ropa'], ['suavizante']],
  ['Blanqueador', ['blanqueador'], ['blanqueador']],
  ['Lavaplatos', ['lavaplatos'], ['lavaplatos', 'lavaloza']],
  ['Limpiapisos', ['limpiapisos'], ['limpiapisos', 'limpiador']],
  ['Papel higiénico', ['papel higienico'], ['papel'], ['humedo', 'dispensador']],
  ['Toallas de cocina', ['toallas de cocina'], ['toalla', 'toallas']],
  ['Shampoo', ['shampoo'], ['shampoo', 'champu']],
  ['Jabón de tocador', ['jabon de tocador'], ['jabon']],
  ['Crema dental', ['crema dental'], ['crema']],
  ['Desodorante'],
  ['Protector solar', ['protector solar'], ['protector', 'bloqueador']],
  ['Pañales', ['panales'], ['panal', 'panales']],
  ['Toallas higiénicas', ['toallas higienicas'], ['toalla', 'toallas']],
  ['Comida para perro', ['comida para perro', 'alimento para perro'], ['alimento', 'comida', 'concentrado']],
  ['Comida para gato', ['comida para gato', 'alimento para gato'], ['alimento', 'comida', 'concentrado']],
];

const OTHER: string[] = [
  'Televisor 55 pulgadas', 'Televisor 43 pulgadas', 'Televisor 65 pulgadas', 'Freidora de aire', 'Portátil',
  'Audífonos inalámbricos', 'Celular', 'Smartwatch', 'Cargador tipo C', 'Licuadora', 'Lavadora', 'Nevera',
  'Microondas', 'Ventilador', 'Olla arrocera', 'Aspiradora',
  'iPhone 11', 'iPhone 12', 'iPhone 13', 'iPhone 14', 'iPhone 15', 'iPhone 16', 'iPhone 17', 'iPhone 18',
];

function firstWord(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(' ')[0];
}

export const SEEDS: readonly Seed[] = [
  ...GROCERY.map(([name, queries, heads, exclude]): Seed => ({
    name,
    queries: queries ?? [name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()],
    heads: heads ?? [firstWord(name)],
    exclude: exclude ?? [],
    grocery: true,
  })),
  ...OTHER.map((name): Seed => ({
    name,
    queries: [name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()],
    heads: [firstWord(name)],
    exclude: [],
    grocery: false,
  })),
];
