# Cómo trabajar en Mercado Lista

Guía para programadores. Sirve igual si trabajas con un asistente de IA; en ese caso, haz que lea también [`AGENTS.md`](AGENTS.md).

## Empezar

Necesitas Git y Node 22.23.4 o más nuevo.

```bash
git clone https://github.com/rankerize/mercadolista-site.git
```

```bash
npm ci
```

```bash
npm run dev
```

El sitio abre en `http://localhost:3001`. **No necesitas ninguna clave:** los precios se consultan en vivo a las tiendas. Si vas a tocar una función que sí las usa, copia `.env.example` como `.env` y pide los valores a César por un canal privado.

## Hacer un cambio

1. Trae lo último y crea una rama:

   ```bash
   git switch main && git pull
   ```

   ```bash
   git switch -c feat/nombre-corto
   ```

2. Lee el documento de la función que vas a tocar. El índice está en [`docs/README.md`](docs/README.md).
3. Haz el cambio, con su prueba en `tests/` y su documento al día.
4. Comprueba que todo pasa:

   ```bash
   npm test
   ```

   ```bash
   npm run build
   ```

   La compilación modifica `dist/` y los sitemaps de `public/`. No los subas; descártalos así, si no cambiaste nada más en `public/`:

   ```bash
   git restore dist public && git clean -fd dist
   ```

5. Publica, de una de estas dos formas.

## Publicar

**Lo que entra a `main` se publica en mercadolista.com en cerca de un minuto.** Quien tiene permiso de escritura puede hacerlo sin esperar aprobación.

**Directo**, para cambios que ya probaste. Trae primero lo que hayan subido los demás:

```bash
git pull --rebase origin main
```

Si entró algo nuevo, repite las pruebas y la compilación. Después sube:

```bash
git push origin HEAD:main
```

Nunca uses `--force` en `main`: borraría el trabajo de otra persona.

**Con una propuesta** (*pull request*), si el cambio es grande o quieres otra opinión. Sube tu rama, abre la propuesta hacia `main` y únela cuando las pruebas pasen.

Al terminar:

1. Abre en el sitio las páginas que cambiaste.
2. Mira que las pruebas hayan pasado en la pestaña **Actions** de GitHub. Corren solas, pero **no detienen la publicación**: si fallan, el cambio ya está en línea.
3. Si algo se dañó, deshazlo con un cambio nuevo y vuelve a subir:

   ```bash
   git revert CÓDIGO_DEL_CAMBIO
   ```

## Dónde está cada cosa

| Quieres cambiar | Mira en |
|---|---|
| Inicio | `src/pages/index.astro`, `src/components/Home*.astro` |
| Menú y buscador superior | `src/components/Nav.astro` |
| Categorías, colecciones y resultados | `src/components/PlpView.astro` |
| Textos y preguntas de las categorías | `src/lib/guiasDepartamentos.ts` |
| Colecciones, como «iPhone 13» | `src/data/keyword-collections.json` |
| Nombre o búsqueda de una categoría | `scripts/build-taxco-tree.mjs` (no el JSON generado) |
| Conexión con una tienda | `src/lib/providers/` |
| Página de producto | `src/pages/producto/[slug].astro`, `src/lib/producto.ts` |

## Cuidados

- **El inicio de sesión de tu copia local usa la base real.** Las listas que crees o borres con tu cuenta quedan en producción. Usa una cuenta tuya y no toques listas de otras personas.
- **No consultes las tiendas en masa.** Pueden bloquear el servidor y dejar al sitio sin precios.
- **Nunca subas claves**, ni en el código, ni en la documentación, ni en una captura. Si se te escapa una, avisa enseguida: hay que cambiarla.
- **Los secretos se leen con `process.env`**, nunca con `import.meta.env`, porque quedarían escritos en los archivos compilados.
- **Los procesos del VPS y las funciones de Supabase no se actualizan al publicar.** Si tu cambio los toca, avísale a César: se instalan aparte.
- Antes de pelear con un error raro, búscalo en la [bitácora de errores](docs/BITACORA_DE_ERRORES.md). Si resuelves uno nuevo, anótalo.

## Quién hace qué

| | Equipo con permiso de escritura | César |
|---|---|---|
| Cambiar el código y publicar | Sí | Sí |
| Invitar personas al repositorio | No | Sí |
| Hostinger, VPS, Supabase y claves | Según el acceso que dé César | Sí |
