// Texto y preguntas de cada colección: una parte escrita por producto y otra con sus precios.
//
// La parte escrita sigue las mismas reglas que guiasDepartamentos.ts. La de precios sale de las
// ofertas de la página y siempre dice de qué día y ciudad son. Solo sale en el mercado: en
// «Celular» o «Nevera» lo más barato suele ser un accesorio, y en frutas se mezclan precios
// por unidad y por kilo.

import { GUIAS, PREGUNTA_PRECIOS, enumerar, type ClaveGuia, type ContenidoSeo, type Pregunta } from './guiasDepartamentos';
import { pesos } from './homePrecios';
import { normalize } from './normalize';
import { hasFilter, parseName, type Unit } from './presentation';
import { searchKey, slugToQuery } from './searchKeys';
import { isProduct } from './searchSnapshot';
import type { Offer } from './types';

interface Producto {
  guia: ClaveGuia;
  intro: string;
  pregunta: Pregunta;
}

const p = (guia: ClaveGuia, intro: string, question: string, answer: string): Producto => ({
  guia,
  intro,
  pregunta: { question, answer },
});

const IPHONE = p(
  'celulares',
  'Un mismo iPhone cambia de precio según la capacidad, el color y si es nuevo o reacondicionado. Confirma esos tres datos en la tienda antes de comparar.',
  '¿Cómo sé si un iPhone es nuevo o reacondicionado?',
  'Lee el título y la ficha: debe decirlo. Revisa también quién lo vende, qué garantía ofrece y, si es reacondicionado, el estado de la batería.',
);

/** La clave es la URL del producto sin tamaño ni paquete: «leche», no «leche-1-litro». */
export const PRODUCTOS: Record<string, Producto> = {
  leche: p('lacteos', 'Aquí se mezclan leches enteras, deslactosadas y semidescremadas, en bolsa, caja o six pack. Compara por litro y entre leches del mismo tipo.',
    '¿Cuánto dura la leche después de abierta?', 'Guárdala en la nevera y consúmela en los días que indica el empaque, que suelen ser pocos. La leche UHT solo se conserva fuera de la nevera mientras esté cerrada.'),
  'leche-entera': p('lacteos', 'La leche entera conserva su grasa, por eso es más cremosa. Se vende pasteurizada, que necesita frío, y UHT, que se guarda en la alacena mientras esté cerrada.',
    '¿Qué diferencia hay entre leche entera y semidescremada?', 'La cantidad de grasa. La semidescremada tiene menos, y también menos calorías. Compáralas en la tabla nutricional.'),
  'leche-deslactosada': p('lacteos', 'La leche deslactosada trae la lactosa ya dividida para que sea más fácil de digerir. Puede ser entera, semidescremada o descremada, así que revisa también la grasa.',
    '¿La leche deslactosada tiene más azúcar?', 'No necesariamente. Sabe más dulce porque la lactosa se divide en azúcares más simples. Si le añadieron azúcar, aparece en los ingredientes.'),
  'leche-polvo': p('lacteos', 'En la leche en polvo importa cuántos litros rinde, no solo los gramos. Mira la preparación en el empaque y confirma si es entera, deslactosada o una fórmula para niños.',
    '¿Cuántos litros salen de una bolsa de leche en polvo?', 'Divide los gramos del empaque entre los gramos que pide por vaso y multiplica por el tamaño del vaso. Así puedes comparar su precio con el de la leche líquida.'),
  'leche-almendras': p('lacteos', 'La bebida de almendras no es leche de vaca. Revisa cuánta almendra trae, si tiene azúcar añadida y si está fortificada con calcio.',
    '¿La bebida de almendras reemplaza la leche?', 'Sirve para tomar y cocinar, pero suele tener menos proteína. Si es para un niño o tienes una necesidad especial, consúltalo con un profesional de salud.'),
  huevos: p('lacteos', 'El precio de los huevos depende de cuántos trae la cubeta y de su tamaño: A, AA o AAA. Divide el total entre las unidades para comparar.',
    '¿Cómo se guardan los huevos?', 'En un lugar fresco o en la nevera, sin cambios bruscos de temperatura. Descarta los rotos y no los laves antes de guardarlos.'),
  arroz: p('despensa', 'En arroz, el kilo suele ser la mejor medida para comparar. Fíjate en si es blanco, integral o parbolizado y en el porcentaje de grano partido.',
    '¿El bulto grande de arroz siempre sale mejor?', 'No. Compara el precio por kilo y compra solo lo que puedas guardar seco, cerrado y lejos de insectos.'),
  'arroz-integral': p('despensa', 'El arroz integral conserva el salvado, por eso tiene más fibra y tarda más en cocinarse. Compara el precio por kilo entre marcas.',
    '¿Por qué el arroz integral dura menos guardado?', 'Porque conserva las grasas naturales del salvado, que se ponen rancias. Compra cantidades pequeñas y ciérralo bien.'),
  aceite: p('despensa', 'Hay aceites de un solo tipo, como girasol o soya, y mezclas. Compara el precio por litro entre productos del mismo tipo.',
    '¿Cómo sé si un aceite es una mezcla?', 'Mira la denominación y los ingredientes. Si aparecen varios aceites, es una mezcla, aunque la etiqueta destaque uno solo.'),
  'aceite-oliva': p('despensa', 'En aceite de oliva, el tipo cambia mucho el precio: extra virgen, virgen o la mezcla con refinado. Compara por mililitro entre iguales.',
    '¿Qué significa extra virgen?', 'Que se extrajo solo por medios mecánicos y cumple los límites más exigentes de acidez y sabor. Busca envase oscuro y fecha reciente.'),
  azucar: p('despensa', 'La azúcar blanca, la morena y la light no son equivalentes. Compara por kilo y dentro del mismo tipo.',
    '¿La azúcar morena es más saludable que la blanca?', 'La diferencia nutricional es muy pequeña. Las dos cuentan como azúcares y conviene moderarlas.'),
  panela: p('despensa', 'La panela viene en bloque, pastilla, cubos o polvo. Compara por gramo, porque el tamaño del bloque cambia entre marcas.',
    '¿La panela en polvo cuesta más que en bloque?', 'Por kilo suele costar más, porque ya viene lista para usar. Haz la cuenta con los gramos de cada presentación.'),
  sal: p('despensa', 'Refinada, marina, gruesa o baja en sodio: el uso cambia y el precio también. Compara por gramo entre sales del mismo tipo.',
    '¿La sal marina tiene menos sodio?', 'No de forma importante. Si buscas reducirlo, revisa las versiones bajas en sodio y consulta a tu médico si tienes problemas renales o de presión.'),
  'harina-trigo': p('despensa', 'La harina de trigo puede venir con o sin polvo de hornear. Revisa la receta antes de elegir y compara por kilo.',
    '¿Puedo reemplazar harina con polvo de hornear por harina corriente?', 'Solo si ajustas la receta: a la corriente debes añadirle polvo de hornear. Para pan se usa harina sin leudante, porque el pan lleva levadura.'),
  'harina-maiz': p('despensa', 'La harina de maíz precocida se usa para arepas y viene blanca o amarilla. Compara por kilo y confirma que diga precocida.',
    '¿La harina de maíz es lo mismo que la fécula?', 'No. La fécula es solo el almidón y sirve para espesar. Para arepas necesitas harina precocida.'),
  pasta: p('despensa', 'Espagueti, corta o para sopa: el formato cambia y el peso del paquete también. Compara por gramo.',
    '¿Cuánta pasta se calcula por persona?', 'Entre 80 y 100 gramos en seco para un plato principal. Con eso sabes cuántas porciones trae el paquete.'),
  atun: p('despensa', 'En atún, compara el peso drenado, no el neto. Revisa además si viene en agua o en aceite y si es lomo o rallado.',
    '¿Qué diferencia hay entre atún en agua y en aceite?', 'El de aceite aporta más grasa y calorías. El de agua es más ligero. En los dos, lo que comes es el peso drenado.'),
  frijol: p('despensa', 'Cargamanto, bola roja o negro: cada frijol cambia de precio y de cocción. No compares uno seco con uno en lata sin mirar el rendimiento.',
    '¿Rinde más el frijol seco o el enlatado?', 'El seco, porque aumenta de peso al remojarlo y cocinarlo. El enlatado ahorra tiempo y gas.'),
  lentejas: p('despensa', 'Las lentejas son de los granos más rápidos de preparar. Compara por gramo y revisa que el paquete no traiga humedad ni muchos granos partidos.',
    '¿Las lentejas necesitan remojo?', 'No es obligatorio. Lávalas y revisa que no traigan piedritas. El remojo solo acorta la cocción.'),
  garbanzos: p('despensa', 'Los garbanzos se venden secos o cocidos en lata o frasco. Compara por gramo dentro de la misma presentación.',
    '¿Cuánto tiempo se remojan los garbanzos?', 'Entre 8 y 12 horas en abundante agua. Después cámbiala y cocínalos hasta que estén tiernos.'),
  cafe: p('desayunos', 'En esta página hay café molido, en grano e instantáneo. No compares sus gramos entre sí: cada uno rinde un número distinto de tazas.',
    '¿Cómo se conserva el café?', 'En un recipiente cerrado, lejos de la luz, el calor y la humedad. Si puedes, muélelo justo antes de prepararlo.'),
  'chocolate-corona': p('desayunos', 'Corona tiene chocolate de mesa en pastilla, instantáneo y en versiones con azúcar, sin azúcar o con clavos y canela. Compara por gramo dentro de la misma presentación.',
    '¿El chocolate en pastilla y el instantáneo rinden igual?', 'No. Mira en el empaque cuánto producto pide cada taza y divide el contenido entre esa cantidad.'),
  'chocolate-mesa': p('desayunos', 'El chocolate de mesa puede venir con azúcar, sin azúcar o con clavos y canela. Compara por gramo y cuenta las pastillas.',
    '¿Cuántas tazas salen de una barra de chocolate?', 'Depende de la marca. Mira cuántas pastillas trae y cuántas recomienda por taza en el empaque.'),
  avena: p('desayunos', 'Aquí puedes encontrar avena en hojuelas, en polvo y lista para tomar. Compara los gramos de las secas por un lado y los mililitros de las líquidas por otro.',
    '¿Qué diferencia hay entre avena en hojuelas y molida?', 'Es el mismo cereal con distinta molienda. Las hojuelas sirven para cocinar u hornear; la molida se disuelve más fácil en bebidas.'),
  galletas: p('desayunos', 'Hay galletas de sal, dulces y rellenas, en paquetes individuales o surtidos. Compara por gramo, no por número de paquetes.',
    '¿Cómo comparo dos cajas de galletas?', 'Busca el peso neto total. Dos cajas con el mismo número de paquetes pueden traer gramos distintos.'),
  'pan-tajado': p('desayunos', 'Una bolsa grande no siempre trae más pan. Mira los gramos, las tajadas y la fecha de vencimiento.',
    '¿El pan tajado se puede congelar?', 'Sí. Guárdalo bien cerrado y saca las tajadas que necesites; van directo a la tostadora.'),
  queso: p('lacteos', 'Campesino, mozzarella, doble crema o parmesano: comparar solo tiene sentido entre quesos del mismo tipo. Usa el precio por gramo.',
    '¿El queso tajado cuesta más que el bloque?', 'Por gramo suele costar más, porque pagas el corte y el empaque. Compara el peso neto de los dos.'),
  'queso-campesino': p('lacteos', 'El queso campesino es fresco y dura poco abierto. Elige el tamaño que vayas a consumir en pocos días y compara por gramo.',
    '¿Cómo se conserva el queso campesino?', 'En la nevera y en un recipiente cerrado. Bota el líquido que suelte y consúmelo en los días que indica el empaque.'),
  'queso-mozzarella': p('lacteos', 'El mozzarella viene en bloque, tajado o rallado. Compara por gramo y confirma que diga queso, no un producto con grasa vegetal.',
    '¿Qué mozzarella conviene para pizza?', 'El de baja humedad, en bloque o rallado, porque suelta menos agua en el horno.'),
  'queso-parmesano': p('lacteos', 'El parmesano se vende en cuña, rallado o en polvo, y el precio por gramo cambia mucho entre esas formas. Compara solo las que sean iguales.',
    '¿El parmesano rallado es igual al de cuña?', 'No siempre. El rallado puede traer almidón, conservantes u otros quesos. Revisa los ingredientes y el peso neto.'),
  'yogurt-griego': p('lacteos', 'El yogurt griego viene natural, endulzado o con fruta, en vaso individual o en tarro. Compara por gramo entre los del mismo tipo.',
    '¿Cómo elijo un yogurt griego sin azúcar añadida?', 'Busca uno natural y revisa los ingredientes, no solo el frente del empaque. En la tabla nutricional puedes comparar el azúcar y la proteína por cada 100 gramos.'),
  yogur: p('lacteos', 'Hay yogur bebible, cremoso, griego y con cereal. Compara por gramo o mililitro y revisa el azúcar añadido.',
    '¿Qué diferencia al yogur griego?', 'Es más espeso y suele tener más proteína. Algunos solo son «estilo griego» y se espesan de otra forma: mira los ingredientes.'),
  mantequilla: p('lacteos', 'Mantequilla y margarina se parecen en el empaque, pero no son lo mismo. Revisa la denominación, si lleva sal y el precio por gramo.',
    '¿Qué diferencia hay entre mantequilla y margarina?', 'La mantequilla se hace con grasa de leche. La margarina, con aceites vegetales. Cambian el sabor y el resultado al hornear.'),
  'crema-leche': p('lacteos', 'La crema de leche cambia según su grasa: no todas sirven para batir. Compara por gramo y revisa el uso que indica el empaque.',
    '¿Qué crema de leche sirve para batir?', 'La que tenga alrededor de 35 % de grasa o diga «para batir». Debe estar muy fría.'),
  'pechuga-pollo': p('carnes', 'Con hueso, deshuesada, fileteada o marinada: cada pechuga rinde distinto. Compara por kilo entre presentaciones iguales.',
    '¿Qué significa que la pechuga esté marinada?', 'Que le añadieron una solución con agua, sal u otros ingredientes, y eso suma peso. Debe indicarlo la etiqueta.'),
  'muslos-pollo': p('carnes', 'Muslo, contramuslo y pierna pernil no son el mismo corte. Revisa cuál es y compara por kilo.',
    '¿Con hueso o deshuesado?', 'Con hueso suele costar menos por kilo, pero parte de ese peso no se come. El deshuesado ahorra tiempo.'),
  'carne-molida': p('carnes', 'En carne molida, el porcentaje de grasa explica buena parte del precio. Compara por kilo entre carnes similares.',
    '¿Cuánto dura la carne molida en la nevera?', 'Poco: uno o dos días, bien fría. Si no la vas a usar, congélala en porciones apenas llegue.'),
  salmon: p('carnes', 'El salmón se vende fresco, congelado o ahumado, en filete o en porciones. Compara por kilo entre productos del mismo tipo y revisa el peso neto sin hielo.',
    '¿Cómo descongelo el salmón?', 'Pásalo del congelador a la nevera desde el día anterior, en un recipiente que recoja el líquido. No lo dejes a temperatura ambiente ni lo vuelvas a congelar crudo.'),
  'costilla-cerdo': p('carnes', 'La costilla puede venir carnuda, en tiras o ahumada, y siempre incluye hueso. Compara por kilo dentro del mismo tipo.',
    '¿Cuánta costilla calculo por persona?', 'Como referencia, entre 350 y 500 gramos con hueso, según el corte y los acompañamientos.'),
  tomate: p('frutas', 'Chonto, larga vida o cherry: cada tomate tiene su uso y su precio. Compara por kilo, aunque la tienda venda por unidad.',
    '¿Los tomates se guardan en la nevera?', 'Mejor maduran a temperatura ambiente. Pásalos a la nevera cuando ya estén maduros y no los vayas a usar pronto.'),
  cebolla: p('frutas', 'La cebolla cabezona blanca, la roja y la larga se venden por peso, malla o atado. Lleva todo a kilos para comparar.',
    '¿Cómo se conserva la cebolla?', 'La cabezona, en un lugar seco, oscuro y ventilado, lejos de la papa. La larga, en la nevera.'),
  papa: p('frutas', 'Pastusa, criolla, sabanera o congelada: elige según la receta. Compara por kilo entre papas del mismo tipo.',
    '¿Qué papa sirve para cada receta?', 'La pastusa va bien en sopas y puré, y la criolla en ajiaco o frita. Para papas a la francesa, busca una más firme.'),
  aguacate: p('frutas', 'El aguacate se vende por unidad o por peso y su tamaño varía mucho. Revisa el peso aproximado y la variedad: Hass, papelillo o Lorena.',
    '¿Cómo hago que un aguacate madure más rápido?', 'Guárdalo en una bolsa de papel con un banano, a temperatura ambiente. Cuando ceda un poco al apretarlo, pásalo a la nevera.'),
  platano: p('frutas', 'Verde, pintón o maduro: el plátano cambia de uso según el punto. Confirma si el precio es por unidad o por kilo.',
    '¿El plátano verde se guarda en la nevera?', 'No hace falta. A temperatura ambiente seguirá madurando. También puedes pelarlo, cortarlo y congelarlo.'),
  banano: p('frutas', 'El banano se vende por unidad, por kilo o en bolsa. Mira el peso aproximado para saber cuál opción rinde más.',
    '¿Qué hago con los bananos muy maduros?', 'Pélalos y congélalos en trozos para batidos, o úsalos en una torta. Más maduros son más dulces.'),
  manzana: p('frutas', 'Roja, verde o Royal Gala, por unidad o en bolsa: el tamaño de la fruta cambia la cuenta. Compara por kilo.',
    '¿Por qué se oscurece la manzana cortada?', 'Porque la pulpa reacciona con el aire. Unas gotas de limón lo retrasan y no afecta que se pueda comer.'),
  limon: p('frutas', 'El limón Tahití suele dar más jugo y casi no trae semillas; el común es más pequeño y ácido. Compara por peso entre iguales.',
    '¿Cómo saco más jugo de un limón?', 'Úsalo a temperatura ambiente y ruédalo contra el mesón con la palma antes de cortarlo.'),
  zanahoria: p('frutas', 'La zanahoria entera suele costar menos por kilo que la pelada, rallada o baby. Compara el peso neto.',
    '¿Cómo se mantiene firme la zanahoria?', 'Sin las hojas y en la nevera, en una bolsa o recipiente cerrado. Si se ablanda, ponla un rato en agua fría.'),
  gaseosa: p('bebidas', 'Latas, botellas personales y familiares se comparan por litro. En los paquetes, multiplica las unidades por el contenido de cada una.',
    '¿Rinde más la botella familiar que las personales?', 'Por litro suele costar menos, pero pierde gas después de abierta. Conviene si la vas a terminar pronto.'),
  'coca-cola': p('bebidas', 'Original y sin azúcar, en lata, vidrio o plástico: el precio por litro cambia bastante entre presentaciones.',
    '¿Qué debo comparar entre dos paquetes de Coca-Cola?', 'La versión, los mililitros de cada unidad y cuántas trae. Una lata puede tener menos contenido que otra parecida.'),
  cerveza: p('bebidas', 'Una lata puede traer 269, 330 o 473 ml. Compara el precio por litro, no por unidad, y revisa cuántas trae el paquete.',
    '¿Sale mejor la cerveza en lata o en botella?', 'Depende de la oferta. Divide el precio entre los mililitros totales. Venta solo a mayores de 18 años.'),
  agua: p('bebidas', 'El agua personal cuesta más por litro que el botellón. Compara por litro y revisa si es con gas, sin gas o saborizada.',
    '¿Qué diferencia hay entre agua mineral y agua potable tratada?', 'La mineral viene de una fuente natural y conserva sus minerales. La tratada pasa por procesos de purificación. La etiqueta indica cuál es.'),
  jugo: p('bebidas', 'No todo lo que parece jugo lo es: también hay néctares y refrescos. Revisa el porcentaje de fruta y compara por litro.',
    '¿Qué diferencia hay entre jugo, néctar y refresco?', 'La cantidad de fruta. El jugo tiene más, el néctar la mezcla con agua y azúcar, y el refresco tiene menos. Lee la etiqueta.'),
  detergente: p('aseo', 'Aquí se mezclan detergentes líquidos y en polvo. Para compararlos, calcula el precio por lavada con la dosis del empaque.',
    '¿Usar más detergente lava mejor?', 'No. El exceso deja residuos en la ropa y en la lavadora. Usa la dosis del empaque según la carga y la suciedad.'),
  'detergente-liquido': p('aseo', 'El detergente líquido se disuelve bien en agua fría. Compara por lavada, porque los concentrados usan menos cantidad.',
    '¿El detergente líquido sirve para cualquier lavadora?', 'Casi siempre, pero las de carga frontal necesitan uno de poca espuma. Busca la indicación HE o «carga frontal».'),
  'detergente-polvo': p('aseo', 'El detergente en polvo suele rendir bien en ropa muy sucia y cargas grandes. Compara por kilo y por lavada.',
    '¿Cómo evito que el detergente en polvo deje grumos?', 'Disuélvelo antes en agua tibia, no te pases de la dosis y no llenes la lavadora por completo.'),
  suavizante: p('aseo', 'Hay suavizantes corrientes y concentrados. Compara por lavada con la dosis que indica cada empaque.',
    '¿En qué ropa no conviene usar suavizante?', 'En toallas y ropa deportiva, porque reduce la absorción. Revisa también la etiqueta de la prenda.'),
  blanqueador: p('aseo', 'En blanqueador, la concentración importa tanto como el tamaño. Compara por litro entre productos con porcentaje parecido.',
    '¿Con qué no se debe mezclar el blanqueador?', 'Con amoniaco, vinagre, ácidos ni otros limpiadores: libera gases tóxicos. Úsalo solo con agua y con ventilación.'),
  lavaplatos: p('aseo', 'El lavaplatos viene en crema y en líquido. Compara cada uno por su medida, gramos o mililitros, y mira si es concentrado.',
    '¿Rinde más el lavaplatos líquido o en crema?', 'Depende de cuánto uses. Prueba diluir el líquido según el empaque y compara cuánto te dura cada uno.'),
  limpiapisos: p('aseo', 'No todos los limpiapisos sirven para todos los pisos. Confirma si el tuyo es cerámica, madera o laminado y compara por litro.',
    '¿Un limpiapisos también desinfecta?', 'Solo si la etiqueta lo dice. Para que funcione, respeta la dosis y el tiempo de contacto.'),
  'papel-higienico': p('aseo', 'El número de rollos engaña: cuentan los metros y las hojas de cada uno. Multiplica rollos por metros antes de comparar.',
    '¿Qué significa doble o triple hoja?', 'Cuántas capas trae cada cuadro. Con más capas sueles usar menos papel, pero el rollo puede traer menos metros.'),
  'toallas-cocina': p('aseo', 'En toallas de cocina, compara hojas por rollo y tamaño de la hoja, no solo cuántos rollos trae el paquete.',
    '¿Las toallas de cocina reutilizables valen la pena?', 'Si las usas varias veces, pueden rendir más. Lávalas y déjalas secar bien entre usos.'),
  shampoo: p('belleza', 'Hay shampoo para cabello graso, seco, con caspa o teñido. Elige primero el tipo y compara luego por mililitro.',
    '¿El shampoo sin sal es mejor?', 'No para todos. Suele recomendarse en cabellos con alisado o muy secos. Mira para qué tipo de cabello está hecho.'),
  'jabon-tocador': p('belleza', 'El jabón en barra se vende suelto o en paquete. Divide el precio entre los gramos totales y no entre las barras.',
    '¿Qué jabón conviene para piel sensible?', 'Uno suave y sin perfume. Si tienes una condición de la piel, consulta a un dermatólogo.'),
  'crema-dental': p('belleza', 'Las cremas dentales vienen en gramos o en mililitros. Compara dentro de la misma medida y revisa el uso: caries, sensibilidad o blanqueamiento.',
    '¿Qué debo mirar en una crema dental para niños?', 'La edad que indica y la cantidad de flúor. Pregunta al odontólogo cuánta usar y supervisa que no la trague.'),
  desodorante: p('belleza', 'Barra, roll-on, crema o aerosol: no rinden igual aunque el número del empaque se parezca. Compara dentro del mismo formato.',
    '¿Qué diferencia hay entre desodorante y antitranspirante?', 'El desodorante controla el olor. El antitranspirante reduce el sudor. Muchos productos hacen las dos cosas.'),
  'protector-solar': p('belleza', 'Revisa primero el FPS, la protección UVA y si es para cara o cuerpo. Después compara por mililitro o gramo.',
    '¿Cada cuánto se aplica el protector solar?', 'Cada dos horas al aire libre, y de nuevo después de nadar o sudar. Aplícalo antes de salir.'),
  panales: p('bebe', 'En pañales se compara el precio por unidad y dentro de la misma etapa. Un paquete con más pañales puede ser de una talla menor.',
    '¿Qué etapa de pañal necesita mi bebé?', 'La que corresponda a su peso en la tabla de cada marca. Si aprieta o hay escapes, prueba la siguiente.'),
  'toallas-higienicas': p('belleza', 'Hay toallas normales, nocturnas y protectores diarios. Compara el precio por unidad entre productos del mismo tipo.',
    '¿Cada cuánto se cambia una toalla higiénica?', 'Cada cuatro a seis horas, o antes si el flujo es abundante. Así evitas filtraciones, olor e irritación.'),
  'comida-perro': p('mascotas', 'El concentrado, el alimento húmedo y los snacks no se comparan entre sí. Elige por edad y tamaño del perro, y calcula el costo por día.',
    '¿Cuánta comida necesita mi perro?', 'Depende de su peso, edad y actividad. Empieza por la tabla del empaque y ajusta con tu veterinario.'),
  'comida-gato': p('mascotas', 'El alimento para gato puede ser seco o húmedo. Compara por kilo dentro del mismo tipo y confirma que sea alimento completo.',
    '¿Un gato puede comer comida para perro?', 'No de forma habitual. Los gatos necesitan nutrientes, como la taurina, que la comida para perro puede no traer en cantidad suficiente.'),
  'televisor-43-pulgadas': p('televisores', 'Un televisor de 43 pulgadas mide unos 109 cm en diagonal y suele quedar bien en habitaciones y salas pequeñas. Compara resolución y panel.',
    '¿A qué distancia se ve un televisor de 43 pulgadas?', 'Como referencia, entre 1,3 y 2 metros para un equipo 4K. Si es Full HD, aléjate un poco más.'),
  'televisor-55-pulgadas': p('televisores', 'Un televisor de 55 pulgadas mide unos 140 cm en diagonal. En ese tamaño se notan más el tipo de panel y el brillo que en uno pequeño.',
    '¿A qué distancia se ve un televisor de 55 pulgadas?', 'Como referencia, entre 1,7 y 2,5 metros para un equipo 4K. Mide desde el sofá hasta la pared.'),
  'televisor-65-pulgadas': p('televisores', 'Un televisor de 65 pulgadas mide unos 165 cm en diagonal. Antes de comparar precios, mide la pared, el mueble y la entrada.',
    '¿A qué distancia se ve un televisor de 65 pulgadas?', 'Como referencia, entre 2 y 3 metros para un equipo 4K. Si lo cuelgas, confirma que el soporte aguante su peso.'),
  'freidora-aire': p('cocinaElectrica', 'Las freidoras de aire se diferencian por litros, tipo de canasta y potencia. Compara equipos de capacidad parecida.',
    '¿Una freidora de aire gasta mucha energía?', 'Tiene una potencia alta, pero trabaja pocos minutos. Para calcularlo, multiplica los kilovatios por las horas de uso.'),
  portatil: p('computadores', 'Procesador, RAM, disco y sistema operativo explican casi todo el precio de un portátil. Compara esos cuatro datos lado a lado.',
    '¿Qué tamaño de portátil me conviene?', 'De 13 a 14 pulgadas si lo llevas a todas partes; de 15 a 16 si lo usas más en un escritorio. Revisa también el peso.'),
  'audifonos-inalambricos': p('audio', 'Hay audífonos de botón, de diadema y deportivos. Decide el formato y compara batería, micrófonos y resistencia al agua.',
    '¿Los audífonos inalámbricos sirven con cualquier celular?', 'Casi todos funcionan por Bluetooth con Android y iPhone. Algunas funciones solo se activan con ciertas marcas.'),
  celular: p('celulares', 'En esta página hay celulares de gamas muy distintas. Define cuánto quieres gastar y compara equipos con el mismo almacenamiento y RAM.',
    '¿Qué reviso al recibir un celular?', 'Que la caja esté sellada, que el modelo y la capacidad coincidan, y que el IMEI de la caja sea el del equipo. Marca *#06# para verlo.'),
  smartwatch: p('tecnologia', 'Un reloj inteligente depende de tu celular. Confirma la compatibilidad y después compara batería, sensores y resistencia al agua.',
    '¿Un smartwatch reemplaza un equipo médico?', 'No. Sus mediciones orientan, pero no sirven para un diagnóstico. Consulta a un médico si algo te preocupa.'),
  'cargador-tipo': p('tecnologia', 'Dos cargadores tipo C pueden cargar a velocidades muy distintas. Compara los vatios, los puertos y si incluye el cable.',
    '¿Cuántos vatios necesita mi cargador?', 'Los que admita tu equipo. Uno más potente no lo daña si es compatible, pero tampoco lo carga más rápido de lo que permite.'),
  licuadora: p('cocinaElectrica', 'Compara el material del vaso, su capacidad y la potencia. Si haces batidos con hielo, busca que la ficha lo permita.',
    '¿Se consiguen repuestos para la licuadora?', 'Pregunta antes de comprar por el vaso, los empaques y las cuchillas. Una marca con servicio técnico en Colombia lo hace más fácil.'),
  lavadora: p('lineaBlanca', 'Los kilos de una lavadora se refieren a ropa seca. Compara capacidad, tipo de carga y consumo de agua y energía.',
    '¿Cuántos kilos de lavadora necesita una familia?', 'Depende de cuánta ropa laves por tanda y si incluyes cobijas. Pesa una carga habitual y elige una capacidad con margen.'),
  nevera: p('lineaBlanca', 'En neveras, compara litros útiles, distribución y consumo. Mide el espacio con holgura para la ventilación y la puerta.',
    '¿Qué es una nevera no frost?', 'La que evita que se forme hielo con aire frío en movimiento. No tienes que descongelarla, pero los alimentos destapados se resecan más.'),
  microondas: p('cocinaElectrica', 'Litros y potencia son lo primero que cambia entre microondas. Revisa también si trae grill y si es para mesón o empotrar.',
    '¿Qué tamaño de microondas necesito?', 'Uno de unos 20 litros sirve para calentar platos. Si cocinas o usas recipientes grandes, busca más capacidad y mide el plato giratorio.'),
  ventilador: p('climatizacion', 'De torre, pedestal, pared o techo: elige según el espacio. Después compara tamaño de aspas, velocidades y ruido.',
    '¿Un ventilador baja la temperatura?', 'No: mueve el aire y te ayuda a sentir menos calor. Para enfriar la habitación necesitas un aire acondicionado.'),
  'olla-arrocera': p('cocinaElectrica', 'La capacidad se anuncia en litros o en tazas. Confirma si son tazas de arroz crudo o cocido antes de comparar.',
    '¿Qué más se puede cocinar en una olla arrocera?', 'Según el modelo, verduras al vapor, avena o granos blandos. Revisa el manual y si trae canastilla.'),
  aspiradora: p('aspirado', 'Vertical, de arrastre, robot o de mano: compara equipos del mismo tipo. Fíjate en el filtro, el ruido y los accesorios.',
    '¿Más vatios significan más succión?', 'No siempre. Los vatios miden consumo. Busca la succión en pascales o vatios de aire, si la marca la publica.'),
};

type Oferta = Pick<Offer, 'name' | 'price' | 'store_name'> & { brand?: string | null };

/** Empiezan como el producto, pero son otra cosa. */
const OTRA_COSA: Record<string, RegExp> = {
  shampoo: /alfombra|tapiceria|tapizado|mascota|perro|gato|carro|auto/,
  'leche-almendras': /condensada|jabon/,
};

export interface DatosColeccion {
  slug: string;
  nombre: string;
  ciudad: string;
  /** Ofertas de la página, en cualquier orden. */
  ofertas: Oferta[];
  /** Cuándo se consultaron los precios. */
  fecha: Date;
}

const mediana = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)];
const POR_MEDIDA: Record<Unit, string> = { g: 'kilo', ml: 'litro' };

/** Producto de la colección; null si es una búsqueda que no tiene texto escrito. */
export function productoDeColeccion(slug: string): Producto | null {
  if (/^iphone-\d+$/.test(slug)) return IPHONE;
  const base = searchKey(slugToQuery(slug))?.baseSlug ?? slug;
  return Object.hasOwn(PRODUCTOS, base) ? PRODUCTOS[base] : null;
}

/**
 * La oferta que sale mejor por kilo o litro, si hay con qué compararla. Solo unidades sueltas:
 * en los paquetes unas tiendas anuncian el peso total y otras el de cada unidad.
 */
function mejorPorMedida(ofertas: Oferta[]) {
  const medidas = ofertas.flatMap((o) => {
    const { unit, size, count, multi, combo } = parseName(o.name);
    return unit && size && count === 1 && !multi && !combo ? [{ ...o, unit, size, por: (o.price / size) * 1000 }] : [];
  });
  const unidad: Unit = medidas.filter((m) => m.unit === 'g').length > medidas.length / 2 ? 'g' : 'ml';
  const iguales = medidas.filter((m) => m.unit === unidad).sort((a, b) => a.por - b.por);
  if (iguales.length < 4 || new Set(iguales.map((m) => m.size)).size < 2) return null;
  // Muy por debajo del resto suele ser un tamaño mal escrito en la tienda.
  if (iguales[0].por < mediana(iguales.map((m) => m.por)) * 0.35) return null;
  return iguales[0];
}

/** Las preguntas con precios, de la oferta más barata a la más cara. */
function preguntasDePrecio(nombre: string, lista: Oferta[], cuando: string, comparaMedida: boolean): Pregunta[] {
  const [barata] = lista;
  const faqs: Pregunta[] = [{
    question: `¿Cuál es la oferta de menor precio de ${nombre}?`,
    answer: `${barata.name}, a ${pesos(barata.price)} en ${barata.store_name}. ${cuando} Revisa que el tipo y el tamaño sean los que buscas.`,
  }];

  const medida = comparaMedida ? mejorPorMedida(lista) : null;
  if (medida) {
    const por = POR_MEDIDA[medida.unit];
    return [...faqs, {
      question: `¿Qué ${nombre} sale mejor por ${por}?`,
      answer: `Entre las ofertas sueltas que indican su contenido, ${medida.name}: cuesta ${pesos(medida.price)} en ${medida.store_name}, unos ${pesos(medida.por)} por ${por}. ${cuando}`,
    }];
  }

  const porTienda = new Map<string, Oferta>();
  for (const o of lista) if (!porTienda.has(o.store_name)) porTienda.set(o.store_name, o);
  if (porTienda.size < 2) return faqs;
  const detalle = [...porTienda.values()].map((o) => `${o.store_name}, ${pesos(o.price)}`).join('; ');
  return [...faqs, {
    question: `¿Desde cuánto se consigue ${nombre} en cada tienda?`,
    answer: `Estos son los precios más bajos que encontramos: ${detalle}. ${cuando} Pueden ser de marcas o referencias distintas.`,
  }];
}

export function contenidoColeccion({ slug, nombre, ciudad, ofertas, fecha }: DatosColeccion): ContenidoSeo | null {
  const producto = productoDeColeccion(slug);
  if (!producto) return null;

  const { consejos, faqs: generales } = GUIAS[producto.guia];
  const key = searchKey(slugToQuery(slug));
  const seed = key?.seed?.grocery && producto.guia !== 'frutas' ? key.seed : null;
  const otra = key ? OTRA_COSA[key.baseSlug] : undefined;
  const lista = ofertas
    .filter((o) => o.price > 0)
    .filter((o) => !seed || (isProduct(seed, o as Offer) && !otra?.test(normalize(o.name))))
    .sort((a, b) => a.price - b.price);

  const parrafos = [producto.intro];
  const faqs: Pregunta[] = [];
  if (lista.length > 0) {
    const tiendas = enumerar([...new Set(lista.map((o) => o.store_name))]);
    if (seed) {
      const dia = fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
      const cuando = `Precios de ${ciudad} del ${dia}.`;
      const cuantas = lista.length === 1 ? 'una oferta' : `${lista.length} ofertas`;
      parrafos.push(`En esta página hay ${cuantas} de ${nombre} en ${tiendas}. ${cuando}`);
      faqs.push(...preguntasDePrecio(nombre, lista, cuando, !hasFilter(key!.filter)));
    } else {
      parrafos.push(`En esta página hay resultados de ${nombre} en ${tiendas}.`);
    }
  }
  faqs.push(producto.pregunta);
  for (const faq of generales) if (faqs.length < 3) faqs.push(faq);
  faqs.push(PREGUNTA_PRECIOS);

  return { titulo: `${nombre}: cómo comparar antes de comprar`, tema: nombre, parrafos, consejos, faqs };
}
