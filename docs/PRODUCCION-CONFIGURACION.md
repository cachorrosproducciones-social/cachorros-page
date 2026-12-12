# Producción · configuración de referencia (Supabase, Vercel, Google y demás)

> **Última actualización:** 2026-12-12. Se verificaron despliegue, historial de migraciones, URLs de Auth y variables de Vercel desde Chrome.
> **DOCUMENTO VIVO.** Es la *foto* de cómo está configurado producción. Cada vez que cambies algo en un panel (Supabase, Vercel, Google Cloud, correo, dominio), anotalo acá en el mismo momento.
> - Qué falta hacer: [`PENDIENTES-PRODUCCION.md`](PENDIENTES-PRODUCCION.md).
> - Cómo se hace un pase (migraciones, respaldo, verificación): [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md).
> - Secretos: **nunca** en este archivo. Acá se dice *dónde* vive cada uno y cómo se rota, no su valor.

## 1. Cuentas y recursos

Todo pertenece a la cuenta de Google de Cachorros Producciones (el correo del propietario). Los servicios se abrieron con el usuario de GitHub `cachorrosproducciones-social`.

| Servicio | Cuenta / organización | Recurso | Plan |
|---|---|---|---|
| GitHub | `cachorrosproducciones-social` | Repositorio `cachorros-page`, rama `main` | — |
| Supabase | Organización `cachorrosproducciones-social's Org` (`oodrdbtsvfvkstwwgkgb`) | Proyecto `cachorrosproducciones-social's Project`, ref **`wbubduryxqhydzwmynne`**, región `us-west-2`, Postgres 17 | Free |
| Vercel | Usuario `cachorrosproducciones-social`, equipo `cachorrosproducciones-social's projects` (`team_2qxQWI3gvi8dPJ6lpJp3fqEf`) | Proyecto **`cachorros-page`** (`prj_EmCNFBAqUMRxKLHAanN3LhO4YS5E`) | Hobby |
| Google Cloud | Cuenta de Cachorros | Cliente OAuth «Aplicación web» (Drive) | — |
| Correo | **Sin definir** (pospuesto por el propietario) | — | — |
| Dominio | **Sin dominio propio**: se usa `cachorros-page.vercel.app` | — | — |

**Trampa de esta computadora:** el CLI de Supabase (`npx supabase`) está iniciado en otra cuenta y el de Vercel (`npx vercel`) también. **No usarlos contra producción** sin antes hacer `npx supabase login` / `npx vercel login` con la cuenta de Cachorros, y confirmar con `npx supabase projects list` / `npx vercel whoami` que se ve el recurso correcto. Mientras tanto, trabajar desde los paneles web o los MCP de la cuenta de Cachorros.

## 2. Supabase (`wbubduryxqhydzwmynne`)

### 2.1 Direcciones y claves

| Dato | Valor / dónde está |
|---|---|
| URL de la API | `https://wbubduryxqhydzwmynne.supabase.co` |
| Panel | `https://supabase.com/dashboard/project/wbubduryxqhydzwmynne` |
| Clave pública (*publishable*, `sb_publishable_…`) | Project Settings → API Keys. Es pública por diseño (la protege la RLS). Cargada en Vercel como `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. |
| Clave secreta (*secret*, `sb_secret_…`) | Project Settings → API Keys. Acceso total a la base: **solo servidor**. Cargada en Vercel como `SUPABASE_SECRET_KEY` (*sensitive*). |
| Contraseña de la base | Se definió al crear el proyecto; debe estar en el gestor de contraseñas del propietario. Se necesita para `supabase link` / `db push` / `db dump`. Se puede restablecer en Project Settings → Database. |

Para **rotar la clave secreta**: crear una nueva en API Keys, reemplazar `SUPABASE_SECRET_KEY` en Vercel, volver a desplegar y recién entonces revocar la vieja.

### 2.2 Base de datos y migraciones

- **Fuente de verdad:** `supabase/migrations/` (21 archivos). Tabla con qué hace cada una y su estado en producción: [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md), sección 3.
- **Sin datos de local:** nunca se corrió `supabase/seed.sql` en producción y no se copió nada de la base local. Estado verificado el 2026-12-08: 0 usuarios, 0 archivos en Storage, 0 versiones legales.
- **Estado al 2026-12-12:** 26 migraciones aplicadas. Las 22 a 26 se ejecutaron en una transacción desde SQL Editor con autorización del propietario.
- **Historial** (`supabase_migrations.schema_migrations`): 26 versiones alineadas con los archivos, de `20261121191608` a `20261212120000`. Las cinco últimas registran también el SQL del repositorio.
- **Datos que crean las migraciones** (no son datos de local): la fila única de `site_settings` (migración 7), 2 filas de `hero_slides` que apuntan a fotos de ejemplo de `public/media/` (migración 13, reemplazar desde Panel → Portada).
- **Datos de referencia que faltan:** versiones legales. La primera cuenta administradora fue confirmada y habilitada en Supabase (`supabase/prod/01-referencia.sql`, `02-primer-admin.sql`; instrucciones en [`supabase/prod/README.md`](../supabase/prod/README.md)). Control: `supabase/prod/99-verificar.sql`.

### 2.3 Storage

Los buckets los crean las migraciones; **no se crean a mano**.

| Bucket | Público | Tope por archivo | Tipos | Migración | Estado 2026-12-08 |
|---|---|---|---|---|---|
| `comprobantes` | No (solo el servidor, con URLs firmadas cortas) | 5 MB | JPG, PNG, PDF | #3 | Creado, vacío |
| `site-media` | Sí | 5 MB | JPG, PNG, WebP (portada, fotos de eventos, logos de sponsors) | #7 | Creado, vacío |
| `gallery` | Sí | 50 MB | JPG, PNG, WebP, MP4, WebM | #19 | Creado, vacío |

- El plan Free tiene un tope global de subida de **50 MB por archivo** (Storage → Settings): coincide con el de `gallery`. Si se baja, los videos grandes de la galería fallan.
- Cupo del plan Free: 1 GB de almacenamiento y 5 GB/mes de tráfico; ver [`PRESUPUESTO-Y-LIMITES.md`](PRESUPUESTO-Y-LIMITES.md).
- La CSP del sitio ya permite imágenes, videos y conexiones al origen `https://wbubduryxqhydzwmynne.supabase.co` (la arma `src/proxy.ts` con `NEXT_PUBLIC_SUPABASE_URL`).

### 2.4 Auth (se configura en el panel; `supabase/config.toml` solo rige en local)

**Estado al 2026-12-08:** guardadas la URL pública, la redirección de Auth y la longitud mínima de contraseña. Verificados el registro habilitado, la confirmación de correo, la caducidad del JWT y la detección de reutilización de tokens.

| Dónde (panel) | Ajuste | Valor |
|---|---|---|
| Authentication → URL Configuration | Site URL | `https://cachorros-page.vercel.app` (cambiar al dominio propio cuando exista) |
| Authentication → URL Configuration | Redirect URLs | `https://cachorros-page.vercel.app/auth/callback?next=**` |
| Authentication → Sign In / Providers → Email | Permitir registro | Activado |
| Authentication → Sign In / Providers → Email | Confirm email | **Activado** |
| Authentication → Sign In / Providers → Email | Largo mínimo de contraseña | 8 |
| Authentication → Sessions / JWT | Vencimiento del JWT | 3600 s |
| Authentication → Sessions | Rotación del token de renovación | Activada |
| Authentication → Emails → SMTP | SMTP propio | **Pendiente** (con el proveedor de correo). SMTP propio desactivado en la verificación. El servicio integrado solo entrega a direcciones del equipo de Supabase. |
| Authentication → Multi-Factor | TOTP para administración | Pendiente (bloquea publicar; ver `SEGURIDAD-CHECKLIST.md`) |

El callback está acotado a los enlaces con `next` que usa el código para confirmación y recuperación. El plan Free muestra deshabilitados el límite de duración e inactividad de sesión.

## 3. Vercel (`cachorros-page`)

### 3.1 Proyecto

| Ajuste | Valor |
|---|---|
| Framework | Next.js (detectado) |
| Repositorio | `cachorrosproducciones-social/cachorros-page`, rama de producción `main`: **cada push a `main` despliega solo** |
| Dominios | `cachorros-page.vercel.app` (principal), `cachorros-page-cachorrosproducciones-social.vercel.app`, `cachorros-page-git-main-cachorrosproducciones-social.vercel.app` |
| Protección de acceso (Vercel Authentication) | **Desactivada** el 2026-12-07 a pedido del propietario: la web es pública. Sin protección con contraseña ni por IP. |
| Último despliegue verificado | 2026-12-12, commit `87b9b05` («correccion build»), `READY` y asignado a Production. /api/health confirmó App y Supabase después de las migraciones 22 a 26. |

### 3.2 Variables de entorno (entorno **Production**)

Solo están en **Production**: los despliegues *Preview* (ramas distintas de `main`) no las tienen y no funcionan contra la base. Las `NEXT_PUBLIC_*` se incorporan al construir: **después de cambiar cualquier variable, volver a desplegar** (Deployments → … → Redeploy).

| Variable | Tipo en Vercel | Valor / origen | Estado 2026-12-08 |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Plain | `https://cachorros-page.vercel.app` | Cargada |
| `NEXT_PUBLIC_SUPABASE_URL` | Plain | `https://wbubduryxqhydzwmynne.supabase.co` | Cargada |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Plain | Supabase → API Keys (*publishable*) | Cargada |
| `SUPABASE_URL_INTERNAL` | Plain | Igual a la URL pública (solo difiere en Docker local) | Cargada |
| `SUPABASE_SECRET_KEY` | Sensitive | Supabase → API Keys (*secret*) | Cargada |
| `PAYMENT_ALIAS` | Encrypted | El mismo de `.env.local` (decisión del propietario) | Cargada |
| `PAYMENT_HOLDER` | Encrypted | El mismo de `.env.local` | Cargada |
| `MAIL_ADAPTER` | Plain | `none` (no hay adaptador de producción; ver sección 6) | Cargada |
| `MAIL_FROM` | — | Remitente de los avisos, cuando haya proveedor | **Falta** |
| `JOBS_SECRET` | Sensitive | Generada el 2026-12-07 (32 bytes aleatorios), **distinta de la de local**. No se puede volver a leer: si hace falta para configurar un programador, generar otra y reemplazarla. | Cargada |
| `PROOF_RETENTION_DAYS` | — | Opcional; por defecto 90 | Sin cargar (usa 90) |
| `GOOGLE_CLIENT_ID` | Sensitive | El mismo de `.env.local` (cliente OAuth, sección 4) | Cargada |
| `GOOGLE_CLIENT_SECRET` | Sensitive | El mismo de `.env.local` | Cargada |
| `GOOGLE_REDIRECT_URI` | Plain | `https://cachorros-page.vercel.app/api/admin/drive/callback` | Cargada |
| `GOOGLE_TOKEN_KEY` | Sensitive | Generada el 2026-12-07, **distinta de la de local**. Cifra el token de Drive guardado en la base: si se pierde o se cambia, hay que volver a conectar Drive (no se pierde nada más). | Cargada |

No se cargan en producción: `WEB_PORT`, `WEB_DEV_PORT`, `DEV_*`, `MAILPIT_URL`, `MERCADOPAGO_ACCESS_TOKEN`. Referencia completa de variables: [`.env.example`](../.env.example) y sección 7 de [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md).

### 3.3 Tareas programadas (cron)

**Estado: sin programar.** El código expone `POST /api/jobs/emails` (bandeja de correo, cada pocos minutos) y `POST /api/jobs/cleanup` (limpieza diaria de comprobantes abandonados, límites de frecuencia y subidas a medio terminar de la galería), ambos con `Authorization: Bearer <JOBS_SECRET>`. Los cron de Vercel Hobby corren como máximo **una vez por día**, llaman con **GET** y mandan `CRON_SECRET`, así que no encajan sin cambiar el código. Opciones: un programador externo que haga `POST` con el encabezado, o adaptar las rutas a Vercel Cron. Sin correo de producción, `/api/jobs/emails` no tiene sentido todavía.

## 4. Google Drive (panel → «Archivos en Drive», `/admin/drive`)

| Ajuste | Valor |
|---|---|
| Cliente OAuth | Google Cloud Console → APIs y servicios → Credenciales → cliente «Aplicación web» (el de `GOOGLE_CLIENT_ID`). Es el mismo que se usa en local. |
| URIs de redirección autorizados | Local: `http://localhost:3000/api/admin/drive/callback`. **Producción: agregar `https://cachorros-page.vercel.app/api/admin/drive/callback`** (pendiente de confirmar que esté agregado). Cuando haya dominio, sumar el suyo y cambiar `GOOGLE_REDIRECT_URI`. |
| API habilitada | Google Drive API |
| Permiso pedido | `drive` (completo, **permiso restringido** de Google): hace falta porque la carpeta de trabajo (`GOOGLE_DRIVE_ROOT_FOLDER_ID`) ya existía y `drive.file` no la ve. El servidor solo opera dentro de esa carpeta. Tras el cambio hay que desconectar y volver a conectar Drive. |
| Pantalla de consentimiento | Google Auth Platform → Público. En modo **Prueba** solo entran los usuarios de prueba y la autorización **vence a los 7 días**. Para el uso real, **Publicar app** (con el permiso `drive`, Google puede exigir verificación para publicar; en modo Prueba funciona con usuarios de prueba). |
| Token guardado | Tabla `drive_connection` (migración 12; sin acceso para sesiones), cifrado con `GOOGLE_TOKEN_KEY`. |
| CSP | `src/proxy.ts` permite `https://www.googleapis.com` solo en `/admin/*` (las subidas van directo del navegador a Google, hasta 5 GB). |

**Pasos para dejarlo andando en producción:** (1) migraciones 6 a 21 aplicadas (la 12 crea `drive_connection`), (2) URI de producción agregado en el cliente OAuth, (3) app publicada o la cuenta como usuario de prueba, (4) entrar como admin en `https://cachorros-page.vercel.app/admin/ingresar` → Archivos en Drive → **Conectar Drive** con la cuenta de Cachorros, (5) probar crear una carpeta y subir un archivo grande. Errores frecuentes: «Error 403: access_denied» = la app está en Prueba y la cuenta no es usuario de prueba; «redirect_uri_mismatch» = falta el URI exacto en el cliente OAuth.

## 5. Dirección del salón

El panel local permite cargar la dirección a mano. La ficha abre «Cómo llegar» en Google Maps mediante un enlace con el destino. Esta función no usa Places API, claves ni facturación. Disponible en producción cuando se despliegue el cambio de código.

## 6. Correo

- **Pospuesto por decisión del propietario (2026-12-07).** `MAIL_ADAPTER=none`: cada aviso (pedido recibido, confirmado, observado) queda en `email_outbox` y, si se procesa, termina como `fallido`. Hay que implementar un adaptador en `src/lib/mail.ts` (SMTP o API del proveedor), cargar `MAIL_ADAPTER` y `MAIL_FROM`, y programar `/api/jobs/emails`.
- Los correos de **Auth** (confirmación de cuenta, recuperación) los manda Supabase. Hoy van por el SMTP integrado (muy limitado). Configurar el SMTP propio en Authentication → Emails → SMTP con el mismo proveedor.

## 7. Verificación rápida (después de cualquier cambio)

1. `https://cachorros-page.vercel.app/api/health` → `{"app":"ok","supabase":"ok"}`.
2. Supabase → Database → Migrations: 19 filas con las versiones de los archivos.
3. Supabase → Storage: `comprobantes` (privado), `site-media` y `gallery` (públicos).
4. Correr `supabase/prod/99-verificar.sql` en el SQL Editor: cero `FALLA`.
5. Recorrido completo: paso 13 de [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md).

## 8. Historial de cambios en producción

| Fecha | Qué | Quién / cómo |
|---|---|---|
| 2026-12-07 | Creación del proyecto de Supabase y de Vercel, conexión al repositorio | Propietario |
| 2026-12-07 | Migraciones 1 a 5 aplicadas | IA, MCP de Supabase, con autorización |
| 2026-12-07 | Variables de Vercel: sitio, Supabase (URL, publishable, internal), `MAIL_ADAPTER`, `GOOGLE_REDIRECT_URI`, `JOBS_SECRET`, `GOOGLE_TOKEN_KEY` | IA, MCP de Vercel, con autorización |
| 2026-12-07 | Protección de acceso de Vercel desactivada | IA, MCP de Vercel, a pedido del propietario |
| 2026-12-07 | Variables `SUPABASE_SECRET_KEY`, `PAYMENT_ALIAS`, `PAYMENT_HOLDER`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Propietario, panel de Vercel |
| 2026-12-07 | Commit `ca42f36` («Configuraciones») subido y desplegado | Propietario |
| 2026-12-08 | Migraciones 6 a 21, alineación del historial y configuración de URL, callback y contraseña en Auth | Panel de Supabase en Chrome, con autorización del propietario |
| 2026-12-08 | Primera cuenta de Administración habilitada. Rol y auditoría verificados | Panel de Supabase con autorización del propietario |
