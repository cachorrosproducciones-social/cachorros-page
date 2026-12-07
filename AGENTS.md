# Instrucciones para agentes de IA · Cachorros Producciones

**Antes de hacer nada, leé [`ESTADO-ACTUAL.md`](ESTADO-ACTUAL.md)** (estado de hoy, arranque, arquitectura, pendientes y reglas). El historial está en [`ENTREGA-Y-CONTINUIDAD.md`](ENTREGA-Y-CONTINUIDAD.md) y todo lo de base de datos y salida a producción en [`docs/PASE-A-PRODUCCION.md`](docs/PASE-A-PRODUCCION.md). Verificá el estado real de los archivos y de las pruebas antes de confiar en lo escrito.

**Reglas que no se rompen:**

1. **No toques producción ni servicios remotos** (Supabase remoto, hosting, correo, dominio, cuentas) sin autorización expresa del propietario. El CLI de Supabase opera sobre **local** salvo `--remote`.
2. **No hagas `git init`, commits ni subidas** si el propietario no lo pidió. No ejecutes `stack:reset-db` (borra la base local con datos del propietario) sin avisar.
3. **Migraciones:** `supabase/migrations/` es la fuente de verdad. Una migración aplicada en un ambiente compartido **no se edita**; se agrega otra. Nunca cambies el esquema a mano.
4. **Ningún secreto** en archivos, logs ni mensajes. `.env*` no se versionan ni se imprimen.
5. Seguí `DESIGN.md` y `SDD.md`. No inventes APIs: confirmá la versión instalada y la documentación oficial (Next 16 y React 19 difieren de lo que quizás conozcas; ver el bloque de abajo).

**Mantené la documentación viva.** Si tu trabajo deja el proyecto distinto a lo que dicen los documentos, actualizalos **en el mismo trabajo**: un registro nuevo en `ENTREGA-Y-CONTINUIDAD.md`, la foto en `ESTADO-ACTUAL.md` y, según el caso, `docs/PASE-A-PRODUCCION.md` (migraciones, variables, bloqueos), `.env.example`, `DESIGN.md` o `SDD.md`. La tabla de «qué actualizar y cuándo» está en `ESTADO-ACTUAL.md`. Si algo escrito ya no es cierto, corregilo o borralo. Al terminar, corré `npm run docs:check` (verifica enlaces, rutas, migraciones y variables de entorno contra el código).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
