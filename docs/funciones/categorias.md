# Categorías

**Rutas:** `/categoria`, `/categoria/…` · **API:** `GET /api/categoria` · **Estado:** publicadas, con el catálogo propio encendido

## Qué hace

Permite recorrer 3.266 categorías en varios niveles, con productos, filtros, orden y preguntas frecuentes.

## De dónde salen los productos

En este orden:

1. **Catálogo propio**, si está encendido (`CATALOGO=activado`). Cubre Éxito, Carulla, Jumbo, Olímpica, PriceSmart y D1 en Bogotá. El VPS lo copia cada noche y **la web lo usa desde el 29 de diciembre de 2026**. Las demás tiendas se buscan en vivo y se suman. Si una categoría tiene menos de 12 ofertas copiadas, sigue como sin catálogo. Ver [Catálogo propio](../CATALOGO_PROPIO.md) y [su plan](../PLAN_CATALOGO_SUPABASE.md).
2. [Lo guardado de madrugada](busquedas-guardadas.md).
3. Consulta en vivo.

## Reglas de coincidencia

Una categoría acepta la mitad de las palabras, pero el nombre debe incluir el sustantivo principal: en «zapatos para tenis», «zapatos». Los sinónimos están en `src/lib/categorySynonyms.ts`.

### Grupos de términos

Algunas categorías juntan varias cosas («Diluyentes, solventes y limpiadores») o usan un nombre que las tiendas no usan («Rodados para niños»). Buscadas tal cual, quedan vacías. Para esas, `categorySynonyms.ts` tiene un `grupo` con dos partes:

1. **Los términos que se buscan:** thinner, varsol, disolvente… Cada uno es una consulta más a todas las tiendas, así que van seis como máximo.
2. **Cómo debe llamarse el producto:** deja fuera lo que las tiendas devuelven de más. «Adoquín» es también un corte de carne, y «correa smartwatch» trae relojes.

Al agregar un grupo, sumar su caso a `tests/gruposCategoria.test.ts`. El proceso de las 4 a. m. usa las mismas reglas, pero lleva su propia copia: hay que recompilarlo e instalarlo en el VPS ([Búsquedas guardadas](busquedas-guardadas.md)). Mientras no se haga, la página muestra solo lo guardado que cumpla la regla nueva, que puede ser un producto.

## Título, texto y preguntas frecuentes

- Cada página tiene un solo H1, el del encabezado móvil de `PlpView.astro`. En escritorio se oculta a la vista y el título visible es un párrafo de la barra lateral. Lleva solo el nombre («Consolas Nintendo»): «Precios de» y «en Colombia» van en el título y la meta para Google.
- La cinta de subcategorías muestra la foto de un producto de cada una: `src/lib/fotosCategorias.ts` usa las 157 del inicio y, si no hay, las de `src/data/fotos-categorias.json`. Ese archivo se regenera con `node scripts/catalogo/fotos-categorias.mjs <contenedor>`, que solo lee la base. Sin foto, o si la tienda la borra, se ve el emoji. Las que quedaron mal se corrigen en `BUSCAR` y `SIN_FOTO` del mismo programa.
- Cada departamento tiene su guía y sus preguntas en `src/lib/guiasDepartamentos.ts`; los más variados, como tecnología o electrohogar, tienen una por subcategoría. Son 47 en total. `RUTAS` dice qué guía usa cada categoría y gana la ruta más larga.
- La guía de celulares solo sale en las rutas de `src/lib/paginasCelulares.ts`.
- El texto no lleva precios, porcentajes de ahorro ni modelos, porque caducan, y debe valer para todas las subcategorías donde sale.
- `src/components/CategorySeoFaq.astro` lo muestra, con los datos `FAQPage`. Las colecciones usan el mismo componente con [su propio texto](busquedas-guardadas.md).

## Categorías antiguas de mercado

`despensa`, `lacteos`, `frutas`, `carnes`, `cafe`, `aseo` y `cuidado` eran de la primera estructura y repetían productos de la nueva. Sus 161 rutas llevan con un 301 a la página que las reemplaza: la colección del producto (`/categoria/frutas/papa` → `/collection/papa`) o, si no hay, su categoría nueva.

- La lista es `src/data/categorias-antiguas.json`. La leen `src/lib/categoriasAntiguas.ts`, los enlaces del buscador (`src/lib/slugs.ts`) y el generador del sitemap, que las deja fuera.
- Una ruta que no esté en la lista va a donde vaya su sección.
- El destino nunca es una colección por tamaño, porque puede desaparecer con los precios del día.
- `src/lib/taxonomy.ts` y `src/lib/catalog.ts` siguen en uso: los necesitan las alertas y el buscador.

## Categorías que cambiaron de nombre o de sitio

- **Gasfitería es Plomería.** `/categoria/gasfiteria/…` lleva con un 301 a `/categoria/plomeria/…` y conserva el resto de la ruta (`RENOMBRADOS` en `src/lib/categoriasAntiguas.ts`). El nombre sale de `taxonomia/Bitacora de Collections - TaxCo.csv`; los `mapeo-*.csv` usan la ruta nueva. El identificador no cambió, así que el catálogo guardado sigue igual.
- **La freidora de aire está en Electrohogar.** Sus páginas dentro de Tecnología llevan a `electrohogar/electrodomesticos-cocina/freidoras/freidoras-de-aire`. Las alertas conservan la clave `tecnologia/freidoras-de-aire` para no perder a quienes ya están suscritos.

## Páginas 2, 3, 4…

Con el [catálogo](../CATALOGO_PROPIO.md) encendido, cada página de una categoría tiene su dirección: `/categoria/moda?pagina=3`.

- El paginador sale en el HTML con enlaces normales, para que Google llegue a los productos que no están en la primera. En el navegador el cambio es sin recargar, y «atrás» y «adelante» funcionan.
- Con filtros, otro orden u otra ciudad la página no tiene dirección propia: el paginador usa botones y no crea direcciones nuevas para Google.
- Cada página lleva su número en el título y la descripción, y su canónica es ella misma. La guía, las preguntas y la insignia «Menor precio» solo salen en la primera.
- De la 51 en adelante (`MAX_INDEXABLE`) abren para las personas, pero llevan `noindex` y sus enlaces `nofollow`.
- Las páginas siguientes no lanzan la búsqueda en vivo desde el servidor: usan lo que esté en memoria y el navegador completa. Así un robot no consulta a las tiendas en cada página.
- Una página que ya no existe, o cualquiera mientras el catálogo no responda, lleva a la primera con un 302.

Sin catálogo no cambia nada: todos los productos van en el HTML y el navegador los reparte en páginas.

## Archivos

| Parte | Archivo |
|---|---|
| Páginas | `src/pages/categoria/index.astro`, `src/pages/categoria/[categoria].astro`, `src/pages/categoria/[...slug].astro` |
| Vista de productos | `src/components/PlpView.astro` |
| Árbol de categorías | `src/data/taxco-tree.json`, `src/lib/collectionTaxonomy.ts` |
| Taxonomía anterior | `src/lib/taxonomy.ts`, `src/lib/catalog.ts` |
| Lectura del catálogo | `src/lib/catalogoPlp.ts` |
| Paginador, título y direcciones de cada página | `src/lib/paginacion.ts` |

## Cómo corregir una categoría

El árbol se genera con `npm run build:taxonomia` a partir de los CSV de `taxonomia/`. **No se edita `taxco-tree.json` a mano**, porque la compilación lo sobrescribe.

- Nombre visible: `NAME_OVERRIDES` en `scripts/build-taxco-tree.mjs`.
- Término que se busca: `QUERY_OVERRIDES`, en el mismo archivo.

**Pruebas:** `tests/comparador.test.ts`, `tests/catalogoPlp.test.ts`, `tests/reparto.test.ts`, `tests/categoriasAntiguas.test.ts` y `tests/plpSeo.test.ts`.
