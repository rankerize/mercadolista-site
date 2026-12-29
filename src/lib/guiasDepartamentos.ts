// Texto y preguntas de cada departamento. Se muestran al final de las categorías.
//
// Reglas: nada de precios, porcentajes de ahorro ni modelos concretos (caducan), y nada que
// solo valga para una subcategoría: el mismo texto sale en todas las del departamento.

import { esPaginaDeCelulares } from './paginasCelulares';

export interface Pregunta {
  question: string;
  answer: string;
}

export interface Guia {
  /** Completa «Preguntas frecuentes sobre …». */
  tema: string;
  intro: string;
  consejos: { titulo: string; texto: string }[];
  faqs: Pregunta[];
}

/** Lo que muestra CategorySeoFaq, sea una categoría o una colección. */
export interface ContenidoSeo {
  titulo: string;
  tema: string;
  parrafos: string[];
  consejos: { titulo: string; texto: string }[];
  faqs: Pregunta[];
}

const guia = (
  tema: string,
  intro: string,
  consejos: [string, string][],
  faqs: [string, string][],
): Guia => ({
  tema,
  intro,
  consejos: consejos.map(([titulo, texto]) => ({ titulo, texto })),
  faqs: faqs.map(([question, answer]) => ({ question, answer })),
});

/** Va al final de todas las guías. Describe cómo se guardan los precios de verdad. */
export const PREGUNTA_PRECIOS: Pregunta = {
  question: '¿Cada cuánto se actualizan los precios en Mercado Lista?',
  answer:
    'Depende de la página. Algunas muestran precios guardados una vez al día y otras consultan las tiendas cuando las abres. Si ves «Precios guardados» con una fecha, toca «Ver precios de ahora» para consultarlos de nuevo. Confirma siempre el valor final en la tienda antes de pagar.',
};

export const GUIAS = {
  alimentos: guia(
    'el mercado',
    'Dos empaques parecidos pueden traer cantidades distintas, así que el precio de la etiqueta no basta para saber cuál rinde más. Compara el precio por gramo, mililitro o unidad y mira si el valor exige pagar con la tarjeta de la tienda.',
    [
      ['Compara por contenido', 'Fíjate en los gramos, mililitros o unidades de cada empaque, no solo en su precio total.'],
      ['Revisa la fecha de vencimiento', 'El paquete grande solo conviene si lo vas a consumir a tiempo.'],
      ['Suma el domicilio', 'En un mercado pequeño, el envío puede pesar más que la diferencia de precio entre tiendas.'],
    ],
    [
      ['¿Cómo sé qué empaque rinde más?', 'Divide el precio entre el contenido. Cuando el producto informa su tamaño, Mercado Lista muestra el precio por unidad de medida debajo del nombre.'],
      ['¿Es mejor comprar todo el mercado en una sola tienda?', 'Depende del envío y de tu tiempo. En la lista de compras puedes cotizar hasta 15 productos y ver qué tienda sale mejor para toda la lista y dónde está más barato cada uno.'],
      ['¿Las marcas propias de los supermercados son una buena opción?', 'Pueden serlo. Compara los ingredientes, la tabla nutricional y el contenido con los de la marca que ya conoces, y prueba primero el empaque pequeño.'],
    ],
  ),
  lacteos: guia(
    'lácteos y huevos',
    'En esta sección cambian mucho los tamaños: bolsas, cajas, six packs, cubetas y bloques. Para comparar bien, lleva todo a litros, gramos o unidades.',
    [
      ['Distingue el tipo de producto', 'Entera, semidescremada, deslactosada o bebida láctea no son lo mismo, aunque el empaque se parezca.'],
      ['Mira la conservación', 'La leche UHT cerrada se guarda fuera de la nevera; la pasteurizada necesita frío desde la compra.'],
      ['Compara los huevos por unidad', 'Revisa cuántos trae la cubeta y su tamaño: A, AA o AAA.'],
    ],
    [
      ['¿Qué diferencia hay entre leche y bebida láctea?', 'La bebida láctea mezcla leche con otros ingredientes, como suero. Lee la denominación y la lista de ingredientes antes de comparar los precios.'],
      ['¿Qué significan las letras A, AA y AAA en los huevos?', 'Indican el tamaño, que se clasifica por peso: AAA es más grande que AA, y AA es más grande que A. No indican más frescura.'],
      ['¿Sale mejor el six pack que la bolsa o caja individual?', 'No siempre. Divide el precio del paquete entre los litros totales y compáralo con el de la unidad suelta.'],
    ],
  ),
  carnes: guia(
    'carnes, pollo y pescado',
    'El precio de una bandeja depende del corte, del peso y de si trae hueso o piel. La comparación útil es por gramo o kilo y entre cortes iguales.',
    [
      ['Compara el mismo corte', 'Una pechuga con hueso y una deshuesada no rinden igual, aunque pesen lo mismo.'],
      ['Revisa el peso real', 'En productos de peso variable, la tienda puede ajustar el valor final según lo que despache.'],
      ['Cuida la cadena de frío', 'Recibe el pedido en casa y guárdalo enseguida en la nevera o el congelador.'],
    ],
    [
      ['¿Por qué cambia el precio final de la carne al recibir el pedido?', 'Porque muchos cortes se venden por peso y cada pieza es distinta. Revisa en la tienda cómo cobra la diferencia.'],
      ['¿Conviene comprar carne congelada?', 'Puede convenir si no la vas a usar pronto. Compara el peso neto y descongélala en la nevera, no a temperatura ambiente.'],
      ['¿Qué debo mirar en la etiqueta de una bandeja?', 'El corte, el peso, la fecha de vencimiento, las condiciones de conservación y si trae marinado o agua añadida.'],
    ],
  ),
  frutas: guia(
    'frutas y verduras',
    'Las frutas y verduras se venden por kilo, por unidad, en malla o en bandeja. Antes de elegir, confirma cuánto producto recibes en cada caso.',
    [
      ['Lleva todo al mismo peso', 'Una malla y un kilo suelto solo se pueden comparar si sabes cuánto pesa la malla.'],
      ['Compra según cuándo la vas a usar', 'Pide producto maduro para hoy y más firme para el resto de la semana.'],
      ['Aprovecha la cosecha', 'Cuando un producto abunda suele bajar de precio; cambia la receta si otro similar está mejor.'],
    ],
    [
      ['¿Es mejor comprar fruta por unidad o por kilo?', 'Por kilo es más fácil comparar. Si la tienda vende por unidad, revisa el peso aproximado que indica la ficha.'],
      ['¿Qué hago si la fruta llega en mal estado?', 'Toma fotos y repórtalo a la tienda el mismo día. La compra y el reclamo son con la tienda, no con Mercado Lista.'],
      ['¿Las verduras congeladas o picadas salen más caras?', 'Por kilo, a veces sí. A cambio ahorras preparación y desperdicio. Compara el peso neto que vas a usar.'],
    ],
  ),
  despensa: guia(
    'la despensa',
    'Granos, aceites, harinas y enlatados duran más, así que aquí sí puede tener sentido el tamaño grande. La clave es comparar por gramo o mililitro y revisar el vencimiento.',
    [
      ['Calcula el precio por medida', 'Un paquete de 3 kilos no siempre es más barato por kilo que tres de uno.'],
      ['En enlatados, mira el peso drenado', 'Es lo que queda sin el líquido y lo que realmente vas a comer.'],
      ['Verifica qué estás comprando', 'En aceites, por ejemplo, revisa si es de un solo tipo o una mezcla.'],
    ],
    [
      ['¿Qué es el peso drenado de un enlatado?', 'Es el peso del alimento sin agua ni aceite. Úsalo para comparar dos latas del mismo producto.'],
      ['¿Vale la pena comprar granos al por mayor?', 'Solo si el precio por kilo baja y tienes un lugar seco y cerrado para guardarlos.'],
      ['¿Cómo comparo dos aceites de distinto tamaño?', 'Divide el precio entre los mililitros y confirma que sean del mismo tipo: girasol, soya, oliva o mezcla.'],
    ],
  ),
  desayunos: guia(
    'café, panadería y desayunos',
    'Café, chocolate, avena, cereales, pan y galletas vienen en presentaciones muy distintas. Compara por gramo y, cuando aplique, por porciones.',
    [
      ['Revisa el tipo', 'Café molido, en grano e instantáneo no rinden lo mismo por gramo.'],
      ['Cuenta las porciones', 'En pan, galletas y chocolate, mira cuántas unidades trae el paquete.'],
      ['Mira los sellos frontales', 'En los empaques, los sellos negros avisan de exceso de azúcares, sodio o grasas saturadas.'],
    ],
    [
      ['¿Rinde más el café molido o el instantáneo?', 'Depende de cuánto uses por taza. Divide el contenido entre la dosis que indica el empaque y compara el precio por taza.'],
      ['¿Cómo comparo panes de distinto tamaño?', 'Mira los gramos totales y el número de tajadas. Dos bolsas parecidas pueden pesar diferente.'],
      ['¿Qué indican los sellos negros de los alimentos?', 'Advierten que el producto supera límites de azúcares, sodio, grasas u otros componentes. Sirven para comparar dos productos de la misma categoría.'],
    ],
  ),
  bebidas: guia(
    'bebidas y licores',
    'Botellas, latas y paquetes se comparan mejor por mililitro. En vinos y licores, revisa además el volumen de la botella y el grado de alcohol.',
    [
      ['Calcula el precio por litro', 'Multiplica las unidades del paquete por los mililitros de cada una.'],
      ['Confirma el volumen', 'Hay botellas de 375, 700, 750 y 1.000 ml que se ven parecidas en la foto.'],
      ['Compra licor en tiendas formales', 'Al recibirlo, verifica que la tapa, la etiqueta y la estampilla estén intactas.'],
    ],
    [
      ['¿Cómo comparo un paquete de latas con una botella grande?', 'Suma los mililitros del paquete y divide el precio entre ese total. Haz lo mismo con la botella.'],
      ['¿Cómo reduzco el riesgo de comprar licor adulterado?', 'Compra en establecimientos reconocidos, revisa que el sello no esté roto y desconfía de precios demasiado bajos.'],
      ['¿Quién puede comprar licor en línea en Colombia?', 'Solo mayores de 18 años. La tienda puede pedir un documento al entregar. El exceso de alcohol es perjudicial para la salud.'],
    ],
  ),
  aseo: guia(
    'aseo del hogar',
    'Detergentes, limpiadores y papeles se venden en tamaños difíciles de comparar a simple vista. Mira el contenido y, sobre todo, cuántos usos rinde.',
    [
      ['Compara por uso', 'Un producto concentrado puede costar más y rendir más lavadas.'],
      ['En papel, cuenta metros y hojas', 'El número de rollos no dice cuánto papel trae cada uno.'],
      ['No mezcles químicos', 'Nunca juntes blanqueador con amoniaco, vinagre u otros limpiadores: puede liberar gases tóxicos.'],
    ],
    [
      ['¿Qué rinde más, el detergente líquido o en polvo?', 'Depende de la dosis. Divide el contenido entre la cantidad por lavada que indica el empaque y compara el precio por lavada.'],
      ['¿Cómo comparo el papel higiénico?', 'Multiplica los rollos por los metros de cada uno y revisa si es de una, dos o tres hojas.'],
      ['¿Sale mejor comprar repuestos o doypack?', 'Con frecuencia el repuesto baja el precio por mililitro, pero no siempre. Haz la cuenta con el contenido de los dos.'],
    ],
  ),
  belleza: guia(
    'belleza y cuidado personal',
    'En belleza y cuidado personal, el mismo producto aparece en varios tamaños, tonos y kits. Confirma que comparas la misma referencia antes de elegir por precio.',
    [
      ['Verifica tono y tamaño', 'Revisa la referencia exacta; una foto parecida puede ser de otra presentación.'],
      ['Mira los ingredientes', 'Si tienes piel sensible o alergias, prueba primero en una zona pequeña.'],
      ['Compra a un vendedor claro', 'En tiendas con vendedores externos, revisa quién vende y despacha el producto.'],
    ],
    [
      ['¿Cómo sé si un cosmético es legal en Colombia?', 'Debe tener notificación sanitaria. Busca el código en el empaque y consúltalo en la página del Invima.'],
      ['¿Puedo devolver un producto de belleza que ya abrí?', 'Por lo general no, salvo que tenga un defecto. Los bienes de uso personal están entre las excepciones al derecho de retracto. Revisa la política de la tienda.'],
      ['¿Conviene comprar kits?', 'Solo si vas a usar todo lo que traen. Suma el precio de los productos que sí necesitas y compáralo con el del kit.'],
    ],
  ),
  perfumes: guia(
    'perfumes',
    'Un mismo perfume puede venir en varias concentraciones y tamaños. Compara siempre el nombre completo, los mililitros y el vendedor.',
    [
      ['Revisa la concentración', 'Eau de parfum y eau de toilette son versiones distintas, aunque compartan nombre.'],
      ['Compara por mililitro', 'Divide el precio entre el contenido para saber si la botella grande conviene.'],
      ['Confirma el vendedor', 'Mira quién lo vende y qué garantía ofrece si llega algo distinto.'],
    ],
    [
      ['¿Qué diferencia hay entre eau de parfum y eau de toilette?', 'El eau de parfum suele llevar más esencia y durar más en la piel. El eau de toilette suele ser más ligero.'],
      ['¿Qué es un perfume tester?', 'Es una unidad pensada para exhibición. Puede venir sin caja de lujo o sin tapa. Confirma en la ficha qué incluye.'],
      ['¿Cómo evito comprar un perfume falso?', 'Compra en tiendas reconocidas, revisa al vendedor y guarda la factura. Desconfía si el precio está muy por debajo del resto.'],
    ],
  ),
  salud: guia(
    'productos de salud',
    'En salud, el precio es lo último que se compara. Primero confirma que el producto es el indicado, que tiene registro y que la presentación coincide.',
    [
      ['Confirma la referencia', 'Revisa medida, cantidad y compatibilidad con el equipo que ya usas.'],
      ['Verifica el registro', 'Busca el código del Invima en el empaque cuando el producto lo requiera.'],
      ['Consulta a un profesional', 'Esta página compara precios; no reemplaza la recomendación de un médico o químico farmacéutico.'],
    ],
    [
      ['¿Cómo verifico el registro Invima de un producto?', 'Busca el código en el empaque o la ficha y consúltalo en la página oficial del Invima. El nombre y el fabricante deben coincidir.'],
      ['¿Puedo devolver un artículo de salud?', 'Muchos no se pueden devolver por higiene si ya los abriste, salvo defecto. Revisa la política antes de comprar.'],
      ['¿Qué reviso al recibir insumos de salud?', 'Que el empaque esté sellado, la fecha de vencimiento, el lote y que la cantidad sea la que pediste.'],
    ],
  ),
  tecnologia: guia(
    'tecnología',
    'En tecnología, dos equipos con nombres casi iguales pueden ser muy distintos. Busca el código exacto del modelo y compáralo entre tiendas antes de mirar el descuento.',
    [
      ['Compara el modelo exacto', 'El código de referencia dice más que el nombre comercial.'],
      ['Revisa la compatibilidad', 'Confirma conectores, voltaje, sistema operativo o red antes de comprar.'],
      ['Mira quién vende', 'Un equipo nuevo, uno reacondicionado y uno de vendedor externo pueden tener garantías distintas.'],
    ],
    [
      ['¿Qué garantía tiene un producto de tecnología en Colombia?', 'La que anuncie el fabricante o la tienda. Si es nuevo y no anuncian un plazo, la ley fija un año. Guarda la factura.'],
      ['¿Puedo devolver una compra hecha por internet?', 'Por regla general tienes cinco días hábiles desde la entrega para ejercer el derecho de retracto, con el producto en las condiciones en que lo recibiste. Hay excepciones: revisa la política de la tienda.'],
      ['¿Qué significa que un equipo sea reacondicionado?', 'Que ya fue usado o devuelto y luego se revisó para venderlo otra vez. Pregunta por su estado, la batería y la garantía.'],
    ],
  ),
  celulares: guia(
    'celulares',
    'Un mismo celular se vende en varias memorias, colores y versiones. Compara siempre la misma capacidad y confirma si el precio exige un plan o la tarjeta de la tienda.',
    [
      ['Elige bien el almacenamiento', 'Las fotos, los videos y las aplicaciones crecen con los años, y muchos modelos no aceptan tarjeta de memoria.'],
      ['Compara memoria con memoria', 'Un precio más bajo puede ser de una versión con menos almacenamiento o RAM.'],
      ['Mira los años de actualizaciones', 'Un modelo anterior puede convenir si el fabricante todavía le da soporte.'],
    ],
    [
      ['¿Qué significa que un celular esté homologado en Colombia?', 'Que la CRC verificó que es compatible con las redes del país. Puedes consultar la marca y el modelo en la página de la CRC antes de comprar.'],
      ['¿Conviene comprar un celular libre o con plan?', 'Libre puedes cambiar de operador cuando quieras. Si te ofrecen descuento con un plan, suma las mensualidades y compara el costo total.'],
      ['¿Cuánto almacenamiento necesito?', 'Mira cuánto usas en tu celular actual, en Ajustes, y elige una capacidad que te deje margen. Si grabas mucho video, busca una mayor.'],
    ],
  ),
  computadores: guia(
    'computadores',
    'El nombre del procesador no basta para comparar dos computadores. Mira también la memoria RAM, el tipo de disco, la pantalla y si incluye sistema operativo.',
    [
      ['Parte del uso', 'Estudiar y navegar pide mucho menos equipo que editar video o jugar.'],
      ['Revisa la generación del procesador', 'Uno de gama media reciente puede rendir más que uno superior de hace años.'],
      ['Pregunta si se puede ampliar', 'En algunos portátiles la RAM viene soldada y no se puede cambiar.'],
    ],
    [
      ['¿Cuánta memoria RAM necesita un computador?', 'Para estudio y oficina, 8 GB es un punto de partida razonable; 16 GB dan más margen para varias tareas, diseño o juegos.'],
      ['¿Qué diferencia hay entre SSD y disco duro?', 'El SSD es mucho más rápido para encender y abrir programas. El disco duro suele ofrecer más espacio por menos dinero.'],
      ['¿Qué significa que un portátil venga con FreeDOS o sin sistema operativo?', 'Que no incluye Windows. Suma el costo de la licencia al comparar, o confirma que sabes instalar otro sistema.'],
    ],
  ),
  televisores: guia(
    'televisores y video',
    'Las pulgadas son solo el comienzo. Para comparar televisores, revisa resolución, tipo de panel, sistema operativo y puertos.',
    [
      ['Mide el espacio', 'Las pulgadas son la diagonal de la pantalla; revisa el ancho y la base en la ficha.'],
      ['Compara el tipo de panel', 'LED, QLED y OLED son tecnologías distintas, y cambian el contraste y el precio.'],
      ['Cuenta los puertos', 'Confirma cuántos HDMI trae y si alcanzan para tu consola, barra y decodificador.'],
    ],
    [
      ['¿Qué tamaño de televisor necesito?', 'Depende de la distancia al sofá. Marca en la pared el ancho y alto que indica la ficha y comprueba si te resulta cómodo.'],
      ['¿Un televisor en Colombia necesita TDT?', 'Solo si quieres ver los canales nacionales abiertos con antena y sin decodificador. Busca que la ficha diga DVB-T2.'],
      ['¿Se nota la diferencia entre Full HD y 4K?', 'Más en pantallas grandes, de cerca y con contenido en 4K. En una pantalla pequeña o vista de lejos se nota menos.'],
    ],
  ),
  audio: guia(
    'audio',
    'En audio conviene empezar por el uso: transporte, deporte, casa o fiesta. Después compara batería, conexión y resistencia al agua.',
    [
      ['Revisa la conexión', 'Bluetooth, cable y USB-C no sirven para todos los equipos.'],
      ['Compara la batería', 'En audífonos inalámbricos, separa las horas del audífono de las que suma el estuche.'],
      ['Mira la protección', 'El código IP indica cuánta resistencia tiene al polvo y al agua.'],
    ],
    [
      ['¿Qué diferencia hay entre cancelación activa y aislamiento?', 'La cancelación activa usa micrófonos para reducir el ruido. El aislamiento depende de qué tan bien tapa el oído la almohadilla.'],
      ['¿Qué significa IPX4 o IP67 en unos audífonos o parlantes?', 'Son niveles de protección. IPX4 resiste salpicaduras. IP67 protege contra el polvo y una inmersión breve en agua dulce.'],
      ['¿Más vatios significan mejor sonido?', 'No necesariamente. Los vatios hablan de potencia. Revisa si el dato es RMS y, si puedes, escucha el equipo antes.'],
    ],
  ),
  gamer: guia(
    'zona gamer',
    'Consolas, juegos y accesorios dependen de la plataforma. Antes de comparar precios, confirma que todo sea compatible con lo que ya tienes.',
    [
      ['Confirma la plataforma', 'Un juego o control puede servir para una generación de consola y no para otra.'],
      ['Mira si es físico o digital', 'La versión sin lector no acepta discos.'],
      ['Revisa qué incluye el paquete', 'Un combo puede traer juegos, controles o suscripciones que no necesitas.'],
    ],
    [
      ['¿Conviene una consola digital o con lector de discos?', 'La digital suele costar menos, pero no permite comprar, prestar ni revender juegos físicos.'],
      ['¿Qué debo mirar en una silla gamer?', 'El peso máximo que soporta, la altura recomendada, el soporte lumbar y la garantía de la estructura.'],
      ['¿Un control sirve para consola y computador?', 'Algunos sí. Revisa en la ficha las plataformas y si se conecta por cable, Bluetooth o adaptador.'],
    ],
  ),
  electrohogar: guia(
    'electrodomésticos',
    'Un electrodoméstico se paga dos veces: al comprarlo y en cada factura de servicios. Compara medidas, capacidad y consumo además del precio.',
    [
      ['Mide antes de comprar', 'Revisa el espacio, las puertas y la ventilación que pide el fabricante.'],
      ['Compara el consumo', 'La etiqueta de energía permite comparar equipos de capacidad parecida.'],
      ['Pregunta por la instalación', 'Confirma si está incluida, cuánto cuesta y si afecta la garantía.'],
    ],
    [
      ['¿Qué significa la etiqueta de energía de un electrodoméstico?', 'Informa qué tan eficiente es y cuánto consume en condiciones de prueba. La letra A es la mejor clasificación. Compara equipos del mismo tipo y tamaño.'],
      ['¿La garantía cubre una mala instalación?', 'Puede que no. Algunas marcas exigen técnicos autorizados. Revisa las condiciones y guarda los comprobantes.'],
      ['¿Qué reviso al recibir un electrodoméstico?', 'Que no tenga golpes, que el modelo coincida con la factura y que estén los accesorios. Si ves daños, déjalo escrito en la entrega.'],
    ],
  ),
  climatizacion: guia(
    'climatización',
    'Un equipo pequeño no alcanza y uno demasiado grande gasta de más. Parte de los metros cuadrados, el clima de tu ciudad y cuánto sol recibe el espacio.',
    [
      ['Calcula la capacidad', 'En aires acondicionados se mide en BTU por hora; revisa para qué área lo recomienda el fabricante.'],
      ['Elige según el problema', 'Un ventilador mueve el aire, un aire acondicionado lo enfría y un deshumidificador le quita humedad.'],
      ['Suma la instalación', 'Los equipos fijos pueden necesitar soportes, tubería y un punto eléctrico propio.'],
    ],
    [
      ['¿Cuántos BTU necesita mi habitación?', 'Como punto de partida se usan unos 600 BTU por metro cuadrado. Sube la cuenta si hay mucho sol, techos altos o varias personas, y confírmala con el instalador.'],
      ['¿Un aire acondicionado portátil necesita instalación?', 'No lleva unidad exterior, pero sí una manguera que saque el aire caliente por una ventana.'],
      ['¿Qué es la tecnología inverter?', 'Es un compresor que ajusta su velocidad en vez de apagarse y encenderse. Suele gastar menos cuando el equipo trabaja muchas horas.'],
    ],
  ),
  aspirado: guia(
    'aspirado y limpieza',
    'Robot, vertical, de arrastre o de mano: cada aspiradora resuelve algo distinto. Elige primero por tu tipo de piso y el tamaño de la casa.',
    [
      ['Mira el tipo de piso', 'Alfombras y pelo de mascota piden más succión y un cepillo adecuado.'],
      ['Revisa la autonomía', 'En las inalámbricas, el tiempo anunciado suele ser en la potencia más baja.'],
      ['Suma los repuestos', 'Filtros, bolsas y cepillos se cambian; confirma que se consigan en Colombia.'],
    ],
    [
      ['¿Vale la pena una aspiradora robot?', 'Ayuda a mantener limpio el piso entre limpiezas. No reemplaza la limpieza a fondo y necesita el suelo despejado.'],
      ['¿Es mejor una aspiradora con bolsa o sin bolsa?', 'Sin bolsa evitas comprar repuestos, pero limpias el depósito y el filtro. Con bolsa hay menos contacto con el polvo.'],
      ['¿Qué es un filtro HEPA?', 'Es un filtro que retiene partículas muy finas. Puede interesarte si hay alergias en casa. Confirma cada cuánto se cambia.'],
    ],
  ),
  cocinaElectrica: guia(
    'electrodomésticos de cocina',
    'Freidoras, licuadoras, hornos y cafeteras se parecen en las fotos y se diferencian en capacidad, potencia y facilidad de limpieza.',
    [
      ['Compara la capacidad útil', 'Los litros anunciados pueden ser mayores que lo que cabe para cocinar bien.'],
      ['Mide el mesón', 'Revisa el alto con la tapa abierta y deja espacio para que salga el calor.'],
      ['Piensa en la limpieza', 'Busca piezas desmontables y confirma si van al lavaplatos.'],
    ],
    [
      ['¿Qué capacidad de freidora de aire necesito?', 'Depende de las porciones que hagas a la vez. Para una familia busca una canasta amplia: si se llena demasiado, los alimentos no quedan crocantes.'],
      ['¿Es mejor una licuadora con vaso de vidrio o de plástico?', 'El vidrio no toma olores y se raya menos, pero pesa más y se puede romper. El plástico es más liviano.'],
      ['¿Más potencia significa mejor electrodoméstico?', 'No por sí sola. Influyen las cuchillas, el diseño y la capacidad. Compara equipos del mismo tipo.'],
    ],
  ),
  lineaBlanca: guia(
    'línea blanca',
    'Neveras, lavadoras y estufas duran años, así que las medidas, el consumo y el servicio técnico importan tanto como el precio.',
    [
      ['Mide todo el recorrido', 'Comprueba el sitio, las puertas, el ascensor y la escalera.'],
      ['Compara el consumo', 'Mira en la etiqueta los kilovatios hora y compara equipos de tamaño parecido.'],
      ['Confirma gas o electricidad', 'En estufas, hornos, calentadores y secadoras, revisa el tipo de energía y de gas.'],
    ],
    [
      ['¿Qué capacidad de nevera necesito?', 'Depende de cuántas personas son y cada cuánto mercan. Compara los litros útiles, no el volumen total.'],
      ['¿Qué lavadora es mejor, carga superior o frontal?', 'La frontal suele gastar menos agua. La superior suele ser más cómoda para cargar. Revisa también el espacio disponible.'],
      ['¿Gas natural y gas propano son intercambiables?', 'No sin la adaptación indicada por el fabricante. Compra el equipo para tu tipo de gas y pide la instalación a un técnico calificado.'],
    ],
  ),
  hogar: guia(
    'muebles y organización',
    'En muebles, la foto no muestra el tamaño real. Compara medidas, materiales, peso que soporta y si la entrega incluye armado.',
    [
      ['Mide el espacio y el acceso', 'Comprueba que el mueble o sus cajas pasen por puertas, ascensor y escaleras.'],
      ['Revisa el material', 'Madera maciza, MDF y aglomerado cambian el peso, la duración y el cuidado.'],
      ['Pregunta por el armado', 'Confirma si viene listo, si traes tú las herramientas o si el servicio se paga aparte.'],
    ],
    [
      ['¿Qué diferencia hay entre MDF, aglomerado y madera maciza?', 'La madera maciza es de una pieza natural. El MDF es de fibras prensadas y el aglomerado, de partículas. Los dos últimos sufren más con la humedad.'],
      ['¿El precio de un mueble incluye envío y armado?', 'No siempre. Revisa la ficha y calcula el envío a tu ciudad antes de comparar el total.'],
      ['¿Qué hago si falta una pieza?', 'No fuerces el armado. Toma fotos, revisa el manual y reporta el número de la pieza a la tienda.'],
    ],
  ),
  dormitorio: guia(
    'dormitorio',
    'Colchones, camas y ropa de cama se venden por medida. Confirma centímetros, no solo nombres como doble o queen, y revisa qué incluye el precio.',
    [
      ['Compara en centímetros', 'Los nombres de las medidas pueden variar entre fabricantes.'],
      ['Mira qué viene incluido', 'Una foto puede mostrar cama, colchón y mesas, y vender solo una pieza.'],
      ['Revisa la altura', 'Suma la base y el colchón para saber si queda cómoda y si sirven las sábanas.'],
    ],
    [
      ['¿Cuánto mide una cama doble, queen o king en Colombia?', 'Las medidas más comunes son 140 × 190 cm la doble, 160 × 190 cm la queen y 200 × 200 cm la king. Confirma siempre la ficha, porque hay variaciones.'],
      ['¿Cómo elijo la firmeza de un colchón?', 'Depende de tu peso, tu postura y lo que te resulte cómodo. Si puedes, pruébalo y pregunta si hay periodo de cambio.'],
      ['¿Qué sábanas le sirven a un colchón alto?', 'Mira la altura del cajón en la ficha de la sábana ajustable. Debe ser mayor que la del colchón con su protector.'],
    ],
  ),
  deco: guia(
    'decoración y menaje',
    'En decoración, iluminación y menaje, los detalles están en la ficha: medidas, material, número de piezas y cuidados.',
    [
      ['Cuenta las piezas', 'En vajillas, ollas y cubiertos, revisa si las tapas cuentan como piezas.'],
      ['Comprueba las medidas', 'Dibuja el tamaño en la pared o el piso antes de pedir cuadros, lámparas o tapetes.'],
      ['Revisa los cuidados', 'Confirma si sirve para microondas, lavaplatos, exterior o lavado a máquina.'],
    ],
    [
      ['¿Qué ollas sirven para una estufa de inducción?', 'Las de base magnética. Si un imán se pega con firmeza al fondo, normalmente funciona. Confirma el símbolo en la ficha.'],
      ['¿Luz cálida o luz fría para la casa?', 'La cálida, cerca de 3.000 K, crea un ambiente más relajado. La fría o neutra ayuda en cocinas y zonas de trabajo.'],
      ['¿Qué reviso al recibir vidrio o cerámica?', 'Ábrelo apenas llegue, cuenta las piezas y toma fotos si hay algo roto para reportarlo a la tienda.'],
    ],
  ),
  cocinaBano: guia(
    'cocina y baño',
    'Griferías, lavaplatos, sanitarios y duchas dependen de medidas que casi nunca se ven en la foto. Confírmalas antes de comparar precios.',
    [
      ['Toma las medidas de instalación', 'Revisa distancias, perforaciones y diámetro de las conexiones.'],
      ['Compara el consumo de agua', 'En sanitarios se mide en litros por descarga; en griferías, en litros por minuto.'],
      ['Mira qué incluye', 'Sifones, mangueras, asientos y tornillos pueden venderse por separado.'],
    ],
    [
      ['¿Qué medidas necesito para cambiar un sanitario?', 'La distancia de la pared terminada al centro del desagüe, el ancho disponible y el punto de agua. Compárala con la ficha técnica.'],
      ['¿Cómo sé si una grifería sirve para mi lavamanos?', 'Cuenta los orificios y mide la distancia entre ellos. Revisa también si es de mesa o de pared.'],
      ['¿Una ducha eléctrica necesita instalación especial?', 'Sí. Necesita un circuito adecuado a su potencia, protección y conexión a tierra. Pídela a un electricista calificado.'],
    ],
  ),
  construccion: guia(
    'materiales de construcción',
    'En una obra, el precio útil es el del metro cuadrado o la unidad instalada. Calcula cantidades, rendimiento, desperdicio y transporte antes de elegir.',
    [
      ['Calcula el área', 'Divide lo que necesitas entre el rendimiento que indica cada empaque.'],
      ['Compra algo más', 'Los cortes y daños consumen material; pide a tu maestro de obra el margen adecuado.'],
      ['Cotiza el transporte', 'En productos pesados, el envío puede cambiar cuál tienda sale mejor.'],
    ],
    [
      ['¿Cuántas cajas de piso necesito?', 'Divide los metros cuadrados del espacio entre los que trae la caja y redondea hacia arriba. Añade un margen para cortes, que suele estar alrededor del 10 %.'],
      ['¿Por qué debo revisar el lote de un revestimiento?', 'Porque el tono puede cambiar entre lotes. Pide todas las cajas del mismo y guarda algunas piezas para reparaciones.'],
      ['¿Puedo devolver el material que me sobró?', 'Depende de la tienda. Pregunta antes de comprar y conserva la factura y los empaques cerrados.'],
    ],
  ),
  ferreteria: guia(
    'ferretería',
    'En ferretería, un milímetro cambia todo. Lleva la medida exacta y compara el material, la cantidad por empaque y la resistencia.',
    [
      ['Mide la pieza anterior', 'Anota diámetro, largo y tipo de rosca, o llévala como muestra.'],
      ['Compara por unidad', 'Tornillos y fijaciones vienen en bolsas de cantidades distintas.'],
      ['Elige según el lugar', 'En exteriores o zonas húmedas, busca acabados resistentes a la corrosión.'],
    ],
    [
      ['¿Qué chazo uso según la pared?', 'Drywall, ladrillo hueco y concreto necesitan anclajes diferentes. Revisa el tipo de pared y el peso que soporta cada uno.'],
      ['¿Qué mido para cambiar una cerradura?', 'El grosor de la puerta, la distancia del borde al centro de la cerradura y el lado de apertura.'],
      ['¿Qué elementos de protección necesito?', 'Depende del trabajo. Lo habitual es proteger ojos, manos, oídos y vías respiratorias. Revisa la certificación de cada elemento.'],
    ],
  ),
  herramientas: guia(
    'herramientas y máquinas',
    'La mejor herramienta es la que corresponde a la frecuencia de uso. Compara potencia, tipo de batería, accesorios incluidos y servicio técnico.',
    [
      ['Piensa en el uso', 'Para arreglos ocasionales no necesitas lo mismo que para trabajar a diario.'],
      ['Revisa si trae batería', 'Muchas herramientas inalámbricas se venden sin batería ni cargador.'],
      ['Pregunta por repuestos', 'Discos, brocas y carbones se gastan; confirma que se consigan.'],
    ],
    [
      ['¿Qué significa «solo herramienta» o «bare tool»?', 'Que viene sin batería ni cargador. Conviene si ya tienes baterías compatibles de la misma marca y línea.'],
      ['¿Es mejor una herramienta con cable o inalámbrica?', 'Con cable no dependes de la carga. La inalámbrica da más libertad, pero la batería cuesta y se desgasta.'],
      ['¿Qué diferencia hay entre taladro percutor y rotomartillo?', 'El percutor sirve para madera, metal y perforaciones ocasionales en ladrillo. El rotomartillo golpea con más energía y es mejor para concreto.'],
    ],
  ),
  pinturas: guia(
    'pinturas',
    'Un galón barato que pide tres manos puede salir más caro. Compara el rendimiento, el número de manos y el uso recomendado.',
    [
      ['Mira el rendimiento', 'El envase indica cuántos metros cuadrados cubre por mano.'],
      ['Elige según el lugar', 'Interiores, fachadas, baños, metal y madera piden productos distintos.'],
      ['Prepara la superficie', 'Limpia, resana y corrige la humedad antes de pintar.'],
    ],
    [
      ['¿Cuánta pintura necesito para una habitación?', 'Mide ancho por alto de cada pared, suma, resta puertas y ventanas, y multiplica por las manos. Divide el resultado entre el rendimiento del envase.'],
      ['¿Qué diferencia hay entre pintura tipo 1, 2 y 3?', 'En vinilos, el tipo 1 es el más lavable y resistente. El tipo 2 es intermedio y el tipo 3 se usa sobre todo en techos o primeras manos.'],
      ['¿Puedo pintar sobre una pared con humedad?', 'No conviene: la pintura se vuelve a soplar. Encuentra y corrige la causa, deja secar y luego pinta.'],
    ],
  ),
  gasfiteria: guia(
    'plomería y gas',
    'En tuberías, válvulas y bombas, lo primero es la compatibilidad. Confirma diámetro, material, presión y si el producto es para agua o para gas.',
    [
      ['Verifica el diámetro', 'Las medidas de tubería suelen darse en pulgadas y no siempre coinciden con la medida externa.'],
      ['No mezcles usos', 'Una pieza para agua no reemplaza a una certificada para gas.'],
      ['Compara la presión', 'En bombas, revisa caudal y altura máxima, no solo los caballos de fuerza.'],
    ],
    [
      ['¿Qué motobomba necesito?', 'Depende de la altura, el caudal y la distancia de la tubería. Con esos datos, compara la curva o la tabla de la ficha técnica.'],
      ['¿Quién debe instalar una conexión de gas?', 'Un técnico certificado. No la hagas por tu cuenta y, si hueles a gas, cierra la válvula, ventila y llama a tu empresa de servicio.'],
      ['¿Cada cuánto se cambia el filtro de un purificador de agua?', 'Lo define el fabricante por litros o por meses. Antes de comprar, revisa el precio del repuesto.'],
    ],
  ),
  electricidad: guia(
    'electricidad',
    'En materiales eléctricos no se compara solo por precio. La capacidad, el calibre y la certificación deben corresponder a la instalación.',
    [
      ['Revisa la capacidad', 'Compara amperios, voltios y vatios con lo que vas a conectar.'],
      ['Busca la certificación', 'Los productos para instalaciones eléctricas en Colombia deben cumplir el RETIE.'],
      ['Corta la energía', 'Antes de cambiar una pieza, baja el breaker y comprueba que no haya corriente.'],
    ],
    [
      ['¿Qué es el RETIE?', 'Es el Reglamento Técnico de Instalaciones Eléctricas de Colombia. Fija requisitos de seguridad para instalaciones y productos. Busca el certificado en la ficha o el empaque.'],
      ['¿Una multitoma protege los aparatos de un pico de voltaje?', 'Solo si incluye supresor de picos. Muchas multitomas únicamente añaden tomas. Revisa la ficha.'],
      ['¿Cuántos aparatos puedo conectar a una extensión?', 'Los que no superen entre todos su capacidad máxima. No conectes varias extensiones en cadena ni equipos de mucho consumo si no están permitidos.'],
    ],
  ),
  jardin: guia(
    'jardín y terraza',
    'Lo que va al aire libre enfrenta sol y lluvia. Compara materiales, medidas y mantenimiento antes que el diseño.',
    [
      ['Confirma que sea para exterior', 'Revisa la resistencia a rayos UV, óxido y humedad.'],
      ['Mide con todo en uso', 'Deja espacio para mover sillas, abrir tapas y circular.'],
      ['Piensa en el mantenimiento', 'Forros, químicos, filtros o combustible también cuestan.'],
    ],
    [
      ['¿Qué material dura más en muebles de exterior?', 'El aluminio no se oxida como el acero y pesa poco. La madera necesita protección periódica y el ratán sintético debe resistir los rayos UV.'],
      ['¿Es mejor un asador a gas o a carbón?', 'El de gas enciende rápido y controla mejor la temperatura. El de carbón da sabor ahumado y pide más tiempo y limpieza. Si es apartamento, revisa el reglamento.'],
      ['¿Qué tener en cuenta antes de comprar una piscina?', 'El terreno nivelado, la capacidad en litros, el filtro y los químicos. Si hay niños, supervisión permanente y una barrera de acceso.'],
    ],
  ),
  deportes: guia(
    'deportes y aire libre',
    'El equipo adecuado depende de tu nivel, tu talla y cada cuánto lo vas a usar. Compara esas tres cosas antes de pagar por prestaciones que no necesitas.',
    [
      ['Empieza por tu nivel', 'Un equipo de competencia no siempre es más cómodo para aprender.'],
      ['Revisa talla y peso', 'Mira la guía del fabricante y el peso máximo que soporta el artículo.'],
      ['No ahorres en protección', 'Cascos, guantes y protectores deben ajustar bien y estar certificados para ese deporte.'],
    ],
    [
      ['¿Qué necesito para armar un gimnasio en casa?', 'Empieza por lo que vas a usar cada semana: una colchoneta, bandas o mancuernas. Mide el espacio antes de comprar máquinas.'],
      ['¿Cómo elijo la talla de la ropa deportiva?', 'Mide pecho, cintura y cadera y compáralas con la tabla de la marca. Las tallas cambian entre fabricantes.'],
      ['¿Qué reviso en una carpa o morral para acampar?', 'La capacidad real, el peso, la resistencia al agua y la ventilación. En carpas, el número de personas suele calcularse sin equipaje.'],
    ],
  ),
  ciclismo: guia(
    'bicicletas y ciclismo',
    'Una bicicleta barata de la talla equivocada sale cara. Define primero el uso y la talla, y luego compara marco, frenos y transmisión.',
    [
      ['Elige por terreno', 'Urbana, de ruta y de montaña cambian la postura, las llantas y los cambios.'],
      ['Confirma la talla', 'Compara tu estatura con la tabla del fabricante; el rin no es la talla del marco.'],
      ['Reserva para los accesorios', 'Casco, luces, candado y el ajuste inicial también suman.'],
    ],
    [
      ['¿Qué talla de bicicleta me sirve?', 'La define tu estatura y el largo de tus piernas. Usa la tabla de cada marca, porque una M no mide lo mismo en todas.'],
      ['¿Frenos de disco o de herradura?', 'Los de disco frenan mejor con lluvia y barro. Los de herradura son más livianos y fáciles de mantener.'],
      ['¿La bicicleta llega armada?', 'Muchas llegan armadas en parte. Pregunta a la tienda y haz ajustar frenos, cambios y dirección antes de usarla.'],
    ],
  ),
  moda: guia(
    'moda',
    'Comprar ropa en línea sale bien cuando la talla acierta. Mira la tabla de medidas de la marca, el material y la política de cambios antes de fijarte en el descuento.',
    [
      ['Mídete', 'Compara tus medidas con la tabla de la marca, no con la talla que usas en otra.'],
      ['Lee la composición', 'El algodón, el poliéster y las mezclas se sienten y se lavan distinto.'],
      ['Revisa los cambios', 'Confirma el plazo, si pagas el envío y qué prendas no tienen cambio.'],
    ],
    [
      ['¿Cómo sé mi talla al comprar ropa por internet?', 'Mide pecho, cintura y cadera con un metro y busca esas medidas en la tabla de la marca. Si estás entre dos tallas, lee cómo describe el corte.'],
      ['¿Puedo cambiar una prenda si no me queda?', 'Depende de la política de la tienda. Conserva etiquetas y factura, y no la uses. La ropa interior y los vestidos de baño suelen tener restricciones.'],
      ['¿Por qué la misma prenda tiene precios distintos en una tienda?', 'Puede cambiar por talla, color o vendedor. Elige tu talla en la tienda y confirma el precio antes de pagar.'],
    ],
  ),
  calzado: guia(
    'calzado',
    'En calzado, un buen precio no compensa una mala talla. Mide tu pie en centímetros y compáralo con la tabla de cada marca.',
    [
      ['Mide los dos pies', 'Hazlo al final del día y usa la medida del más largo.'],
      ['Elige según el uso', 'Correr, trabajar o caminar todo el día piden suelas y soporte distintos.'],
      ['Revisa el material', 'El cuero, la lona y el sintético cambian la ventilación y el cuidado.'],
    ],
    [
      ['¿Cómo convierto una talla US o EUR a la de Colombia?', 'Usa los centímetros. Mide tu pie y búscalo en la tabla de la marca, porque la equivalencia cambia entre fabricantes.'],
      ['¿Qué tenis sirven para correr?', 'Los diseñados para running, con la amortiguación y el ajuste que te resulten cómodos. Los de moda no están pensados para ese impacto.'],
      ['¿Puedo devolver unos zapatos usados?', 'Por gusto o talla, normalmente no. Pruébatelos en un piso limpio y conserva la caja. Si tienen un defecto, aplica la garantía.'],
    ],
  ),
  accesorios: guia(
    'accesorios de moda',
    'Bolsos, relojes, gafas y joyas se comparan por material, medidas y garantía. La foto rara vez muestra el tamaño real.',
    [
      ['Busca las medidas', 'Compáralas con algo que ya tengas: un bolso, un reloj o unas gafas.'],
      ['Verifica el material', 'Cuero y sintético, o plata y baño de plata, no valen ni duran igual.'],
      ['Guarda la factura', 'La necesitas para la garantía y para demostrar el origen.'],
    ],
    [
      ['¿Qué significa «925» en una joya?', 'Que la plata tiene 92,5 % de pureza. Un artículo bañado solo lleva una capa sobre otro metal.'],
      ['¿Qué significa la resistencia al agua de un reloj?', 'Los metros o ATM son una prueba de presión, no la profundidad a la que puedes bajar. 30 metros suele cubrir solo salpicaduras.'],
      ['¿Cómo sé si unas gafas de sol protegen?', 'Busca protección UV400 o 100 % UV. El color oscuro por sí solo no protege.'],
    ],
  ),
  viajes: guia(
    'maletas y viajes',
    'Antes de comparar maletas, revisa las medidas que acepta tu aerolínea. Luego mira peso, ruedas, cierres y garantía.',
    [
      ['Mide con ruedas y manijas', 'La aerolínea cuenta la medida total, no solo el cuerpo de la maleta.'],
      ['Fíjate en el peso vacío', 'Una maleta liviana te deja más kilos para el equipaje.'],
      ['Revisa ruedas y cierres', 'Son lo que más se daña; pregunta si la garantía los cubre.'],
    ],
    [
      ['¿Qué medidas debe tener una maleta de cabina?', 'Cada aerolínea define las suyas y dependen de la tarifa. Consúltalas en su página antes de comprar.'],
      ['¿Es mejor una maleta rígida o de tela?', 'La rígida protege mejor lo frágil. La de tela suele traer bolsillos externos y ceder un poco más.'],
      ['¿Qué es un candado TSA?', 'Es un candado que las autoridades de Estados Unidos pueden abrir con llave propia para inspeccionar sin romperlo.'],
    ],
  ),
  bebe: guia(
    'el mundo del bebé',
    'Con un bebé, la seguridad va antes que el precio. Confirma edad, peso y talla recomendados, y después compara tiendas.',
    [
      ['Revisa edad y peso', 'La etapa indicada por el fabricante manda en pañales, coches, sillas y teteros.'],
      ['Compara por unidad', 'En pañales y pañitos, divide el precio entre la cantidad del paquete.'],
      ['No compres de más', 'Los bebés cambian rápido de talla; evita acumular una sola etapa.'],
    ],
    [
      ['¿Cómo elijo la talla de pañal?', 'Por el peso del bebé, no por la edad. Si deja marcas o se escapa, prueba la talla siguiente. El rango cambia entre marcas.'],
      ['¿Qué debo revisar en una silla de carro?', 'Que sirva para el peso y la talla del niño, que tenga certificación de seguridad y que se pueda instalar en tu vehículo.'],
      ['¿Es seguro comprar una silla de carro usada?', 'Solo si conoces su historia. No la uses si estuvo en un choque, está vencida o le faltan piezas o manual.'],
    ],
  ),
  ninos: guia(
    'juguetes y niños',
    'Un buen regalo depende de la edad y los intereses del niño. Revisa la edad recomendada, el tamaño, las piezas y si necesita pilas.',
    [
      ['Respeta la edad recomendada', 'Las piezas pequeñas son un riesgo de asfixia para menores de tres años.'],
      ['Mira qué incluye', 'La foto puede mostrar accesorios o pilas que se venden aparte.'],
      ['Comprueba el tamaño', 'Busca las medidas en la ficha; en las fotos muchos juguetes parecen más grandes.'],
    ],
    [
      ['¿Cómo elijo un juguete según la edad?', 'Parte de la edad que indica el fabricante, que tiene en cuenta la seguridad. Después piensa en lo que el niño disfruta hoy.'],
      ['¿Qué reviso para saber si un juguete es seguro?', 'La edad, las advertencias, los datos del fabricante o importador y que no tenga bordes ni piezas sueltas. Si usa pilas de botón, el compartimento debe cerrar con tornillo.'],
      ['¿Puedo cambiar un regalo?', 'Pregunta el plazo y pide un comprobante de cambio. Conserva la caja cerrada, porque muchas tiendas la exigen.'],
    ],
  ),
  mascotas: guia(
    'mascotas',
    'El alimento y los accesorios dependen de la especie, el peso y la edad. Con esos datos claros, compara el precio por kilo o por unidad.',
    [
      ['Calcula el costo por día', 'Usa la porción que indica el empaque: un alimento más caro puede rendir más.'],
      ['Mide a tu mascota', 'Collares, camas y guacales se eligen por medidas, no por raza.'],
      ['Consulta al veterinario', 'Hazlo antes de cambiar la dieta o comprar un antiparasitario o medicamento.'],
    ],
    [
      ['¿Cómo comparo dos concentrados?', 'Mira el precio por kilo, la porción diaria y que sea para la etapa de tu mascota. Multiplica porción por precio y tendrás el costo por día.'],
      ['¿Cómo cambio la comida de mi mascota?', 'Poco a poco, mezclando la nueva con la anterior durante varios días. Si hay vómito o diarrea, consulta al veterinario.'],
      ['¿Qué tamaño de guacal necesito?', 'Uno donde pueda pararse, girar y acostarse. Para viajar en avión, confirma además las reglas de la aerolínea.'],
    ],
  ),
  automotriz: guia(
    'carros y motos',
    'En repuestos y accesorios, lo barato que no sirve no ahorra. Ten a mano marca, modelo, año y versión del vehículo antes de comparar.',
    [
      ['Verifica la compatibilidad', 'Compara la referencia con el manual o la pieza original.'],
      ['Respeta la especificación', 'Aceites, llantas y baterías tienen códigos que define el fabricante.'],
      ['Suma la instalación', 'Pregunta si está incluida y si afecta la garantía.'],
    ],
    [
      ['¿Cómo leo la medida de una llanta?', 'En 185/65 R15, 185 es el ancho en milímetros, 65 la relación entre alto y ancho, y 15 el diámetro del rin en pulgadas.'],
      ['¿Cómo sé cuándo se fabricó una llanta?', 'Busca el código DOT en el costado. Los cuatro últimos números son la semana y el año: 2325 es la semana 23 de 2025.'],
      ['¿Qué aceite le sirve a mi carro o moto?', 'El que indique el manual en viscosidad y norma, por ejemplo 5W-30 y API. No cambies de especificación solo por precio.'],
    ],
  ),
  libros: guia(
    'libros',
    'Un mismo título puede tener varias ediciones. Usa el ISBN para comparar exactamente el mismo libro entre tiendas.',
    [
      ['Busca por ISBN', 'Es el número de 13 dígitos que identifica cada edición.'],
      ['Revisa el idioma y el formato', 'Tapa dura, blanda o de bolsillo cambian el precio y el tamaño.'],
      ['Confirma la edición', 'En textos escolares y universitarios, pregunta cuál piden.'],
    ],
    [
      ['¿Qué es el ISBN y para qué me sirve?', 'Es el código que identifica cada edición de un libro. Buscarlo evita comparar una versión de bolsillo con una de tapa dura.'],
      ['¿Cómo reconozco un libro pirata?', 'Suele tener impresión borrosa, papel de mala calidad o portada distinta. Compra en librerías y tiendas reconocidas.'],
      ['¿Me sirve una edición anterior de un texto de estudio?', 'A veces. Pregunta al colegio o profesor si cambian los ejercicios o la numeración de las páginas.'],
    ],
  ),
  papeleria: guia(
    'papelería y celebraciones',
    'Cuadernos, útiles y artículos de fiesta se venden por unidad, paquete o caja. Compara la cantidad exacta y arma la lista antes de comprar.',
    [
      ['Compara por unidad', 'Divide el precio entre las piezas del paquete.'],
      ['Revisa la especificación', 'En cuadernos y papel, mira hojas, tamaño, gramaje y tipo de rayado.'],
      ['Compra con tiempo', 'Para una fiesta o el regreso a clases, deja margen para el envío y los cambios.'],
    ],
    [
      ['¿Qué significa el gramaje del papel?', 'Es el peso por metro cuadrado. El papel de oficina suele ser de 75 g/m²; uno mayor es más grueso.'],
      ['¿Cómo ahorro en la lista de útiles?', 'Revisa primero qué sirve del año anterior. Después compara el precio por unidad y evita paquetes con más de lo que pide el colegio.'],
      ['¿Cómo calculo los desechables para una fiesta?', 'Parte del número de invitados y suma algunas unidades de reserva. Revisa cuántas trae cada paquete para no comprar de más.'],
    ],
  ),
  pasatiempos: guia(
    'música y pasatiempos',
    'Para empezar un pasatiempo no hace falta el equipo más caro. Compara calidad, accesorios incluidos y facilidad para conseguir repuestos.',
    [
      ['Empieza por tu nivel', 'Un buen equipo para principiantes es mejor que uno avanzado difícil de usar.'],
      ['Mira qué incluye', 'Cuerdas, estuche, agujas o pinceles pueden venderse aparte.'],
      ['Revisa medidas y materiales', 'Son lo que diferencia dos productos que parecen iguales.'],
    ],
    [
      ['¿Qué instrumento conviene para empezar?', 'El que te guste tocar y se ajuste a tu talla y tu espacio. Para niños hay tamaños pequeños en guitarra y violín.'],
      ['¿Vale la pena un kit para principiantes?', 'Sí, si trae lo que vas a usar. Compara su precio con el de las piezas por separado y revisa su calidad.'],
      ['¿Qué miro en una máquina de coser para empezar?', 'Las puntadas básicas, que sea fácil de enhebrar, el servicio técnico y que sus agujas y bobinas se consigan.'],
    ],
  ),
  servicios: guia(
    'servicios y productos digitales',
    'Tarjetas de regalo, licencias, garantías y suscripciones no se tocan, así que las condiciones son el producto. Léelas antes de comparar precios.',
    [
      ['Confirma país y plataforma', 'Un código puede funcionar solo en una región o tipo de cuenta.'],
      ['Revisa el vencimiento', 'Mira hasta cuándo puedes activarlo y usarlo.'],
      ['Lee las exclusiones', 'En garantías y servicios, revisa qué no cubren y cómo se reclama.'],
    ],
    [
      ['¿Se puede devolver una tarjeta de regalo o un código digital?', 'Con frecuencia no, sobre todo si ya se mostró o activó el código. Confirma la condición antes de pagar.'],
      ['¿Vale la pena la garantía extendida?', 'Compara su costo con el de una reparación y revisa desde cuándo cubre. No la confundas con la garantía legal, que no se paga aparte.'],
      ['¿Cómo evito una estafa con tarjetas de regalo?', 'Compra en tiendas reconocidas y no compartas el código. Ninguna entidad seria pide pagos de multas o deudas con tarjetas de regalo.'],
    ],
  ),
} satisfies Record<string, Guia>;

export type ClaveGuia = keyof typeof GUIAS;

// Gana la ruta más larga: «tecnologia/audio» antes que «tecnologia».
const RUTAS: Record<string, ClaveGuia> = {
  'alimentos-y-bebidas': 'alimentos',
  'alimentos-y-bebidas/lacteos-y-frescos': 'lacteos',
  'alimentos-y-bebidas/carnes': 'carnes',
  'alimentos-y-bebidas/frutas-y-verduras': 'frutas',
  'alimentos-y-bebidas/despensa': 'despensa',
  'alimentos-y-bebidas/desayunos': 'desayunos',
  'alimentos-y-bebidas/panaderia-y-pasteleria': 'desayunos',
  'alimentos-y-bebidas/bebidas-y-licores': 'bebidas',
  lacteos: 'lacteos',
  carnes: 'carnes',
  frutas: 'frutas',
  despensa: 'despensa',
  cafe: 'desayunos',
  aseo: 'aseo',
  'aseo-y-limpieza': 'aseo',
  cuidado: 'belleza',
  'belleza-higiene-y-salud': 'belleza',
  'belleza-higiene-y-salud/perfumes': 'perfumes',
  'belleza-higiene-y-salud/salud': 'salud',
  tecnologia: 'tecnologia',
  'tecnologia/computadores': 'computadores',
  'tecnologia/computadoras': 'computadores',
  'tecnologia/laptops': 'computadores',
  'tecnologia/portatil-laptop-15-pulgadas': 'computadores',
  'tecnologia/televisores-y-video': 'televisores',
  'tecnologia/televisores': 'televisores',
  'tecnologia/televisor-55-pulgadas-4k': 'televisores',
  'tecnologia/televisor-43-pulgadas-smart': 'televisores',
  'tecnologia/audio': 'audio',
  'tecnologia/audifonos': 'audio',
  'tecnologia/audifonos-inalambricos-bluetooth': 'audio',
  'tecnologia/celulares/audifonos': 'audio',
  'tecnologia/zona-gamer': 'gamer',
  'tecnologia/freidora-de-aire-air-fryer': 'cocinaElectrica',
  'tecnologia/freidoras-de-aire': 'cocinaElectrica',
  'tecnologia/licuadoras': 'cocinaElectrica',
  'tecnologia/licuadora-con-vaso-de-vidrio': 'cocinaElectrica',
  electrohogar: 'electrohogar',
  'electrohogar/climatizacion': 'climatizacion',
  'electrohogar/aspirado-y-limpieza': 'aspirado',
  'electrohogar/electrodomesticos-cocina': 'cocinaElectrica',
  'electrohogar/linea-blanca': 'lineaBlanca',
  'muebles-y-organizacion': 'hogar',
  organizacion: 'hogar',
  dormitorio: 'dormitorio',
  decohogar: 'deco',
  'cocina-y-bano': 'cocinaBano',
  construccion: 'construccion',
  ferreteria: 'ferreteria',
  'cerraduras-y-herrajes': 'ferreteria',
  'herramientas-y-maquinas': 'herramientas',
  pinturas: 'pinturas',
  gasfiteria: 'gasfiteria',
  electricidad: 'electricidad',
  'jardin-y-terraza': 'jardin',
  'deportes-y-aire-libre': 'deportes',
  'deportes-y-aire-libre/ciclismo': 'ciclismo',
  moda: 'moda',
  'moda-y-accesorios': 'moda',
  'moda-y-accesorios/mujer/accesorios-para-mujer': 'accesorios',
  'calzado-y-tenis': 'calzado',
  calzado: 'calzado',
  'accesorios-moda': 'accesorios',
  'maleteria-y-viajes': 'viajes',
  'mundo-bebe': 'bebe',
  'ninos-y-jugueteria': 'ninos',
  mascotas: 'mascotas',
  automotriz: 'automotriz',
  'libros-papeleria-y-celebraciones': 'papeleria',
  'libros-papeleria-y-celebraciones/libros': 'libros',
  'musica-y-pasatiempos': 'pasatiempos',
  'servicios-e-intangibles': 'servicios',
};

/** Guía de una categoría; `ruta` va sin `/categoria/`. null si el departamento no tiene. */
export function claveGuia(ruta: string): ClaveGuia | null {
  if (esPaginaDeCelulares(ruta)) return 'celulares';
  const partes = ruta.split('/');
  for (let n = partes.length; n > 0; n--) {
    const base = partes.slice(0, n).join('/');
    if (Object.hasOwn(RUTAS, base)) return RUTAS[base];
  }
  return null;
}

/** «Éxito, Jumbo y Easy» */
export function enumerar(nombres: string[]): string {
  return new Intl.ListFormat('es', { type: 'conjunction' }).format(nombres);
}

/** Texto de una categoría. `tiendas`: las que tienen ofertas en la página. */
export function contenidoCategoria(ruta: string, nombre: string, tiendas: string[]): ContenidoSeo | null {
  const clave = claveGuia(ruta);
  if (!clave) return null;
  const { tema, intro, consejos, faqs } = GUIAS[clave];
  return {
    titulo: `${nombre}: cómo comparar antes de comprar`,
    tema,
    parrafos: tiendas.length > 0 ? [intro, `En esta página hay ofertas de ${nombre} en ${enumerar(tiendas)}.`] : [intro],
    consejos,
    faqs: [...faqs, PREGUNTA_PRECIOS],
  };
}
