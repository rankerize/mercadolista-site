# Pruebas

```bash
npm test
```

El 28 de diciembre de 2026, el commit `7420cc2` de `main` pasaba **168 pruebas en 11 archivos**.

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

## Lo que no cubren

Hay que probarlo a mano:

- Inicio de sesión con Google y sincronización de listas entre dos personas.
- Cámara y lector de código de barras.
- Compras internacionales con las tiendas reales.
- Diseño en celular.
- Recetas con presupuesto.
