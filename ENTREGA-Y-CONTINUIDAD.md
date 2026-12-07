# Plan de implementación y continuidad

> **Este archivo es el HISTORIAL** (un registro por avance, del más viejo al más nuevo). **Para el estado de hoy, las reglas y los pendientes, leé primero [`ESTADO-ACTUAL.md`](ESTADO-ACTUAL.md).** Al terminar cualquier trabajo, agregá un registro nuevo al final (antes de «Formato de actualización») y actualizá `ESTADO-ACTUAL.md`. Último registro: 2026-12-06.

Estado al 2026-11-22 (histórico; ver los registros posteriores): **F01–F05 verificadas; F06 (auditoría) verificada en lo que no depende de terceros**. Quedan F07 (cuentas, dominio, hosting y publicación, solo por pedido del propietario) y las pruebas externas que exigen autorización o dispositivos físicos. Las herramientas se eligen por capacidad y disponibilidad de cada agente.

| Fase | Estado |
|---|---|
| F01 | verificado: diseño aprobado. Pendientes de marca: logo vectorial y fotos propias |
| F02 | verificado: infraestructura, scripts e interfaz visual con datos de demostración (sin backend) |
| F03 | verificado en lo esencial: REQ-01 y REQ-02 con evidencia; REQ-08 solo a nivel de datos y roles (sin panel de edición). Ver registro (3) |
| F04 | verificado en lo esencial: REQ-03, REQ-04, REQ-05 y REQ-08 (gestión) con evidencia. Ver registro (4) |
| F05 | verificado en lo esencial: REQ-06, REQ-07, REQ-09 y REQ-11 (operativo) con evidencia; falta el ensayo con celulares físicos y red del salón. Ver registro (5) |
| F06 | verificado en lo que no depende de terceros: seguridad, accesibilidad, carga, presupuesto y REQ-10 asistido. Falta: reporte real de Mercado Pago, celulares físicos, proveedor de correo. Ver registro (6) |
| F07 | pendiente (requiere solicitud expresa del propietario para cada operación externa) |

| Fase | Trabajo y entregables | Depende de | Criterio de cierre |
|---|---|---|---|
| F01 | Claude Code e Impeccable preparan la propuesta en Claude Design. Entregar prototipo móvil/escritorio, decisiones de diseño, inventario de recursos y handoff portable. | PRODUCT.md y SDD | Propuesta revisada y dirección aprobada por el propietario. |
| F02 | Base local con Next.js, TS, Docker/Compose, Supabase CLI, correo local y scripts de calidad. Iniciar README de ejecución y fijar versiones. | F01 para UI visual; infraestructura puede prepararse en paralelo | Aplicación abre en local, servicios saludables y build inicial reproducible. |
| F03 | Catálogo, agenda y galería (antes «archivo»), registro y cuenta, políticas RLS y contenidos preliminares. | F01, F02 | REQ-01, REQ-02 y criterios de publicación de REQ-08 verificados. |
| F04 | Inventario, reserva, checkout, comprobantes privados y conciliación manual. | F03 | REQ-03 a REQ-05, incluidos carreras, rechazo y expiración. |
| F05 | Emisión, Mis entradas, avisos, puerta, cancelaciones y atención de solicitudes. | F04 | REQ-06, REQ-07, REQ-09 y REQ-11. Ensayo operativo con móviles. |
| F06 | Auditoría integral, accesorios del panel, accesibilidad, seguridad, cobertura, carga y presupuesto. Evaluación final de Mercado Pago y automatización si se verifica. | F03 a F05 | Matriz local completa, REQ-08, REQ-10, REQ-12 y REQ-13. Decisión de conciliación registrada. |
| F07 | Preparar creación/conexión de cuentas, alcance remoto, migraciones, correos y hosting. Repositorio, commit, subida o publicación exclusivamente por solicitud del propietario. Ensayo de recuperación y verificación final. | F06 y autorización para cada operación externa | Despliegue confirmado y evidencia del recorrido acordado en producción. |

## Handoff entre Codex, Claude Code, Antigravity y otras IA

1. Leer `README.md`, `PRODUCT.md`, `SDD.md`, `CALIDAD-Y-DESPLIEGUE.md` y el último registro de este archivo. Tras F01, leer además los artefactos de diseño aprobados y, cuando exista, `DESIGN.md`. Verificar el estado real de archivos, dependencias y pruebas antes de continuar.
2. Trabajar por fase e IDs de requisito. Si un cambio modifica un contrato u obligación, actualizar requisito, decisión y prueba asociada antes de cerrar. Preservar el estado local y cualquier cambio previo del propietario.
3. Usar comandos y rutas relativos a la raíz del proyecto. La ruta del logo en el equipo original es solo la fuente inicial. Mantener el logo y sus derivados dentro del proyecto durante implementación. Guardar el handoff de Claude Design y una descripción navegable de cada pantalla para que se puedan usar sin una sesión de Claude.
4. Si una skill no está instalada en otro entorno, usar su equivalente documentado y cumplir los criterios del SDD. Revisar versiones instaladas, documentación oficial y Context7 cuando esté disponible. Mantener configuraciones y contratos fuera de los chats privados o archivos de estado de una herramienta específica.
5. Después de cada avance actualizar la tabla o agregar una entrada de continuidad. Usar `pendiente`, `en curso`, `verificado` o `bloqueado`. Un requisito sólo se marca verificado con evidencia. Evitar commits o subidas automáticas.

### Registro inicial

| Campo | Valor |
|---|---|
| Estado | SDD v0.1 escrito localmente. Ver registro de 2026-11-21 más abajo. |
| Decisiones aprobadas | Identidad monocromática, compra con cuenta, QR de ingreso único, revisión manual disponible y evaluación de API cerca del final. |
| Decisiones propuestas | Netlify Free, reserva de 30 minutos configurable, escaneo en línea, cuenta con nombre, correo y contraseña y correo verificado. |
| Pendientes de producto | Aforo, cantidad de operadores, ventanas comerciales, reglas de devolución, contacto, licencias de media, fecha inicial, dominio y cuentas. |
| Pendientes técnicos | Versiones fijadas, stack Docker, SMTP, MCP y cuotas de producción. |
| Evidencia | Revisión documental. Las fases posteriores registrarán ejecución y pruebas reales. |
| Próximo paso | Entregar el prompt a Claude Code, iniciar la propuesta visual con Impeccable y preparar la base local de F02 cuando corresponda. |

### Registro 2026-11-21 · F01 y base de F02

**Estado:** F01 en curso (esperando aprobación). F02 verificado en lo local; sin interfaz visual hasta aprobar el diseño. REQ tocados: REQ-12 (diseño, sin verificar con axe sobre la UI real), REQ-13 (parcial: arranque, reset de base y build; falta suite completa y migraciones).

**Qué se hizo (rutas relativas a la raíz):**
- Diseño: `design/DISENO.md` (decisiones, pantallas, movimiento, aprobación), `design/ASSETS.md` (licencias), `design/prototype/` (HTML/CSS/JS autoalojado), `design/screenshots/` (18 capturas), `design/export-screenshots.mjs`.
- Base: `package.json` + `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `src/app/` (marcador de posición + `/api/health`), `src/lib/env.ts`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `.gitignore`, `.env.example`, `supabase/config.toml`, `supabase/seed.sql` (vacío), `supabase/tests/database/000_base.test.sql`, `scripts/stack.mjs`, `vitest*.mts`, `playwright.config.ts`, `tests/`, `README-LOCAL.md`, `docs/evidencia/F02-verificacion.txt`.
- Se conserva el contenido SDD en la raíz. Logo original copiado a `public/brand/logo-original.jpeg`.

**Decisiones ratificadas por evidencia:** Docker para todo el entorno; Supabase CLI levanta su stack y Next corre en Compose; dos URL de Supabase (navegador y contenedor); verificación de correo activada (`enable_confirmations`), contraseña mínima 8, tope de Storage 5 MiB, correo capturado en Mailpit.
**Decisiones nuevas (a validar con el propietario):**
- Diseño nocturno monocromático, Jost 900 + Atkinson Hyperlegible Next (ver `design/DISENO.md`).
- Puertos del stack en 583xx (el rango 54285–54884 está reservado en esta máquina Windows y hay otros stacks de Supabase corriendo).
- TypeScript 6.0.3 y no 7.0.2 por compatibilidad con `typescript-eslint` (<6.1).
- Realtime, Edge Functions, Analytics/Logflare, vector y S3 de Storage **apagados** en `config.toml`: no los pide el SDD. Reactivar si una fase los necesita.

**Versiones:** Node 22.23.3, npm 10.9.9, Docker 29.8.2, Compose v5.5.1, Supabase CLI 3.2.0, Postgres 17.12, Next 16.4.6, React 19.3.1, Motion 14.14.0 (lista completa en `README-LOCAL.md`).

**Pruebas realmente ejecutadas** (detalle y salida en `docs/evidencia/F02-verificacion.txt`): `npm run lint`, `typecheck`, `test` (3), `test:db` (4, también tras `stack:reset-db`), `test:e2e` (4 × escritorio, móvil 390×844 y Firefox = 12 aprobadas, contra el contenedor), `npm run build`, build de imagen Docker, `stack:up`/`stack:health` (incluye contenedor→Supabase), `supabase db advisors` (sin hallazgos, base vacía). Una falla real de axe (faltaba `<h1>`) se corrigió y se repitió.
**No ejecutado / futuro:** T01–T11 de la matriz (salvo lo anterior); `test:integration` (sin pruebas); cookies/sesión Auth entre las dos URL (riesgo anotado en `README-LOCAL.md`); HTTPS para cámara en celular; pruebas en celulares físicos; arranque desde un clon limpio (no hay Git).

**Bloqueos y recuperación:**
- `/design` de Claude Design no estuvo disponible desde esta sesión y publicar fuera requiere acción del propietario: el handoff en la web queda **pendiente**. Alternativa aplicada: prototipo HTML portable.
- Docker Desktop estaba detenido: se inició localmente.
- Puerto 54322 bloqueado por Windows: se reasignó el bloque a 583xx.
- Quedan otros stacks de Supabase ajenos corriendo (`kitomerce-platform`, `municipalidad-general-paz`): no se tocaron.
- El skill Impeccable pidió actualizarse (v4.10.0 disponible; instalada 4.8.0) y reportó que `PRODUCT.md` no tiene el esquema nuevo: `/impeccable init` lo completaría, sin urgencia. No se ejecutó.
- Impeccable: no se corrió la reseña final ni se generó `DESIGN.md` (corresponde al implementar la interfaz).

**Próximo paso reproducible:**
1. El propietario revisa `design/prototype/index.html` y `design/DISENO.md` y responde los puntos de aprobación. Opcional: handoff en Claude Design web y guardar el export en `design/claude-design/`.
2. Con el diseño aprobado, F03: implementar la interfaz (con `design/` como referencia, Motion para React), catálogo, agenda/archivo, registro/cuenta y políticas RLS (usar las skills supabase y supabase-postgres-best-practices; primera migración con `supabase migration new`). Antes, resolver la trampa de cookies de `README-LOCAL.md`.
3. Foto y logo vectorial reales, y los pendientes de producto de abajo.

### Registro 2026-11-21 (2) · F01 aprobado e interfaz visual

**Decisión del propietario:** el diseño queda aprobado; no se hace handoff en Claude Design; todo el diseño se hace en este proyecto; logo vectorial y fotos propias quedan **pendientes**.

**Qué se hizo:** implementación de la interfaz aprobada en Next.js (App Router) con datos de demostración y sin backend. Sistema documentado en `DESIGN.md`. Rutas: `/`, `/eventos`, `/eventos/[slug]`, `/archivo`, `/registro`, `/ingresar`, `/comprar/[slug]`, `/cuenta`, `/cuenta/entradas`, `/cuenta/pedidos/[id]`, `/arrepentimiento`, `/privacidad`, `/condiciones`, `/produccion`, `/puerta/[evento]`, 404. Código en `src/app/(site)`, `src/app/(staff)`, `src/components`, `src/lib/format.ts`, `src/lib/demo-data.ts`; estilos en `src/app/globals.css`. Motion para React en portada, archivo y pasos de compra (`motion-provider.tsx`, `reveal.tsx`, `checkout-flow.tsx`).
**Es maqueta:** reserva, vencimiento, carga de comprobante, registro, conciliación y puerta funcionan solo en el navegador. Ninguno de REQ-02 a REQ-07 está verificado: la lógica real llega en F03–F05. Los QR son dibujos de ejemplo.
**Cambios de infraestructura:** `stack:up` genera `.env.local` (Next en el host, `SUPABASE_URL_INTERNAL` = URL del host) y `.env.docker` (Compose, URL por `host.docker.internal`). Antes un único `.env.local` hacía fallar `/api/health` si Next corría en el host.
**Pruebas ejecutadas:** lint, typecheck, build, Vitest (7: entorno, importes ARS, fechas en hora de Córdoba, cuenta regresiva) y Playwright **82 de 82** contra el contenedor en escritorio, móvil (390×844) y Firefox: 16 rutas × (sin errores de consola, sin solicitudes fallidas, sin desborde horizontal, axe sin violaciones), 404, salud, y flujos (casillas vacías y botón habilitado, errores de formulario, total y reserva, comprobante inválido/grande/válido, reintento tras fallo, agotado sin compra, dos QR, cinco resultados de puerta más sin conexión, conciliación con validaciones, movimiento reducido, menú móvil con Esc). Capturas en `docs/evidencia/ui/`.
**Defectos encontrados y corregidos en la revisión:** titulares cortados o con guion en la portada, nav de escritorio visible en móvil (regla CSS heredada), etiquetas estiradas, bordes desalineados entre cabecera y contenido, foco visible en el título al cargar, etiqueta de demostración pisando el logo en la cabecera de personal, desborde en «Botón de arrepentimiento».
**No hecho:** reseña final con el subagente de Impeccable (no se lanzó; la revisión fue manual con capturas y axe); axe no evalúa el contraste de texto sobre foto en todos los casos; probado solo en Chromium y Firefox (sin WebKit); sin celulares físicos; sin HTTPS para cámara.
**Pendientes del propietario:** logo vectorial, fotos y videos propios (las actuales son CC BY 2.0 de terceros rotuladas «no es Cachorros»), fecha inicial, salón, precios, alias bancario real, textos legales y plazos de arrepentimiento.
**Próximo paso:** F03: conectar catálogo, agenda, archivo, registro/cuenta y RLS a Supabase reemplazando `src/lib/demo-data.ts`. Resolver antes la trampa de cookies de `README-LOCAL.md`. Primera migración con `supabase migration new`.

### Registro 2026-11-21 (3) · Landing rediseñada + F03

**Landing.** El propietario la juzgó básica. Se analizó bailalo.site como referencia de estructura (ver `docs/ANALISIS-LANDING.md`) y se rehízo la portada: héroe de pantalla completa con logo y barra de próxima fecha, próxima noche destacada, agenda, «Cómo sacar tu entrada» (banda invertida), historia con formatos, mosaico «Así se baila», preguntas frecuentes en acordeón, cierre con foto y pie de cuatro columnas; cabecera fija con CTA a la próxima fecha real. No se copió contenido ni se inventaron cifras. Sin salón ni tienda (no están en el alcance o no hay datos).

**F03 · base de datos** (`supabase/migrations/`, creadas con `supabase migration new`):
- `20261121191608_profiles_legal_staff.sql`: perfiles, documentos legales versionados, aceptaciones, roles de personal (sin escritura para clientes), alta atómica por disparador (perfil + aceptación con fecha del servidor; rechaza versiones desactualizadas), `accept_current_legal()` idempotente, `has_current_acceptance()`.
- `20261121191611_catalog.sql`: salones, eventos (borrador/publicado/cancelado/finalizado, pausa de venta), tipos, tandas (centavos ARS), RLS, vista `agenda` con `security_invoker` y estado de venta derivado.
- `supabase/seed.sql`: catálogo de demostración (5 públicos, 1 borrador). `npm run dev:users` crea cuentas sintéticas locales (comprador, admin, pagos, puerta). `npm run dev:orders` crea 12 pedidos de ejemplo (compradores `muestra.*@cachorros.test`, comprobantes de juguete, 7 pendientes y 5 confirmados, un ingreso escaneado; los «esperando pago» vencen a los 30 min); `-- --reset` los recrea y `-- --clean` los borra. Se niega a correr fuera de la base local. Las pruebas pgTAP quedaron acotadas a sus propios datos, así que pasan con o sin estos pedidos.
- Tipos generados en `src/lib/database.types.ts` (`npm run db:types`).

**F03 · aplicación:** `src/lib/supabase/{config,browser,server}.ts`, `src/proxy.ts` (refresco de sesión), `src/lib/{auth,legal,catalog}.ts`, `/auth/callback` y `/auth/logout`, páginas de registro, ingreso, recuperación, nueva clave, aceptar condiciones, cuenta; compra solo con correo verificado y aceptación vigente; producción y puerta por rol (404 si no corresponde); sitemap sin borradores.

**Trampa de cookies RESUELTA y verificada:** el nombre de la cookie es fijo (`sb-cachorros-auth-token`) en navegador, servidor y proxy. Se comprobó con un registro real: la sesión creada en el navegador (127.0.0.1) la lee el contenedor (host.docker.internal).

**Decisiones:** sesión validada con `getUser()` en el servidor (no solo decodificada); un correo ya registrado recibe la misma respuesta que un alta nueva; `next` solo admite rutas internas; cierre de sesión por POST con control de origen; rate limits locales altos solo para pruebas (`supabase/config.toml`), los de producción se definen en F07; las páginas con datos del catálogo son dinámicas (la caché por revalidación se evalúa en F06). El «agotado» es provisional: `quota = 0`; el inventario real (reservas) llega en F04.

**Defectos que encontraron las pruebas (corregidos):** (1) un anónimo no podía leer eventos porque la política consultaba `staff_roles` sin privilegio; (2) el alta fallaba si la parte local del correo tenía un carácter; (3) las políticas `for all` duplicaban la lectura (advisor de rendimiento): se separaron en insert/update/delete; (4) un correo ya registrado revelaba su existencia por el mensaje de error; (5) en WebKit el foco no volvía al botón del menú al cerrar y los prefetch de enlaces privados daban error de consola.

**Pruebas ejecutadas** (salida en `docs/evidencia/F03-verificacion.txt`): lint, typecheck, build; Vitest 7; **integración 9** contra Auth, PostgREST y correo capturado reales; **pgTAP 42** (RLS por anónimo, comprador y admin, autoasignación de roles, aislamiento entre personas, alta con versión vieja, idempotencia); advisors de Supabase sin hallazgos; **Playwright 190/190** en Chromium escritorio, Chromium móvil, WebKit/iPhone y Firefox (rutas públicas, con sesión y de personal con axe; registro real con correo → confirmación → sesión → aceptación persistida; recuperación; credenciales inválidas; control de acceso por rol y por evento; retorno seguro; `next` sin redirección abierta; borrador ausente de agenda, ficha, archivo y sitemap; estados del catálogo).

**Estado por requisito:** REQ-01 verificado salvo «agenda vacía» y «cancelado» (implementados, sin prueba automática). REQ-02 verificado (el reenvío del correo de confirmación se muestra pero no se probó su envío). REQ-08: ocultamiento de borradores y publicación por un admin verificados en base; **no existe panel de gestión** (pendiente para F06). REQ-03 a REQ-07, REQ-09 a REQ-13: sin cambios; la reserva, el comprobante, la conciliación y la puerta siguen siendo maqueta.

**No hecho / límites:** panel de producción real (alta y edición de eventos, tipos y tandas con interfaz); Storage; avisos por correo de compra; cámara y HTTPS en celular; pruebas en celulares físicos; reseña final de Impeccable con subagente; contraste de texto sobre foto con herramienta; `docs/ANALISIS-LANDING.md` lista lo que falta de contenido real.
**Pendientes del propietario (sin cambios):** logo vectorial, fotos y videos propios, fecha inicial, salón, precios, alias bancario real, textos legales y plazos, aforo y cantidad de operadores, dominio y cuentas.
**Próximo paso:** F04: inventario y reserva atómicos (sin sobreventa), checkout real, Storage privado para comprobantes, conciliación manual; empezar por una migración de pedidos con `select … for update` en orden estable y pruebas de carrera con conexiones independientes.

### Registro 2026-11-21 (4) · F04

**Qué se hizo.** Reserva, pago por transferencia y conciliación de punta a punta sobre Postgres, Storage y Auth reales, más el panel de gestión de eventos.

**Base de datos** (`supabase/migrations/`):
- `20261121221113_orders_inventory_proofs_reconciliation.sql`: pedidos, ítems con precio congelado, comprobantes, movimientos de la cuenta, conciliaciones, auditoría; bucket privado `comprobantes` (5 MiB, JPEG/PNG/PDF, sin políticas para clientes). **Inventario derivado**, sin contador mutable: el cupo retenido sale de los pedidos activos; toda reserva bloquea las tandas en orden estable (`order by id for update`). Funciones: `reserve_tickets`, `attach_payment_proof`, `reconcile_order`, `conciliation_queue`, `expire_stale_orders`, `batch_available`. La agenda ya marca «agotado» con el cupo real.
- `20261121225744_batch_quota_guard.sql`: el cupo de una tanda no puede bajar de lo retenido.

**Aplicación:** `src/lib/{orders,files,rate-limit}.ts`, `src/lib/supabase/admin.ts`, `/comprar/[slug]` (reserva con acción de servidor), `/cuenta/pedidos/[code]` (instrucciones de pago, cuenta regresiva del servidor, carga con progreso real, estados), `/api/pedidos/[code]/comprobante` (carga), `/api/produccion/comprobante/[code]` (URL firmada de 60 s), `/produccion` (cola real y decisión), `/produccion/eventos` (alta, edición, publicación, pausa, tandas y cupos). Datos de pago desde variables del servidor (hoy de ejemplo).

**Reglas verificadas (REQ-03):** el servidor congela precio, cantidad y total; reservas simultáneas por el último cupo nunca sobrevenden (8 personas a la vez por 3 cupos: exactamente 3); repetir el envío (misma clave, también en paralelo) devuelve el mismo pedido; la reserva vencida deja de retener cupo y se marca «vencido» una sola vez; reservas de varias tandas en orden opuesto no se bloquean entre sí.
**Comprobante (REQ-04):** el servidor valida el CONTENIDO (firma y fin de archivo: rechaza un ejecutable con nombre .png, archivos truncados y más de 5 MiB), genera el nombre, sube al bucket privado y registra en la base; si el registro falla borra el objeto. Se abre solo con URL firmada de vida corta emitida tras autorizar (titular o personal de pagos). Tras recargar, el estado persiste. Envío tardío: re-retiene cupo si alcanza; si no, queda como excepción para el personal.
**Conciliación (REQ-05):** importe exacto; un movimiento acredita como máximo un pedido; confirmar/observar/rechazar con motivo; reintento seguro; todo en una transacción con auditoría (actor, referencia, fecha); el comprador ve el motivo de su observación y puede corregir.
**Gestión (REQ-08):** el administrador crea borradores, agrega tandas, publica (exige una tanda con cupo), pausa la venta y edita cupos protegidos contra reservas activas; solo el rol admin (RLS).

**Decisiones:** funciones de escritura SECURITY DEFINER en `public` con `search_path` fijo y comprobación de `auth.uid()`/rol en el cuerpo (los clientes no tienen privilegios de escritura sobre esas tablas); `SUPABASE_SECRET_KEY` solo en archivos de entorno del servidor (verificado: 0 apariciones en el bundle del navegador); límite de 6 cargas por minuto por persona en memoria (limitación conocida: en varias instancias o Netlify hay que moverlo a un almacén compartido, F06/F07); los pedidos son historial (`on delete restrict`).

**Defectos que encontraron las pruebas (corregidos):** (1) las políticas «propio» y «personal» duplicaban la lectura (advisor); (2) estructura `dl` inválida en los datos de pago (axe); (3) en móvil la página de edición de evento se ensanchaba más que la pantalla por las columnas de las tandas; (4) mis pruebas en paralelo compartían un ID de movimiento y la base lo rechazaba (correcto) y axe medía contraste a mitad de un fundido.

**Pruebas ejecutadas** (`docs/evidencia/F04-verificacion.txt`): lint, typecheck, build; Vitest 17; **integración 16** (concurrencia por HTTP, idempotencia paralela, orden de bloqueo, vencimiento, bucket privado); **pgTAP 102**; advisors sin hallazgos; **Playwright 246/246 en tres corridas consecutivas** (Chromium escritorio y móvil, WebKit/iPhone, Firefox): recorrido completo de compra, comprobante válido, inválido, truncado y enorme, tardío, aislamiento entre personas, conciliación (importe, movimiento repetido, observación y corrección), panel de eventos, roles.

**Estado por requisito:** REQ-03, REQ-04, REQ-05: verificados. REQ-08: gestión y ocultamiento verificados; faltan cancelación con aviso a compradores y medios (fotos) del evento. REQ-06/07/09/11 (tickets, puerta, avisos, privacidad operativa) siguen en F05. REQ-10 y el resto de la matriz, sin cambios.

**No hecho / límites:** emisión de tickets con QR (F05: se agrega dentro de `reconcile_order`); correos de compra y revisión; tiempo de revisión y límite operativo para reservas en revisión (hoy no vencen); devoluciones; subida de fotos al evento (hoy rutas `/media/...`); creación de salones desde el panel; cola de conciliación con filtros y paginación; prueba de carga con volumen acordado; borrado automático de comprobantes rechazados o abandonados (hay que definir la política de retención); límite de frecuencia compartido entre instancias.
**Pendientes del propietario (sin cambios):** logo vectorial, fotos y videos propios, fecha inicial, salón, precios, **alias y titular reales** (variables `PAYMENT_ALIAS` y `PAYMENT_HOLDER`), textos legales, plazos, aforo, cantidad de operadores, dominio y cuentas.
**Próximo paso:** F05: emisión atómica de un ticket por unidad al confirmar (código aleatorio opaco), «Mis entradas» real, escaneo con un solo ingreso aceptado (carrera de dos escáneres), cancelaciones/devoluciones y correos de compra con bandeja persistente y deduplicación.

### Registro 2026-11-21 (5) · F05

**Qué se hizo.** Emisión de entradas con QR, «Mis entradas» real, puerta con ingreso único, devoluciones, cancelación de la propia reserva, arrepentimiento operativo y avisos por correo con bandeja persistente.

**Base de datos** (`supabase/migrations/20261121235224_tickets_door_refunds_outbox.sql`):
- `tickets`: uno por unidad (`unique (order_id, seq)`), código opaco de 128 bits (`T` + 32 hex), sin datos personales. La emisión corre dentro de la misma transacción que la confirmación (disparador sobre `reconciliations`) y es idempotente.
- `scans` + **índice único parcial** `(ticket_id) where result = 'aceptado'`: el ingreso único lo garantiza la base, no el código. `validate_ticket` devuelve solo lo mínimo para admitir (resultado, tipo, «n de m», hora del primer ingreso): sin nombres ni correos. `door_stats`.
- `refund_order` (anula tickets conservando historial, libera cupo, exige motivo, no devuelve si ya ingresaron), `cancel_my_order`.
- `email_outbox` con clave de deduplicación, `claim_emails` (`skip locked`, recupera envíos colgados) y `finish_email` (reintentos 1, 4, 9, 16 min; 5 intentos y queda «fallido» visible). Los avisos se encolan por disparadores en la misma transacción que la decisión.
- `regret_requests`, `submit_regret` (público) y `update_regret` (auditado).

**Aplicación:** `/cuenta/entradas` (QR PNG generado en el servidor con `qrcode` 1.5.4), `/puerta/[evento]` (acción de servidor atómica, entrada manual y cámara con `BarcodeDetector` cuando existe, «Sin conexión» real vía red caída), `/produccion/pedidos` (devolución), `/produccion/solicitudes`, `/produccion/correos` (admin), `/api/jobs/emails` (procesador con token), cancelar reserva en el pedido, arrepentimiento real con campo trampa y límite por origen. `src/lib/mail.ts`: adaptadores (`mailpit` local por HTTP, `none` falla explícito); plantillas con enlace al pedido, **sin QR ni código en el correo**.

**Verificado (REQ-06):** exactamente un ticket por unidad y reintentos que no duplican; un pedido pendiente o rechazado no expone QR; el titular ve sus QR y nadie más. **(REQ-07):** diez escáneres con sesiones distintas leyendo el mismo QR a la vez → 1 «aceptado» y 9 «ya usado»; 6 escáneres × 5 tickets cruzados → exactamente 5 ingresos; distingue ya usado, inválido, anulado y evento incorrecto; operador sin permiso o de otro evento rechazado; sin red no se simula admisión (la base no registra nada). **(REQ-09):** los avisos llegan al buzón local, el mismo hecho nunca genera dos correos, los fallos reintentan con espera creciente y quedan visibles. **(REQ-11, operativo):** solicitud pública sin registro, gestión por producción y resolución auditada.

**Decisiones:** QR con corrección de errores media y alto contraste; el correo solo enlaza (el QR se ve con sesión); el aviso se intenta enviar justo después de decidir (`after()`) y un programador externo puede llamar a `POST /api/jobs/emails` con `JOBS_SECRET`; «sin señal» significa que la página ya cargada conserva el QR (no hay modo sin conexión instalable todavía).

**Defectos que encontraron las pruebas (corregidos):** un reemplazo con `$` en un script dejó una migración inválida (detectado al aplicarla); mi limitador de arrepentimiento (correcto) bloqueaba mis propias pruebas en paralelo; selectores ambiguos y limpieza de datos con las nuevas relaciones.

**Pruebas ejecutadas** (`docs/evidencia/F05-verificacion.txt`): lint, typecheck, build; Vitest 17; **integración 21**; **pgTAP 159**; advisors sin hallazgos; **Playwright 290/290 en tres corridas consecutivas** (Chromium escritorio y móvil, WebKit/iPhone, Firefox).

**Estado por requisito:** REQ-06, REQ-07 (en servidor y con carreras reales), REQ-09 (avisos de compra y revisión) y REQ-11 (canal operativo) verificados. Cámara: la lectura con `BarcodeDetector` **no está probada con un celular real**; en Firefox y Safari no existe y queda la entrada manual.

**No hecho / límites:** ensayo en celulares físicos con red del salón y HTTPS (T06); proveedor de correo real, dominio y SMTP propio (F07); correo para el comprador de la solicitud de arrepentimiento (la solicitud no exige correo: se contesta por la referencia); retención y borrado de comprobantes; cancelación de un evento con devoluciones masivas; tipos y tandas múltiples en el checkout; lectura por lotes en la puerta (varios QR seguidos con la cámara abierta funciona, sin ajuste fino de rendimiento); el límite de frecuencia es en memoria y confía en `x-forwarded-for` (hay que moverlo a un almacén compartido y a la IP real de la plataforma antes de publicar).
**Pendientes del propietario (sin cambios):** logo vectorial, fotos y videos propios, fecha inicial, salón, precios, alias y titular reales, textos legales, plazos y trámite de arrepentimiento, aforo, cantidad de operadores y escáneres, dominio y cuentas, proveedor de correo.
**Próximo paso:** F06: auditoría integral (accesibilidad con herramientas sobre cada pantalla, contraste sobre fotos, seguridad con la lista de CALIDAD-Y-DESPLIEGUE.md, cabeceras y CSP, cobertura, carga con volumen acordado, presupuesto de Netlify/Supabase Free) y decisión de conciliación automatizada (REQ-10).

### Registro 2026-11-22 · F06 (auditoría integral)

**Seguridad (CALIDAD-Y-DESPLIEGUE.md → «Controles de seguridad»):**
- **CSP con nonce por pedido** (`src/proxy.ts`): sin `unsafe-inline`/`unsafe-eval` en scripts de producción, `strict-dynamic`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`; más `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` (cámara solo propia), COOP (`next.config.ts`). Verificado: nonce distinto en cada pedido y aplicado al HTML; HTML inyectado con controlador en línea no ejecuta y el navegador reporta la violación; cero violaciones de CSP en todas las rutas (la prueba de consola limpia las captura). HSTS y `upgrade-insecure-requests` quedan para el despliegue HTTPS (F07).
- **Límite de frecuencia compartido en Postgres** (`rate_limit_hit`, ventana fija, solo servidor): cargas de comprobante, lecturas de puerta, reservas, solicitudes de arrepentimiento, conciliación con reporte. Verificado: 7.º intento en un minuto → 429; 6.ª solicitud seguida → frenada. Si la base no responde, cae a memoria sin cortar el servicio. La IP se toma de la cabecera de la plataforma (`x-nf-client-connection-ip`) y solo en último recurso de `x-forwarded-for`.
- **Retención**: `POST /api/jobs/cleanup` (token) borra comprobantes de pedidos nunca confirmados con más de `PROOF_RETENTION_DAYS` (90 por defecto) y limpia contadores; los de pedidos confirmados se conservan. Verificado con datos reales. **Plazo legal definitivo: lo confirma el propietario.**
- Orígenes: mutaciones con sesión desde otro origen → 403 (comprobante, cierre de sesión). Endpoints de mantenimiento: 401 sin token. Cookie de sesión SameSite=Lax. `npm audit`: 0 vulnerabilidades. Advisors de Supabase: sin hallazgos. La clave de servicio y `JOBS_SECRET` no aparecen en el bundle del navegador.
- **Límite conocido:** el cliente del navegador guarda la sesión en una cookie legible por JavaScript (así funciona `@supabase/ssr` en el navegador); la CSP estricta es la mitigación frente a XSS.

**Accesibilidad (T10, REQ-12):** axe en cada ruta (públicas, con sesión, de personal) en 4 motores; teclado (enlace «Ir al contenido», anillo de foco en todo control enfocable, FAQ y registro con teclado, errores asociados a su campo); **reflujo a 320 px** (corregí un desborde real en portada y agenda); un solo h1 y main por pantalla; sin animaciones infinitas con movimiento reducido. **Contraste de texto sobre fotos** (lo que axe no mide) con un método propio (`npm run contrast:photos`, `docs/evidencia/F06-contraste-sobre-fotos.md`): corregí un defecto real (pie de las tarjetas del archivo, 3,3:1) y todo cumple AA.

**REQ-10 (evaluación tardía, asistida):** el comprador puede declarar su **número de operación**; `src/lib/mercadopago/report.ts` lee un reporte CSV y marca como **inequívoca** solo la coincidencia con el mismo número de operación, importe y moneda exactos, movimiento posterior a la reserva y sin duplicados ni reclamos cruzados; `/produccion/mercadopago` muestra una vista previa que no cambia nada y confirma por la MISMA función transaccional y auditada de la conciliación manual (el servidor recalcula todo del archivo). Probado con reportes **sintéticos** (29 pruebas unitarias, incluida la lista de T08: fecha, monto, referencia vacía, duplicado, fichero demorado, ambigüedad). **Decisión registrada: la automatización queda DESACTIVADA**; no se probó contra Mercado Pago real (requiere autorización de Cachorros y un reporte real: los nombres de columna son un mapeo a verificar).

**Carga** (`npm run load:test`, `docs/evidencia/F06-carga.md`, volumen de referencia 60 compradores/8 escáneres): reserva p95 ≈ 143 ms con 60/60 sin sobreventa; 60 conciliaciones con emisión p95 ≈ 24 ms; puerta p95 ≈ 32 ms; un mismo QR leído por 8 escáneres → 1 ingreso. El inicio de sesión simultáneo (Auth) es lo más pesado. **Presupuesto:** `docs/PRESUPUESTO-Y-LIMITES.md` (peso medido por página, fórmulas, riesgos y qué confirmar con Netlify/Supabase). Mejora hecha: caché de 15 s del catálogo público con invalidación inmediata al editar; logos de cabecera de 8–10 KB (antes 140 KB por página).

**Defectos que encontró la auditoría (corregidos):** desborde horizontal a 320 px en portada y agenda; texto del archivo sobre foto bajo AA; mis pruebas de base dependían de datos limpios (ahora acotadas a sus propios datos); una medición de carga inflada por mi propio muestreo bloqueante (era un artefacto de la prueba, no del sistema).

**Pruebas ejecutadas** (`docs/evidencia/F06-verificacion.txt`): lint, typecheck, build; Vitest 29; integración 21; pgTAP 183; advisors sin hallazgos; Playwright en 4 motores (451 aprobadas, 5 omitidas a propósito) en corridas consecutivas.

**No hecho / límites:** lector de QR con la cámara en un celular real y HTTPS en la red del salón (T06); proveedor de correo, dominio y SMTP propio; reporte real de Mercado Pago; plazos legales de retención; WebKit no lleva el foco a enlaces con Tab (comportamiento de Safari: se verificó en Chromium y Firefox); sin lector de pantalla real (NVDA/VoiceOver); `LazyMotion` y fotos propias para bajar el peso; la limitación de los 15 s de caché para el cartel «agotado» de la agenda.
**Pendientes del propietario (sin cambios):** logo vectorial, fotos y videos propios, fecha inicial, salón, precios, alias y titular reales, textos legales y plazos, aforo, cantidad de operadores y escáneres, dominio y cuentas, proveedor de correo, autorización para probar con Mercado Pago real.
**Próximo paso:** F07, solo a pedido del propietario y operación por operación: Git, cuentas, proyecto remoto de Supabase, variables por ambiente, correo, hosting y publicación con ensayo de recuperación.

### Registro 2026-11-22 · F06 (cierre de pendientes locales)

- **Checklist de seguridad** (`docs/SEGURIDAD-CHECKLIST.md`): revocación del personal verificada (los roles se leen de la base en cada solicitud: quitar el rol corta el acceso de la MISMA sesión; baja completa con `auth.admin.signOut`; el rol de puerta no cruza eventos) con 5 pruebas nuevas de integración (`tests/integration/sessions-revocation.test.ts`). Auditoría de logs: la aplicación no escribe logs propios (sin `console.*` en `src/`). **Abierto para F07:** MFA de administración (TOTP + exigir `aal2`; no se activa en local) y valores de sesión/inactividad/límites de Auth del proyecto remoto.
- **Decisión REQ-10** registrada en `docs/DECISION-REQ10.md` (automatización desactivada; condiciones para reconsiderarla).
- **LazyMotion**: Motion ahora se monta solo donde se anima (portada, archivo, compra) con `LazyMotion` + componentes `m`; el resto de las pantallas ya no carga animación. Portada y archivo −51 KB de JS (609→558 KB); el resto sin cambios. Un primer intento con el proveedor en el layout empeoró las demás pantallas en +82 KB y se corrigió.
- **Resiliencia del correo** (`npm run test:resilience`, aparte porque detiene el contenedor de correo local): con el correo caído la confirmación y la emisión de tickets funcionan, los avisos quedan pendientes con reintento sin filtrar el código del ticket, salen al volver el servicio y repetir el trabajo no duplica.
- Regresión completa tras estos cambios: lint, typecheck, Vitest 29, integración 26, pgTAP 183, Playwright 451 aprobadas/5 omitidas.

### Registro 2026-11-23 · Verificación responsive (todas las pantallas, todos los tamaños)

`tests/e2e/responsive.spec.ts` mide **cada ruta** (públicas, comprador con datos largos y entradas, personal con cola de conciliación, solicitudes, correos, puerta, 404) en 25 tamaños de dispositivos reales (320×568 a 3840×2160, vertical y horizontal), en un **barrido continuo de 320 a 1400 px cada 20 px** y en estados interactivos (menú móvil abierto, formularios con error, zoom de texto 200 %). Comprueba: desborde del documento, elementos fuera del viewport, texto recortado, texto < 12 px, controles táctiles < 24 px, imágenes deformadas y tarjetas superpuestas. Corre en los 4 motores.

**Defectos reales que encontró (corregidos):**
- Datos largos desbordaban el ancho: nombre/correo en «Mi cuenta» a 320–340 px y la tarjeta de conciliación a 320 y 900 px; el formulario de evento a 320 px (columnas de grilla sin `minmax(0,1fr)` y listas con opciones largas).
- Texto de 11,5 px (etiquetas «ilustrativa»/«ejemplo» y fecha de las tarjetas) → 12 px.
- Enlaces de migas de pan de 23 px de alto y botones de opción de 22 px → ≥ 44 px / 24 px.
- Teléfono en horizontal (568×320): las barras superior e inferior ocupaban casi la mitad de la pantalla → compactas (48 px y 44 px, indicador de página actual con borde superior).
- Pantallas grandes (2560–3840 px): contenido diminuto en un mar vacío → la escala de rem sube a 125 % desde 2200 px y 150 % desde 3000 px, y el ancho máximo crece (1500/1800 px).
Falsos positivos descartados: el campo señuelo anti-spam, que se oculta a propósito fuera de pantalla.

**Resultado:** barrido 120/120 en los 4 motores; suite completa 571 aprobadas, 5 omitidas a propósito.
**Límites:** en 4K el logo, el menú superior y la tarjeta del próximo evento se miden en píxeles y quedan más chicos que el texto; no se probó con dispositivos físicos ni con zoom del sistema operativo; la revisión visual fue sobre capturas (`docs/evidencia/responsive/`), el resto es medición automática.

### Registro 2026-11-23 · «Archivo» pasa a llamarse «Galería»

Cambio pedido por el propietario. Alcance: ruta `/archivo` → **`/galeria`** (carpeta `src/app/(site)/galeria`), con **redirección permanente 308** de `/archivo` (`next.config.ts`) para no romper enlaces viejos; etiquetas «Galería» en cabecera, menú, pie, barra inferior, filtro Próximas/Galería de la agenda, botón «Ver la galería», título, metadatos, sitemap y portada («Entrá a la galería →»); nombres internos (`listGallery`, caché `catalog:gallery`, `GalleryPage`, id `t-galeria`); texto alternativo de las fotos de ejemplo (seed y base local); texto de estado «Finalizado (pasa a la galería)» del panel; pruebas, scripts y documentos vigentes (SDD, PRODUCT, DESIGN, DISENO, prototipo, CALIDAD, análisis y presupuesto). Se conservó «archivo» donde significa fichero (comprobantes, CSV).
**No se tocaron:** los registros históricos anteriores de este documento, `PROMPT-CLAUDE-CODE.md` (prompt original del propietario) ni las capturas ya generadas de `design/screenshots/`, que muestran la etiqueta vieja.
**Verificación:** lint, typecheck, build; Playwright 455 aprobadas/5 omitidas (incluye una prueba nueva: `/archivo` → 308 → `/galeria`, h1 «Galería», ninguna etiqueta «Archivo»); contraste sobre fotos en la sección renombrada: cumple.

### Registro 2026-11-23 · Navegación: «Inicio» primero, sin «Cómo comprar»

Cabecera de escritorio, menú del teléfono y pie: **Inicio** al principio (enlace a `/`, con `aria-current` solo en la portada) y se quitó «Cómo comprar» (la sección sigue en la portada y se llega con el cartel «Seguí bajando»). La barra inferior del teléfono pasó de 3 a **4 pestañas** (Inicio, Agenda, Mis entradas, Cuenta; ícono nuevo `home`); antes la portada contaba como «Agenda». Verificado: prueba nueva en los 4 motores, suite completa 455+ aprobadas, y el barrido responsive de la portada y del menú abierto (320 px a 3840 px, horizontal incluido).

### Registro 2026-11-23 · Evento promocionado, WhatsApp y enlaces externos

- **Evento promocionado (portada):** acento «brasa» `#ff5b2e` (contraste 6,4:1 sobre el fondo y de la tinta sobre el acento), **usado solo para lo que se promociona y se compra**; el resto del sitio sigue en blanco y negro. Sección «La próxima noche» rediseñada: banda con borde y degradé cálidos, foto con aro y **sello de fecha**, chip «Faltan N días» (calculado en hora de Córdoba; solo si hay venta), bloque de compra con precio grande, botón grande «Sacá tu entrada» y la garantía real («Te guardamos el lugar 30 minutos. Pagás por transferencia»). La barra de próxima fecha del héroe, el botón de la cabecera, el cierre y la ficha usan el mismo botón de acento. No se muestran cupos restantes porque el catálogo público no los expone (no se inventan).
- **WhatsApp flotante** (`src/components/whatsapp-button.tsx`, `src/lib/contact.ts`): abajo a la derecha, `position: fixed`, verde de marca `#25D366` con glifo blanco; abre `https://wa.me/5493547564055` (+54 9 3547 56-4055, dato dado por el propietario) con un mensaje inicial. En el teléfono queda por encima de la barra inferior (también en horizontal), no aparece en producción ni en la puerta. **Nota de accesibilidad:** el blanco sobre el verde oficial da ~2:1; se mantiene por pedido de respetar la marca y se compensa con el tamaño (60–64 px), el nombre accesible con el número y el aro oscuro del botón.
- **Enlaces externos** (`src/components/external-link.tsx`): todos (Instagram, créditos de fotos, licencia, WhatsApp) abren en pestaña nueva con `noopener noreferrer` y avisan «se abre en una pestaña nueva» a los lectores de pantalla; una prueba revisa todas las páginas públicas.
- La auditoría responsive detectó que el botón grande desbordaba a 320 px y con zoom 200 %: ahora puede partir en líneas en pantallas angostas.

### Registro 2026-11-24 · Fotos a color con tratamiento unificado

Pedido: las imágenes no deben estar en blanco y negro; deben verse a color con una sombra/degradé que las vuelva homogéneas. Se usó la skill `impeccable`.
- **Archivos:** `public/media/pista-01.jpg` (Ryan, 900 px) y `pista-02.jpg` (Joel Riedesel, 1600 px) se regeneraron **a color** desde los originales de `design/media-src/` (antes eran de escala de grises); ~200 KB cada una. Las dos fotos CC BY 2.0 siguen siendo ilustrativas, no de Cachorros; el crédito del pie ahora dice «modificadas: recorte, ajuste de tono y sombreado».
- **Tratamiento común (CSS, ver DESIGN.md → «Fotos»):** grado suave (saturación .88, contraste 1,06, brillo .92) + sombra hacia el negro por abajo y por los bordes + luz «brasa» en soft-light. Cubre portada, próxima noche, historia, mosaico, galería, ficha y cierre; sirve igual para las fotos propias futuras. El prototipo en `design/prototype/` se dejó tal como se aprobó (escala de grises).
- **Verificación:** contraste de texto sobre fotos: todo cumple AA (el script ahora oculta la barra inferior y WhatsApp al medir); peso de portada 1,2 → 1,3 MB; suite completa abajo.
- Un hallazgo previo se confirmó al medir: en el teléfono, la barra inferior y el botón de WhatsApp pueden tapar parte de la barra de próxima fecha mientras se baja; no es un fallo de contraste y la prueba de WhatsApp comprueba que no se salgan de pantalla.

### Registro 2026-11-24 · Se quitaron dos elementos redundantes

- **Selector «Próximas / Galería»** de las páginas Agenda y Galería (y el botón «Ver la galería» del estado vacío de la agenda): Agenda y Galería ya están en la navegación (cabecera, menú, barra inferior y pie), así que duplicarlos confundía.
- **«Seguí bajando» con su línea animada** del héroe de la portada (el elemento, su CSS y la animación). Con esto, la portada ya no tiene ningún movimiento infinito.
Verificado con lint, typecheck y la suite completa (ver el resultado final de esta jornada).

### Registro 2026-11-24 · Cuentas locales de comprador y admin

`npm run dev:users` ahora crea solo el **comprador** («Mis entradas») y el **admin** (panel de producción) en el Supabase LOCAL, con **contraseñas aleatorias** guardadas en `.env.local` (`DEV_BUYER_*`, `DEV_ADMIN_*`; git-ignorado y fuera de la imagen de Docker). Ya no hay una contraseña fija escrita en el código: si las cuentas existían con la anterior, se les cambió. `stack.mjs` conserva las `DEV_*` al regenerar `.env.local`. Verificado: ambos inician sesión, el admin tiene rol `admin`, la contraseña vieja del script se rechaza. Las cuentas `pagos@` y `puerta@` que el script creaba antes ya no se crean (las pruebas automáticas crean las suyas). Son datos sintéticos locales: nada de esto va a remoto.

### Registro 2026-11-24 · Se quitó el botón de arrepentimiento (decisión del propietario)

Se retiraron **todos los accesos públicos**: enlace del menú del teléfono, enlace «Legales» del pie, «¿Te arrepentiste?» de la ficha, el texto de «Condiciones» (ahora «Devoluciones: a confirmar antes de publicar; consultas por WhatsApp»), la respuesta de la pregunta frecuente sobre devoluciones y la entrada del sitemap.
**Se conservó, sin enlaces:** la página `/arrepentimiento`, su acción de servidor, la tabla `regret_requests` y la pantalla de «Solicitudes» del panel, para poder reactivarlo sin rehacer nada (borrarlo es una decisión aparte).
**Atención:** el SDD (REQ-11) pide un «Botón de arrepentimiento» y, para ventas a distancia a consumidores en Argentina, la normativa de defensa del consumidor (Res. 424/2020, Ley 24.240 art. 34) lo exige salvo excepciones (por ejemplo, servicios con fecha determinada). **Si Cachorros lo quita, conviene que lo valide con su asesor legal** antes de publicar; queda como riesgo abierto en el análisis de lanzamiento.

### Registro 2026-11-24 · Defecto: «Origen no permitido» al cerrar sesión

**Causa:** la protección de origen (F06) comparaba el `Origin` del navegador con `NEXT_PUBLIC_SITE_URL` (`127.0.0.1:3000`); entrando por `localhost` o por la IP de la red local el cierre de sesión (y la carga de comprobantes) se rechazaba con 403. Lo dejaron pasar mis pruebas porque siempre usaban `127.0.0.1`.
**Corrección:** `src/lib/origin.ts` (`isSameOrigin`, `requestOrigin`) compara con el host con el que se sirve la solicitud (Host o X-Forwarded-Host/Proto detrás de un proxy), no con una dirección fija; se usa en `/auth/logout` y `/api/pedidos/[code]/comprobante`. Tras cerrar sesión se vuelve a la misma dirección con la que se entró (la cookie es por host). Un origen ajeno sigue dando 403. Pruebas: 5 unitarias (`tests/unit/origin.test.ts`) y una e2e que inicia y cierra sesión por `localhost` (omitida en WebKit). Al desplegar con dominio detrás de un proxy, confirmar que reenvíe `X-Forwarded-Host` y `X-Forwarded-Proto`.

### Registro 2026-11-25 · F08 · Panel de administración del sitio

Pedido del propietario: un panel para gestionar entradas, imágenes, redes, contactos y el diseño de la web (temas por temática, imágenes de la portada), ver quién compró y los usuarios. Skills usadas: `supabase` (migración, RLS, advisors), `impeccable` (interfaz de operación), `frontend-test` (Playwright con consola/red/axe).

**Base de datos** (`supabase/migrations/20261125010335_site_admin_panel.sql`, reproducible desde cero: se verificó con `stack:reset-db`):
- `site_settings` (una sola fila): WhatsApp (número y mensaje), correo, teléfono, dirección, redes (Instagram, Facebook, TikTok, YouTube: solo https y solo el dominio de cada red), portada (imagen, descripción, título, bajada) y **tema**. Lectura pública **sin** la columna `updated_by` (privilegio por columna); sin escritura directa: solo `update_site_settings(jsonb)` (admin, lista blanca de campos, auditada).
- `site_media` + bucket **público de lectura** `site-media` (5 MB; JPG, PNG, WebP). Sin políticas de escritura: sube y borra solo el servidor con la clave de servicio; el registro lo hace `admin_register_media` con la sesión del admin (rol comprobado dentro de la función, auditado); `admin_delete_media` no deja borrar una imagen en uso.
- `admin_list_users`, `admin_set_staff_role` (no podés quitarte tu rol de admin ni dejar al sitio sin admin; admin y pagos son globales, puerta puede ser por evento; todo auditado), `admin_sold_tickets` (compradores por entrada; el código del QR se muestra **solo con sus últimos 6 caracteres**), `admin_overview`.

**Aplicación:**
- Panel (solo admin): **Resumen**, **Entradas vendidas** (filtros por evento/estado/comprador), **Usuarios** (búsqueda, compras por persona, roles), **Contacto y redes**, **Portada** (imagen, título, bajada, descripción), **Apariencia** (5 temas: Brasa, Bachata, Fusión, Dorado, Clásico; todos AA, verificados por prueba contra la hoja de estilos), **Imágenes** (biblioteca con uso y borrado) y **foto de cada evento** en el editor de eventos. La navegación lateral se agrupó en Operación, Administración y Sitio web.
- Sitio público: lee los ajustes con caché de 30 s que se invalida al guardar (`updateTag`); `data-theme` en `<html>`; el acento se deriva de dos variables (`--hot`, `--hot-hi`) con `color-mix`; el pie muestra solo las redes y contactos cargados; el botón de WhatsApp usa el número y mensaje del panel; `lib/contact.ts` se eliminó.
- Subida de imágenes (`POST /api/admin/medios`): origen → sesión → rol admin → frecuencia (20/min) → tamaño → **contenido real** (firma y fin de archivo; nunca nombre ni tipo declarado) → nombre generado → bucket → registro; si el registro falla se borra el objeto.

**Defectos encontrados al verificar (corregidos):** `updateTag` no se puede llamar desde un Route Handler (la subida fallaba con 500 después de guardar el archivo; no hacía falta invalidar nada); el Instagram del pie quedaba vacío porque la fila inicial no lo traía (ahora es el valor por defecto de la columna); `select *` sobre ajustes con columna restringida; pruebas de base que dependían de datos ajenos (acotadas a datos propios).

**Pruebas:** pgTAP 252 (68 nuevas: permisos, validaciones, salvaguardas, auditoría); integración 31 (5 nuevas: API pública, bucket, funciones); unitarias (temas vs CSS y contraste, imágenes por contenido, origen); Playwright: `admin-panel.spec` (acceso por rol, entradas vendidas, usuarios y roles; en los 4 motores) y `admin-site.spec` (contacto, portada, temas, imágenes; proyecto `site-admin`, aparte y al final porque cambia ajustes globales: `npx playwright test --project=site-admin --no-deps`); las 7 pantallas nuevas entran al barrido de consola/red/axe y al responsive. Advisors de Supabase: sin hallazgos.

**Límites / pendiente:** no hay recorte ni optimización de imágenes (se sirven como se suben; conviene subirlas ya livianas); no hay color de acento libre (solo los 5 temas, para garantizar contraste); un tema es global (no por evento); **no hay exportación de compradores a CSV** (datos personales: se decide con el propietario); la contraseña de las cuentas locales y los roles de producción reales siguen para F07; MFA del admin sigue pendiente (ver SEGURIDAD-CHECKLIST). El `stack:reset-db` de esta jornada borró las cuentas locales anteriores (se recrean con `npm run dev:users`).

### Registro 2026-11-25 · El panel pasa a /admin, con su propia puerta de ingreso

Pedido del propietario: el panel debe estar en `/admin` y no accederse como las cuentas de los compradores.
- **Ruta:** `/produccion` → **`/admin`** (carpeta `src/app/(staff)/admin`); las direcciones viejas `/produccion/…` redirigen (308) a `/admin/…`. La puerta del escáner sigue en `/puerta/[evento]`.
- **Puerta propia:** `/admin/ingresar` («Ingreso del personal»). Sin sesión, `/admin/*` y `/puerta/*` llevan ahí (antes al ingreso de compradores). Solo deja pasar cuentas con un rol de personal; con la de un comprador cierra la sesión que acaba de abrir y responde igual que con una clave incorrecta («Los datos no coinciden con una cuenta del personal»), sin revelar qué falló. La autorización real sigue en el servidor (`requireStaff`, 404 para quien no tiene rol) y en cada función de la base.
- **Y al revés:** la cuenta del personal **no abre sesión** por el ingreso de los compradores (`/ingresar`), ni siquiera con `next=/admin` («Esta cuenta es del personal y no ingresa por acá»). Quien necesite comprar entradas usa otra cuenta de comprador.
- **Sin enlaces públicos:** ninguna página del sitio ni el sitemap enlazan al panel; el panel y su ingreso llevan `noindex` fijo en el layout del personal (aunque el sitio público se indexe después). El panel trae «Cerrar sesión» (vuelve a `/admin/ingresar`).
- **Pruebas:** `admin-access.spec` (28 en los 4 motores: ingreso por la puerta correcta y bloqueo cruzado sin sesión residual, mensajes idénticos, redirecciones viejas, cierre de sesión, sin enlaces ni sitemap, noindex); el resto de los specs de personal usan el helper `loginStaffUI`.
- **Límite conocido:** es la misma sesión de Supabase Auth (una cuenta de personal que abriera sesión por otro camino, por ejemplo un enlace de recuperación de contraseña, podría luego abrir `/admin` escribiéndolo, porque su rol es real). Si se quiere una sesión de administración totalmente distinta (cookie propia y vencimiento corto), es una mejora aparte que va junto con el MFA de F07.
- **Entorno (no es del producto):** Windows reservó el rango TCP 57987–58386 y Supabase local no podía enlazar `58322`; los puertos locales pasaron a **593xx** (API 59321, Postgres 59322, Studio 59323, correo 59324). `stack:up` regeneró `.env.local` y `.env.docker` conservando `DEV_*`.

### Registro 2026-11-25 · Sin devoluciones: se quitan las solicitudes de arrepentimiento

Decisión del propietario: «no hay devoluciones en esta plataforma».
- **Panel:** se eliminó la sección **Solicitudes** (pantalla, navegación, componente y acción de gestión).
- **Sitio público:** se eliminó la página `/arrepentimiento` y su formulario (ya no tenía enlaces; sus envíos no los atendía nadie). Texto actualizado: la pregunta frecuente pasó a «¿Se pueden devolver las entradas?» → «No hay devoluciones: cada entrada corresponde a una fecha determinada…», y «Condiciones» tiene la sección «Sin devoluciones».
- **Base de datos** (`20261125231453_disable_regret_requests.sql`, no destructiva): se revocó la ejecución de `submit_regret` y `update_regret` y la lectura de `regret_requests`; la tabla y sus datos se conservan (reversible). pgTAP `080` lo verifica; se quitó el bloque de arrepentimiento de `050`.
- **Pruebas:** se quitaron las de formulario público, gestión y límite de frecuencia del arrepentimiento y las rutas `/arrepentimiento` y `/admin/solicitudes` de los barridos.
- **Sigue en pie (a confirmar):** en «Pedidos» el botón **«Devolver pedido»** (anula las entradas, libera el cupo y avisa al comprador). Con la política de «sin devoluciones» conviene decidir si se quita o se renombra a «Anular pedido» (uso interno, p. ej. un pago mal acreditado); no se tocó sin confirmación.
- **Riesgo legal:** para ventas a distancia a consumidores en Argentina la normativa (Res. 424/2020, art. 34 de la Ley 24.240) exige el botón de arrepentimiento salvo excepciones (p. ej. servicios con fecha determinada). Validar con un asesor legal antes de publicar (ya listado en las decisiones abiertas).

### Registro 2026-11-25 · Imágenes: se REEMPLAZAN, ya no hay biblioteca

Pedido del propietario: no hay sección «Imágenes»; en Portada se reemplaza la imagen actual por otra, sin tener varias para alternar.
- **Fuera:** la sección «Imágenes» (página, menú, biblioteca, borrado) y la ruta `/api/admin/medios`. El selector de imágenes de la portada y de los eventos desapareció.
- **Portada** (`/admin/sitio/portada`): tarjeta «Imagen de la portada» (se ve la actual, se elige la nueva con vista previa, se escribe la descripción y **reemplaza** a la actual) + tarjeta «Textos» (título y bajada). También se puede corregir solo la descripción sin subir otra.
- **Eventos:** la foto de cada evento se reemplaza de la misma forma en su editor (tarjeta «Foto del evento»); en un evento nuevo se carga después de crearlo.
- **Servidor** (`POST /api/admin/imagen`, `target` = `hero` o `event:<id>`): mismas defensas que antes (origen, sesión, rol admin, frecuencia, tamaño, contenido real, nombre generado) y además **borra la imagen anterior** si era una subida (la de ejemplo incluida en el sitio no se toca); si algo falla antes de aplicar, se deshace lo subido. Nunca queda más de una imagen subida por lugar. Invalida la caché del sitio al instante (`revalidateTag` con expiración inmediata, porque en un Route Handler no se puede usar `updateTag`).
- La tabla `site_media` y sus funciones quedan como registro interno de lo subido (no hay pantalla que la liste).
- **Pruebas:** el e2e de imágenes ahora comprueba: no hay «Imágenes» ni `/admin/sitio/medios`, rechazos por contenido/tamaño/sin descripción/sin destino, reemplazo de la portada (la imagen carga con la CSP), que la anterior **desaparece del bucket** y queda una sola, edición de solo la descripción, y lo mismo para la foto de un evento.

### Registro 2026-11-26 · «Pedidos» unificado (Conciliación + Pedidos) y panel lateral fijo

- **Panel lateral:** fijo y sin desplazamiento propio (la altura de cada opción se ajusta al alto de la ventana; sin scroll a 1024×640, 1280×720, 1366×768, 1440×900 y 1920×1080; solo en ventanas extremadamente bajas aparece una barra como último recurso). Logo y rol arriba; «Ver el sitio» y «Cerrar sesión» al final. **Sin barra superior** en el panel: el contenido usa todo el alto (la barra solo queda en la puerta del escáner y en el ingreso, que no tienen panel lateral). En el teléfono: logo y «Cerrar sesión» arriba y las secciones en una fila desplazable.
- **Pedidos (una sola pantalla en `/admin`)**: reemplaza a «Conciliación» y a la lista de pedidos; `/admin/pedidos` redirige. Dos secciones: **Pendientes** (reservado, en revisión, observado y envío tardío sin cupo) y **Confirmados**, con contador cada una. En Pendientes, los pedidos con comprobante se conciliación ahí mismo (confirmar, observar o rechazar, con las mismas reglas de siempre); en Confirmados, el detalle es de consulta (comprador y correo, movimiento acreditado, cuándo se confirmó, ingresos y comprobante).
- **Búsqueda y filtros** (todo en la dirección: se recarga, se comparte y se vuelve atrás): búsqueda por nombre, correo, N.º de pedido, título del evento, **N.º de operación declarado**, **ID del movimiento** e **importe** (`12000`, `12.000` o `$ 12.000`); filtros por evento, estado (para revisar / observados / esperando pago / envío tardío), fechas (desde/hasta y atajos Hoy, 7 días, Este mes, en hora de Córdoba) y orden (más antiguos —por defecto en Pendientes—, más recientes, mayor o menor importe); paginación de 50. Comodidades: filtra solo al elegir, la búsqueda espera a que dejes de escribir, la tecla «/» salta al buscador, «Limpiar filtros», resumen con el recuento por estado.
- **Base** (`20261126002321_staff_orders.sql`): `staff_orders` y `staff_orders_counts` (solo lectura; pagos y administración, con el mismo alcance por evento que antes; el filtrado y la paginación viven en la base). pgTAP `090` (47 comprobaciones: permisos, secciones, búsqueda por cada campo, importe, filtros, fechas de Córdoba, orden, paginación, alcance por evento).
- **Pruebas:** `orders-admin.spec` (8 escenarios en 4 motores: secciones y contadores, cada tipo de búsqueda, filtros y orden por dirección, atajos de teclado, conciliar y ver el pedido pasar a Confirmados, alcance); los flujos de conciliación existentes siguen pasando sobre la pantalla nueva.
- **Defecto encontrado al verificar (en mis pruebas):** las fechas del panel son de Córdoba y mis pruebas de base usaban la fecha de UTC; de noche en Argentina difieren de día.

### Registro 2026-12-03 · Google Drive en el panel

- **Pantalla** `/admin/drive` (solo administración): conectar y desconectar, navegar carpetas, crear carpetas, subir fotos y videos con avance y reintentos. Sin borrado desde el panel.
- **Servidor:** `src/lib/drive/*` y `/api/admin/drive/{connect,callback,disconnect,folders,upload}` (origen, sesión, rol admin, límite de frecuencia; `state` en cookie httpOnly). Permiso `drive.file`. Carga reanudable directa del navegador a Google; la CSP lo permite solo bajo `/admin`.
- **Base:** `20261203130000_drive_connection.sql` (token cifrado, solo `service_role`; auditoría `drive_log`), aplicada solo en local. pgTAP `100`.
- **Entorno:** `stack:up` ya no borra `GOOGLE_*`/`MP_*` de `.env.local`.
- **Pendiente:** la conexión real con Google no se probó (requiere las credenciales y el consentimiento del propietario): conectar, crear una carpeta y subir un archivo grande.

### Registro 2026-12-05 · Landing con carrusel de portada y rediseño

- **Estado:** verificado en local. **Requisitos:** REQ-01 (portada), REQ-12 (accesibilidad), F08 (panel).
- **Carrusel del héroe:** hasta **3 imágenes** que se alternan solas (6,5 s, fundido + zoom lento), con segmentos de progreso tipo historia, botón de pausa (WCAG 2.2.2), pausa por foco, pestaña oculta y héroe fuera de pantalla; con «reducir movimiento» arranca en pausa. Código: `src/components/hero-carousel.tsx`, `getHeroSlides()` en `src/lib/site-settings.ts` (con respaldo a `site_settings.hero_image`).
- **Panel → Portada** (`/admin/sitio/portada`): reemplazar, agregar (hasta 3), **ordenar** («Antes/Después») y **quitar** con confirmación; la portada nunca queda sin imagen; al reemplazar/quitar se borra el archivo anterior. Piezas: `slide-tools.tsx`, acciones `saveSlideAltAction`/`moveSlideAction`/`removeSlideAction` en `admin/sitio/actions.ts`, destino `slide:<1-3>` en `/api/admin/imagen`, `ImageReplacer` con modo «Agregar».
- **Base:** `20261205120000_hero_slides.sql` (tabla `hero_slides`, funciones `admin_set_hero_slide`, `admin_set_hero_slide_alt`, `admin_remove_hero_slide`, `admin_move_hero_slide`; `admin_delete_media` ahora no borra una imagen en uso por el carrusel). **Siembra 2 filas con fotos de ejemplo** (ver `docs/PASE-A-PRODUCCION.md`, nota de la migración 13). pgTAP `110`.
- **Landing:** cinta con el conteo del baile (1 2 3 · 5 6 7 / 1 2 3 tap), sello giratorio, «La próxima noche» como cartel (día calado detrás), «Cómo sacar tu entrada» como una entrada con cuatro talones, «7» calado en «Siete años». Decisiones del propietario: evolucionar la identidad (no reemplazarla), el carrusel cambia solo la foto (texto fijo), sensación buscada «ganas de salir a bailar». Contrato de dirección en `.impeccable/surfaces/src-app-site-page-tsx.md`.
- **Resultados:** contraste del titular sobre la foto ≥ 6,7:1 (escritorio) y ≥ 7,6:1 (celular); suite del carrusel en `tests/e2e/admin-site.spec.ts` (subir, reemplazar, agregar la tercera, ordenar, quitar, descripción, pausa).
- **Corregido:** el primer plano del héroe desbordaba a 320–390 px; el titular de «Preguntas frecuentes» se cortaba a media palabra.

### Registro 2026-12-05 · Rendimiento del héroe y animaciones de scroll (Motion)

- **Estado:** verificado en local.
- **Problema:** el héroe tenía costo de render alto y la landing se veía casi estática al desplazarse. Las animaciones de scroll en CSS puro (`animation-timeline`) solo corren en Chrome/Edge/Safari recientes.
- **Rendimiento (medido con `node scripts/hero-perf.mjs`, ms de render por segundo):** héroe quieto 38 → 16 (escritorio) y 34 → 19 (celular). Causas corregidas: la barra de progreso animaba `width` (ahora `scaleX`), `filter` sobre la foto con zoom, `mix-blend-mode` sobre las luces, `backdrop-filter` en el sello, y todo seguía animándose fuera de pantalla. Solo se carga la foto actual y la siguiente. Los elementos con *parallax* tienen capa propia (`will-change: transform`). Con todas las animaciones de scroll, desplazando ≈ 66 ms/s (escritorio) y 45 ms/s (celular), ~1 ms por cuadro.
- **Animaciones con Motion** (`src/components/scroll-motion.tsx`; `MotionScope` en `src/app/(site)/page.tsx`): `Words` (titulares palabra por palabra), `Sr` (rise/zoom/stamp/stub), `Stagger` (entradas en cadena), `Parallax`, `ScrollX` (cinta); el héroe se aleja al bajar. Con «reducir movimiento» no hay desplazamientos ligados al scroll. Reglas en `DESIGN.md`.
- **Pruebas:** 232 e2e pasan (Chromium, Firefox y WebKit de celular; 4 omitidas). El ayudante `expectHealthyPage` (`tests/e2e/helpers.ts`) ahora ignora las animaciones ligadas al scroll al esperar que «terminen» los fundidos (por definición nunca terminan).
- **Corregido:** al reemplazar una imagen del carrusel desaparecía el mensaje de confirmación (la tarjeta se volvía a montar); desbordes con zoom de texto al 200 %; etiqueta de 11 px.
- **Docker:** se reconstruyó la imagen (`docker compose --env-file .env.docker up -d --build web`).

### Registro 2026-12-06 · Sesiones separadas: sitio (compradores) y panel (personal)

- **Estado:** verificado en local. **Requisitos:** REQ-08 (roles), REQ-12.
- **Problema:** una sola cookie de sesión: entrar al panel dejaba abierta la sesión del sitio y salir de una cerraba la otra; el rechazo por «puerta equivocada» cerraba **todas** las sesiones de la cuenta.
- **Cambio:** dos cookies (`sb-cachorros-auth-token` y `sb-cachorros-staff-token`). `src/lib/supabase/config.ts` (`STAFF_COOKIE_NAME`, `STAFF_PATHS`, `cookieNameFor`), clientes con `scope` en `server.ts`/`browser.ts`, `getStaffUser()`, el proxy refresca la sesión de la zona que corresponde, nueva ruta `POST /admin/salir`, `signOut({ scope: "local" })` en todos los cierres y rechazos.
- **Defecto propio y corregido:** al pasar `/api/admin/comprobante/[code]` a la sesión del personal, un comprador dejó de poder abrir **su propio** comprobante desde «Mis pedidos». Detectado por `tests/e2e/orders.spec.ts`; la ruta ahora prueba la sesión del personal y, si no hay, la del comprador (la RLS decide qué ve cada uno).
- **Comportamiento nuevo:** una sesión de comprador en `/admin` o `/puerta` lleva al ingreso del personal (antes daba 404); un personal **sin el rol pedido** sigue recibiendo 404. **Quien ya estaba logueado en el panel debe volver a ingresar una vez.**
- **Pruebas nuevas** (`tests/e2e/admin-access.spec.ts`): las sesiones no se pisan (entrar/salir de una no toca la otra) y equivocarse de puerta no cierra la del panel. Ajustadas: `admin-panel`, `auth`, `mercadopago`, `tickets`. Resultado contra Docker: 63 pasan (Chromium, Firefox, WebKit de celular) en `auth` + `admin-access`.

### Registro 2026-12-06 · Rediseño del panel de administración

- **Estado:** verificado en local.
- **Cambios:** armazón único `StaffPage` (`src/components/staff-page.tsx`) + `Panel`, `Meter`, `DateTile` (`staff-ui.tsx`); Resumen como tablero (pedidos esperando, próxima noche con cupo, atajos, cifras); Eventos en próximos/anteriores con barra de cupo; editor de evento en dos columnas; Usuarios en una línea por persona; Entradas vendidas con filtros y lista en un bloque; Pedidos con filtros plegables en celular (`filtros=1` en la dirección); **ingreso del personal en pantalla propia** (`/admin/ingresar`) con botón para mostrar la clave.
- **Base:** `20261206120000_admin_event_capacity.sql` (`admin_event_capacity()`: cupo y retenidas por evento en una sola consulta, solo administración). pgTAP `120`.
- **Pruebas:** 277 pasan en Chromium (escritorio y celular) sobre panel, puerta, accesibilidad y responsive; de las 26 que fallaron al principio se ajustaron las pruebas al comportamiento nuevo (404 → redirección al ingreso; ingreso con pantalla propia) y se corrigieron dos detalles (mes de 11 px en el bloque de fecha; la prueba de filtros no abría el panel plegado). Al repetir esos archivos: 139/139.
- **Corregido:** iniciales de usuarios mal calculadas (`«PO»` en vez de `«PD»`).
- **Scripts:** `scripts/capture-admin.mjs` (capturas del panel antes/después con un admin temporal).

### Registro 2026-12-06 · Se quitan los rótulos de «demostración»

- **Qué:** se eliminó el componente `DemoTag` y todos sus usos: «Demostración» en el menú del panel, «Modo demostración» (ingreso del personal y barra de la puerta), «Fotos ilustrativas…», «Foto ilustrativa», «… de ejemplo» en landing, agenda, ficha y galería.
- **Se conserva** «Datos bancarios de ejemplo» en la pantalla de pago: es un aviso de seguridad que solo aparece si falta `PAYMENT_ALIAS`. Se conserva el crédito CC BY de las fotos en el pie (lo exige la licencia).
- **Quedan** dos textos de contenido pendiente (no son rótulos): «Borrador de maqueta» en condiciones y privacidad, y «Descripciones de formatos: texto de ejemplo…» en la landing.
- **Resultados:** 192 e2e pasan en Chromium y celular sobre smoke, accesibilidad, panel, flujos y pedidos, más 126 de pedidos/comprobantes/puerta/seguridad/Mercado Pago (Chromium, celular y Firefox). `catalog.spec.ts:20` sigue fallando por la fecha del seed (ver `ESTADO-ACTUAL.md`, sección 6).

### Registro 2026-12-06 · Documentación de continuidad y pase a producción

- **Estado:** hecho. **Objetivo:** que el proyecto no dependa de ningún chat y que el pase a producción no quede a medias.
- **Documentos nuevos:** `ESTADO-ACTUAL.md` (punto de entrada, arquitectura, pendientes y regla de mantenimiento), `docs/PASE-A-PRODUCCION.md` (runbook), `supabase/prod/` (scripts SQL manuales). Actualizados: `README.md`, `AGENTS.md`, `CLAUDE.md` (nuevo), `.env.example` (reconstruido desde las variables que el código lee), `docs/SEGURIDAD-CHECKLIST.md`.
- **Verificado:** `npx supabase db diff --schema public,storage` → *No schema changes found* (las 14 migraciones reproducen el esquema local) y `migration list` con las 14 aplicadas en local. No hay proyecto remoto vinculado: **las 14 están pendientes en producción**.
- **Huecos que `db push` no cubre, encontrados al auditar:** versiones legales vigentes y salones solo existen en `seed.sql` (sin ellos, el registro falla y no se crean eventos; **no hay pantalla** para ninguno de los dos); la primera cuenta admin hay que arrancarla desde afuera; la migración `hero_slides` siembra fotos de ejemplo; **no existe adaptador de correo de producción** (`MAIL_ADAPTER` solo `mailpit` o `none`); el sitio es no indexable (`robots` en `src/app/layout.tsx`); el proyecto no está bajo Git; no hay `netlify.toml`.
- **Scripts de producción probados en la base local, sin dejar cambios:** `01-referencia.sql` y `02-primer-admin.sql` (abortan si quedó `EDITAR`, rechazan una versión legal «borrador», no crean usuarios, terminan en `rollback` por defecto, idempotentes), `99-verificar.sql` (solo lectura; en local da `FALLA` en los controles 07 y 12 porque el seed trae una versión «borrador» y «Salón de ejemplo»: es lo esperado).
- **Comprobado contra el código al cerrar:** el generador de `next dev` solo reemplaza lo que está *entre* los marcadores de `AGENTS.md` (la sección de entrada para agentes sobrevive); `supabase/config.toml` no define secretos de vault (nada viaja con `db push`); `SUPABASE_URL_INTERNAL` la exigen `compose.yaml` y `/api/health` aunque el acceso a datos caiga a la URL pública (en producción: la misma URL pública); un verificador confirmó que enlaces, rutas, scripts de `npm`, la tabla de 14 migraciones (mismo orden que la carpeta) y las 16 variables de entorno que lee el código coinciden con los documentos, sin secretos ni correos reales. **Ese verificador quedó como script del proyecto: `scripts/verify-docs.mjs` (`npm run docs:check`, sale con código 1 si algo no coincide; probado agregando una migración falsa).**
- **Alineados con las decisiones del propietario:** `PRODUCT.md` (ya no manda rotular imágenes: sin rótulos de «demostración»), `SDD.md` (dos sesiones; devoluciones apagadas por migraciones `20261125231453` y `20261125232013`), `README-LOCAL.md` y `docs/SEGURIDAD-CHECKLIST.md` (dos cookies de sesión).
- **Pendiente:** todo lo de la sección 8 de `docs/PASE-A-PRODUCCION.md`. Requiere decisiones y autorización del propietario.

### Formato de actualización

- Fecha, fase, estado e IDs de requisito.
- Cambios y rutas tocadas.
- Decisiones ratificadas y supuestos abiertos.
- Comandos, entorno, resultados y enlaces o rutas de evidencia sin secretos.
- Bloqueos, recuperación ya intentada y siguiente paso reproducible.
