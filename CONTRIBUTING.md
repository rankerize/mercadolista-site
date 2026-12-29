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

## Proponer un cambio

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

5. Sube tu rama y abre una propuesta (*pull request*) hacia `main`. Las pruebas corren solas y César la revisa.

**Nadie sube directo a `main`:** lo que entra ahí se publica en mercadolista.com en cerca de un minuto.

Las propuestas pequeñas se revisan y publican más rápido. Mejor tres de un tema cada una que una grande con todo.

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
- **Los procesos del VPS y las funciones de Supabase no se actualizan al publicar.** Si tu cambio los toca, dilo en la propuesta.
- Antes de pelear con un error raro, búscalo en la [bitácora de errores](docs/BITACORA_DE_ERRORES.md). Si resuelves uno nuevo, anótalo.

## Quién hace qué

| | Programador | César |
|---|---|---|
| Crear ramas y proponer cambios | Sí | Sí |
| Aprobar y publicar | No | Sí |
| Hostinger, VPS, Supabase y claves | No | Sí |
