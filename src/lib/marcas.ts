// Marca para los filtros, sacada del título. Por palabra completa: «pulgadas» contiene «lg».
const MARCAS: [RegExp, string][] = [
  [/\b(iphone|apple)\b/, 'Apple'],
  [/\b(samsung|galaxy)\b/, 'Samsung'],
  [/\b(xiaomi|redmi|poco)\b/, 'Xiaomi'],
  [/\b(motorola|moto)\b/, 'Motorola'],
  [/\bhonor\b/, 'Honor'],
  [/\bhuawei\b/, 'Huawei'],
  [/\boppo\b/, 'Oppo'],
  [/\brealme\b/, 'Realme'],
  [/\binfinix\b/, 'Infinix'],
  [/\btecno\b/, 'Tecno'],
  [/\blg\b/, 'LG'],
  [/\bsony\b/, 'Sony'],
  [/\btcl\b/, 'TCL'],
  [/\bchallenger\b/, 'Challenger'],
  [/\bcaixun\b/, 'Caixun'],
  [/\bhisense\b/, 'Hisense'],
  [/\bkalley\b/, 'Kalley'],
  [/\bhyundai\b/, 'Hyundai'],
  [/\bhp\b/, 'HP'],
  [/\blenovo\b/, 'Lenovo'],
  [/\basus\b/, 'Asus'],
];

export function detectBrand(name: string): string {
  const n = (name || '').toLowerCase();
  return MARCAS.find(([re]) => re.test(n))?.[1] ?? 'Otras marcas';
}
