# Documentación de Mercado Lista

Un documento por función, más la parte técnica y las bitácoras. Revisada el 29 de diciembre de 2026 contra el código de `main`.

## Funciones

| Función | Dónde está | Estado |
|---|---|---|
| [Página de inicio](funciones/home.md) | `/` | ✅ Publicada |
| [Buscador](funciones/buscador.md) | `/`, `/search/` | ✅ Publicado |
| [Página de producto](funciones/pagina-de-producto.md) | `/producto/…` | ✅ Publicada |
| [Compra por unidad](funciones/compra-por-unidad.md) | `/` | ✅ Publicada |
| [Lista de compras](funciones/lista-de-compras.md) | `/` | ✅ Publicada |
| [Cuentas, listas compartidas y modo compra](funciones/listas-compartidas.md) | `/perfil` | ✅ Publicado |
| [Compras internacionales](funciones/compras-internacionales.md) | `/` | ✅ Publicada |
| [Categorías](funciones/categorias.md) | `/categoria` | ✅ Publicadas, con el catálogo propio encendido |
| [Búsquedas guardadas y colecciones](funciones/busquedas-guardadas.md) | `/collection` | ✅ Activas |
| [Páginas de tienda](funciones/tiendas.md) | `/tiendas` | ✅ Publicadas |
| [Alertas de ofertas por correo](funciones/alertas-por-correo.md) | `/alertas` | ✅ Activas |
| [Avísame si baja](funciones/avisame-si-baja.md) | Botón en productos | ✅ Activo |
| [Asistente](funciones/asistente.md) | `/asistente` | 🟡 Sin IA en producción |
| [Recetas con presupuesto](funciones/recetas-con-presupuesto.md) | `/asistente` | 🟡 Precios de noviembre |
| [Foto y código de barras](funciones/camara-y-codigo-de-barras.md) | Botón de cámara | 🔴 La foto no funciona en producción |
| [Black Friday](funciones/black-friday.md) | `/page/black-friday` | 🟡 Campaña terminada |
| [SEO, medición y legal](funciones/seo-medicion-y-legal.md) | Todo el sitio | 🟡 Confirmar código de AdSense |

## SEO

- [Plan y estado del SEO](seo/SEO.md): sitemaps, indexación, reglas y orden de trabajo.
- [Todas las URL](seo/urls-seo.xlsx): título, meta, textos, FAQ y pendientes de cada página.
- [Unión de categorías antiguas](seo/union-categorias.xlsx): destino 301 e historial de las 156 rutas unidas.

## Parte técnica

- [Cómo trabajar en el proyecto](../CONTRIBUTING.md): instalar, publicar cambios y cuidados
- [Agregar una tienda](tecnica/agregar-una-tienda.md)
- [Tiendas y conectores](tecnica/tiendas-y-conectores.md)
- [Rutas de la API](tecnica/api.md)
- [Publicación, servidores y variables](tecnica/despliegue-y-variables.md)
- [Pruebas](tecnica/pruebas.md)
- [Catálogo propio](CATALOGO_PROPIO.md) y [plan para pasarlo a Supabase](PLAN_CATALOGO_SUPABASE.md)
- `BUSQUEDAS.md`: guía completa de las búsquedas guardadas

## Bitácoras

- [Sesiones](BITACORA_SESION.md): qué se hizo cada día y qué quedó pendiente.
- [Errores](BITACORA_DE_ERRORES.md): qué falló, por qué y cómo no repetirlo.
- [Aciertos](BITACORA_DE_ACIERTOS.md): qué funcionó y cuándo volver a usarlo.

## Cómo mantenerla

1. **Función nueva:** copiar la estructura de un documento de `funciones/` y añadirla a la tabla de arriba.
2. **Cambio en una función:** actualizar su documento en el mismo commit.
3. **Algo falló y costó tiempo:** anotarlo en errores al resolverlo.
4. **Algo funcionó y se puede repetir:** anotarlo en aciertos, con el dato que lo demuestra.
5. **Nunca** escribir claves, contraseñas ni datos de clientes. Solo el nombre de la variable.
