# Tiendas y conectores

De dónde salen los precios y cómo agregar o arreglar una tienda.

## Tiendas de Colombia

| Tienda | Sistema | ¿Precio por ciudad? | ¿Código de barras? |
|---|---|---|---|
| Éxito, Carulla, Jumbo, Olímpica, D1, Easy | VTEX | Sí | Sí |
| Megatiendas (Cartagena, Barranquilla y Santa Marta) | VTEX | Sí | Sí |
| Euro Supermercados (Medellín) | VTEX | Sí | Sí |
| Mercacentro (Ibagué y Bogotá), Mercaldas (Manizales y Pereira) | VTEX (catálogo único) | No (`regional: false`) | Sí |
| La Rebaja, Locatel (nacionales) y Droguerías Colsubsidio (7 ciudades) | VTEX | Sí | Sí |
| Pepe Ganga (nacional) | VTEX | Sí | Sí |
| Home Sentry, Panamericana, Tugó, Haceb (nacionales) | VTEX (catálogo único) | No (`regional: false`) | Sí (excepto referencias propias) |
| Alkosto, Ktronix, Alkomprar | Algolia | No | Sí |
| Falabella | Datos incluidos en su página web | No | No |
| Homecenter (Sodimac) | API pública JSON (`/s/search/v1/soco`) | Opcional (`priceGroup`) | No |
| Farmatodo (12 ciudades) | Algolia (`products-colombia`) | Sí, por ciudad | Sí |
| Cruz Verde (12 ciudades) | OCAPI (`api.cruzverde.com.co`) | Stock por zona | No |
| Makro (10 ciudades) | Instaleap GraphQL v3 | Sí, por tienda | Sí |
| Supertiendas Cañaveral (Cali) | Instaleap GraphQL v3 | Solo Cali | Sí |
| Mercamío (Cali y Bogotá) | API REST Waco | Sí, por sede | Sí |
| La Vaquita (Medellín) | Magento 2 GraphQL | Solo Medellín | Sí |
| El Súper (Bucaramanga) | Typesense (`elsuper.com.co`) | Solo Bucaramanga | Sí |
| PriceSmart (6 ciudades con club) | Bloomreach | Sí, por club | No |

La lista está en `src/lib/providers/index.ts`. Las 12 ciudades, en `src/lib/cities.ts`.

## Tiendas por ciudad

Con `cities: ['medellin']` la tienda solo se consulta en esas ciudades: buscador, por unidad, lista (si `kind === 'supermercado'`), categorías y página de producto. Solo las que atienden Bogotá aparecen en `/tiendas` (que se calcula con los precios guardados de Bogotá), y el inicio mantiene sus 6 tiendas VTEX fijas (`EN_HOME` en `src/lib/tiendasHome.ts`).

Para tiendas VTEX de catálogo único sin vendedores por región (`Mercacentro`, `Mercaldas`, `Home Sentry`, `Panamericana`, `Tugó` y `Haceb`), se indica `regional: false` en `STORES` y `vtexHeaders` omite `/api/checkout/pub/regions`. Las tiendas regionalizadas siguen exigiendo `regionId` para no devolver precios de otra ciudad ([ERR-012](../BITACORA_DE_ERRORES.md)).

## PriceSmart

- Se vende solo a socios: por eso la tienda se llama «PriceSmart (socios)».
- Un club por ciudad: Bogotá (Salitre), Medellín (Las Américas), Cali (Cañasgordas), Barranquilla, Bucaramanga y Pereira. En las otras seis ciudades no se consulta.
- Solo salen los productos con existencias en ese club.
- En lo que se vende por peso, el buscador da el precio de la bandeja y el del kilo: el peso se calcula y se añade al nombre.
- «25 Unidades / 500 g» se reescribe como «25x500 g» para que el precio por unidad de medida salga bien.
- Sin código de barras no entra en las páginas de producto ni en el «más barata en» de `/tiendas`.
- **Riesgo asumido al publicar:** sus términos prohíben recopilar información (revisado el 29 de diciembre de 2026) y su `robots.txt` bloquea raspadores y agentes de IA. Falta el permiso escrito de la tienda.
- **Actualización del 29 de diciembre de 2026:** César confirmó que ya hay permiso de todas las tiendas. El documento no está en el repositorio.

## Cómo consulta cada conector

- **VTEX** (`src/lib/providers/vtex.ts`): primero pide la región de la ciudad y luego los productos. Máximo 50 por consulta.
- **Algolia** (`src/lib/providers/algolia.ts`): lee en la portada de la tienda los datos de su buscador, los recuerda 6 horas y consulta.
- **Bloomreach** (`src/lib/providers/pricesmart.ts`): consulta el buscador de PriceSmart con los datos públicos que la tienda envía a cada visitante, guardados en `STORES`. Si la tienda los cambia, hay que actualizarlos.
- **Falabella** (`src/lib/providers/falabella.ts`): extrae los productos del JSON incluido en la página.
- **Homecenter** (`src/lib/providers/homecenter.ts`): API pública JSON con resolución de redirecciones de categoría y Tarjeta CMR.
- **Farmatodo** (`src/lib/providers/farmatodo.ts`): índice Algolia `products-colombia` con `fullPriceByCity` / `offerPriceByCity` para las 12 ciudades.
- **Cruz Verde** (`src/lib/providers/cruzverde.ts`): sesión anónima en `api.cruzverde.com.co` (cacheada 45 min) + inventario por zona y Club Cruz Verde.
- **Makro** (`src/lib/providers/makro.ts`) y **Cañaveral** (`src/lib/providers/canaveral.ts`): Instaleap GraphQL v3 (`searchProducts`).
- **Mercamío** (`src/lib/providers/mercamio.ts`): API REST pública Waco filtrada por `office_id`.
- **La Vaquita** (`src/lib/providers/lavaquita.ts`): Magento 2 `/graphql` en `vaquitaexpress.com.co`.
- **El Súper** (`src/lib/providers/elsuper.ts`): configuración pública de Typesense en `elsuper.com.co` (cacheada 6 h).

Cada consulta espera máximo 12 segundos. Si una tienda falla, las demás se muestran.

## Reglas que ya costaron un error

1. **Éxito y Carulla se consultan en `vtexcommercestable.com.br`**, no en su sitio público: desde el servidor, ese sitio responde 403 ([ERR-006](../BITACORA_DE_ERRORES.md)).
2. **Siempre se envía la ciudad.** Sin ella, los precios son otros ([ERR-012](../BITACORA_DE_ERRORES.md)).
3. **Las consultas masivas van por turnos.** Muchas a la vez provocan errores 500 ([ERR-009](../BITACORA_DE_ERRORES.md)).
4. **Para comparar el mismo producto, solo lo que vende la propia tienda** (`sellerId:1` en VTEX).

## Agregar una tienda

1. Averiguar qué sistema usa y revisar sus términos.
2. Si es VTEX o Algolia, añadirla a `STORES`. Si no, crear su conector con la misma salida (`Offer`, en `src/lib/types.ts`).
3. Añadir el nombre de su tarjeta en `src/lib/payments.ts`, si tiene.
4. Revisar dónde hay listas de tiendas propias: `src/lib/tiendasHome.ts` y `src/lib/portalesHome.ts`.
5. Escribir una prueba con una respuesta real guardada.
6. Darle página en `/tiendas`: su texto en `src/lib/tiendas.ts` y su dirección en `scripts/generate-sitemap.mjs`. Un test avisa si falta.
