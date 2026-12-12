# Pendientes de producción · lista de trabajo

> **Última actualización:** 2026-12-12 · Lista viva: marcá cada ítem con `[x]` y la fecha cuando se resuelva. Cómo está configurado cada servicio (valores, dónde vive cada secreto, cómo rotarlo): [`PRODUCCION-CONFIGURACION.md`](PRODUCCION-CONFIGURACION.md). El procedimiento completo y las reglas: [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md).

## Dónde está producción hoy

| Servicio | Cuenta | Recurso |
|---|---|---|
| Supabase | Organización `cachorrosproducciones-social's Org` (plan Free) | Proyecto `wbubduryxqhydzwmynne` (us-west-2) · `https://wbubduryxqhydzwmynne.supabase.co` |
| Vercel | `cachorrosproducciones-social` (correo de Cachorros, plan Hobby) | Proyecto `cachorros-page` · `https://cachorros-page.vercel.app` |
| GitHub | `cachorrosproducciones-social` | Repositorio `cachorros-page` (conectado a Vercel) |

**Atención:** en esta computadora el CLI de Supabase y el de Vercel están iniciados en **otras cuentas**. No usar `npx supabase … --remote` ni `npx vercel` para producción sin antes iniciar sesión con la cuenta de Cachorros (o trabajar desde los paneles web).

Lo hecho el 2026-12-07: migraciones 1 a 5 aplicadas (base vacía, sin datos de local), protección de acceso de Vercel desactivada (la web es pública) y variables de entorno de Vercel cargadas (ver punto 3).

## 1. Migraciones y asesores

- [x] 2026-12-08 · Aplicadas y verificadas las migraciones 6 a 21. Historial de 21 versiones, hasta `20261208130000`. Buckets `comprobantes` privado, `site-media` y `gallery` públicos. RLS activa en todas las tablas públicas.
- [x] 2026-12-08 · Asesores consultados. Seguridad muestra 32 advertencias (entre ellas, funciones `SECURITY DEFINER` ejecutables desde la API) y 2 sugerencias. Rendimiento muestra 31 sugerencias (entre ellas, claves foráneas sin índice). Ambos indican cero errores. Revisar los avisos antes de habilitar la venta.

## 2. Datos mínimos para operar (después del punto 1)

- [ ] **Versiones legales** (`supabase/prod/01-referencia.sql`): sin ellas `/registro` devuelve un error confirmado en los logs de Vercel. Requiere los textos legales definitivos publicados en la web (hoy dicen «Borrador de maqueta»).
- [x] 2026-12-08 · Primera cuenta administradora creada por el propietario, confirmada y habilitada en producción. Se verificaron el rol y la auditoría.
- [ ] Correr `supabase/prod/99-verificar.sql`: cero `FALLA`.
- Nota: la migración 13 deja 2 filas en el carrusel de portada que apuntan a fotos de ejemplo del propio sitio (`/media/pista-0x.jpg`, CC BY de terceros). Reemplazarlas desde Panel → Portada. La migración 7 crea la fila única de ajustes del sitio. No son datos de local.

## 3. Variables de entorno en Vercel (entorno Production)

Cargadas el 2026-12-07: `NEXT_PUBLIC_SITE_URL` (`https://cachorros-page.vercel.app`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL_INTERNAL`, `MAIL_ADAPTER=none`, `GOOGLE_REDIRECT_URI` (`https://cachorros-page.vercel.app/api/admin/drive/callback`), `JOBS_SECRET` y `GOOGLE_TOKEN_KEY` (estas dos, nuevas y distintas de las de local, de tipo *sensitive*: no se pueden volver a leer; si hacen falta para un cron, generar otra y reemplazarla).

Restantes (Vercel → `cachorros-page` → Settings → Environment Variables → Production; marcar *Sensitive*):

- [x] 2026-12-07 (propietario) · `SUPABASE_SECRET_KEY`: Supabase → Project Settings → **API Keys** → clave *secret* (`sb_secret_…`). Ninguna herramienta disponible puede leerla. **Sin ella el panel, las compras y los comprobantes no funcionan.**
- [x] 2026-12-07 (propietario) · `PAYMENT_ALIAS` y `PAYMENT_HOLDER`: los mismos de `.env.local` (decisión del propietario).
- [x] 2026-12-07 (propietario) · `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`: los mismos de `.env.local`.
- [ ] `MAIL_FROM` y un `MAIL_ADAPTER` real: cuando se configure el correo (ver punto 6).
- [ ] Opcional: `PROOF_RETENTION_DAYS` (por defecto 90).
- [x] 2026-12-07 · Desplegado el commit `ca42f36` con esas variables; `/api/health` responde `{"app":"ok","supabase":"ok"}` (2026-12-08). **Volver a desplegar** cada vez que se cargue o cambie una variable (Deployments → … → Redeploy): las `NEXT_PUBLIC_*` se fijan al construir.

## 4. Auth en el panel de Supabase

Ninguna herramienta disponible permite cambiar esta configuración: se hace a mano en el panel del proyecto `wbubduryxqhydzwmynne`. Valores (los mismos que rigen en local, `supabase/config.toml`):

- [x] 2026-12-08 · **Authentication → URL Configuration:** Site URL `https://cachorros-page.vercel.app` y callback `https://cachorros-page.vercel.app/auth/callback?next=**`. Ajustar ambos al adoptar dominio propio.
- [x] 2026-12-08 · **Authentication → Sign In / Providers → Email:** registro y confirmación activos. Longitud mínima elevada de 6 a 8.
- [x] 2026-12-08 · **Sesiones / JWT:** verificados 3600 s de vigencia y protección de renovación activa con 10 s de tolerancia de reutilización.
- [ ] **SMTP propio** (Authentication → Emails → SMTP): el SMTP integrado de Supabase manda muy pocos correos por hora; sirve para probar, no para vender. Se configura junto con el punto 6.
- [ ] Límites de frecuencia de Auth, `timebox` e `inactivity_timeout` de sesión y **MFA (TOTP) para administración** (bloquea publicar; ver `docs/SEGURIDAD-CHECKLIST.md`).

## 5. Google Drive

- [x] 2026-12-12 · Guardados `GOOGLE_DRIVE_ROOT_FOLDER_ID` y `GOOGLE_DRIVE_GALLERY_FOLDER_ID` en Vercel para Production. Se usó la misma carpeta en ambos, como en local.
- [x] 2026-12-12 · Se verificó la presencia de GOOGLE_DRIVE_API_KEY en Vercel Production.
- [ ] Verificar la galería con el próximo despliegue.
- [ ] En Google Cloud Console → el cliente OAuth «Aplicación web» de `GOOGLE_CLIENT_ID`: agregar el URI de redirección autorizado `https://cachorros-page.vercel.app/api/admin/drive/callback` (y el del dominio definitivo cuando exista).
- [ ] Conectar Drive desde `/admin/drive` con la cuenta real y probar crear carpeta y subir un archivo grande.

## 6. Correo (pospuesto por decisión del propietario)

- [ ] Implementar un adaptador de producción en `src/lib/mail.ts` (hoy solo `mailpit` y `none`). Mientras tanto los avisos de pedido quedan como `fallido` en `email_outbox`.
- [ ] Configurar el SMTP de Auth en Supabase (punto 4).

## 7. Código desplegado

- [x] 2026-12-12 · Aplicadas y registradas las migraciones 22 a 26. El propietario autorizó este pase sin respaldo.
- [ ] Desplegar el ingreso de Puerta con usuario y clave, publicar el primer evento y configurar el acceso desde la sección Puerta del panel.

- [x] 2026-12-07 · El propietario subió el código actual (commit `ca42f36` «Configuraciones») y Vercel lo desplegó. Cada push a `main` despliega solo.
- [ ] Desplegar los cambios locales al aprobar su publicación. El despliegue vigente confirmado el 2026-12-12 es `87b9b05`.
- [ ] Programar las tareas `/api/jobs/emails` (cada pocos minutos) y `/api/jobs/cleanup` (diaria). En Vercel Hobby los cron son como máximo diarios y llaman con GET y `CRON_SECRET`, mientras que el código espera POST con `JOBS_SECRET`: decidir un programador externo o adaptar el código.

## 8. Antes de abrir la venta

- [ ] Definir un hosting habilitado para uso comercial. El equipo de Vercel está en Hobby, reservado a uso personal y no comercial según sus [reglas de uso](https://vercel.com/docs/limits/fair-use-guidelines).

- [ ] Recorrido mínimo del paso 13 de `PASE-A-PRODUCCION.md` (`/api/health` → `{"app":"ok","supabase":"ok"}`, registro con correo, compra de prueba, panel, puerta).
- [ ] Bloqueos de la sección 8 de `PASE-A-PRODUCCION.md`: `robots` indexable, textos legales, fotos propias, texto de relleno, cuentas del equipo, contenido real, dominio propio.
- [ ] Storage: el plan Free permite archivos de hasta 50 MB, que coincide con el tope del bucket `gallery`. Revisar el consumo contra `docs/PRESUPUESTO-Y-LIMITES.md`.
