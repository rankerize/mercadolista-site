---
name: pull-antes-de-push
description: Trae y revisa los cambios remotos antes de cualquier git push. Úsalo siempre que vayas a subir, publicar o desplegar cambios ("haz push", "sube esto", "publícalo", "despliega"), aunque el cambio sea de una sola línea o solo de documentación.
---

# Pull antes de push

Varios agentes trabajan en este repositorio a la vez, así que el remoto puede haber avanzado. Además, un push a `main` despliega producción en Hostinger.

## Pasos

1. **Mira el estado.** `git status --short --branch`. Los archivos sin commit que no sean tuyos son de otra sesión: no los incluyas, descartes ni guardes en stash.
2. **Trae el remoto.** `git fetch origin`
3. **Revisa qué entra y qué sale**, donde `<rama>` es la rama de destino:
   - `git log --oneline HEAD..origin/<rama>`
   - `git diff --stat HEAD...origin/<rama>`
   - `git log --oneline origin/<rama>..HEAD`
4. **Si entran cambios, intégralos:** `git pull --rebase origin <rama>`. Si los archivos sin commit de otra sesión lo impiden, haz la unión y las pruebas en un `git worktree` aparte.
5. **Si hay conflicto,** conserva el trabajo de ambos lados. Si no está claro cuál vale, ejecuta `git rebase --abort` y pregunta.
6. **Comprueba el resultado.**
   - En las bitácoras, que no se repitan los números `OK-` y `ERR-`; si chocan, renumera tu entrada.
   - Si hay cambios de código, propios o entrantes, ejecuta `npm test` y `npm run build`.
7. **Pide confirmación** (regla de `AGENTS.md`): di qué commits tuyos se van a subir y qué entró del remoto. Si la persona ya pidió el push y no entró nada que cambie lo que aprobó, no vuelvas a preguntar.
8. **Sube:** `git push origin <rama>`. Si lo rechaza porque el remoto volvió a avanzar, repite desde el paso 2. No uses `--force`.

## Informe final

Di qué entró del remoto (o que no entró nada), qué subiste y, si fue a `main`, si comprobaste el sitio y el despliegue.
