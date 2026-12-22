# Pendientes de producción · lista de trabajo

> **Última actualización:** 2026-12-16 · Lista viva: marcá cada ítem con `[x]` y la fecha cuando se resuelva. Cómo está configurado cada servicio (valores, dónde vive cada secreto, cómo rotarlo): [`PRODUCCION-CONFIGURACION.md`](PRODUCCION-CONFIGURACION.md). El procedimiento completo y las reglas: [`PASE-A-PRODUCCION.md`](PASE-A-PRODUCCION.md).

## Dónde está producción hoy

| Servicio | Cuenta | Recurso |
|---|---|---|
| Supabase | Organización `cachorrosproducciones-social's Org` (plan Free) | Proyecto `wbubduryxqhydzwmynne` (us-west-2) · `https://wbubduryxqhydzwmynne.supabase.co` |
| Vercel | `cachorrosproducciones-social` (correo de Cachorros, plan Hobby) | Proyecto `cachorros-page` · `https://www.cachorrosproducciones.com` |
| GitHub | `cachorrosproducciones-social` | Repositorio `cachorros-page` (conectado a Vercel) |

**Atención:** en esta computadora el CLI de Supabase y el de Vercel están iniciados en **otras cuentas**. No usar `npx supabase … --remote` ni `npx vercel` para producción sin antes iniciar sesión con la cuenta de Cachorros (o trabajar desde los paneles web).

Lo hecho el 2026-12-07: migraciones 1 a 5 aplicadas (base vacía, sin datos de local), protección de acceso de Vercel desactivada (la web es pública) y variables de entorno de Vercel cargadas (ver punto 3).

## 1. Migraciones y asesores

- [x] 2026-12-08 · Aplicadas y verificadas las migraciones 6 a 21. Historial de 21 versiones, hasta `20261208130000`. Buckets `comprobantes` privado, `site-media` y `gallery` públicos. RLS activa en todas las tablas públicas.
- [x] 2026-12-08 · Asesores consultados. Seguridad muestra 32 advertencias (entre ellas, funciones `SECURITY DEFINER` ejecutables desde la API) y 2 sugerencias. Rendimiento muestra 31 sugerencias (entre ellas, claves foráneas sin índice). Ambos indican cero errores. Revisar los avisos antes de habilitar la venta.

## 2. Datos mínimos para operar (después del punto 1)

- [x] 2026-12-16 · **Versiones legales** `2026-12-11` activadas (autorizado por el propietario); `/registro` responde 200. Falta decidir si los textos identifican a las dos personas que venden, y probar un alta real.
- [x] 2026-12-08 · Primera cuenta administradora creada por el propietario, confirmada y habilitada en producción. Se verificaron el rol y la auditoría.
- [ ] Correr `supabase/prod/99-verificar.sql`: cero `FALLA`.
- Nota: la migración 13 deja 2 filas en el carrusel de portada que apuntan a fotos de ejemplo del propio sitio (`/media/pista-0x.jpg`, CC BY de terceros). Reemplazarlas desde Panel → Portada. La migración 7 crea la fila única de ajustes del sitio. No son datos de local.

## 3. Variables de entorno en Vercel (entorno Production)

Cargadas el 2026-12-07: `NEXT_PUBLIC_SITE_URL` (`https://cachorros-page.vercel.app`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL_INTERNAL`, `MAIL_ADAPTER=none`, `GOOGLE_REDIRECT_URI` (`https://cachorros-page.vercel.app/api/admin/drive/callback`), `JOBS_SECRET` y `GOOGLE_TOKEN_KEY` (estas dos, nuevas y distintas de las de local, de tipo *sensitive*: no se pueden volver a leer; si hacen falta para un cron, generar otra y reemplazarla).

Restantes (Vercel → `cachorros-page` → Settings → Environment Variables → Production; marcar *Sensitive*):

- [x] 2026-12-07 (propietario) · `SUPABASE_SECRET_KEY`: Supabase → Project Settings → **API Keys** → clave *secret* (`sb_secret_…`). Ninguna herramienta disponible puede leerla. **Sin ella el panel, las compras y los comprobantes no funcionan.**
- [x] 2026-12-07 (propietario) · `PAYMENT_ALIAS` y `PAYMENT_HOLDER`: los mismos de `.env.local` (decisión del propietario).
- [x] 2026-12-07 (propietario) · `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`: los mismos de `.env.local`.
- [x] 2026-12-16 · `MAIL_ADAPTER=resend`, `MAIL_FROM` y `RESEND_API_KEY` cargadas.
- [ ] Opcional: `PROOF_RETENTION_DAYS` (por defecto 30 días después del evento).
- [x] 2026-12-07 · Desplegado el commit `ca42f36` con esas variables; `/api/health` responde `{"app":"ok","supabase":"ok"}` (2026-12-08). **Volver a desplegar** cada vez que se cargue o cambie una variable (Deployments → … → Redeploy): las `NEXT_PUBLIC_*` se fijan al construir.

## 4. Auth en el panel de Supabase

Ninguna herramienta disponible permite cambiar esta configuración: se hace a mano en el panel del proyecto `wbubduryxqhydzwmynne`. Valores (los mismos que rigen en local, `supabase/config.toml`):

- [x] 2026-12-08 · **Authentication → URL Configuration:** Site URL `https://cachorros-page.vercel.app` y callback `https://cachorros-page.vercel.app/auth/callback?next=**`.
- [x] 2026-12-16 · Site URL y callback pasados a `https://www.cachorrosproducciones.com`.
- [x] 2026-12-08 · **Authentication → Sign In / Providers → Email:** registro y confirmación activos. Longitud mínima elevada de 6 a 8.
- [x] 2026-12-08 · **Sesiones / JWT:** verificados 3600 s de vigencia y protección de renovación activa con 10 s de tolerancia de reutilización.
- [x] 2026-12-16 · **SMTP propio** (Resend) activado. Falta un envío de prueba.
- [ ] Límites de frecuencia de Auth, `timebox` e `inactivity_timeout` de sesión y **MFA (TOTP) para administración** (bloquea publicar; ver `docs/SEGURIDAD-CHECKLIST.md`).

## 5. Google Drive

- [x] 2026-12-12 · Guardados `GOOGLE_DRIVE_ROOT_FOLDER_ID` y `GOOGLE_DRIVE_GALLERY_FOLDER_ID` en Vercel para Production. Se usó la misma carpeta en ambos, como en local.
- [x] 2026-12-12 · Se verificó la presencia de GOOGLE_DRIVE_API_KEY en Vercel Production.
- [ ] Verificar la galería con el próximo despliegue.
- [x] 2026-12-16 · Cliente OAuth con los URI de local, `vercel.app` y `https://www.cachorrosproducciones.com`; app publicada («En producción»).
- [ ] Conectar Drive desde `/admin/drive` con la cuenta real y probar crear carpeta y subir un archivo grande.

## 6. Correo (Resend)

- [x] 2026-12-16 · Dominio `cachorrosproducciones.com` verificado en Resend (registros en `PRODUCCION-CONFIGURACION.md`, sección 6).
- [x] 2026-12-16 · Claves de Resend cargadas en Vercel y en el SMTP de Supabase (propietario).
- [x] 2026-12-16 · Dominio propio configurado en Vercel, Supabase, Google Cloud y Search Console (detalle en `PRODUCCION-CONFIGURACION.md`, sección 8).
- [ ] **Redeploy en Vercel** (propietario): hasta entonces la web sigue construida con la URL anterior y la confirmación de cuenta desde `www` termina en `vercel.app`.

- [x] 2026-12-16 · Adaptador de Resend en `src/lib/mail.ts`, probado con la red simulada. Falta desplegarlo y probar un envío real.
- [x] 2026-12-16 · SMTP de Auth configurado (propietario). Falta probar un envío y revisar el límite por hora.
- [x] 2026-12-16 · Plantillas en español copiadas al panel. Falta verlas en un correo real.
- [ ] Programar `/api/jobs/emails` para los reintentos.

## 7. Código desplegado

- [x] 2026-12-12 · Aplicadas y registradas las migraciones 22 a 26. El propietario autorizó este pase sin respaldo.
- [x] 2026-12-16 · Aplicadas y registradas las migraciones 27 a 31 (31 de 31). Falta desplegar el código que las usa.
- [x] 2026-12-22 · Aplicadas las migraciones 32 a 37 (37 de 37). Detalle: 32 `20261219120000_un_solo_correo_de_entradas` (quita el correo «comprobante recibido»), 33 `20261219130000_aviso_a_la_duena` (avisos a la dueña) y 34 `20261219140000_puerta_lista_de_entradas` (lista de la puerta) antes o junto con el despliegue del código nuevo, con autorización del propietario.
- [x] Verificado 2026-12-22: `MAIL_OWNER_TO` ya está cargada en Vercel (Production). Antes: cargar `MAIL_OWNER_TO` en Vercel (casilla de la dueña, Production) y tener `MAIL_ADAPTER=resend` con `RESEND_API_KEY` y `MAIL_FROM`: hoy producción está en `MAIL_ADAPTER=none`, así que ningún correo sale.
- [ ] (2026-12-22: ingreso de Puerta desplegado y cuenta `puerta@cachorrosproducciones.com` creada con rol `door` global por `03-usuario-puerta.sql`; falta publicar el primer evento y probar con un celular.) Desplegar el ingreso de Puerta, publicar el primer evento y crear la **cuenta única de puerta**: aplicar la migración 34, crear el usuario en Supabase (Authentication → Add user, correo ficticio, *Auto Confirm User*) y correr `supabase/prod/03-usuario-puerta.sql` en dos pasadas. El acceso «puerta + clave» de la sección Puerta del panel sigue disponible como alternativa solo-escáner.
- [ ] Probar el escáner con un celular físico por HTTPS (Android/Chrome e iPhone/Safari) antes del primer evento.

- [x] 2026-12-07 · El propietario subió el código actual (commit `ca42f36` «Configuraciones») y Vercel lo desplegó. Cada push a `main` despliega solo.
- [ ] Desplegar los cambios locales al aprobar su publicación. El despliegue vigente visto el 2026-12-16 es `831fc05`.
- [ ] **Programar `/api/jobs/verificar` (cada 5 min) antes de encender la verificación con Mercado Pago:** MP tarda minutos en mostrar una transferencia y la persona no debe quedarse con la pantalla abierta. Listo en `.github/workflows/jobs.yml` (cron de GitHub Actions cada 5 min; primero pregunta con `GET /api/jobs/verificar` y solo llama a `verificar` y `emails` si hay pedidos «a término» o correos en cola): subirlo a `main` y cargar los secretos `SITE_URL` y `JOBS_SECRET` del repositorio (la de Vercel es *sensitive*: generar otra y reemplazar en ambos lados). Sin eso, solo se busca con la pantalla del pedido abierta.
- [ ] (Preparado en local 2026-12-22: `.github/workflows/jobs.yml` suma `cleanup` diario a las 06:17 UTC; falta subir ese cambio.) Programar las tareas `/api/jobs/emails` (cada pocos minutos) y `/api/jobs/cleanup` (diaria). En Vercel Hobby los cron son como máximo diarios y llaman con GET y `CRON_SECRET`, mientras que el código espera POST con `JOBS_SECRET`: decidir un programador externo o adaptar el código.

## 8. Antes de abrir la venta

- [ ] Definir un hosting habilitado para uso comercial. El equipo de Vercel está en Hobby, reservado a uso personal y no comercial según sus [reglas de uso](https://vercel.com/docs/limits/fair-use-guidelines).

- [ ] Recorrido mínimo del paso 13 de `PASE-A-PRODUCCION.md` (`/api/health` → `{"app":"ok","supabase":"ok"}`, registro con correo, compra de prueba, panel, puerta).
- [ ] Bloqueos de la sección 8 de `PASE-A-PRODUCCION.md`: `robots` indexable, textos legales, fotos propias, texto de relleno, cuentas del equipo, contenido real.
- [ ] Storage: el plan Free permite archivos de hasta 50 MB, que coincide con el tope del bucket `gallery`. Revisar el consumo contra `docs/PRESUPUESTO-Y-LIMITES.md`.

## Textos legales: revisión del 2026-12-16 (sin cambios aplicados)

- [ ] **Decisión del propietario: arrepentimiento.** La Disposición 954/2025 (leída en un resumen de la Cámara Argentina de Comercio, no en el Boletín Oficial) da 10 días corridos para entradas, avisando al menos 24 h antes del evento, y pide un «Botón de arrepentimiento» sin registro y un código de la solicitud en 24 h. El art. 1116 del CCyC no exceptúa eventos con fecha. Hoy las Condiciones, las preguntas frecuentes y la compra dicen que no hay devoluciones. Revisar con un profesional.
- [x] 2026-12-16 · Textos corregidos en local (sin publicar): sin el texto de relleno en las preguntas frecuentes, plazo de 24 h para el archivo, celular y Mercado Pago. Fecha del texto: 16 de diciembre de 2026.
- [x] 2026-12-22 · Aplicado en producción (el código estaba desplegado desde 8d7b4b2): `supabase/prod/04-version-legal.sql` (dos pasadas) cargó en `legal_documents` la versión `2026-12-16` de `privacy` y `terms`, el mismo día que salga el código (antes, lo publicado sigue siendo `2026-12-11`). Desde 2026-12-18 la base local ya tiene `2026-12-16` como vigente (`npm run dev:legal`), para probar con los mismos textos.
- [ ] El texto cambia según exista `MERCADOPAGO_ACCESS_TOKEN`, con la misma versión: decidir el modo antes de publicar o subir la versión al cambiarlo.
- [ ] A confirmar con un profesional: identidad y domicilio de quienes venden (Ley 25.326 art. 6), registro de la base de datos ante la AAIP y si corresponde el «Botón de baja» (no se venden suscripciones).
