# Ejecución local

Todo corre en tu máquina, con datos descartables. Nada toca servicios remotos. Comandos desde la raíz del proyecto.

## Requisitos (verificados el 2026-11-21)

| Herramienta | Versión probada | Nota |
|---|---|---|
| Node.js | 22.23.3 (`engines`: `>=22.12 <23`) | Vitest 5 exige 22.12+. |
| npm | 10.9.9 | Se usa `package-lock.json` (`npm ci`). |
| Docker Desktop | Engine 29.8.2, Compose v5.5.1 | Contenedores Linux. Debe estar en «Engine running». |
| Supabase CLI | 3.2.0 (devDependency, `npx supabase`) | v3 apunta a **local por defecto** y pide confirmación para cambios remotos. |

## Versiones fijadas

Next.js 16.4.6 · React 19.3.1 · TypeScript **6.0.3** · Motion 14.14.0 · Zod 4.6.7 · supabase-js 2.119.2 · @supabase/ssr 0.12.7 · ESLint 10.15.0 · Vitest 5.1.1 · Playwright 1.65.1 · axe-core/playwright 4.14.0. Postgres 17.12 en el stack local.
TypeScript queda en la 6.0 (no la 7.0.2, que es la última) porque `typescript-eslint` 8.73 declara soporte hasta `<6.1`. Revisar al actualizar.

## Primer arranque

```bash
npm ci
npm run stack:up        # Supabase (CLI) + Next.js (Compose) + .env.local/.env.docker + comprobación de salud
```

La primera vez descarga imágenes (varios minutos). `stack:up` es idempotente.

## Puertos efectivos

| Servicio | URL | Nota |
|---|---|---|
| App (Next.js en Docker) | <http://127.0.0.1:3000> | `WEB_PORT` |
| API de Supabase (Kong) | <http://127.0.0.1:59321> | Auth, REST, Storage |
| Postgres | `127.0.0.1:59322` | usuario/clave locales de la CLI |
| Studio | <http://127.0.0.1:59323> | |
| Correo capturado (Mailpit) | <http://127.0.0.1:59324> | Todo el correo de Auth llega acá |
| App con recarga (perfil `dev`) | <http://127.0.0.1:3001> | opcional |

**Por qué 593xx (y no los 543xx ni los 583xx):** en esta máquina Windows el rango TCP 54285–54884 está reservado por el sistema (`netsh int ipv4 show excludedportrange protocol=tcp`) y Postgres no podía enlazar el 54322. Además hay otros stacks de Supabase de otros proyectos (puertos 56xxx y 57xxx). En otra máquina se pueden cambiar en `supabase/config.toml` (y `59321` en `.env.example`).

## Dos URL de Supabase: navegador y contenedor

| Quién | URL | Variable |
|---|---|---|
| Navegador | `http://127.0.0.1:59321` | `NEXT_PUBLIC_SUPABASE_URL` |
| Contenedor de Next | `http://host.docker.internal:59321` | `SUPABASE_URL_INTERNAL` |

`stack:health` comprueba las dos: la primera desde el host y la segunda a través de `/api/health`, que corre **dentro del contenedor**.

> **Cookies de sesión (resuelto en F03):** `@supabase/ssr` deriva por defecto el nombre de la cookie del *host* de la URL; con dos URL distintas cada lado leería una cookie diferente. Por eso `src/lib/supabase/config.ts` fija el nombre de la cookie y lo usan el navegador, el servidor y el proxy. Verificado con un registro real (la sesión creada en 127.0.0.1 la lee el contenedor). **Desde el 2026-12-06 hay dos cookies**: `AUTH_COOKIE_NAME` (sitio, compradores) y `STAFF_COOKIE_NAME` (panel y puerta), para que las dos sesiones no se pisen; ver `ESTADO-ACTUAL.md`, sección 3. Además, la cookie es **por host**: entrar por `127.0.0.1` y por `localhost` abre sesiones distintas.

> **Más trampas del entorno local** (puertos ocupados, el proyecto `site-admin` de Playwright que reinicia el tema, fechas del seed, cuentas de prueba acumuladas): `ESTADO-ACTUAL.md`, sección 2.

## Salud

```bash
npm run stack:health    # Auth, REST, Mailpit, Studio, Postgres, Next y ruta contenedor→Supabase
npm run stack:status
docker ps --format '{{.Names}} {{.Status}}' | grep -E 'cachorros|supabase_.*cachorros-local'
```

## Parada

```bash
npm run stack:down      # detiene Next y Supabase; los datos locales se conservan
```

## Datos de prueba

Desde F03 `supabase/seed.sql` carga un catálogo ficticio (3 fechas publicadas, 2 ediciones finalizadas y 1 borrador). Para recorrer la app con sesión:

```bash
npm run dev:users   # crea el comprador («Mis entradas») y el admin (panel de producción), solo local
```

**Nota (2026-12-18):** en esta máquina la cuenta de administración local ya es la cuenta real y las demo se borraron; `DEV_*` quedó sin cuenta asociada y no conviene correr `dev:users`. Roles del equipo: por SQL, `supabase/prod/02-primer-admin.sql` (no hay pantalla).

**Credenciales:** el script las guarda en `.env.local` (git-ignorado, fuera de la imagen de Docker, solo tu máquina) como `DEV_BUYER_EMAIL` / `DEV_BUYER_PASSWORD` y `DEV_ADMIN_EMAIL` / `DEV_ADMIN_PASSWORD`. Las contraseñas se generan al azar la primera vez y **no se imprimen**; `stack:up` conserva las variables `DEV_*` al regenerar el archivo. Las cuentas se pierden con `stack:reset-db` (se vuelven a crear con `dev:users`, con las mismas credenciales). Nada de esto se promueve a remoto: en producción las cuentas de producción se crean a nombre de Cachorros.

```bash
npm run stack:reset-db -- --yes   # BORRA la base LOCAL y la reconstruye (migraciones + seed). Solo descartable.
```

## Calidad

| Comando | Qué hace | Estado en F02 |
|---|---|---|
| `npm run lint` | ESLint (flat config de Next) | ejecutable |
| `npm run typecheck` | `tsc --noEmit` | ejecutable |
| `npm test` | Vitest, unitarias (`tests/unit`) | 48 pruebas (entorno, fechas, validación de comprobantes, Drive) |
| `npm run test:integration` | Vitest contra Auth, PostgREST, Storage y correo capturado reales (carreras de reserva y de escáneres con sesiones independientes) | 21 pruebas |
| `npm run test:resilience` | Caída del correo local: detiene y levanta su contenedor (correr solo, no junto con otras suites) | 2 pruebas |
| `npm run test:db` | pgTAP con `supabase test db` | 183 pruebas (RLS, alta, reserva, comprobante, conciliación, aforo, tickets, puerta, correo, devoluciones, límites, retención) |
| `npm run test:e2e` | Playwright: Chromium escritorio y móvil, WebKit (iPhone) y Firefox | ~570 pruebas por corrida (incluye el barrido responsive de `responsive.spec.ts`, ~12 min; `-g responsive` o `--grep-invert responsive` para elegir) en 4 motores (rutas con axe, flujos completos, seguridad, accesibilidad, panel, Mercado Pago asistido). Usa lo que esté en `:3000`; con `PLAYWRIGHT_NO_SERVER=1` no levanta nada |
| `npm run db:types` | Regenera `src/lib/database.types.ts` | ejecutable |
| `npm run dev:users` | Cuentas sintéticas locales | ejecutable |
| `npm run dev:orders` | 12 pedidos de ejemplo (pendientes y confirmados) para ver `/admin`; `-- --reset` los recrea, `-- --clean` los borra. Solo local | ejecutable |
| `npm run build` | Build de producción (standalone) | ejecutable |
| `npm run check` | lint + typecheck + test + build | ejecutable |
| `npm run design:screens` | Regenera capturas del prototipo aprobado | ejecutable |
| `npm run ui:screens` | Captura la interfaz real (contenedor en :3000) a `docs/evidencia/ui/` | ejecutable |

La matriz T01–T11 de `CALIDAD-Y-DESPLIEGUE.md` **no está cubierta**: cubierto hasta ahora: T01 y T02 (parciales), T07 (parcial: catálogo, perfiles, aceptaciones y roles), T10 (axe, móvil/escritorio, tres motores, movimiento reducido) y T11 (arranque, reset, migraciones desde cero). La reserva, el comprobante, la conciliación y la puerta siguen siendo maqueta en el navegador (F04–F05).

## Celular por red local (cámara)

La cámara del navegador exige HTTPS fuera de `localhost`. Para probar el escaneo en un celular físico (T06) hará falta un túnel o certificado local de confianza y agregarlo a `additional_redirect_urls`. **No configurado todavía** (F05).

## Correo y límites locales

El correo de Auth sale por Resend (real); con `npm run stack:mail -- mailpit` llega a Mailpit (<http://127.0.0.1:59324>). En `supabase/config.toml` los límites de envío y de intentos están **muy altos solo para pruebas**; en producción se definen en el panel y con SMTP propio (F07).

## Pagos, comprobantes y panel (F04)

- `stack:up` genera además `SUPABASE_SECRET_KEY`, `PAYMENT_HOLDER` y `PAYMENT_ALIAS` en `.env.local` y `.env.docker`. La clave de servicio **solo** vive en el servidor (sube comprobantes al bucket privado y firma URLs de 60 s); nunca es `NEXT_PUBLIC_*`. Los datos de pago locales son de **ejemplo**: los reales los confirma el propietario y se cargan por ambiente.
- Recorrido manual: `npm run dev:users`, ingresar como **comprador@cachorros.test**, reservar en una fecha a la venta, subir un comprobante, e ingresar como **admin** (`DEV_ADMIN_*`) en <http://127.0.0.1:3000/admin> para conciliar. **admin@cachorros.test** gestiona eventos en `/admin/eventos`.
- Las URLs firmadas se emiten con la URL interna y se reescriben a la pública (`127.0.0.1:59321`) para que las abra el navegador (misma dualidad que las cookies).

## Entradas, puerta y correo (F05)

- Recorrido manual completo: `npm run dev:users`; **comprador@cachorros.test** reserva y sube un comprobante; el **admin** (`DEV_ADMIN_*`) concilia en `/admin` (y devuelve en `/admin/pedidos`); el comprador ve sus QR en `/cuenta/entradas`; **puerta@cachorros.test** valida en `/puerta/noche-de-salsa-y-bachata` (copiá el código desde la base o usá la cámara de otro dispositivo).
- **Desde 2026-12-18 el correo es real** (como producción): Auth sale por Resend (`[auth.email.smtp]` de `supabase/config.toml`, con `RESEND_API_KEY` de `.env.local`) y los avisos usan `MAIL_ADAPTER=resend`. Para volver al buzón local (pruebas automáticas): `npm run stack:mail -- mailpit` (Mailpit: <http://127.0.0.1:59324>) y `npm run stack:mail -- resend` para volver. Con `MAIL_ADAPTER=mailpit`/`none`: sin proveedor real (`none`) fallan de forma explícita y quedan como `fallido` en la tabla `email_outbox` (el panel ya no tiene sección «Correos»).
- Cuenta de puerta local: `npm run dev:door` crea **puerta@cachorros.test** (clave aleatoria en `.env.local`, `DEV_DOOR_PASSWORD`) con el rol Puerta global. Ingresa por <http://127.0.0.1:3000/puerta>: inicio, escáner a pantalla completa (`/puerta/escanear`) y lista de entradas (`/puerta/lista`). Para ver la lista hace falta un evento con entradas emitidas.
- Cámara: el navegador exige HTTPS fuera de `localhost`/`127.0.0.1`. Para probar con un celular físico hace falta un túnel o certificado local de confianza (no configurado). `BarcodeDetector` existe en Chrome/Android; en Safari y Firefox queda la entrada manual.
- Programador de correo: `POST /api/jobs/emails` con `Authorization: Bearer $JOBS_SECRET` (el valor local está en `.env.local`). Para probar que un pago se verifica con la pantalla cerrada: `npm run jobs:tick` (cada minuto pregunta con `GET /api/jobs/verificar` si hay algo pendiente y solo entonces llama a `verificar` y `emails`; `-- --once` hace una sola pasada; requiere reconstruir el contenedor web tras cambiar código).

## Panel de administración (F08)

Entrá como admin (`DEV_ADMIN_*` en `.env.local`) por <http://127.0.0.1:3000/admin/ingresar> (la puerta del personal; el ingreso de compradores `/ingresar` no admite cuentas del personal). Menú lateral: **Administración** (Eventos, Pedidos, Puerta, Usuarios) y **Sitio web** (Contacto y redes, Portada, Apariencia, Imágenes). Los cambios del sitio se ven al instante. Las pruebas que cambian ajustes globales corren aparte: `npx playwright test --project=site-admin --no-deps` (en la corrida completa van al final).

## Archivos en Google Drive

`/admin/drive` (solo administración): crear carpetas dentro de «Cachorros Producciones», subir fotos y videos (hasta 5 GB, directo del navegador a Google) y abrirlos en Drive.

1. En `.env.local`, guardá el archivo con `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI=http://localhost:3000/api/admin/drive/callback` (la misma dirección que figura en el cliente OAuth de Google).
2. `npm run stack:up`. Conserva las líneas `DEV_*`, `GOOGLE_*`, `MP_*`/`MERCADOPAGO_*`, `PAYMENT_*`, `MAIL_*` y `RESEND_*` de `.env.local`, genera `GOOGLE_TOKEN_KEY` si falta y deriva `.env.docker` de `.env.local` (el contenedor ve lo mismo que el host). Si solo cambiaste `.env.local`: `npm run stack:sync-env` y reconstruí con `docker compose --env-file .env.docker up -d --build web`.
3. Entrá como admin por <http://localhost:3000/admin/ingresar> (**localhost**, no 127.0.0.1: la sesión es por dirección) y en «Archivos en Drive» tocá **Conectar Drive**.

**«Acceso bloqueado: … no completó el proceso de verificación de Google» (Error 403: access_denied).** No es un fallo del código: la app de Google Cloud está en modo **Prueba** y la cuenta con la que se conecta no figura como usuario de prueba. En [Google Cloud Console](https://console.cloud.google.com/) → el proyecto del cliente OAuth → **Google Auth Platform → Público** (antes «Pantalla de consentimiento de OAuth»): o se agrega la cuenta en **Usuarios de prueba**, o se toca **Publicar app** para pasarla a **En producción**. Como `drive.file` no es un permiso sensible, publicarla no exige la verificación de Google. Ojo: en modo Prueba la autorización vence a los 7 días y hay que volver a conectar; para el uso real, publicarla.

El permiso pedido es `drive` (completo), porque la carpeta de trabajo ya existía y `drive.file` no la ve. El límite lo pone el servidor: con `GOOGLE_DRIVE_ROOT_FOLDER_ID` (ID de esa carpeta) el panel solo lista, crea y sube **dentro** de ella (`folderInside` en `src/lib/drive/google.ts`). Al subir se elige la carpeta destino: la actual, una subcarpeta o una nueva. Si antes se conectó con `drive.file`, hay que «Desconectar» y volver a conectar. El token de renovación se guarda cifrado (`drive_connection`, sin acceso para sesiones); si se cambia `GOOGLE_TOKEN_KEY` hay que volver a conectar. Desde el panel no se borra nada: eso se hace en Drive. Las imágenes públicas del sitio siguen en Supabase Storage.

## Auditoría y mediciones (F06)

| Comando | Qué hace |
|---|---|
| `npm run load:test` | Carga local con volumen de referencia (60 compradores, 8 escáneres): latencias p50/p95, carrera de un mismo QR, CPU y memoria por contenedor → `docs/evidencia/F06-carga.md` |
| `npm run contrast:photos` | Contraste de texto sobre fotos (lo que axe no mide) → `docs/evidencia/F06-contraste-sobre-fotos.md`; falla si algo no cumple AA |
| `npm run weight:pages` | Peso transferido por página → `docs/evidencia/F06-peso-de-paginas.md` |

- **CSP y cabeceras**: `src/proxy.ts` (nonce por pedido) y `next.config.ts`. En desarrollo la CSP permite `unsafe-eval` (lo necesita React); en producción no.
- **Programador**: `POST /api/jobs/emails` y `POST /api/jobs/cleanup` con `Authorization: Bearer $JOBS_SECRET`. Retención de comprobantes: `PROOF_RETENTION_DAYS` (90 por defecto).
- **Límite de frecuencia**: tabla `rate_limits` en Postgres (compartida entre instancias).

## Seguridad

- `.env.local`, `.env.docker` y todo `.env*` están ignorados (excepto `.env.example`). Las claves locales las genera la CLI y no se imprimen.
- Las claves de servicio (`SUPABASE_SECRET_KEY`), SMTP y Mercado Pago no existen en el proyecto; llegarán por ambiente, fuera del repositorio.
- Git no está inicializado: lo decide el propietario.
