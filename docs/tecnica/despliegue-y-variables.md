# Publicación, servidores y variables

## Dónde corre cada cosa

| Pieza | Dónde |
|---|---|
| La web | Hostinger, Node 22, Astro 7, arranque `server.cjs` |
| Tareas diarias | VPS |
| Búsquedas guardadas y catálogo | Supabase, en el VPS |
| Cuentas, listas y alertas | Firebase, proyecto `mercadologo` |
| Correos | Resend |

## Tareas diarias del VPS (hora de Colombia)

| Hora | Tarea | Registro |
|---|---|---|
| 1:30 a. m. | Copia del catálogo de cuatro tiendas | `journalctl -u catalogo` |
| 4:00 a. m. | [Búsquedas guardadas](../funciones/busquedas-guardadas.md) | `journalctl -u busquedas` |
| 9:00 a. m. | [Seguimientos y alertas](../funciones/alertas-por-correo.md) | `journalctl -u alertas` |

Ninguna avisa por su cuenta si falla: hay que mirar el registro.

## Publicar la web

**Un push a `main` publica el sitio.** El 27 de diciembre tardó cerca de un minuto. Antes:

1. `git fetch` y revisar qué hay nuevo en `main`: varias sesiones trabajan a la vez.
2. Unir los cambios en una carpeta aparte (`git worktree`), no en la de trabajo.
3. Correr `npm test` y `npm run build` con todo unido.
4. Los asistentes de IA **piden el visto bueno** de la persona con quien trabajan, diciendo qué se publica. El equipo con permiso de escritura publica directo ([cómo trabajar](../../CONTRIBUTING.md)).
5. Después de publicar, abrir las páginas principales en el sitio y `/sitemap-productos.xml` hasta que responda 200 ([ERR-031](../BITACORA_DE_ERRORES.md)).

`package.json` declara módulos ES, pero Hostinger carga el arranque con `require()`. Por eso el archivo **debe ser `server.cjs`** ([ERR-005](../BITACORA_DE_ERRORES.md)).

Publicar la web **no actualiza los procesos del VPS ni las funciones de Supabase**; se instalan aparte ([ERR-022](../BITACORA_DE_ERRORES.md)).

**Para probar, usar las mismas librerías que producción.** Astro 7 necesita Node 22.23.4 o más nuevo. Cada carpeta de trabajo tiene su propio `node_modules`: tras traer cambios de `package-lock.json`, correr `npm ci` ([ERR-028](../BITACORA_DE_ERRORES.md)).

## Variables de entorno

Se ponen en el panel de Hostinger. En local van en `.env`, que no se sube a Git. **Aquí solo se anotan nombres, nunca valores.**

| Variable | Para qué | Si falta |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Leer las búsquedas guardadas | Se consulta en vivo |
| `CATALOGO` | Con el valor `activado`, enciende el catálogo propio usando la conexión de Supabase | Categorías sin catálogo. Encendida desde el 29 de diciembre |
| `CATALOGO_URL` | Solo para probar el catálogo con la base local | No hace falta en Hostinger |
| `GEMINI_API_KEY` | Foto y asistente | **Falta hoy**: la foto no funciona y el asistente queda limitado |
| `RESEND_API_KEY`, `RESEND_FROM` | Enviar correos | No salen correos |
| `CRON_SECRET` | Autorizar las tareas diarias | Las tareas responden 503 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Guardar suscriptores | Fallan las alertas |
| `PUBLIC_SITE_URL` | Enlaces de los correos | Usa `https://mercadolista.com` |

Los secretos se leen con `process.env`, nunca con `import.meta.env`: este último los deja escritos en los archivos compilados ([ERR-001](../BITACORA_DE_ERRORES.md)).

## Trabajar en local

```bash
npm install
```

```bash
npm run dev
```

Abre en `http://localhost:3001`. Las carpetas `app/` y `static/` son la primera versión, en Python; la web actual no las usa.
