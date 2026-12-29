# Plan: pasar el catálogo propio a Supabase

Fecha: 27 de diciembre de 2026. **Estado al 29 de diciembre: etapas 1 a 4 hechas. El catálogo se copia cada noche y la web lo usa. La etapa 5 no ha empezado.**

## Qué se gana

Las páginas de categoría saldrían de una base completa y no de la búsqueda por texto de cada
tienda. En local, Tecnología muestra más de 5.000 productos; en la web, 29. La primera etapa
cubre Éxito, Carulla, Jumbo y Olímpica, solo con precios de Bogotá. Las otras tiendas se siguen
consultando en vivo y se suman a la página.

## Lo que se midió

| Tema | Dato | Conclusión |
|---|---|---|
| Espacio | Base recién cargada: 221 MB. VPS: 42 GB libres | Alcanza. Con el uso diario puede crecer: la base local, tras varias recargas, llegó a 588 MB |
| Memoria del VPS | 4,4 GB disponibles de 7,9 | Alcanza. Copiar una tienda usó hasta 123 MB en Node |
| Procesador del VPS | 2 núcleos, compartidos con los sistemas de otros clientes (`la66`, `sagafiltros`) | Hay que poner límites al proceso |
| Copia de las 4 tiendas | 3.809 peticiones; 10 a 16 minutos por tienda | Cerca de 55 minutos, una tras otra |
| Una visita | Promedio 0,11 s; la peor (Moda) 0,35 s | Bien |
| 5 visitas a la vez a la sección más grande | 6,7 s cada una | **No sirve así**: Supabase corta las consultas públicas a los 3 s |

Los tiempos son de un contenedor local limitado a 1 núcleo y 1 GB. En el VPS hay que repetirlos.

## Tres ajustes antes de encenderlo

1. **Memoria en la web.** Guardar 10 minutos la primera página de cada categoría y, si llegan
   varias visitas iguales, hacer una sola consulta. Si no basta, dejar calculadas las secciones
   grandes después de cada carga.
2. **Tablas fuera de la API pública.** En este Supabase, toda tabla nueva de `public` nace con
   permisos de lectura y escritura para visitantes, y `sincronizaciones` no tiene protección por
   filas. Las tablas irían en un esquema `catalogo`, que la API no expone; en `public` queda solo
   la función `catalogo_plp`, de lectura.
3. **Datos viejos.** Si la última copia completa tiene más de 3 días, la web deja el catálogo y
   vuelve a lo guardado o a la consulta en vivo.

## Etapas

Cada una termina en una revisión; la siguiente empieza solo con el visto bueno de César.

La etapa 4 se hizo tras una sola noche completa, y no tres, porque apagar el catálogo es rápido. Conviene
revisar las copias del 30 y el 31 de diciembre.

| Etapa | Qué se hace | Se avanza si | Cómo se deshace |
|---|---|---|---|
| 1. Preparar | Los tres ajustes, en una rama y en local | Pruebas pasan; 10 visitas a la vez responden en menos de 1 s | Se descarta la rama |
| 2. Cargar | Copia de seguridad de Supabase; crear el esquema y cargar los datos | Mismos conteos que en local; un visitante no puede leer ni escribir las tablas; tiempos medidos en el VPS | Borrar el esquema `catalogo` y la función |
| 3. Programar | Copia diaria a la 1:30 a. m. de Colombia, antes de las búsquedas de las 4 | Tres noches seguidas completas | Apagar el temporizador |
| 4. Encender | Publicar la rama y agregar `CATALOGO=activado` en Hostinger | 30 categorías revisadas, con igual o más productos correctos | Quitar `CATALOGO` y reiniciar la aplicación |
| 5. Ampliar | Sumar D1, Easy, Alkosto, Ktronix y Falabella | Igual que las etapas 2 y 3 | Volver a consultarlas en vivo |

El proceso diario correría en un contenedor sin claves, con 1 núcleo y 512 MB, como el de las
búsquedas. Una copia incompleta no retira productos. Si una tienda bloquea, se detiene esa tienda.

La etapa 5 depende de la rama `feat/catalogo-tiendas`, que lleva otra sesión y aún no tiene commit.

## Riesgos

- **Bloqueo de las tiendas.** Las copias saldrían de la misma dirección que las búsquedas de las
  4 a. m.: si una tienda la bloquea, se afectan las dos. Por eso va a ritmo suave y solo una vez al día.
- **Precios de hasta un día.** La página ya muestra la fecha de los precios de supermercado.
- **Productos mal ubicados.** En una muestra revisada a ojo, unos 5 de cada 100. Además, 8 % no
  tiene categoría y no saldría en estas páginas.
- **Precios raros de origen.** Olímpica publica algunos absurdos y vende verduras por kilo y por
  unidad con el mismo enlace. Hay que filtrarlos en la etapa 1.
- **Copias de seguridad.** El catálogo sumaría unos 50 MB a cada copia de Supabase. Como se puede
  volver a generar, conviene excluirlo.

## Decisiones de César

1. **Términos de las tiendas.** Se leyeron el 27 de diciembre: Olímpica prohíbe usar programas para copiar
   o consultar su sitio, y Éxito y Carulla no lo aclaran. César informó que ya habló con las tiendas y
   pidió continuar. Conviene guardar esos permisos por escrito.
2. **Frecuencia.** Recomendado: una vez al día. Cada hora multiplicaría el riesgo de bloqueo.
3. **Inicio.** Recomendado: empezar por la etapa 1, que no toca el servidor.
