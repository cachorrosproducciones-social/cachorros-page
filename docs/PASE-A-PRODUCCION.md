# Pase a producción · migraciones, datos y configuración

> **Última actualización:** 2026-12-16 · **Estado de producción:** proyecto de Supabase `wbubduryxqhydzwmynne` (cuenta de Cachorros), con **37 de 37 migraciones** verificadas en el historial remoto. Hosting: Vercel, proyecto `cachorros-page`, despliegue vigente `831fc05`. Configuración de cada servicio: [`PRODUCCION-CONFIGURACION.md`](PRODUCCION-CONFIGURACION.md). Lista de trabajo: [`PENDIENTES-PRODUCCION.md`](PENDIENTES-PRODUCCION.md). La sesión del CLI local no tiene acceso al proyecto de Cachorros.
> **DOCUMENTO VIVO.** Actualizalo en el mismo cambio en que ocurra algo de esta lista:
> - agregás una **migración** → sumá una fila a la tabla de la sección 3;
> - el código lee una **variable de entorno** nueva → sumala a la sección 7 y a [`.env.example`](../.env.example);
> - una migración o una función exige **datos de referencia** nuevos → sumalo a [`supabase/prod/`](../supabase/prod/README.md) y a la sección 4;
> - resolvés (o descubrís) un **bloqueo** → actualizá la sección 8;
> - cambia el hosting, el proveedor de correo o la forma de desplegar → sección 5 y 8.

## 0. Reglas que no se negocian

1. **Producción se toca solo con autorización expresa del propietario, operación por operación.** Esto incluye crear el proyecto, vincularlo, empujar migraciones, correr los scripts de `supabase/prod/`, configurar Auth y desplegar. Un chat anterior o este documento **no** son autorización.
2. **Primero en un proyecto de ensayo (staging), después en producción.** Los mismos pasos, el mismo orden, el mismo script de verificación.
3. **El CLI de Supabase opera sobre LOCAL por defecto.** Sin `--remote`, `db push`, `migration list`, `db dump`, `db advisors` y `gen types` apuntan a la base local. Con `--remote` apuntan al proyecto **vinculado**. Verificá siempre la línea `Target:` que imprime el comando **antes** de continuar (debe decir `remote`, con el ref que esperás).
4. **Nunca** `--include-seed` en remoto: `supabase/seed.sql` es material de prueba (salones, fechas y precios ficticios).
5. **Una migración ya aplicada en cualquier ambiente compartido no se edita.** Los cambios se hacen con una migración nueva. (Las que solo están en tu base local sí se podrían reescribir, pero evitalo: ya hay pruebas y tipos generados sobre ellas.)
6. Ningún secreto en el repositorio, en este documento ni en el chat. Ver sección 7.

## 1. Dónde estamos hoy

- 37 migraciones en `supabase/migrations/`, todas aplicadas en local y en producción (la 32 a la 37 el 2026-12-22, a pedido del propietario, en una transacción desde el editor SQL, registradas en el historial; verificado: 37 versiones, 3 disparadores de aviso a la dueña, sin el disparador viejo, funciones `door_attendees` y `my_ticket_entries`). Las 1 a 31 están aplicadas (las 27 a 31 el 2026-12-16, a pedido del propietario, en una transacción desde el editor SQL; sin respaldo por el plan Free, con la base sin pedidos ni comprobantes). Las 22 a 26 se aplicaron en una transacción en el editor SQL y se registraron las cinco versiones en el historial. El propietario autorizó ese pase sin respaldo por tratarse de una base aún sin ventas. Para un respaldo lógico desde esta red, usar el Session pooler IPv4 del diálogo Connect.
- Verificado el 2026-12-06: `npx supabase db diff --schema public,storage` → *«No schema changes found»*. Es decir, **las migraciones reproducen exactamente el esquema local**: no hay cambios hechos a mano que falten en un archivo. Volvé a correrlo antes de cada pase.
- Una base remota recién creada **no queda lista para operar** solo con las migraciones (sección 4).

## 2. Cómo agregar una migración nueva (flujo local)

1. Crear el archivo con marca de tiempo posterior a la última: `supabase/migrations/<AAAAMMDDHHMMSS>_<descripcion>.sql`. Cambios chicos y ordenados; un tema por archivo.
2. Seguir los principios de las existentes: RLS en todo lo expuesto, sin permisos de escritura directos, funciones con `search_path` fijo y el rol comprobado **dentro** de la función, y una fila en `audit_log` por cada cambio. Revisá una migración reciente (p. ej. `20261205120000_hero_slides.sql`) como molde.
3. Aplicar en local: `npx supabase migration up` (aplica solo las pendientes, **no** borra datos).
4. Regenerar los tipos: `npx supabase gen types --lang typescript > src/lib/database.types.tmp`, revisar el diff contra `src/lib/database.types.ts` y reemplazarlo si es solo lo esperado. (`npm run db:types` hace lo mismo pero escribe directo sobre el archivo.)
5. Escribir la prueba en `supabase/tests/database/NNN_*.test.sql` (pgTAP) y correr `npm run test:db`. **Hoy `010_catalog_rls` falla por la fecha del seed** (ver `ESTADO-ACTUAL.md`); las demás deben pasar.
6. Comprobar que no quedó deriva: `npx supabase db diff --schema public,storage` debe decir *No schema changes found*.
7. **Actualizar este documento** (tabla de la sección 3) y `ESTADO-ACTUAL.md`, y agregar el registro en `ENTREGA-Y-CONTINUIDAD.md`.

## 3. Migraciones, en orden de aplicación

`supabase db push` las aplica en este orden y registra cada una en `supabase_migrations.schema_migrations`.

| # | Archivo | Qué hace | Escribe datos | En producción |
|---|---|---|---|---|
| 1 | `20261121191608_profiles_legal_staff` | Perfiles, documentos legales versionados, aceptaciones, roles del personal, disparador de alta. | No | Aplicada 2026-12-07 |
| 2 | `20261121191611_catalog` | Salones, eventos, tipos y tandas, vista `agenda`. | No | Aplicada 2026-12-07 |
| 3 | `20261121221113_orders_inventory_proofs_reconciliation` | Pedidos, inventario sin sobreventa, comprobantes, conciliación manual, auditoría. **Crea el bucket privado `comprobantes`.** | Bucket | Aplicada 2026-12-07 |
| 4 | `20261121225744_batch_quota_guard` | El cupo de una tanda no puede bajar de lo ya retenido. | No | Aplicada 2026-12-07 |
| 5 | `20261121235224_tickets_door_refunds_outbox` | Tickets con QR de ingreso único, puerta, bandeja de correo (`email_outbox`). | No | Aplicada 2026-12-07 |
| 6 | `20261122184405_rate_limits_retention_operation` | Límite de frecuencia compartido, retención de comprobantes abandonados. | No | Aplicada 2026-12-08. **Desde 2026-12-11 la galería ya no la usa** (se lee de Drive); en producción conviene no depender del tope de 50 MB. |
| 7 | `20261125010335_site_admin_panel` | Ajustes del sitio, biblioteca de medios, funciones `admin_*`. **Crea el bucket público `site-media` y la fila única de `site_settings`.** | Fila + bucket | Aplicada 2026-12-08 |
| 8 | `20261125231453_disable_regret_requests` | Apaga las solicitudes de arrepentimiento (decisión del propietario). No borra datos; reversible. | No | Aplicada 2026-12-08 |
| 9 | `20261125232013_disable_refunds` | Apaga las devoluciones. No borra datos; reversible. | No | Aplicada 2026-12-08 |
| 10 | `20261126002321_staff_orders` | Pantalla unificada «Pedidos»: consultas de solo lectura. | No | Aplicada 2026-12-08 |
| 11 | `20261126140000_hero_sin_fusiones` | Corrige el texto por defecto de la portada (solo si sigue siendo el original). | Actualiza 1 fila | Aplicada 2026-12-08 |
| 12 | `20261203130000_drive_connection` | Conexión a Google Drive (token cifrado; solo `service_role`). | No | Aplicada 2026-12-08 |
| 13 | `20261205120000_hero_slides` | Carrusel de portada: tabla `hero_slides` (1 a 3 imágenes) y funciones de administración. | **Inserta 2 filas** (ver nota) | Aplicada 2026-12-08 |
| 14 | `20261206120000_admin_event_capacity` | `admin_event_capacity()`: cupo y retenidas por evento en una consulta. | No | Aplicada 2026-12-08 |
| 15 | `20261206130000_batch_sin_limite` | `admin_event_capacity()` ignora las tandas «sin límite de cupo» (cupo = 1.000.000, ver `src/lib/batches.ts`). | No | Aplicada 2026-12-08 |
| 16 | `20261206140000_event_capacity_por_pagina` | `admin_event_capacity(p_events uuid[] default null)`: calcula el cupo solo de los eventos de la página que se muestra (la lista de Eventos pagina de a 15). | No | Aplicada 2026-12-08 |
| 17 | `20261207120000_event_code` | Columna `events.code` (código corto e incremental `cs0001`, `cs0002`…, con secuencia propia, única e inmutable) para las direcciones del panel. Los eventos existentes se numeran por fecha de creación. | No | Aplicada 2026-12-08 |
| 18 | `20261207130000_conciliacion_sin_cotejo` | Conciliación sin cotejo ni justificación obligatorios (decisión del propietario): quita `reconciliations_check` y reemplaza `reconcile_order` (misma firma) con movimiento y motivo opcionales; si llega un movimiento se siguen validando monto exacto y unicidad. | No | Aplicada 2026-12-08 |
| 19 | `20261207140000_gallery_items` | Galería estilo Pinterest: bucket público `gallery` (tope 50 MB por archivo; JPG, PNG, WebP, MP4, WebM), tabla `gallery_items` (foto o video con medidas, cuadro fijo del video, descripción y edición opcionales, orden) y funciones de administración auditadas. **En el proyecto remoto, revisar que el tope de subida del plan permita 50 MB** (Storage › Settings). | No | Aplicada 2026-12-08 |
| 20 | `20261208120000_sponsors` | Sponsors de la portada: tabla `sponsors` (logo obligatorio en el bucket `site-media`, nombre opcional con opción de ocultarlo, un enlace http/https opcional, orden, tope de 40), lectura pública sin `updated_by`, funciones de administración auditadas (`admin_add_sponsor`, `admin_update_sponsor`, `admin_move_sponsor`, `admin_remove_sponsor`) y reemplaza `admin_delete_media` (misma firma) para no borrar un logo en uso. | No | Aplicada 2026-12-08 |
| 21 | `20261208130000_sponsors_logo_o_nombre` | El logo deja de ser obligatorio: `image_path` admite null con la restricción `sponsors_logo_o_nombre` (logo o nombre, nunca ambos vacíos; error `sponsor_vacio`). `admin_add_sponsor` y `admin_remove_sponsor` reemplazadas (misma firma); `admin_update_sponsor` cambia de firma (suma `p_remove_image` para quitar el logo): se borra y se vuelve a crear. | No | Aplicada 2026-12-08 |
| 22 | `20261208164714_door_station_accounts` | Acceso Puerta con el usuario `puerta`, clave local de la aplicación y sesión limitada a un evento. Registra las lecturas de QR por estación. | No | Aplicada 2026-12-12 |
| 23 | `20261210012253_hero_video` | Columna `hero_video_id`, bucket público `hero-media` y reemplazo auditado de video y fotograma. Después del pase, publicar el MP4 optimizado desde Panel → Portada. | Bucket y frase inicial | Aplicada 2026-12-12 |
| 24 | `20261210020134_footer_tagline` | Frase pública editable en el pie desde Contacto y redes, con validación y auditoría en la función de ajustes. | Frase inicial | Aplicada 2026-12-12 |
| 25 | `20261211120000_accent_color` | Color de acento libre: columnas `accent_color` (`#rrggbb` o vacío = base) y `accent_opacity` (40–100) con restricciones; conserva el color de quien ya tenía un tema; la función de ajustes acepta las dos claves. `theme` queda como valor heredado sin uso. | Ninguno | Aplicada 2026-12-12 |
| 26 | `20261212120000_users_list_buyers_only` | La lista de Usuarios del panel (`admin_list_users`) devuelve solo cuentas sin rol del equipo. | Ninguno | Aplicada 2026-12-12 |
| 27 | `20261214120000_verificacion_transferencias` | Verificación con Mercado Pago: tabla `payment_checks`, `submit_payment_check`, `auto_confirm_order` (solo servidor), decisiones sin persona, plazos en `expire_stale_orders`, adjuntar archivo en una excepción y retención de 30 días después de resolver (solo pedidos que pasaron por la verificación). | No | Aplicada 2026-12-16 |
| 28 | `20261215120000_comprobantes_por_evento` | Permite guardar el comprobante de un pedido confirmado por importe (sin reenviar el aviso de «recibido») y borra los comprobantes 30 días después del evento, solo de eventos finalizados. | No | Aplicada 2026-12-16 |
| 29 | `20261216120000_revision_manual` | Revisión manual en el panel: el pedido con el cupo liberado por falta de archivo sigue en Pendientes, «Observar» un vencido exige que todavía quede cupo y el comprobante corregido tras una observación se puede guardar (el archivo anterior ya no cuenta para reintentar ni para el plazo del cupo, y los intentos vuelven a cero). | No | Aplicada 2026-12-16 |
| 30 | `20261217120000_filtro_revisar_a_mano` | Filtro «Revisar a mano» en Pedidos (`staff_orders` acepta el estado `revisar`). | No | Aplicada 2026-12-16 |
| 31 | `20261218120000_telefono_comprador` | Celular del comprador (`profiles.phone`), guardado al crear la cuenta y editable en «Mi cuenta»; `staff_orders` lo devuelve para el enlace de WhatsApp. Ya está aplicada: se puede desplegar el código nuevo. | No | Aplicada 2026-12-16 |
| 32 | `20261219120000_un_solo_correo_de_entradas` | Quita el correo «Recibimos tu comprobante» (borra el disparador `payment_proofs_after_insert` y su función) y descarta los de ese tipo que seguían en cola: el comprador recibe un solo correo, el de entradas listas. No toca datos de pedidos. | No | Aplicada 2026-12-22 |
| 33 | `20261219130000_aviso_a_la_duena` | Correos a la dueña: «nueva reserva» al crearse un pedido y «validar a mano» cuando la verificación necesita a una persona (excepción, pago sugerido o comprobante sin verificación automática). Tres disparadores sobre `orders`, `payment_checks` y `payment_proofs`; la dirección no se guarda en la base (variable `MAIL_OWNER_TO`). | No | Aplicada 2026-12-22 |
| 34 | `20261219140000_puerta_lista_de_entradas` | Función `public.door_attendees(evento, búsqueda, estado, límite, desplazamiento)`: lista de entradas del evento para la puerta (nombre del comprador, orden, tipo, estado y hora de ingreso). Solo lectura; mismos permisos que `door_stats` (roles `door`/`admin`, global o del evento). No devuelve correo, teléfono ni el código del QR. No toca datos. | No | Aplicada 2026-12-22 |
| 35 | `20261220120000_mis_entradas_ya_usadas` | Función `public.my_ticket_entries()` (security definer, solo lectura): devuelve ticket y hora del primer ingreso aceptado **solo de las entradas del usuario autenticado**, para que «Mi cuenta» avise que el QR ya se usó. No toca datos. | No | Aplicada 2026-12-22 |
| 36 | `20261221120000_puerta_margen_48_horas` | Redefine (`create or replace`) `validate_ticket`, `configure_door_station`, `open_door_station`, `read_door_station` y `scan_door_station`: la puerta sigue validando QR hasta **48 horas** después del inicio del evento (antes 12 h; la cuenta con sesión no tenía límite y ahora sí). Pasado el margen el evento no aparece en el selector y `validate_ticket` responde `evento_finalizado`. No toca datos. | No | Aplicada 2026-12-22 |
| 37 | `20261221130000_correos_del_comprador_primero` | Redefine `public.claim_emails`: los correos a compradores (p. ej. «pago confirmado, tus entradas están listas») salen **antes** que los avisos a la dueña; antes se enviaba por orden de llegada y, con avisos acumulados, el del comprador no salía. Mismo contrato, mismos permisos. No toca datos. | No | Aplicada 2026-12-22 |

**Nota sobre la #13 (importante).** Siembra el carrusel con la imagen de portada actual de `site_settings` (en una base nueva es `/media/pista-02.jpg`) y, si no está, agrega `/media/pista-01.jpg`. Las dos son **fotos de ejemplo de terceros (CC BY)**. No se edita la migración; **después del pase hay que reemplazarlas desde Panel → Portada** (el script `99-verificar.sql` lo marca como `INFO` en el control 13).

Las migraciones **8 y 9** no son destructivas, pero sí **retiran permisos**: si en el futuro el propietario quiere devoluciones, hay que volver a otorgarlos con una migración nueva, no editando estas.

## 4. Lo que `db push` NO lleva a producción

Esto es lo que dejaría el pase «a medias». Cada ítem tiene su lugar:

| Falta | Qué pasa si no se hace | Cómo se resuelve |
|---|---|---|
| **Versiones legales vigentes** (`legal_documents`) | El registro de compradores **falla** («No hay versiones legales vigentes publicadas»). | `supabase/prod/01-referencia.sql` (con los textos legales definitivos ya publicados en la web). |
| **Al menos un salón** (`venues`) | Ya no es necesario para crear eventos: el salón se crea solo a partir de la dirección que se escribe en el evento. Sigue siendo útil para la verificación `99-verificar.sql`. | `supabase/prod/01-referencia.sql`. Para sumar más salones después, hoy hace falta SQL (o desarrollar esa pantalla: está en `ESTADO-ACTUAL.md`, pendientes). |
| **Cuenta de puerta** (opcional hasta el primer evento) | Nadie escanea en la puerta con cuenta propia (queda el acceso «puerta + clave» de `/admin/puerta`). | En Supabase → Authentication → Users → *Add user* (correo ficticio, de la forma `puerta@<dominio de la marca>`, la clave que se elija y **Auto Confirm User** activado); luego `supabase/prod/03-usuario-puerta.sql` en dos pasadas. Requiere la migración 34. |
| **Primera cuenta administradora** | Nadie entra al panel (la función que da roles exige un admin existente). | La persona se registra y confirma el correo; luego `supabase/prod/02-primer-admin.sql`. Los demás roles del equipo también se otorgan por SQL (el mismo script adaptado): **hoy no hay pantalla para asignar roles**; `/admin/usuarios` es de solo lectura y lista solo compradores. |
| **Configuración de Auth** | Enlaces de confirmación que apuntan a localhost, correos que no salen, límites de local. | Panel de Supabase → Authentication (lista abajo). `supabase/config.toml` solo rige en local. |
| **Variables de entorno** | La app no arranca o muestra datos de ejemplo. | Sección 7. |
| **Programador (cron)** de correo y limpieza | Los avisos no se envían y los comprobantes abandonados no se retiran. | Sección 5, paso 12. |
| **Buckets** | — | **Ya** se crean en las migraciones #3 y #7 (verificado). No hay que crearlos a mano. |

**Auth, valores a fijar en el proyecto remoto** (hoy en `supabase/config.toml`, que es solo local):

- `site_url` = dirección pública del sitio; `additional_redirect_urls` = esa misma dirección con `/**`.
- Confirmación de correo **activada** (`enable_confirmations = true`).
- **SMTP propio** del proveedor de correo (el SMTP integrado de Supabase está pensado para pruebas y tiene límites muy bajos: no sirve para vender entradas).
- Límites de frecuencia de Auth, largo mínimo de contraseña (hoy 8), vencimiento del JWT (hoy 3600 s) y rotación del token de renovación.
- `timebox` e `inactivity_timeout` de sesión (no se fijan en local; ver `docs/SEGURIDAD-CHECKLIST.md`).
- **MFA (TOTP) para administración**: hoy desactivado en local a propósito; **es un bloqueo para publicar**.

## 5. Procedimiento paso a paso

Todos los comandos desde la raíz del proyecto, con el CLI del proyecto (`npx supabase …`). **Cada paso con `--remote` requiere autorización (regla 0.1).**

1. **Preparar.** Confirmar con el propietario: proyecto de ensayo primero, luego producción; quién es dueño de las cuentas; región; que se acepta el costo/plan. Crear el proyecto y guardar la contraseña de la base en un gestor de contraseñas (no en un archivo del proyecto).
2. **Vincular.** `npx supabase link --project-ref <ref>`. Revisar que el ref sea el del ambiente correcto.
3. **Ver el estado remoto.** `npx supabase migration list --remote` → comprobar que las versiones locales y remotas coincidan hasta la última aplicada. Al 2026-12-12 coinciden las 26 versiones del repositorio.
4. **Respaldo.** `npx supabase db dump --remote -f respaldo-AAAAMMDD.sql` (y `--data-only` en otro archivo). El volcado **no incluye el contenido de Storage**: fotos y comprobantes se respaldan aparte. Guardar fuera del repositorio.
5. **Ensayo.** `npx supabase db push --remote --dry-run` → debe listar exactamente las migraciones pendientes, en orden. Comparar con la tabla de la sección 3.
6. **Aplicar.** `npx supabase db push --remote`. **Sin** `--include-seed`. **Sin** `--include-roles` salvo que se necesite y se entienda. El CLI actualiza además los *secretos de vault* que declare `supabase/config.toml` (salvo `--skip-vault`): hoy ese archivo **no define ninguno** (solo un bloque `[db.vault]` comentado), así que no se empuja nada. Si algún día se agregan secretos de vault locales, usar `--skip-vault` para que no viajen a producción.
7. **Confirmar historial.** `npx supabase migration list --remote` → todas con par local y remoto.
8. **Datos de referencia** (sección 4): `supabase/prod/01-referencia.sql` y `02-primer-admin.sql`, cada uno en **dos pasadas** (ensayo → `commit`).
9. **Verificar.** Correr `supabase/prod/99-verificar.sql`. **Cero `FALLA`.** Los `INFO` (fotos de ejemplo, última migración) se leen y se anotan.
10. **Asesores de seguridad/rendimiento.** `npx supabase db advisors --remote --type all --level warn`. Corregir lo bloqueante con una migración nueva (flujo de la sección 2).
11. **Tipos.** Si el esquema remoto debería ser igual al local, `npx supabase gen types --remote` no debería cambiar nada respecto de `src/lib/database.types.ts`. Si cambia, hay deriva: investigar antes de seguir.
12. **Configuración y despliegue.**
    - Configurar Auth (sección 4) y las variables (sección 7) **en el proveedor de hosting, para ese ambiente**.
    - **Construir de nuevo** para ese ambiente: las `NEXT_PUBLIC_*` se incorporan al bundle en el build; cambiarlas exige reconstruir.
    - Programar un cron que llame con `Authorization: Bearer <JOBS_SECRET>` a `POST /api/jobs/emails` (cada pocos minutos) y `POST /api/jobs/cleanup` (una vez al día).
    - HTTPS y HSTS los define la plataforma de despliegue; el código no los activa (comentarios en `next.config.ts` y `src/proxy.ts`).
El despliegue tiene que ejecutar el script `build` del paquete (`npm run build`), no `next build` suelto: copia a `public/ocr` los archivos que leen el comprobante (no se versionan).

13. **Recorrido mínimo en el ambiente real** (con datos y transacciones autorizados):
    - `GET /api/health` → `{"app":"ok","supabase":"ok"}`.
    - Registro de una cuenta nueva: **llega el correo de confirmación** y el enlace vuelve al dominio correcto.
    - El sitio carga el carrusel de portada (las imágenes de Storage se ven: la CSP permite el origen de Supabase).
    - Compra de una entrada de prueba: reserva → pantalla de pago **sin** el aviso «Datos bancarios de ejemplo» → subir comprobante.
    - Panel: ingresar por `/admin/ingresar`, confirmar el pedido, ver el QR en «Mis entradas», escanear en `/puerta` (eligiendo el evento) (entrada válida y segundo intento «ya usada»).
    - Sesiones separadas: tener una cuenta de comprador abierta en el sitio y otra del personal en el panel **en el mismo navegador**; cerrar una no cierra la otra.
    - Indexación: no existe `/robots.txt` (el proyecto controla la indexación solo con la etiqueta `<meta name="robots">` del layout). Ver el código fuente de `/`: debe **permitir** indexar (ver bloqueo en sección 8), y el de `/admin/ingresar` debe seguir diciendo `noindex`. El `sitemap.xml` sí existe.
14. **Si algo falla.** Pausar la venta (campo «Pausar la venta» del evento), volver al despliegue anterior y evaluar. Las migraciones **no tienen «deshacer»**: se corrige hacia adelante con una migración nueva o, si el daño es de datos, se restaura el respaldo del paso 4 (con autorización). No «arreglar a mano» el esquema: rompe la regla de que las migraciones son la fuente de verdad.

## 6. Mantenimiento después de publicar

- Antes de **cada** pase de migraciones: pasos 3 a 7 de arriba, más `99-verificar.sql` y `db advisors`.
- Periódicamente: `99-verificar.sql` (control de salud de datos y permisos), respaldo, revisión de consumo contra los límites del plan (`docs/PRESUPUESTO-Y-LIMITES.md`).
- Avisos fallidos: el panel ya no tiene sección «Correos»; revisar `select status, count(*) from public.email_outbox group by 1` (si hay `fallido`, revisar el proveedor de correo).

## 7. Variables de entorno por ambiente

Definidas en [`.env.example`](../.env.example) (verificado contra el código el 2026-12-06). **Los valores reales nunca van en el repositorio.**

| Variable | Obligatoria en producción | Notas |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Sí | `https://<dominio>`. Se hornea en el build. |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | `https://<ref>.supabase.co`. Se hornea en el build. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | Pública por diseño (la protege la RLS). Se hornea en el build. |
| `SUPABASE_SECRET_KEY` | **Sí** | Clave de servicio: acceso total a la base. Solo servidor. |
| `SUPABASE_URL_INTERNAL` | **Sí, en la práctica** | En producción = la misma URL pública que `NEXT_PUBLIC_SUPABASE_URL`. El acceso a datos cae a la pública si falta, **pero** `/api/health` la usa para comprobar Supabase (sin ella informa `supabase: "not_configured"`, y el recorrido de verificación espera `"ok"`) y `compose.yaml` aborta si no está. Solo difiere de la pública en local con Docker. |
| `PAYMENT_ALIAS`, `PAYMENT_HOLDER` | **Sí** | Sin alias, la pantalla de pago muestra el aviso de ejemplo y un alias de prueba. Datos reales: los confirma el propietario. |
| `MAIL_ADAPTER`, `MAIL_FROM`, `RESEND_API_KEY` | **Sí** | `resend`, remitente del dominio verificado y clave de API (secreto). `mailpit` es solo local. |
| `MAIL_OWNER_TO` | **Sí** | Casilla de la dueña: recibe «nueva reserva» y «validar a mano». Sin ella esos avisos quedan en cola con error. No va en el repositorio (es público). |
| `JOBS_SECRET` | **Sí** | Habilita `/api/jobs/emails`, `/api/jobs/cleanup` y `/api/jobs/verificar`. Largo y aleatorio. |
| `MERCADOPAGO_ACCESS_TOKEN` | No (sin ella todo sigue manual) | Access token **de producción** de la cuenta dueña de `PAYMENT_ALIAS`. Secreto. Cargarlo cambia la pantalla de compra y los textos de Privacidad y Condiciones. |
| `MERCADOPAGO_AUTO_CONFIRM` | No | `off` (por defecto): modo sombra. `on`: confirma solo. No encender sin las pruebas de `docs/DECISION-REQ10.md`. |
| `PROOF_RETENTION_DAYS` | No | Días después del evento que se guardan sus comprobantes. Por defecto 30 (decisión del propietario, 2026-12-15). |
| `GOOGLE_DRIVE_API_KEY`, `GOOGLE_DRIVE_GALLERY_FOLDER_ID` | Sí, para la galería | Clave de API de Google Cloud (solo Drive API, secreta) e ID de la carpeta «Galeria», compartida como «Cualquier persona con el enlace · Lector». Sin ellas la galería muestra las portadas de las ediciones. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_TOKEN_KEY`, `GOOGLE_DRIVE_ROOT_FOLDER_ID` | Solo si se usa Drive (la última es el ID de la carpeta de trabajo; sin ella usa «Cachorros Producciones» en Mi unidad) | `GOOGLE_TOKEN_KEY` se genera **una vez** y se conserva: si se pierde, hay que volver a conectar Drive. |

Sin uso en producción: `WEB_PORT`, `WEB_DEV_PORT`, `DEV_*`, `MAILPIT_URL` (solo local) y `MERCADOPAGO_API_URL` (solo pruebas con un simulador local).

## 8. Bloqueos antes de publicar (estado al 2026-12-06)

Marcá cada uno con fecha cuando se resuelva. **Ninguno está resuelto.**

| Bloqueo | Detalle | Dónde |
|---|---|---|
| **Correo sin terminar de configurar** | El adaptador de Resend existe (2026-12-16); faltan `RESEND_API_KEY`, desplegar y probar un envío real. Aparte, los correos de Auth (confirmación, recuperación) salen por el SMTP configurado en Supabase. | `src/lib/mail.ts` |
| **El sitio está marcado como no indexable** | `robots: { index: false, follow: false }` en `src/app/layout.tsx` (comentario: «hasta publicar»). Hay que cambiarlo al lanzar. El panel debe seguir sin indexarse (ya lo fija su propio layout). | `src/app/layout.tsx` |
| **Textos legales sin revisión profesional** (reemplaza lo de «borrador») | `/condiciones` y `/privacidad` ya están redactadas según la plataforma; faltan revisión profesional, razón social, CUIT, domicilio y la decisión sobre el botón de arrepentimiento (Disp. 954/2025). Mientras tanto la versión vigente es `2026-11-borrador` (solo seed local) y el control 07 de `99-verificar.sql` la rechaza. | `src/app/(site)/{condiciones,privacidad}` |
| **Datos de cobro** | `PAYMENT_ALIAS` y `PAYMENT_HOLDER` reales. | Variables de entorno |
| **Fotos de terceros** | Las fotos de `public/media/*` y las de los eventos de ejemplo son CC BY 2.0 de terceros (crédito en el pie del sitio). Reemplazar por las propias desde el panel; con las propias se puede quitar el crédito. | Panel → Portada y fotos de evento |
| **Texto de relleno** | «Descripciones de formatos: texto de ejemplo, a validar con Cachorros.» en la sección «Siete años bailando». | `src/components/landing.tsx` |
| **MFA de administración** | Pendiente (ver `docs/SEGURIDAD-CHECKLIST.md`). | Auth remoto |
| **Valores de sesión y límites de Auth** | A fijar en el proyecto remoto. | Auth remoto |
| **Google Drive sin probar con cuenta real** | Conectar, crear carpeta y subir un archivo grande. | `/admin/drive` |
| ~~Destino de despliegue sin decidir~~ | **Resuelto 2026-12-07:** Vercel (plan Hobby), proyecto `cachorros-page`, conectado al repositorio de GitHub. Variables cargadas en parte: ver `docs/PENDIENTES-PRODUCCION.md`. Falta medir el consumo contra los planes (`docs/PRESUPUESTO-Y-LIMITES.md`). | — |
| **Cuentas del equipo** | Crear las cuentas reales (admin, pagos, puerta por evento). El personal que hoy usa `/admin` **tiene que volver a ingresar una vez** porque la sesión del panel pasó a una cookie propia (`sb-cachorros-staff-token`). | Por SQL (`supabase/prod/02-primer-admin.sql`); no hay pantalla para asignar roles |
| **Contenido real** | Primer evento, precios, salón y fechas reales; contactos y redes en Panel → Contacto y redes. | Panel |
| ~~Repositorio Git~~ | **Resuelto 2026-12-07:** repositorio `cachorrosproducciones-social/cachorros-page`; el código actual se subió (commit `ca42f36`) y está desplegado. Cada push a `main` despliega solo. | — |
