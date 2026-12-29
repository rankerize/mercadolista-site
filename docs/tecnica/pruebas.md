# Pruebas

```bash
npm test
```

El 29 de diciembre de 2026, el commit `00dfdd6` de `main` pasaba **252 pruebas** con Astro 7 y Vitest 4.

| Archivo | Qué cubre |
|---|---|
| `tests/comparador.test.ts` | Coincidencias, medidas, listas, asistente, categorías y límites |
| `tests/searchCache.test.ts` | Búsquedas guardadas |
| `tests/presentation.test.ts` | Tamaños y paquetes |
| `tests/catalogoPlp.test.ts`, `tests/reparto.test.ts` | Catálogo y ubicación en categorías |
| `tests/homePrecios.test.ts`, `tests/portalesHome.test.ts`, `tests/vitrinasHome.test.ts` | Home |
| `tests/alertas.test.ts`, `tests/alertasApi.test.ts` | Alertas por correo |
| `tests/seguimiento.test.ts` | Avísame si baja |
| `tests/cookies.test.ts` | Permiso de cookies |
| `tests/producto.test.ts` | Página de producto |
| `tests/sitemapProductos.test.ts` | Sitemap de productos |
| `tests/paginacion.test.ts` | Páginas de cada categoría |
| `tests/plpSeo.test.ts`, `tests/verdictCard.test.ts` | Títulos, textos y recuadro de las categorías |

En GitHub corren solas, junto con la compilación, en cada propuesta y en cada cambio de `main` (`.github/workflows/pruebas.yml`). **No bloquean la publicación**: si fallan tras subir a `main`, el cambio ya está en línea.

## Lo que no cubren

Hay que probarlo a mano:

- Inicio de sesión con Google y sincronización de listas entre dos personas.
- Cámara y lector de código de barras.
- Compras internacionales con las tiendas reales.
- Diseño en celular.
- Recetas con presupuesto.
