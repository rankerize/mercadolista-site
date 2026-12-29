import { CATEGORIES } from './catalog';

export interface TaxNode {
  nombre: string;
  titleSeo: string;
  h1: string;
  metaDesc: string;
  query: string;
  vol: 'Alto' | 'Medio' | 'Bajo';
}

// Key = full path after /categoria/ (e.g. "lacteos/leche/entera")
const RAW: Record<string, [string, string, string, string, string, 'Alto' | 'Medio' | 'Bajo']> = {
  // ── L2: Lácteos ──────────────────────────────────────────────────────────
  'lacteos/leche':          ['Leche','Precio Leche en Colombia hoy · Mercado Lista','🥛 Leche','¿Dónde comprar leche más barata? Compara Colanta, Alpina, Alquería en D1, Éxito, Jumbo.','leche','Alto'],
  'lacteos/huevos':         ['Huevos','Precio Huevos en Colombia hoy · Mercado Lista','🥚 Huevos','¿Dónde está más barata la cubeta de huevos? Compara en D1, Éxito, Jumbo y Carulla.','huevos cubeta','Alto'],
  'lacteos/quesos':         ['Quesos','Precio Queso en Colombia hoy · Mercado Lista','🧀 Queso','¿Dónde comprar queso más barato? Compara Colanta, Alpina en D1, Éxito, Jumbo.','queso','Medio'],
  'lacteos/yogurt':         ['Yogurt','Precio Yogurt en Colombia hoy · Mercado Lista','🥣 Yogurt','¿Dónde está más barato el yogurt? Compara Alpina, Pasco en D1, Éxito, Jumbo y Carulla.','yogurt','Medio'],
  'lacteos/mantequilla':    ['Mantequilla','Precio Mantequilla en Colombia hoy · Mercado Lista','🧈 Mantequilla','¿Dónde está más barata la mantequilla Colanta o Alpina? Compara en D1, Éxito, Jumbo.','mantequilla','Medio'],
  'lacteos/crema-de-leche': ['Crema de Leche','Precio Crema de Leche en Colombia hoy','🥛 Crema de Leche','Compara crema de leche Alquería, Nestlé en D1, Éxito, Jumbo y Carulla.','crema de leche','Bajo'],
  // L3: Leche
  'lacteos/leche/entera':       ['Leche Entera','Precio Leche Entera en Colombia hoy','🥛 Leche Entera','¿Dónde comprar leche entera más barata? Compara Colanta, Alpina, Alquería en D1, Éxito, Jumbo.','leche entera','Alto'],
  'lacteos/leche/deslactosada': ['Leche Deslactosada','Precio Leche Deslactosada en Colombia hoy','🥛 Leche Deslactosada','Compara leche deslactosada Colanta, Alpina en D1, Éxito, Jumbo y Carulla.','leche deslactosada','Medio'],
  'lacteos/leche/en-polvo':     ['Leche en Polvo','Precio Leche en Polvo en Colombia hoy','🥛 Leche en Polvo','¿Dónde está más barata la leche en polvo Klim en Colombia? Compara en D1, Éxito, Jumbo.','leche en polvo','Medio'],
  'lacteos/leche/vegetal':      ['Leche Vegetal','Precio Leche Vegetal en Colombia hoy','🥛 Leche Vegetal y de Almendras','¿Dónde está más barata la leche de almendras en Colombia? Compara en Éxito, Jumbo.','leche vegetal almendras','Medio'],
  // L3: Huevos
  'lacteos/huevos/aa':          ['Huevos AA','Precio Huevos AA en Colombia hoy','🥚 Huevos AA','¿Dónde está más barata la cubeta de huevos AA? Compara en D1, Éxito, Jumbo y Carulla.','huevos aa cubeta','Medio'],
  'lacteos/huevos/aaa':         ['Huevos AAA','Precio Huevos AAA en Colombia hoy','🥚 Huevos AAA','¿Dónde está más barata la cubeta de huevos AAA? Compara en D1, Éxito, Jumbo y Carulla.','huevos aaa cubeta','Medio'],
  'lacteos/huevos/campesinos':  ['Huevos Campesinos','Precio Huevos Campesinos en Colombia hoy','🥚 Huevos Campesinos','¿Dónde están más baratos los huevos campesinos criollos? Compara en Éxito, Jumbo.','huevos campesinos criollos','Bajo'],
  // L3: Quesos
  'lacteos/quesos/campesino':   ['Queso Campesino','Precio Queso Campesino en Colombia hoy','🧀 Queso Campesino','¿Dónde está más barato el queso campesino? Compara Colanta, Alpina en D1, Éxito.','queso campesino','Medio'],
  'lacteos/quesos/mozzarella':  ['Queso Mozzarella','Precio Queso Mozzarella en Colombia hoy','🧀 Queso Mozzarella','¿Dónde está más barato el queso mozzarella tajado? Compara en D1, Éxito, Jumbo.','queso mozzarella tajado','Medio'],
  'lacteos/quesos/parmesano':   ['Queso Parmesano','Precio Queso Parmesano en Colombia hoy','🧀 Queso Parmesano','¿Dónde está más barato el queso parmesano en Colombia? Compara en Éxito, Jumbo.','queso parmesano','Bajo'],
  // L4: Leche Entera por marca
  'lacteos/leche/entera/colanta': ['Leche Entera Colanta','Precio Leche Entera Colanta en Colombia hoy','🥛 Leche Entera Colanta','¿Dónde está más barata la leche entera Colanta? Compara en D1, Éxito, Jumbo y Carulla.','leche entera colanta','Medio'],
  'lacteos/leche/entera/alpina':  ['Leche Entera Alpina','Precio Leche Entera Alpina en Colombia hoy','🥛 Leche Entera Alpina','¿Dónde está más barata la leche entera Alpina en Colombia? Compara en D1, Éxito, Jumbo.','leche entera alpina','Medio'],
  'lacteos/leche/entera/alqueria':['Leche Entera Alquería','Precio Leche Entera Alquería en Colombia hoy','🥛 Leche Entera Alquería','¿Dónde está más barata la leche Alquería entera? Compara en D1, Éxito, Jumbo y Carulla.','leche entera alqueria','Medio'],
  // L4: Leche en Polvo por marca
  'lacteos/leche/en-polvo/klim':  ['Leche en Polvo Klim','Precio Leche en Polvo Klim en Colombia hoy','🥛 Leche en Polvo Klim','¿Dónde está más barata la leche en polvo Klim en Colombia? Compara en D1, Éxito, Jumbo.','leche polvo klim','Medio'],
  // L5: Presentaciones
  'lacteos/leche/entera/colanta/1-litro': ['Leche Colanta Entera 1L','Precio Leche Entera Colanta 1 Litro Colombia','🥛 Leche Entera Colanta 1 Litro','¿Cuánto cuesta la leche Colanta entera de 1 litro en Colombia? Compara en D1, Éxito, Jumbo.','leche entera colanta 1 litro','Medio'],
  'lacteos/leche/entera/alpina/1-litro':  ['Leche Alpina Entera 1L','Precio Leche Entera Alpina 1 Litro Colombia','🥛 Leche Entera Alpina 1 Litro','¿Cuánto cuesta la leche Alpina entera de 1 litro en Colombia? Compara en D1, Éxito, Jumbo.','leche entera alpina 1 litro','Medio'],
  'lacteos/leche/en-polvo/klim/400g':     ['Leche Klim 400g','Precio Leche Klim 400g en Colombia hoy','🥛 Leche Klim 400g','¿Cuánto cuesta la leche Klim en polvo 400g en Colombia? Compara en D1, Éxito, Jumbo.','leche klim 400g','Medio'],

  // ── L2: Despensa ─────────────────────────────────────────────────────────
  'despensa/arroz':       ['Arroz','Precio Arroz en Colombia hoy · Mercado Lista','🌾 Arroz','¿Dónde está más barato el arroz en Colombia? Compara Diana, Roa y más en D1, Éxito, Jumbo.','arroz','Alto'],
  'despensa/aceites':     ['Aceites','Precio Aceite en Colombia hoy · Mercado Lista','🌻 Aceite','¿Dónde está más barato el aceite en Colombia? Compara vegetal y oliva en D1, Éxito, Jumbo.','aceite','Alto'],
  'despensa/leguminosas': ['Leguminosas','Precio Frijol y Leguminosas Colombia hoy','🫘 Frijol y Leguminosas','¿Dónde comprar frijol, lentejas y garbanzos más baratos? Compara en D1, Éxito, Jumbo.','frijol lentejas','Medio'],
  'despensa/azucar':      ['Azúcar','Precio Azúcar en Colombia hoy · Mercado Lista','🍬 Azúcar','¿Dónde está más barata el azúcar Manuelita o Incauca? Compara en D1, Éxito, Jumbo.','azucar','Alto'],
  'despensa/panela':      ['Panela','Precio Panela en Colombia hoy · Mercado Lista','🟫 Panela','¿Dónde está más barata la panela pastilla en Colombia? Compara en D1, Éxito, Jumbo.','panela','Medio'],
  'despensa/sal':         ['Sal','Precio Sal en Colombia hoy · Mercado Lista','🧂 Sal','¿Dónde está más barata la sal Refisal en Colombia? Compara en D1, Éxito, Jumbo.','sal marina','Bajo'],
  'despensa/harinas':     ['Harinas','Precio Harinas en Colombia hoy · Mercado Lista','🌽 Harinas','¿Dónde comprar harina de trigo o maíz PAN más barata? Compara en D1, Éxito, Jumbo.','harina','Medio'],
  'despensa/pasta':       ['Pasta','Precio Pasta en Colombia hoy · Mercado Lista','🍝 Pasta','¿Dónde está más barata la pasta Doria o Comarrico? Compara en D1, Éxito, Jumbo.','pasta espagueti','Medio'],
  'despensa/atun':        ['Atún','Precio Atún en Colombia hoy · Mercado Lista','🐟 Atún','¿Dónde está más barato el atún Van Camps o Isabel? Compara en D1, Éxito, Jumbo.','atun lomitos','Medio'],
  // L3: Arroz
  'despensa/arroz/blanco':   ['Arroz Blanco','Precio Arroz Blanco en Colombia hoy','🌾 Arroz Blanco','¿Dónde está más barato el arroz blanco Diana o Roa? Compara en D1, Éxito, Jumbo.','arroz blanco','Alto'],
  'despensa/arroz/integral':  ['Arroz Integral','Precio Arroz Integral en Colombia hoy','🌾 Arroz Integral','¿Dónde está más barato el arroz integral en Colombia? Compara en D1, Éxito, Jumbo.','arroz integral','Medio'],
  // L3: Aceites
  'despensa/aceites/vegetal': ['Aceite Vegetal','Precio Aceite Vegetal en Colombia hoy','🌻 Aceite Vegetal','¿Dónde está más barato el aceite vegetal Premier en Colombia? Compara en D1, Éxito, Jumbo.','aceite vegetal','Alto'],
  'despensa/aceites/oliva':   ['Aceite de Oliva','Precio Aceite de Oliva en Colombia hoy','🫒 Aceite de Oliva','¿Dónde está más barato el aceite de oliva Carbonell en Colombia? Compara en Éxito, Jumbo.','aceite de oliva','Medio'],
  // L3: Leguminosas
  'despensa/leguminosas/frijol':    ['Frijol','Precio Frijol en Colombia hoy · Mercado Lista','🫘 Frijol','¿Dónde está más barato el frijol bola roja en Colombia? Compara en D1, Éxito, Jumbo.','frijol bola roja','Medio'],
  'despensa/leguminosas/lentejas':  ['Lentejas','Precio Lentejas en Colombia hoy · Mercado Lista','🍲 Lentejas','¿Dónde están más baratas las lentejas en Colombia? Compara en D1, Éxito, Jumbo.','lentejas','Bajo'],
  'despensa/leguminosas/garbanzos': ['Garbanzos','Precio Garbanzos en Colombia hoy · Mercado Lista','🍲 Garbanzos','¿Dónde están más baratos los garbanzos en Colombia? Compara en D1, Éxito, Jumbo.','garbanzos','Bajo'],
  // L3: Harinas
  'despensa/harinas/trigo': ['Harina de Trigo','Precio Harina de Trigo en Colombia hoy','🌾 Harina de Trigo','¿Dónde está más barata la harina de trigo Haz de Oros? Compara en D1, Éxito, Jumbo.','harina de trigo','Medio'],
  'despensa/harinas/maiz':  ['Harina de Maíz PAN','Precio Harina de Maíz PAN en Colombia hoy','🌽 Harina de Maíz PAN','¿Dónde está más barata la harina PAN para arepas? Compara en D1, Éxito, Jumbo.','harina maiz arepas pan','Medio'],
  // L3: Atún
  'despensa/atun/en-agua':   ['Atún en Agua','Precio Atún en Agua en Colombia hoy','🐟 Atún en Agua','¿Dónde está más barato el atún en agua Van Camps o Isabel? Compara en D1, Éxito, Jumbo.','atun lomitos agua','Medio'],
  'despensa/atun/en-aceite': ['Atún en Aceite','Precio Atún en Aceite en Colombia hoy','🐟 Atún en Aceite','¿Dónde está más barato el atún en aceite Van Camps? Compara en D1, Éxito, Jumbo.','atun lomitos aceite','Bajo'],
  // L4: Arroz por marca
  'despensa/arroz/blanco/diana': ['Arroz Diana','Precio Arroz Diana en Colombia hoy','🌾 Arroz Diana','¿Dónde está más barato el arroz Diana en Colombia? Compara en D1, Éxito, Jumbo.','arroz diana','Alto'],
  'despensa/arroz/blanco/roa':   ['Arroz Roa','Precio Arroz Roa en Colombia hoy · Mercado Lista','🌾 Arroz Roa','¿Dónde está más barato el arroz Roa en Colombia? Compara en D1, Éxito, Jumbo.','arroz roa','Medio'],
  // L4: Aceites por marca
  'despensa/aceites/vegetal/premier':   ['Aceite Premier','Precio Aceite Premier en Colombia hoy','🌻 Aceite Premier','¿Dónde está más barato el aceite Premier en Colombia? Compara en D1, Éxito, Jumbo.','aceite premier','Alto'],
  'despensa/aceites/oliva/carbonell':   ['Aceite Carbonell','Precio Aceite de Oliva Carbonell Colombia','🫒 Aceite de Oliva Carbonell','¿Dónde está más barato el aceite Carbonell en Colombia? Compara en Éxito, Jumbo.','aceite oliva carbonell','Medio'],
  // L5: Presentaciones arroz
  'despensa/arroz/blanco/diana/1kg': ['Arroz Diana 1kg','Precio Arroz Diana 1kg en Colombia hoy','🌾 Arroz Diana 1kg','¿Cuánto cuesta el arroz Diana de 1 kilo en Colombia? Compara en D1, Éxito, Jumbo.','arroz diana 1kg','Medio'],
  'despensa/arroz/blanco/diana/5kg': ['Arroz Diana 5kg','Precio Arroz Diana 5kg en Colombia hoy','🌾 Arroz Diana 5kg','¿Cuánto cuesta el arroz Diana de 5 kilos en Colombia? Compara en D1, Éxito, Jumbo.','arroz diana 5kg','Medio'],
  // L5: Presentaciones aceite
  'despensa/aceites/vegetal/premier/1-litro':  ['Aceite Premier 1L','Precio Aceite Premier 1 Litro Colombia hoy','🌻 Aceite Premier 1 Litro','¿Cuánto cuesta el aceite Premier de 1 litro en Colombia? Compara en D1, Éxito, Jumbo.','aceite premier 1 litro','Medio'],
  'despensa/aceites/vegetal/premier/3-litros': ['Aceite Premier 3L','Precio Aceite Premier 3 Litros Colombia hoy','🌻 Aceite Premier 3 Litros','¿Cuánto cuesta el aceite Premier de 3 litros en Colombia? Compara en D1, Éxito, Jumbo.','aceite premier 3 litros','Medio'],

  // ── L2: Carnes ───────────────────────────────────────────────────────────
  'carnes/pollo':   ['Pollo','Precio Pollo en Colombia hoy · Mercado Lista','🍗 Pollo','¿Dónde está más barato el pollo en Colombia? Compara pechuga y muslos en Éxito, Jumbo.','pollo','Alto'],
  'carnes/res':     ['Carne de Res','Precio Carne de Res en Colombia hoy','🥩 Carne de Res','¿Dónde está más barata la carne de res en Colombia? Compara en Éxito, Jumbo y Carulla.','carne res','Alto'],
  'carnes/cerdo':   ['Cerdo','Precio Carne de Cerdo en Colombia hoy','🍖 Carne de Cerdo','¿Dónde está más barata la costilla de cerdo en Colombia? Compara en Éxito, Jumbo.','cerdo costilla','Medio'],
  'carnes/pescado': ['Pescado','Precio Pescado en Colombia hoy · Mercado Lista','🍣 Pescado','¿Dónde está más barato el salmón y pescado fresco en Colombia? Compara en Éxito, Jumbo.','salmon pescado','Medio'],
  // L3: Pollo
  'carnes/pollo/pechuga': ['Pechuga de Pollo','Precio Pechuga de Pollo en Colombia hoy','🍗 Pechuga de Pollo','¿Dónde está más barata la pechuga de pollo en Colombia? Compara en Éxito, Jumbo.','pechuga de pollo','Alto'],
  'carnes/pollo/muslos':  ['Muslos de Pollo','Precio Muslos de Pollo en Colombia hoy','🍗 Muslos de Pollo','¿Dónde están más baratos los muslos de pollo en Colombia? Compara en Éxito, Jumbo.','muslos pollo piernas','Medio'],
  // L3: Res
  'carnes/res/carne-molida': ['Carne Molida','Precio Carne Molida en Colombia hoy','🥩 Carne Molida de Res','¿Dónde está más barata la carne molida especial de res? Compara en Éxito, Jumbo.','carne molida res','Alto'],
  'carnes/res/lomo':         ['Lomo de Res','Precio Lomo de Res en Colombia hoy','🥩 Lomo Fino de Res','¿Dónde está más barato el lomo fino de res en Colombia? Compara en Éxito, Jumbo.','lomo fino res','Medio'],

  // ── L2: Frutas ───────────────────────────────────────────────────────────
  'frutas/tomate':   ['Tomate','Precio Tomate en Colombia hoy · Mercado Lista','🍅 Tomate','¿Cuánto vale el kilo de tomate chonto en Colombia hoy? Compara en Éxito, Jumbo.','tomate','Alto'],
  'frutas/cebolla':  ['Cebolla','Precio Cebolla en Colombia hoy · Mercado Lista','🧅 Cebolla','¿Cuánto vale el kilo de cebolla cabezona en Colombia? Compara en Éxito, Jumbo.','cebolla','Medio'],
  'frutas/papa':     ['Papa','Precio Papa en Colombia hoy · Mercado Lista','🥔 Papa','¿Dónde está más barata la papa pastusa en Colombia? Compara en Éxito, Jumbo, D1.','papa','Alto'],
  'frutas/aguacate': ['Aguacate','Precio Aguacate en Colombia hoy · Mercado Lista','🥑 Aguacate','¿Cuánto vale el kilo de aguacate Hass en Colombia hoy? Compara en Éxito, Jumbo.','aguacate','Alto'],
  'frutas/platano':  ['Plátano','Precio Plátano en Colombia hoy · Mercado Lista','🍌 Plátano','¿Cuánto vale el plátano verde y maduro en Colombia hoy? Compara en Éxito, Jumbo.','platano','Alto'],
  'frutas/banano':   ['Banano','Precio Banano en Colombia hoy · Mercado Lista','🍌 Banano','¿Cuánto vale el kilo de banano criollo en Colombia hoy? Compara en Éxito, Jumbo.','banano','Medio'],
  'frutas/manzana':  ['Manzana','Precio Manzana en Colombia hoy · Mercado Lista','🍎 Manzana','¿Cuánto vale el kilo de manzana roja en Colombia hoy? Compara en Éxito, Jumbo.','manzana','Medio'],
  'frutas/limon':    ['Limón','Precio Limón en Colombia hoy · Mercado Lista','🍋 Limón','¿Cuánto vale el kilo de limón en Colombia hoy? Compara en Éxito, Jumbo, D1.','limon','Medio'],
  'frutas/zanahoria':['Zanahoria','Precio Zanahoria en Colombia hoy · Mercado Lista','🥕 Zanahoria','¿Cuánto vale el kilo de zanahoria en Colombia hoy? Compara en Éxito, Jumbo, D1.','zanahoria','Bajo'],
  // L3: Plátano
  'frutas/platano/verde':  ['Plátano Verde','Precio Plátano Verde en Colombia hoy','🍌 Plátano Verde','¿Cuánto vale el plátano verde para patacón en Colombia? Compara en Éxito, Jumbo.','platano verde patacon','Medio'],
  'frutas/platano/maduro': ['Plátano Maduro','Precio Plátano Maduro en Colombia hoy','🍌 Plátano Maduro','¿Cuánto vale el plátano maduro en Colombia hoy? Compara en Éxito, Jumbo, D1.','platano maduro','Medio'],

  // ── L2: Aseo ─────────────────────────────────────────────────────────────
  'aseo/detergentes':    ['Detergentes','Precio Detergente en Colombia hoy · Mercado Lista','🧼 Detergente','¿Dónde está más barato el detergente Ariel o Fab en Colombia? Compara en D1, Éxito, Jumbo.','detergente','Alto'],
  'aseo/suavizante':     ['Suavizante de Ropa','Precio Suavizante de Ropa Colombia hoy','🌸 Suavizante de Ropa','¿Dónde está más barato el Downy o Soflan? Compara en D1, Éxito, Jumbo y Carulla.','suavizante ropa','Medio'],
  'aseo/blanqueador':    ['Blanqueador','Precio Blanqueador en Colombia hoy · Mercado Lista','🧴 Blanqueador','¿Dónde está más barato el Clorox y blanqueador en Colombia? Compara en D1, Éxito, Jumbo.','blanqueador cloro','Medio'],
  'aseo/lavaplatos':     ['Lavaplatos','Precio Lavaplatos en Colombia hoy · Mercado Lista','🧽 Lavaplatos','¿Dónde está más barato el Axion lavaplatos en Colombia? Compara en D1, Éxito, Jumbo.','lavaplatos axion','Medio'],
  'aseo/papel-higienico':['Papel Higiénico','Precio Papel Higiénico en Colombia hoy','🧻 Papel Higiénico','¿Dónde está más barato el papel Familia o Scott en Colombia? Compara en D1, Éxito, Jumbo.','papel higienico','Alto'],
  'aseo/limpiapisos':    ['Limpiapisos','Precio Limpiapisos en Colombia hoy · Mercado Lista','🧹 Limpiapisos','¿Dónde está más barato el Fabuloso o Poett en Colombia? Compara en D1, Éxito, Jumbo.','limpiapisos','Medio'],
  // L3: Detergentes
  'aseo/detergentes/liquido': ['Detergente Líquido','Precio Detergente Líquido en Colombia hoy','🧼 Detergente Líquido Ropa','¿Dónde está más barato el detergente líquido Ariel en Colombia? Compara en D1, Éxito, Jumbo.','detergente liquido ropa','Medio'],
  'aseo/detergentes/polvo':   ['Detergente en Polvo','Precio Detergente en Polvo en Colombia hoy','🧼 Detergente en Polvo','¿Dónde está más barato el detergente en polvo Ariel o Fab? Compara en D1, Éxito, Jumbo.','detergente polvo ropa','Medio'],

  // ── L2: Cuidado ──────────────────────────────────────────────────────────
  'cuidado/champu':      ['Champú','Precio Champú en Colombia hoy · Mercado Lista','🧴 Champú','¿Dónde está más barato el champú en Colombia? Compara Head Shoulders y Pantene en D1, Éxito.','champu shampoo','Medio'],
  'cuidado/jabon':       ['Jabón de Baño','Precio Jabón de Baño en Colombia hoy','🧼 Jabón de Baño','¿Dónde está más barato el jabón Dove o Palmolive en Colombia? Compara en D1, Éxito, Jumbo.','jabon barra','Medio'],
  'cuidado/crema-dental':['Crema Dental','Precio Crema Dental en Colombia hoy · Mercado Lista','🪥 Crema Dental','¿Dónde está más barato el Colgate en Colombia? Compara en D1, Éxito, Jumbo y Carulla.','crema dental','Medio'],
  'cuidado/desodorante': ['Desodorante','Precio Desodorante en Colombia hoy · Mercado Lista','🧴 Desodorante','¿Dónde está más barato el Rexona o Axe en Colombia? Compara en D1, Éxito, Jumbo.','desodorante','Medio'],

  // ── L2: Café ─────────────────────────────────────────────────────────────
  'cafe/cafe':        ['Café','Precio Café en Colombia hoy · Mercado Lista','☕ Café','¿Dónde está más barato el café en Colombia? Compara Sello Rojo, Águila Roja, Juan Valdez.','cafe','Alto'],
  'cafe/cafe-tipo':   ['Café','Precio Café en Colombia hoy · Mercado Lista','☕ Café','¿Dónde está más barato el café en Colombia? Compara Sello Rojo, Águila Roja, Juan Valdez.','cafe','Alto'],
  'cafe/pan-tajado':  ['Pan Tajado','Precio Pan Tajado en Colombia hoy · Mercado Lista','🍞 Pan Tajado','¿Dónde está más barato el pan tajado Bimbo en Colombia? Compara en D1, Éxito, Jumbo.','pan tajado','Alto'],
  'cafe/chocolate':   ['Chocolate','Precio Chocolate de Mesa en Colombia hoy','🍫 Chocolate de Mesa','¿Dónde está más barato el chocolate Corona o Luker? Compara en D1, Éxito, Jumbo.','chocolate mesa','Medio'],
  'cafe/avena':       ['Avena','Precio Avena en Colombia hoy · Mercado Lista','🥣 Avena','¿Dónde está más barata la avena Quaker en Colombia? Compara en D1, Éxito, Jumbo.','avena hojuelas','Medio'],
  'cafe/galletas':    ['Galletas','Precio Galletas en Colombia hoy · Mercado Lista','🍪 Galletas','¿Dónde están más baratas las galletas Saltín Noel en Colombia? Compara en D1, Éxito, Jumbo.','galletas','Medio'],
  // L3: Café
  'cafe/cafe-tipo/molido':      ['Café Molido','Precio Café Molido en Colombia hoy','☕ Café Molido','¿Dónde está más barato el café molido Sello Rojo o Águila Roja? Compara en D1, Éxito.','cafe molido','Alto'],
  'cafe/cafe-tipo/instantaneo': ['Café Instantáneo','Precio Café Instantáneo en Colombia hoy','☕ Café Instantáneo','¿Dónde está más barato el Colcafé o Nescafé en Colombia? Compara en D1, Éxito, Jumbo.','cafe instantaneo','Medio'],
  // L3: Pan
  'cafe/pan-tajado/blanco':   ['Pan Tajado Blanco','Precio Pan Tajado Blanco en Colombia hoy','🍞 Pan Tajado Blanco','¿Dónde está más barato el pan Bimbo o Comapan en Colombia? Compara en D1, Éxito, Jumbo.','pan tajado blanco','Medio'],
  'cafe/pan-tajado/integral':  ['Pan Tajado Integral','Precio Pan Integral Tajado en Colombia hoy','🍞 Pan Integral Tajado','¿Dónde está más barato el pan integral Bimbo en Colombia? Compara en D1, Éxito, Jumbo.','pan tajado integral','Medio'],

  // ── L2: Tecnología ───────────────────────────────────────────────────────
  'tecnologia/televisores':     ['Televisores','Precio Televisores en Colombia hoy · Mercado Lista','📺 Televisores','¿Dónde comprar televisor más barato en Colombia? Compara Samsung, LG en Éxito, Alkosto.','televisor','Alto'],
  'tecnologia/celulares':       ['Celulares','Precio Celulares en Colombia hoy · Mercado Lista','📱 Celulares','¿Dónde comprar celular más barato en Colombia? Compara Samsung, Xiaomi, Motorola en Éxito.','celulares','Alto'],
  'tecnologia/laptops':         ['Laptops y Portátiles','Precio Laptops en Colombia hoy · Mercado Lista','💻 Laptops y Portátiles','Compara precios de portátiles HP, Lenovo y Asus en Éxito, Alkosto y Falabella.','portatil laptop','Alto'],
  'tecnologia/freidoras-de-aire':['Freidoras de Aire','Precio Freidora de Aire en Colombia hoy','🍟 Freidora de Aire','¿Dónde está más barata la freidora de aire en Colombia? Compara en Éxito, Alkosto.','freidora aire','Alto'],
  'tecnologia/audifonos':        ['Audífonos','Precio Audífonos en Colombia hoy · Mercado Lista','🎧 Audífonos','Compara precio de audífonos inalámbricos bluetooth en Éxito, Alkosto y Falabella.','audifonos','Alto'],
  'tecnologia/licuadoras':       ['Licuadoras','Precio Licuadoras en Colombia hoy · Mercado Lista','🥤 Licuadoras','¿Dónde está más barata la licuadora en Colombia? Compara Oster y más en Éxito, Alkosto.','licuadora','Medio'],
  // L3: Televisores
  'tecnologia/televisores/smart-tv': ['Smart TV','Precio Smart TV en Colombia hoy · Comparar','📺 Smart TV','¿Dónde comprar Smart TV más barato en Colombia? Compara Samsung, LG, TCL en Éxito, Alkosto.','televisor smart tv','Alto'],
  'tecnologia/televisores/4k':       ['Televisor 4K','Precio Televisor 4K en Colombia hoy · Comparar','📺 Televisor 4K','¿Dónde comprar televisor 4K más barato en Colombia? Compara Samsung, LG en Éxito, Alkosto.','televisor 4k uhd','Alto'],
  // L3: Celulares
  'tecnologia/celulares/apple':    ['Apple iPhone','Precio iPhone Apple en Colombia hoy · Comparar','📱 iPhone Apple','¿Dónde comprar iPhone más barato en Colombia? Compara iPhone 16, 15, 14 en Falabella, Éxito y Alkosto.','iphone apple','Alto'],
  'tecnologia/celulares/samsung':  ['Samsung Galaxy','Precio Celular Samsung en Colombia hoy','📱 Celular Samsung','¿Dónde comprar Samsung más barato en Colombia? Compara Galaxy A y S en Éxito, Falabella y Alkosto.','celular samsung galaxy','Alto'],
  'tecnologia/celulares/xiaomi':   ['Xiaomi','Precio Celular Xiaomi en Colombia hoy','📱 Celular Xiaomi','¿Dónde comprar Xiaomi más barato en Colombia? Compara Redmi Note y Poco en Éxito, Alkosto y Falabella.','celular xiaomi redmi','Alto'],
  'tecnologia/celulares/motorola': ['Motorola','Precio Celular Motorola en Colombia hoy','📱 Celular Motorola','¿Dónde comprar Motorola más barato en Colombia? Compara Moto G y Edge en Éxito, Falabella y Alkosto.','celular motorola moto','Medio'],
  'tecnologia/celulares/honor':    ['Honor','Precio Celular Honor en Colombia hoy','📱 Celular Honor','¿Dónde comprar celular Honor más barato en Colombia? Compara en Éxito, Falabella y Alkosto.','celular honor magic','Medio'],
  'tecnologia/celulares/smartwatches': ['Smartwatches','Precio Smartwatches en Colombia hoy','⌚ Smartwatches y Relojes','Compara Apple Watch, Galaxy Watch y Xiaomi Band en Falabella, Éxito y Alkosto.','smartwatch reloj inteligente','Alto'],
  'tecnologia/celulares/audifonos': ['Audífonos','Precio Audífonos para Celular en Colombia','🎧 Audífonos Bluetooth para Celular','Compara AirPods, Galaxy Buds y audífonos inalámbricos en Falabella y Alkosto.','audifonos bluetooth inalambricos','Alto'],
  'tecnologia/celulares/accesorios': ['Accesorios','Precio Accesorios para Celular en Colombia','🔌 Accesorios para Celular','Compara cargadores tipo C, fundas y protectores en Falabella y Éxito.','cargador cable celular usb c','Medio'],
  // L3: Laptops
  'tecnologia/laptops/hp':     ['HP','Precio Portátil HP en Colombia hoy','💻 Portátil HP','¿Dónde comprar portátil HP más barato en Colombia? Compara en Éxito, Alkosto y Falabella.','portatil hp','Alto'],
  'tecnologia/laptops/lenovo': ['Lenovo','Precio Portátil Lenovo en Colombia hoy','💻 Portátil Lenovo','¿Dónde comprar portátil Lenovo más barato en Colombia? Compara en Éxito, Alkosto.','portatil lenovo','Medio'],
  'tecnologia/laptops/asus':   ['Asus','Precio Portátil Asus en Colombia hoy','💻 Portátil Asus','¿Dónde comprar portátil Asus más barato en Colombia? Compara en Éxito, Alkosto.','portatil asus','Medio'],
  // L3: Audífonos
  'tecnologia/audifonos/bluetooth':   ['Bluetooth','Precio Audífonos Bluetooth en Colombia hoy','🎧 Audífonos Bluetooth','¿Dónde comprar audífonos bluetooth más baratos en Colombia? Compara en Éxito, Alkosto.','audifonos bluetooth','Alto'],
  'tecnologia/audifonos/inalambricos':['Inalámbricos','Precio Audífonos Inalámbricos en Colombia','🎧 Audífonos Inalámbricos','¿Dónde comprar audífonos inalámbricos más baratos? Compara en Éxito, Alkosto y Falabella.','audifonos inalambricos','Alto'],
  // L3: Freidoras
  'tecnologia/freidoras-de-aire/oster': ['Oster','Precio Air Fryer Oster en Colombia hoy','🍟 Freidora de Aire Oster','¿Dónde está más barata la freidora Oster en Colombia? Compara en Éxito, Alkosto y Falabella.','freidora aire oster','Medio'],
  // L4: Smart TV por marca
  'tecnologia/televisores/smart-tv/samsung': ['Samsung','Precio Smart TV Samsung en Colombia hoy','📺 Smart TV Samsung','¿Dónde comprar Smart TV Samsung más barato? Compara Crystal y QLED en Éxito, Alkosto.','televisor samsung smart tv','Alto'],
  'tecnologia/televisores/smart-tv/lg':      ['LG','Precio Smart TV LG en Colombia hoy','📺 Smart TV LG','¿Dónde comprar Smart TV LG más barato en Colombia? Compara OLED y NanoCell en Éxito.','televisor lg smart tv','Medio'],
  'tecnologia/televisores/smart-tv/tcl':     ['TCL','Precio Smart TV TCL en Colombia hoy','📺 Smart TV TCL','¿Dónde comprar Smart TV TCL más barato en Colombia? Compara en Éxito, Alkosto y Falabella.','televisor tcl smart tv','Medio'],
  // L4: Apple iPhone por modelo
  'tecnologia/celulares/apple/iphone-16': ['iPhone 16','Precio iPhone 16 en Colombia hoy','📱 iPhone 16','¿Cuánto cuesta el iPhone 16 en Colombia hoy? Compara precios en Falabella, Alkosto y Éxito.','iphone 16','Alto'],
  'tecnologia/celulares/apple/iphone-15': ['iPhone 15','Precio iPhone 15 en Colombia hoy','📱 iPhone 15','¿Cuánto cuesta el iPhone 15 en Colombia hoy? Compara precios en Falabella, Alkosto y Éxito.','iphone 15','Alto'],
  'tecnologia/celulares/apple/iphone-13': ['iPhone 13','Precio iPhone 13 en Colombia hoy','📱 iPhone 13','¿Cuánto cuesta el iPhone 13 en Colombia hoy? Compara precios en Falabella, Alkosto y Éxito.','iphone 13','Alto'],
  // L4: Celulares Samsung por línea
  'tecnologia/celulares/samsung/galaxy-a': ['Galaxy A','Precio Samsung Galaxy A en Colombia hoy','📱 Samsung Galaxy A','¿Dónde comprar Samsung Galaxy A más barato? Compara A15, A35, A55 en Éxito, Alkosto.','samsung galaxy a','Alto'],
  'tecnologia/celulares/samsung/galaxy-s': ['Galaxy S','Precio Samsung Galaxy S en Colombia hoy','📱 Samsung Galaxy S','¿Dónde comprar Samsung Galaxy S más barato? Compara S24 y S25 en Éxito, Alkosto.','samsung galaxy s','Medio'],
  // L4: Xiaomi por línea
  'tecnologia/celulares/xiaomi/redmi-note': ['Redmi Note','Precio Xiaomi Redmi Note en Colombia hoy','📱 Xiaomi Redmi Note','¿Dónde comprar Xiaomi Redmi Note más barato? Compara en Éxito, Alkosto y Falabella.','xiaomi redmi note','Medio'],
  // L5: Samsung Smart TV por pulgadas
  'tecnologia/televisores/smart-tv/samsung/55-pulgadas': ['55 Pulgadas','Precio Samsung Smart TV 55 Pulgadas Colombia','📺 Samsung Smart TV 55 Pulgadas','¿Cuánto cuesta el Samsung Smart TV de 55 pulgadas en Colombia hoy? Compara en Éxito, Alkosto.','televisor samsung 55 pulgadas','Alto'],
  'tecnologia/televisores/smart-tv/samsung/65-pulgadas': ['65 Pulgadas','Precio Samsung Smart TV 65 Pulgadas Colombia','📺 Samsung Smart TV 65 Pulgadas','¿Cuánto cuesta el Samsung Smart TV de 65 pulgadas en Colombia hoy? Compara en Éxito, Alkosto.','televisor samsung 65 pulgadas','Medio'],
  // L5: Celulares por modelo
  'tecnologia/celulares/samsung/galaxy-a/a55': ['A55','Precio Samsung Galaxy A55 en Colombia hoy','📱 Samsung Galaxy A55','¿Cuánto cuesta el Samsung Galaxy A55 en Colombia hoy? Compara en Éxito, Alkosto y Falabella.','samsung galaxy a55','Medio'],
  'tecnologia/celulares/samsung/galaxy-s/s25': ['S25','Precio Samsung Galaxy S25 en Colombia hoy','📱 Samsung Galaxy S25','¿Cuánto cuesta el Samsung Galaxy S25 en Colombia hoy? Compara en Éxito, Alkosto y Falabella.','samsung galaxy s25','Alto'],
};

export const TAX: Record<string, TaxNode> = Object.fromEntries(
  Object.entries(RAW).map(([k, v]) => [k, {
    nombre: v[0], titleSeo: v[1], h1: v[2], metaDesc: v[3], query: v[4], vol: v[5],
  }]),
);

/** Nodo por ruta completa (e.g. "lacteos/leche/entera") */
export function getTaxNode(path: string): TaxNode | undefined {
  return TAX[path];
}

/** Hijos directos de un nodo */
export function getTaxChildren(path: string): Array<{ path: string; node: TaxNode }> {
  const prefix = path + '/';
  return Object.entries(TAX)
    .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
    .map(([k, node]) => ({ path: k, node }));
}

/** Items de breadcrumb para cualquier URL de taxonomía */
export function getBreadcrumb(
  segments: string[],
  base = 'https://mercadolista.com',
): Array<{ name: string; item: string }> {
  const crumbs = [
    { name: 'Inicio', item: base },
    { name: 'Categorías', item: `${base}/categoria` },
  ];

  for (let i = 1; i <= segments.length; i++) {
    const subPath = segments.slice(0, i).join('/');
    const fullUrl = `${base}/categoria/${subPath}`;
    if (i === 1) {
      const cat = CATEGORIES.find((c) => c.id === segments[0]);
      if (cat) crumbs.push({ name: cat.nombre, item: fullUrl });
    } else {
      const node = TAX[subPath];
      if (node) crumbs.push({ name: node.nombre, item: fullUrl });
    }
  }
  return crumbs;
}
