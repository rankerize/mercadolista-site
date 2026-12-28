# Búsquedas guardadas y long tail

## Qué hace

- Cada madrugada, a las **4:00 a. m. de Colombia**, el VPS consulta las tiendas y guarda el resultado en Supabase.
- La web lee ese guardado en vez de consultar 9 tiendas en cada visita.
- Lo que la gente busca y las categorías que visita entran en la pasada siguiente.
- De cada producto salen sus presentaciones: «leche 1 litro», «leche six pack», «arroz libra», «huevos x30».

**Estado (27 de diciembre de 2026):** el proceso diario está instalado y funcionando en el VPS. La web publicada **todavía no lo usa**: falta unir esta rama a `main` y poner dos variables en Hostinger (ver «Activar en producción»).

## Resultados medidos (27 de diciembre de 2026)

Primera pasada completa desde el VPS: **316 páginas y 526 presentaciones en 4 min 32 s**, 6,7 MB en la base, sin errores de tienda.

Tiempo de respuesta del servidor en un Mac en Colombia, con la web compilada como en producción:

| Página | En vivo | Guardado, 1ª visita | Guardado, 2ª visita |
|---|---|---|---|
| `/search?query=leche+paca+de+6` | 3,2 s | 0,01 s | 0,006 s |
| `/search?query=leche` | 1,5 s | 0,3 a 0,7 s | 0,01 s |
| `/collection/iphone-15` | 2,3 s | 0,3 s | 0,007 s |
| `/categoria/tecnologia` | sin medir | 0,2 s | 0,006 s |

La primera visita incluye traer el guardado de Supabase; después queda 10 minutos en memoria. En Hostinger los tiempos serán otros: falta medirlos allí. Cada página muestra como máximo 120 ofertas.

## Cómo funciona

```text
4:00 a. m. (VPS, systemd)
  actualizar.sh ── lee search_terms ──► contenedor node sin claves ──► 9 tiendas
                ◄── una fila por producto y ciudad ──
                ── guarda en search_pages

Visita a la web (Hostinger)
  ¿hay guardado de menos de 30 h? ── sí ─► responde al instante
                                  └─ no ─► consulta en vivo, como antes
  y anota la búsqueda (log_search), sin IP ni usuario
```

Si Supabase no responde, o no están las variables, la web consulta en vivo. Si las tiendas fallan, muestra lo guardado aunque sea viejo.

## Long tail

Las presentaciones **no se guardan aparte**: se calculan al vuelo sobre las ofertas del producto base. No gastan peticiones ni espacio.

`src/lib/presentation.ts` entiende, por ejemplo:

| Se escribe | Página |
|---|---|
| `leche de 1 litro`, `leche 1L`, `leche 1000 ml` | `/collection/leche-1-litro` |
| `leche paca de 6`, `leche six pack`, `leche x 6` | `/collection/leche-x6` |
| `libra de arroz`, `arroz 500 g` | `/collection/arroz-500-g` |
| `cubeta de huevos`, `30 huevos` | `/collection/huevos-x30` |
| `leche colanta six pack` | se filtra «leche» por marca y paquete |

Una presentación tiene página cuando hay al menos 3 ofertas de 2 tiendas. Las casi iguales (375, 380 y 390 g) se juntan en una.

## Qué se actualiza cada día

En este orden, hasta 600 páginas por pasada:

1. Los productos de `src/lib/searchSeeds.ts`, en Bogotá.
2. Lo que se buscó en las últimas dos semanas, en la ciudad donde se buscó.
3. Las categorías de los niveles 1 y 2. Las demás entran cuando alguien las visita.

Una búsqueda de la gente se vuelve **página pública** (índice y sitemap) cuando se repite al menos **3 veces en 2 días distintos** y hay al menos 4 ofertas de 2 tiendas.

Para añadir un producto fijo, edite `searchSeeds.ts`: `queries` son las consultas a las tiendas y `heads`, la primera palabra que debe tener el nombre para contar como ese producto.

## Base de datos

Migración: `supabase/migrations/20261227000000_busquedas.sql` (**ya aplicada en el VPS; no la ejecuten de nuevo**). Se aplicó con `psql`, así que no está en el historial de la CLI de Supabase.

| Tabla o función | Quién puede |
|---|---|
| `search_pages` | Cualquiera lee (son precios públicos). Solo el VPS escribe |
| `search_terms` | Nadie por la API. Se escribe con `log_search()` |
| `log_search()` | Cualquiera la llama; rechaza correos, teléfonos, enlaces, textos largos y ciudades inventadas; tope de 3000 términos nuevos al día |

Las páginas sin actualizar en 7 días se borran; el registro de búsquedas, a los 90 días.

### Consultas útiles (Studio → SQL Editor)

```sql
-- Lo más buscado en los últimos 14 días
select query, city, sum(hits) as veces, count(distinct day) as dias
from public.search_terms
where day > current_date - 14 and kind = 'busqueda'
group by 1, 2 order by veces desc limit 30;

-- Cuándo se actualizó y cuánto hay
select count(*) as paginas, count(*) filter (where indexable) as publicables,
       max(refreshed_at) as ultima, pg_size_pretty(pg_total_relation_size('public.search_pages')) as tamano
from public.search_pages;
```

## El proceso en el VPS

```bash
systemctl list-timers busquedas.timer          # próxima pasada
journalctl -u busquedas.service -n 30          # qué pasó en la última
systemctl start busquedas.service              # pasada ahora
/opt/busquedas/actualizar.sh --ensayo --solo 12   # prueba sin guardar
systemctl disable --now busquedas.timer        # pausar
```

Para actualizarlo tras cambiar el código:

```bash
npm run build:busquedas
scp scripts/busquedas/build/actualizar.mjs scripts/busquedas/actualizar.sh vps-fala:/opt/busquedas/
```

Usa la imagen `node:22-alpine`, conservada por el contenedor `revisor-precios-imagen` frente a la limpieza diaria de imágenes. **No lo borren.**

## Activar en producción

1. Actualizar el proceso del VPS (ver arriba) y correr una pasada. El anterior guarda las categorías
   sin sus sinónimos y con los términos viejos («semillas arroz»), y la web mostraría menos productos.
2. En Hostinger, añadir a la aplicación Node dos variables de entorno y reiniciarla:
   - `SUPABASE_URL` = `https://srv1760223.hstgr.cloud`
   - `SUPABASE_ANON_KEY` = la clave pública `ANON_KEY` del `.env` de Supabase. **Nunca la `SERVICE_ROLE_KEY`.**
3. Abrir `/collection/leche` y comprobar que dice «Precios guardados el…».

Sin el paso 2 la web funciona como hoy; no se rompe nada.

Para probar en local, las mismas variables pueden ir en `.env.local` como `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_ANON_KEY` (el archivo está fuera de Git).

## Límites conocidos

- Los precios guardados pueden tener hasta un día. La página lo dice y el botón de actualizar consulta en vivo.
- «Compra x Unidad», la lista y el asistente siguen consultando en vivo.
- Otras ciudades distintas de Bogotá se guardan solo para lo que allí se busque.
- Las tiendas pueden cambiar o bloquear las consultas. No hay aviso automático si la pasada falla: revisen `journalctl`.
- Con el catálogo propio encendido (`CATALOGO=activado`, ver `docs/CATALOGO_PROPIO.md`), las páginas de
  categoría salen de él y no de lo guardado. Las búsquedas y colecciones siguen usando lo guardado.
- Una misma fila sirve a la búsqueda libre y a la página de categoría: se guarda lo que acepta
  cualquiera de las dos y `mode` decide al leer cuál regla se aplica.
