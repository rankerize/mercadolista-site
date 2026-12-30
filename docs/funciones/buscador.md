# Buscador de productos

> Si lo buscado es de mercado (alimentos, aseo, cuidado del cabello o del bebé) solo se muestran supermercados: ni tecnología ni hogar. En aseo, cabello y bebé entran también las droguerías; en alimentos, no (`src/lib/mercado.ts`).

**Rutas:** `/` (pestaña «Un producto»), `/search/?query=…` · **API:** `GET /api/buscar`, `GET /api/sugerencias` · **Estado:** publicado

## Qué hace

La persona escribe un producto y ve las ofertas de nueve tiendas de Colombia para su ciudad, con la más barata destacada. Mientras escribe, el buscador del encabezado sugiere colecciones, categorías y páginas.

## Cómo funciona

1. `src/lib/searchCache.ts` (`getResults`) busca primero en [lo guardado de madrugada](busquedas-guardadas.md), si tiene menos de 30 horas.
2. Si no hay, consulta las tiendas en vivo con `src/lib/providers/index.ts`. Se piden hasta 50 productos por tienda.
3. `src/lib/ranking.ts` descarta lo que no corresponde, une repetidos y arma el resultado.
4. La búsqueda se anota, sin IP ni usuario, para guardarla en la próxima pasada.

El botón «Actualizar precios» salta lo guardado y consulta en vivo (`vivo=1`).

### Cuándo un producto corresponde

- Búsquedas de una o dos palabras: el nombre debe tenerlas **todas**.
- De tres o más: al menos **dos tercios**.
- Se descarta la marca que se llama como lo buscado («pan» no trae harina P.A.N.) si otras marcas venden productos que empiezan así (`sinMarcaHomonima`).
- Se descartan accesorios («funda para iPhone» no es un iPhone).
- Hay equivalencias como televisor y TV, en `src/lib/normalize.ts`.
- En televisores manda el tamaño escrito en pulgadas, no el modelo: «32S55» es de 32 (`src/lib/pertinencia.ts`).

### Palabras mal escritas

`src/lib/ortografia.ts` propone una corrección («detergnte» → «detergente», «cocacola» → «coca cola», «serveza» → «cerveza») y `src/lib/busquedaCorregida.ts` decide si se usa:

1. Se buscan a la vez lo escrito y lo corregido.
2. Si lo escrito encuentra al menos 3 ofertas en 2 tiendas, se respeta. La excepción es la misma palabra escrita de otra forma: gana la corregida si trae 5 veces más.
3. Si no, se muestra lo corregido con el aviso «Mostrando resultados de…» y un enlace para buscar tal cual (`literal=1`).

Con lo corregido listo, a lo escrito se le esperan 1,2 segundos más como máximo. Las sugerencias también corrigen, pero no mientras la palabra esté a medio escribir.

El diccionario (`src/data/vocabulario.json`) sale de los títulos de las tiendas, así que conoce las marcas. Las palabras del árbol de categorías se dan por buenas y no se proponen. Se rehace de vez en cuando; no es automático:

```bash
ssh vps-fala 'docker exec -i supabase-db psql -U postgres -XAtc "select distinct nombre from catalogo.vitrina"' > /tmp/titulos.txt
node scripts/busquedas/vocabulario.mjs /tmp/titulos.txt
```

Tiene pocos medicamentos, porque las droguerías no están en el catálogo propio.

### Qué sale primero

Ordenar solo por precio ponía accesorios de primeros: una jarra en «nevera», una funda en «iPhone 15». En búsquedas y colecciones, `src/lib/orden.ts` da un grupo a cada oferta y el precio ordena dentro de cada uno:

| Grupo | Qué es | Ejemplo en «iPhone 15» |
|---|---|---|
| 0 | Lo que se pidió | iPhone 15 128 GB |
| 1 | El producto, pero le falta algo de lo escrito o cuesta demasiado poco | iPhone 14 |
| 2 | Solo lo menciona; la tarjeta dice «Relacionado» | Funda para iPhone 15 |

- Cuenta cómo **empieza** el título, saltando la marca y palabras como «combo» o «mini». Lo que va después de «para», «con» o «en» no dice qué es el producto.
- «iPhone 15», «etapa 3» y «talla 4» exigen ese número pegado a la palabra. El 16e no es el 16.
- «12 kilos» y «12 Kg» son lo mismo; una lavadora de otra capacidad pasa al grupo 1. Si no hay la pedida, el recuadro destaca la más cercana.
- En «lavadora», la lavadora secadora va al grupo 2, salvo que se pida.
- `OTRO_USO` manda atrás lo que se llama igual y es otra cosa (nevera de icopor, champú para alfombras), salvo que la búsqueda lo pida.
- En aparatos de más de $300.000, lo que cuesta menos de la décima parte del precio típico pasa al grupo 1. En mercado no aplica.
- Si lo escrito es una marca («Coca-Cola», «Apple»), el comienzo del título no cuenta.
- Nada se borra. Quien elija «Precio: Menor a Mayor» ve el orden de antes.
- El recuadro destacado y el cupo de 120 ofertas usan primero el grupo 0.

Las páginas de categoría y de tienda no cambian: tienen sus propias reglas. Para agregar un caso, añádalo a `tests/orden.test.ts` y ajuste las listas de `orden.ts`.

### El recuadro lateral de las PLP

El veredicto compara **un mismo producto** entre tiendas (mismo código de barras), así que en la lista puede haber otros más baratos. `src/lib/verdictCard.ts` decide el rótulo en búsquedas, colecciones y categorías:

| Caso | Rótulo | Además |
|---|---|---|
| Nada en la lista cuesta menos | «Menor precio hoy» | |
| Hay algo más barato y el producto está en varias tiendas | «Mejor producto, mejor precio» | Nombra el producto y enlaza el más barato |
| Hay algo más barato y el producto es de una sola tienda | «Oferta destacada» | Igual |

El recuadro se dibuja dos veces (en el servidor y en el navegador, al actualizar); las dos usan esa función.

Las categorías de contenido sexual (sex shop, eróticos) no se sugieren, salvo que lo escrito las pida («vibrador», «sex shop»).

### Enter sin elegir sugerencia

Se abre la primera categoría sugerida (`categoriaPorDefecto` en `src/lib/collectionTaxonomy.ts`): «pan» lleva a Pan empacado. Si lo escrito no corresponde a ninguna categoría (búsquedas detalladas), se buscan precios como siempre. La opción «Buscar …» de la lista sigue disponible. Los atajos escritos a mano deben apuntar a categorías que existan (`tests/atajosCategoria.test.ts`).

## Archivos

| Parte | Archivo |
|---|---|
| Página de resultados | `src/pages/search/index.astro`, `src/components/PlpView.astro` |
| Rutas | `src/pages/api/buscar.ts`, `src/pages/api/sugerencias.ts` |
| Palabras mal escritas | `src/lib/ortografia.ts`, `src/lib/busquedaCorregida.ts`, `src/data/vocabulario.json`, `scripts/busquedas/vocabulario.mjs` |
| Qué sale primero | `src/lib/orden.ts` (servidor), `src/lib/grupo.ts` (también en el navegador) |
| Sugerencias | `src/lib/suggestions.ts`, `src/scripts/navSuggest.ts` |
| Precios con tarjeta de la tienda | `src/lib/payments.ts` |

**Pruebas:** `tests/comparador.test.ts`, `tests/searchCache.test.ts`, `tests/categoriaPorDefecto.test.ts`, `tests/orden.test.ts`, `tests/ortografia.test.ts`, `tests/atajosCategoria.test.ts` y `tests/verdictCard.test.ts`.

## Límites

- 30 búsquedas y 120 sugerencias por minuto por IP.
- Si una tienda falla, se muestran las demás.
- `/search/` no se indexa en Google a propósito; para eso están las [colecciones](busquedas-guardadas.md).
