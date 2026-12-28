# Búsqueda por foto y código de barras

**Dónde:** botón de cámara en los buscadores · **API:** `POST /api/identificar-imagen`, `GET /api/buscar-barcode`

**Estado:** código de barras publicado; **la búsqueda por foto no funciona en producción**

## Qué hace

- **Foto:** identifica marca, producto y tamaño de un empaque y propone la búsqueda.
- **Código de barras:** lo lee con la cámara y busca el nombre del producto.

## Cómo funciona

**Foto.** El navegador reduce la imagen y la envía al servidor, que consulta Gemini.

**Código de barras.** Se busca en este orden:

1. Open Food Facts.
2. Gemini, si hay clave.
3. Si nadie lo conoce, se ofrece buscar el número directamente.

## Problema abierto

**En Hostinger falta `GEMINI_API_KEY`** ([ERR-013](../BITACORA_DE_ERRORES.md)). La foto responde error 503. El código de barras sigue funcionando, pero solo con Open Food Facts.

## Archivos

| Parte | Archivo |
|---|---|
| Ventana | `src/components/CameraSearchModal.astro` |
| Cámara y lector | `src/scripts/cameraSearch.ts` |
| Rutas | `src/pages/api/identificar-imagen.ts`, `src/pages/api/buscar-barcode.ts` |

## Límites

- Foto: 25 por minuto por IP, 5 MB. Código: 40 por minuto por IP.
- El lector usa `BarcodeDetector`, que no está en todos los navegadores.
- La foto se envía a Google para identificarla.

**Pruebas:** `tests/comparador.test.ts` (validación; no prueba la cámara).
