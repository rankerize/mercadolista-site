# Catálogo propio de Mercado Lista

Estado: fases 0 y 1 (Jumbo) probadas, y fase 2 empezada con Olímpica, en una base local (contenedor `catalogo-fase0`, Postgres 17).
Ningún cambio en bases de datos remotas.

## Problema

Hoy cada búsqueda consulta las tiendas en vivo y se queda con la primera página
(hasta 50 resultados por tienda). En búsquedas amplias eso deja por fuera la mayoría de
los productos disponibles; ver la tabla de la fase 1. En búsquedas concretas no: para
«leche entera» en Jumbo, la web ya muestra los 27 disponibles en Bogotá, y los demás de
los 63 que informa la tienda no están disponibles o no son leche entera.

## Objetivo

Tener en una base de datos los productos de cada tienda, con sus precios, actualizados
por un proceso programado. La búsqueda lee de esa base en lugar de pedir a las tiendas
en cada consulta.

## Dónde vive

La base de Mercado Lista es el Supabase autoalojado (VPS de `vps-fala`, según la memoria
del proyecto). **No** es ninguno de los proyectos de la cuenta en la nube
(`Saga Filtros`, `autorodamientosla66`, `Orlans`): son de otros clientes.

El esquema debe ir como migración nueva detrás de `20261201000000_productos_seguidos.sql`
en la rama `feat/supabase-auth`, que es donde trabaja la otra sesión de la migración.

## Esquema propuesto

```sql
create extension if not exists pg_trgm;

create table if not exists tiendas (
  id text primary key,                       -- exito, jumbo, alkosto…
  nombre text not null,
  motor text not null check (motor in ('vtex', 'algolia', 'falabella')),
  sitio text not null,
  activa boolean not null default true
);

create table if not exists productos (
  id uuid primary key default gen_random_uuid(),
  ean text unique,                           -- une la misma referencia entre tiendas
  nombre text not null,
  marca text,
  categoria_id text,                         -- CatId del árbol TaxCo
  cantidad numeric,
  formato text check (formato in ('gramos', 'mililitros', 'unidades')),
  creado_en timestamptz not null default now()
);
create index if not exists productos_nombre_trgm on productos using gin (nombre gin_trgm_ops);

create table if not exists ofertas (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid references productos(id) on delete set null,
  tienda_id text not null references tiendas(id),
  sku text not null,
  vendedor text,
  nombre_tienda text not null,
  url text not null,
  imagen text,
  activa boolean not null default true,
  visto_en timestamptz not null default now(),
  unique (tienda_id, sku)
);
create index if not exists ofertas_producto on ofertas (producto_id);

create table if not exists precios (
  oferta_id uuid not null references ofertas(id) on delete cascade,
  ciudad text not null,                      -- bogota en la primera fase
  precio numeric not null,
  precio_lista numeric,
  medido_en timestamptz not null default now(),
  primary key (oferta_id, ciudad)
);

create table if not exists sincronizaciones (
  id bigserial primary key,
  tienda_id text references tiendas(id),
  inicio timestamptz not null default now(),
  fin timestamptz,
  estado text not null default 'en_curso',
  filas integer not null default 0,
  error text
);

-- Lectura pública; escritura solo con la clave de servicio del proceso de sincronización.
alter table tiendas enable row level security;
alter table productos enable row level security;
alter table ofertas enable row level security;
alter table precios enable row level security;
create policy "lectura publica tiendas" on tiendas for select using (true);
create policy "lectura publica productos" on productos for select using (true);
create policy "lectura publica ofertas" on ofertas for select using (true);
create policy "lectura publica precios" on precios for select using (true);
```

El historial de precios (`precios_historial`) queda para la fase de alertas.

## Cómo se llena

Un proceso aparte, fuera de la web (`scripts/catalogo/`), que:

1. **Enumera el catálogo de cada tienda.**
   - VTEX (Éxito, Carulla, Jumbo, Olímpica, D1, Easy): pagina `products/search` con
     `_from`/`_to`. VTEX no pasa de `_from=2500`, así que la tienda se divide por rangos
     de precio hasta que cada uno quepa. El encabezado `resources` da
     el total, así que sabemos si la copia está completa.
   - Algolia (Alkosto, Ktronix): API de navegación del índice, paginada.
   - Falabella: pendiente. Hoy solo hay búsqueda en HTML; hay que investigar su API.
2. **Normaliza y une.** Si el producto tiene un EAN válido, se une por EAN. Las tiendas
   también ponen códigos internos en ese campo, por eso se exige el dígito de control. Sin
   EAN válido, cada oferta queda como producto aparte; unir por nombre y tamaño está
   pendiente para la fase 2.
3. **Actualiza precios.** Una pasada completa por noche y una de precios cada hora sobre
   las ofertas activas. Las que llevan 3 días sin aparecer se marcan
   `activa = false`: cada pasada se salta unas pocas al azar.
4. **Limita la carga.** Pausa entre peticiones y un máximo de peticiones por tienda y por
   hora. Ya vimos que las tiendas bloquean por IP (ver AGENTS.md).

## Cómo lo lee la web

- Búsqueda principal: texto completo en español sin tildes, sobre `productos` + `ofertas`
  + `precios`:
  `to_tsvector('spanish', unaccent(nombre)) @@ plainto_tsquery('spanish', unaccent($1))`.
- Si no hay resultados, respaldo para errores de tipeo:
  `word_similarity($1, nombre) >= 0.4`. Es más amplio: trae falsos positivos, por eso solo
  se usa como segunda opción.
- El filtro actual (todas las palabras, sustantivo principal en categorías) se conserva
  como lógica de ranking, no como límite de cuántos productos se traen.
- La consulta en vivo queda como respaldo si el catálogo no tiene un producto.

### Resultados de la fase 0 (base local, Postgres 17)

- El esquema se aplicó sin errores. Pasan las pruebas de duplicados de `(tienda, sku)` y de
  EAN, la validación de `motor`, el borrado en cascada de precios y `set null` en productos.
- `similarity()` con `%` no sirve para consultas de varias palabras: con «leche entra»
  solo encontró 1 de 2 productos de leche.
- `word_similarity` con `<%` y umbral por defecto no devolvió nada; con 0.4 sí.
- Texto completo en español con `unaccent` encontró «leche entera» (2 productos, sin
  «deslactosada», correcto) y no mostró falsos positivos.
- Pendiente: un índice de texto completo necesita una función `unaccent` inmutable para
  poder crearse. No se creó en la fase 0.

### Resultados de la fase 1 (Jumbo, Bogotá, 2026-12-22)

```bash
node scripts/catalogo/sync-vtex.mjs <tienda> <carpeta>  # copia la tienda a archivos
node scripts/catalogo/cargar-local.mjs <carpeta>        # los carga en la base local
```

- Jumbo informa 46.795 productos y se copiaron 46.745. Los 50 que faltan son una sola
  página que respondió error 500; pedida después, trae justo esos 50. El script ahora
  reintenta esas páginas al final (probado con una tienda simulada, no con otra pasada real).
- 987 peticiones en 9 minutos, 2 a la vez y con pausa. Ningún bloqueo.
- 55.501 referencias (SKU), de las que 31.012 están disponibles en Bogotá. La carga tarda
  unos 2 segundos y la base ocupa 79 MB.
- Productos de Jumbo disponibles en Bogotá, catálogo frente a la web publicada:

| Búsqueda | Catálogo | Web hoy |
|---|---|---|
| leche | 232 | 39 |
| arroz | 114 | 33 |
| shampoo | 247 | 39 |
| galletas | 338 | 32 |
| vino tinto | 130 | 30 |
| detergente | 115 | 33 |
| leche entera | 28 | 27 |

- El catálogo cuenta todo título que contenga las palabras («arroz» incluye galletas de
  arroz), así que hace falta ordenar por relevancia al leerlo.
- Pendiente: cantidad, formato y categoría quedan vacíos.

### Resultados de la fase 2: Olímpica (Bogotá, 2026-12-23)

- 46.851 de 46.961 productos (99,77 %), 57.732 referencias, 38.323 disponibles en Bogotá.
  986 peticiones en 11 minutos y medio, sin bloqueos.
- Los 110 que faltan no son un error de red: al cambiar de página, VTEX repite unos
  productos y se salta otros, con cualquier orden. Por eso una pasada cuenta como completa
  desde 99,5 % y una oferta solo se retira tras 3 días sin aparecer.
- 13.182 productos están en Jumbo y en Olímpica, unidos por código de barras; 8.573 tienen
  todas sus ofertas disponibles en ambas. En una muestra de 18, los 18 son el mismo
  producto. Solo 2 difieren más de 5 veces en precio.
- Referencias disponibles en Bogotá, catálogo frente a la web publicada:

| Búsqueda | Olímpica: catálogo | Olímpica: web |
|---|---|---|
| leche | 242 | 31 |
| shampoo | 238 | 27 |
| galletas | 198 | 34 |
| vino tinto | 124 | 14 |
| arroz | 97 | 29 |
| detergente | 37 | 11 |
| leche entera | 30 | 25 |

- Por resolver antes de que la web lea del catálogo: Olímpica vende 5 verduras por kilo y
  por unidad con el mismo enlace (un limón a $110, el kilo a $6.400), y publica algún
  precio absurdo (una lata de maíz a $100.000).

## Fases

| Fase | Qué se hace | Criterio para avanzar |
|---|---|---|
| 0 | Esquema en una base local de prueba | Migración aplicada y pruebas SQL pasan |
| 1 | Sincronización de Jumbo | Conteo de ofertas igual al `resources` de la tienda |
| 2 | VTEX completo + Algolia | Auditoría de 30 hojas con más ofertas que hoy |
| 3 | La web lee del catálogo | Mismas pruebas de ranking; sin regresiones |
| 4 | Historial de precios y alertas | Idea 3 de la lista anterior |

## Riesgos

- **Volumen y tiempo.** Una pasada completa puede tomar horas por tienda. Es una estimación
  que hay que medir en la fase 1.
- **Términos de uso.** Guardar catálogos completos es más que consultar precios. Conviene
  revisar los términos de cada tienda antes de la fase 2.
- **Precios por ciudad.** VTEX cambia precio y stock según la región. La primera fase solo
  guarda Bogotá.
- **Una sola escritura a la vez.** La migración vive en la rama de la otra sesión; hay que
  coordinar para no pisar sus cambios.

## Pendiente de decidir

- ¿Confirmas que la base del catálogo es el Supabase autoalojado?
- ¿Empezamos por la fase 0 en una base local antes de tocar el servidor?
