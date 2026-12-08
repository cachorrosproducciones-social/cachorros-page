# Pendientes de producción · lista de trabajo

> **Última actualización:** 2026-12-07 · Lista viva: marcá cada ítem con `[x]` y la fecha cuando se resuelva. El procedimiento completo y las reglas están en [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md).

## Dónde está producción hoy

| Servicio | Cuenta | Recurso |
|---|---|---|
| Supabase | Organización `cachorrosproducciones-social's Org` (plan Free) | Proyecto `wbubduryxqhydzwmynne` (us-west-2) · `https://wbubduryxqhydzwmynne.supabase.co` |
| Vercel | `cachorrosproducciones-social` (correo de Cachorros, plan Hobby) | Proyecto `cachorros-page` · `https://cachorros-page.vercel.app` |
| GitHub | `cachorrosproducciones-social` | Repositorio `cachorros-page` (conectado a Vercel) |

**Atención:** en esta computadora el CLI de Supabase y el de Vercel están iniciados en **otras cuentas**. No usar `npx supabase … --remote` ni `npx vercel` para producción sin antes iniciar sesión con la cuenta de Cachorros (o trabajar desde los paneles web).

Lo hecho el 2026-12-07: migraciones 1 a 5 aplicadas (base vacía, sin datos de local), protección de acceso de Vercel desactivada (la web es pública) y variables de entorno de Vercel cargadas (ver punto 3).

## 1. Terminar las migraciones (bloquea todo lo demás)

- [ ] Aplicar las migraciones **6 a 19**. El MCP de Supabase pide confirmación para los `drop function` que contienen y este cliente la rechazó sola, así que se preparó un script único:
  1. Script: [`supabase/prod/00-aplicar-migraciones-06-a-19.sql`](../supabase/prod/00-aplicar-migraciones-06-a-19.sql). Contiene una copia literal de los archivos 6 a 19 de `supabase/migrations/` dentro de `begin; … commit;`, más la alineación del historial con las versiones de los archivos. Si se cambia o agrega una migración antes de correrlo, hay que regenerarlo. **Es de un solo uso: borrarlo después de aplicarlo** (si se corre dos veces, se detiene solo).
  2. Supabase → proyecto `wbubduryxqhydzwmynne` → **SQL Editor** → pegar el script completo → **Run**. Si algo falla, no queda nada aplicado (es una sola transacción).
  3. Verificar: **Database → Migrations** debe listar 19, con versiones `20261121191608` … `20261207140000`; **Storage** debe mostrar los buckets `comprobantes` (privado), `site-media` y `gallery` (públicos), vacíos.
- [ ] Correr los asesores (Advisors → Security y Performance) y anotar lo que aparezca.

## 2. Datos mínimos para operar (después del punto 1)

- [ ] **Versiones legales** (`supabase/prod/01-referencia.sql`): sin ellas el registro de compradores falla. Requiere los textos legales definitivos publicados en la web (hoy dicen «Borrador de maqueta»).
- [ ] **Primera cuenta administradora** (`supabase/prod/02-primer-admin.sql`): la persona se registra en el sitio, confirma el correo y después se corre el script. Requiere el punto 2 anterior y el correo de Auth funcionando (punto 4).
- [ ] Correr `supabase/prod/99-verificar.sql`: cero `FALLA`.
- Nota: la migración 13 deja 2 filas en el carrusel de portada que apuntan a fotos de ejemplo del propio sitio (`/media/pista-0x.jpg`, CC BY de terceros). Reemplazarlas desde Panel → Portada. La migración 7 crea la fila única de ajustes del sitio. No son datos de local.

## 3. Variables de entorno en Vercel (entorno Production)

Cargadas el 2026-12-07: `NEXT_PUBLIC_SITE_URL` (`https://cachorros-page.vercel.app`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL_INTERNAL`, `MAIL_ADAPTER=none`, `GOOGLE_REDIRECT_URI` (`https://cachorros-page.vercel.app/api/admin/drive/callback`), `JOBS_SECRET` y `GOOGLE_TOKEN_KEY` (estas dos, nuevas y distintas de las de local, de tipo *sensitive*: no se pueden volver a leer; si hacen falta para un cron, generar otra y reemplazarla).

Faltan (Vercel → `cachorros-page` → Settings → Environment Variables → Production; marcar *Sensitive*):

- [ ] `SUPABASE_SECRET_KEY`: Supabase → Project Settings → **API Keys** → clave *secret* (`sb_secret_…`). Ninguna herramienta disponible puede leerla. **Sin ella el panel, las compras y los comprobantes no funcionan.**
- [ ] `PAYMENT_ALIAS` y `PAYMENT_HOLDER`: los mismos de `.env.local` (decisión del propietario).
- [ ] `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`: los mismos de `.env.local`.
- [ ] `GOOGLE_MAPS_API_KEY`: **no existe en `.env.local`**. Crearla en Google Cloud (Places API «New»), restringida por API, y cargarla. Sin ella la dirección del evento se escribe a mano.
- [ ] `MAIL_FROM` y un `MAIL_ADAPTER` real: cuando se configure el correo (ver punto 6).
- [ ] Opcional: `PROOF_RETENTION_DAYS` (por defecto 90).
- [ ] **Volver a desplegar** después de cargarlas (Deployments → … → Redeploy): las `NEXT_PUBLIC_*` se fijan al construir.

## 4. Auth en el panel de Supabase

Ninguna herramienta disponible permite cambiar esta configuración: se hace a mano en el panel del proyecto `wbubduryxqhydzwmynne`. Valores (los mismos que rigen en local, `supabase/config.toml`):

- [ ] **Authentication → URL Configuration:** Site URL = `https://cachorros-page.vercel.app` · Redirect URLs = `https://cachorros-page.vercel.app/**`. Cambiar ambos cuando haya dominio propio.
- [ ] **Authentication → Sign In / Providers → Email:** registro habilitado, **Confirm email activado**, largo mínimo de contraseña **8**.
- [ ] **Sesiones / JWT:** vencimiento del JWT 3600 s, rotación del token de renovación activada.
- [ ] **SMTP propio** (Authentication → Emails → SMTP): el SMTP integrado de Supabase manda muy pocos correos por hora; sirve para probar, no para vender. Se configura junto con el punto 6.
- [ ] Límites de frecuencia de Auth, `timebox` e `inactivity_timeout` de sesión y **MFA (TOTP) para administración** (bloquea publicar; ver `docs/SEGURIDAD-CHECKLIST.md`).

## 5. Google Drive

- [ ] En Google Cloud Console → el cliente OAuth «Aplicación web» de `GOOGLE_CLIENT_ID`: agregar el URI de redirección autorizado `https://cachorros-page.vercel.app/api/admin/drive/callback` (y el del dominio definitivo cuando exista).
- [ ] Conectar Drive desde `/admin/drive` con la cuenta real y probar crear carpeta y subir un archivo grande.

## 6. Correo (pospuesto por decisión del propietario)

- [ ] Implementar un adaptador de producción en `src/lib/mail.ts` (hoy solo `mailpit` y `none`). Mientras tanto los avisos de pedido quedan como `fallido` en `email_outbox`.
- [ ] Configurar el SMTP de Auth en Supabase (punto 4).

## 7. Código desplegado

- [ ] **El despliegue actual de Vercel es del commit inicial del repositorio, no del código que corre hoy en local** (hay muchos cambios sin commitear). Para que la web funcione como en local hay que commitear y subir a GitHub (solo a pedido del propietario) y esperar el despliegue automático, o volver a desplegar.
- [ ] Programar las tareas `/api/jobs/emails` (cada pocos minutos) y `/api/jobs/cleanup` (diaria). En Vercel Hobby los cron son como máximo diarios y llaman con GET y `CRON_SECRET`, mientras que el código espera POST con `JOBS_SECRET`: decidir un programador externo o adaptar el código.

## 8. Antes de abrir la venta

- [ ] Recorrido mínimo del paso 13 de `PASE-A-PRODUCCION.md` (`/api/health` → `{"app":"ok","supabase":"ok"}`, registro con correo, compra de prueba, panel, puerta).
- [ ] Bloqueos de la sección 8 de `PASE-A-PRODUCCION.md`: `robots` indexable, textos legales, fotos propias, texto de relleno, cuentas del equipo, contenido real, dominio propio.
- [ ] Storage: el plan Free permite archivos de hasta 50 MB, que coincide con el tope del bucket `gallery`. Revisar el consumo contra `docs/PRESUPUESTO-Y-LIMITES.md`.
