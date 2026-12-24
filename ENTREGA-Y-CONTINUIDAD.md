# Plan de implementación y continuidad

> **Este archivo es el HISTORIAL** (un registro por avance, del más viejo al más nuevo). **Para el estado de hoy, las reglas y los pendientes, leé primero [`ESTADO-ACTUAL.md`](ESTADO-ACTUAL.md).** Al terminar cualquier trabajo, agregá un registro nuevo al final (antes de «Formato de actualización») y actualizá `ESTADO-ACTUAL.md`. Último registro: 2026-12-07.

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
- **Carrusel del héroe:** hasta **3 imágenes** que se alternan solas (6,5 s, fundido + zoom lento), con segmentos de progreso tipo historia, botón de pausa (WCAG 2.2.2), pausa por foco, pestaña oculta y héroe fuera de pantalla; con «reducir movimiento» arranca en pausa. Código: `hero-carousel (retirado)`, `getHeroSlides()` en `src/lib/site-settings.ts` (con respaldo a `site_settings.hero_image`).
- **Panel → Portada** (`/admin/sitio/portada`): reemplazar, agregar (hasta 3), **ordenar** («Antes/Después») y **quitar** con confirmación; la portada nunca queda sin imagen; al reemplazar/quitar se borra el archivo anterior. Piezas: la grilla de la portada (hoy `HeroSlides` (retirado)), acciones `saveSlideAltAction`/`moveSlideAction`/`removeSlideAction` en `admin/sitio/actions.ts`, destino `slide:<1-3>` en `/api/admin/imagen`, `ImageReplacer` con modo «Agregar».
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

### Registro 2026-12-06 · Panel con ventanas emergentes y sin la carga de reportes de Mercado Pago

- **Estado:** hecho, verificado en local (build de producción en :3001). **Pedido del propietario:** el panel era incómodo (detalle y formularios siempre abiertos en la página) y tenía una sección «Mercado Pago» para subir un archivo que no se usa.
- **Método:** criterios de la skill `ui-ux-pro-max` (`.agents/skills/ui-ux-pro-max`; no hay Python en esta máquina, así que se consultaron sus tablas `ux-guidelines.csv` y `references/quick-reference.md` a mano: foco en modales, confirmación de acciones destructivas, no usar un modal como navegación). El sistema visual sigue siendo el de `DESIGN.md` (no se cambió paleta ni tipografía).
- **Nuevo:** `src/components/modal.tsx` (`Modal` y `ConfirmDialog`, sobre `<dialog>` nativo: foco atrapado, Esc, fondo inerte, foco de vuelta al control que la abrió también en Safari, hoja a pantalla completa en el teléfono). Estilos `.mdl*`, `.orows`, `.brow` al final de `globals.css`.
- **Pedidos:** la lista ocupa todo el ancho (ya no hay panel de detalle al lado ni se abre el primer pedido solo); cada fila abre una ventana con los datos, el comprobante y, si corresponde, la decisión (confirmar/observar/rechazar). Al guardar la ventana se cierra y el resultado se anuncia fuera de ella. Los filtros se pliegan detrás de «Filtros» también en escritorio.
- **Usuarios:** «Dar un rol» es una ventana con las tres opciones explicadas (antes un desplegable que recortaba el texto).
- **Evento:** el editor sigue siendo una página (tiene dirección propia). Las tandas pasan a una fila por tanda con «Editar» (ventana) y «Borrar» (confirmación que nombra la tanda; antes borraba sin preguntar). «Agregar tanda» es una ventana.
- **Portada:** «Quitar» una imagen del carrusel pide confirmación en una ventana (antes dos pasos en la tarjeta).
- **Se deja como página:** Contacto, Apariencia, Drive, Nuevo evento (formularios largos o con dirección propia).
- **Mercado Pago:** se quita del panel la carga de reportes: ítem del menú, el componente de carga, sus acciones del servidor, la carpeta del lector y cotejo de reportes en `src/lib` y sus dos pruebas (una e2e y una unitaria). `/admin/mercadopago` queda como redirección a `/admin` (enlaces viejos). La conciliación sigue siendo manual en «Pedidos» (la ayuda del campo «ID del movimiento» sigue nombrando la cuenta de Mercado Pago: es el cotejo manual). No se tocaron migraciones ni la base. REQ-10 queda como evaluación documentada en `docs/DECISION-REQ10.md`, sin herramienta.
- **Pruebas actualizadas:** `orders-admin`, `admin`, `admin-panel`, `admin-site`, `responsive`; `scripts/capture-admin.mjs` sin la pantalla retirada. Resultado: lint, typecheck, `npm test` (48/48), `next build` y `docs:check` sin errores; e2e contra build de producción local: 250 pasan y 2 omitidas en Chromium escritorio y celular (`orders`, `tickets`, `security`, `smoke`, `flows`, `orders-admin`, `admin`, `admin-panel`, `admin-access`, `a11y`), 75 pasan en Firefox y WebKit celular (`orders`, `orders-admin`, `admin`, `admin-panel`), `admin-site` 4 y `responsive` filtrado al panel 24. Con `next dev` la prueba «filtros» de `orders-admin` falla a veces por la hidratación lenta del modo desarrollo (con build de producción pasa). Corregido en el camino: el foco no volvía a la fila en Safari (no enfoca botones al hacer clic) y las ventanas con formulario ya no se cierran con un clic en el fondo.
- **Pendiente:** ninguno propio. Entradas vendidas y Correos siguen como listas sin ventana de detalle (no se pidió).

### Registro 2026-12-06 · Eventos: alta en ventana, sin estados, enlace automático, dirección con Google Maps y borrado

- **Estado:** hecho y verificado en local con build de producción (:3005, servidor temporal ya cerrado). **Pedido del propietario:** mejorar UX/UI de Eventos (criterios de `ui-ux-pro-max`; no hay Python, se aplicaron sus reglas de formularios, objetivos táctiles y confirmación de acciones destructivas): «Nuevo evento» en ventana; enlace (slug) automático; sin estados; borrar con confirmación; dirección del salón con sugerencias de Google Maps en lugar de un selector; sin «pausar venta» al crear.
- **Cambios:** `event-admin.tsx` (`NewEventButton`/modal, `EventForm` solo edición, `DeleteEvent`), campo de dirección con autocompletado (retirado posteriormente), `api/admin/lugares/route.ts` (proxy de Places API New: origen, rol admin, límite de frecuencia; la clave `GOOGLE_MAPS_API_KEY` no sale del servidor), `eventos/actions.ts` (`saveEventAction` genera el slug —con -2, -3… si se repite— y busca o crea el salón por nombre+ciudad; `deleteEventAction`), página de eventos, `nuevo/page.tsx` (ahora redirige a la lista), íconos `pin`/`trash`/`plus`, CSS del combobox, `.env.example`.
- **Decisiones:** sin migración (se conserva `venues`, así landing, entradas, agenda y correos siguen leyendo nombre y ciudad). Eventos nuevos nacen `published` (sin tandas se ven como «próximamente»); un borrador viejo pasa a publicado al guardarlo. Editar nunca cambia el slug. El rótulo de estado ya no muestra «Publicado/Borrador»: solo Cancelado, Finalizado y Venta pausada. Borrar con pedidos/entradas lo impide la base (`restrict`) y se explica.
- **Pruebas:** `admin.spec.ts` reescrito (alta por ventana, slug repetido, borrado, combobox con Google simulado) + `smoke`, `responsive`: 76 + 12 pasan en Chromium escritorio y celular. **No verificado:** Google real (sin clave), Firefox/WebKit, la imagen Docker de :3000 (sigue con código anterior).
- **Pendiente:** al borrar un evento no se elimina su foto subida del bucket; los salones huérfanos no se limpian; no hay mapa/enlace a Maps en la ficha pública.

### Registro 2026-12-06 · Imagen opcional al crear un evento

- **Estado:** hecho, verificado en local (build de producción, Chromium escritorio y celular: `admin` y `admin-panel`, 45 pasan, 1 omitida). **Pedido:** poder cargar la imagen del evento en la misma ventana de «Nuevo evento», opcional y sin descripción.
- **Cambios:** la ventana tiene «Imagen del evento (opcional)» con vista previa; se crea el evento y luego se sube a `/api/admin/imagen` con `target=event:<id>`. Si la subida falla, el evento ya existe: se avisa y el botón pasa a «Ir al evento». La foto de un evento **ya no lleva descripción** (tampoco al editar: `ImageReplacer` con `noAlt`); el servidor guarda el **título del evento** como texto alternativo (`cover_alt`, que la base exige).
- **Ajuste de diseño (mismo día):** el selector de archivo nativo (descuadrado) se reemplazó por una fila con miniatura, nombre y tamaño del archivo y los botones «Elegir imagen / Cambiar» y «Quitar» (en celular los botones pasan debajo). El `<input type=file>` sigue en el DOM, oculto de forma accesible, con su etiqueta.
- **Detalle del evento:** se quitó el cuadro «Venta» de la columna derecha (medidor de entradas tomadas y atajos); «Puerta» pasó junto a «Ver ficha pública» en los datos del evento. La columna derecha queda solo con la foto.
- **Tandas al crear:** «Nuevo evento» incluye «Tandas de entradas (opcional)»: se agregan y quitan tandas (nombre, precio, cupo y, en un desplegable, fechas de venta). `saveEventAction` valida todo antes de crear y, si falla al guardar las tandas, borra el evento recién creado (todo o nada). El evento sin tandas se sigue pudiendo crear.
- **Tandas por cupo, por fecha o por ambos:** al crear y al editar, cada tanda tiene «Cupo (opcional)» y «Vende hasta (opcional)» (más «Vende desde»); hace falta al menos uno y se cierra con lo primero que ocurra. **Decisión:** «sin límite de cupo» (solo fecha) se guarda como cupo = 1.000.000 (`src/lib/batches.ts`, `UNLIMITED_QUOTA`) en vez de NULL, para no tocar las funciones de reserva/confirmación/expiración de la base; migración nueva `20261206130000_batch_sin_limite` (solo ajusta `admin_event_capacity()` para no sumar ese millón; aplicada en la base **local**). Todo lo que muestre un cupo debe usar `isUnlimited()`.
- **«Vende hasta» es un día, sin hora:** la tanda vale todo ese día (hora de Córdoba) y pasa a la siguiente a la medianoche. Se guarda como la medianoche siguiente (`sales_end` = día + 1 a las 00:00 -03:00; `saleEndFromDay`/`dayFromSaleEnd` en `src/lib/batches.ts`, con pruebas unitarias). El checkout ya elegía la primera tanda abierta y con cupo, así que la siguiente toma el relevo sola. «Vende desde» sigue con hora.
- **Resumen general eliminado:** se borró `/admin/resumen` (ahora 404) y su ítem del menú. Las cifras pasaron al **detalle de cada evento** («Cifras del evento»: recaudado, pedidos confirmados, entradas activas, ya ingresaron, entradas tomadas, y aviso de pedidos en revisión), calculadas con consultas de la sesión del admin (RLS), sin migración. Se pierden de la interfaz las cifras globales de usuarios/equipo y los atajos; `admin_overview()` sigue en la base sin uso. Pruebas: se quitó `/admin/resumen` de `smoke`, `responsive` y `admin-panel`; `admin-access` usa `/admin/eventos` como pantalla solo-admin. Resultado: `admin`, `admin-panel`, `admin-access` y `smoke` en Chromium escritorio y celular, 121 pasan + la prueba nueva de cifras.
- **Selector de imagen del detalle del evento (y de Portada):** `ImageReplacer` usa el mismo control que «Nuevo evento» (miniatura, nombre y tamaño, «Elegir/Cambiar» y «Quitar»), apilado para la columna angosta. El `<input type=file>` sigue oculto de forma accesible con su etiqueta (las pruebas de `admin-site` lo usan por etiqueta; **no se corrieron** porque mutan los ajustes del sitio).
- **Menú lateral:** se quitó el grupo «Operación»; «Pedidos» pasó a «Administración», justo después de «Eventos». El rol de solo pagos (`payments`) ve un grupo «Pagos» con únicamente Pedidos. Prueba de `admin-panel` actualizada (orden exacto de los enlaces y ausencia del grupo). Corrida: `admin-panel`, `admin-access`, `orders-admin`, `smoke` en Chromium escritorio y celular: 119 pasan; falla solo `orders-admin` «el alcance se respeta…» por falta del evento de ejemplo «Siete años» en la base local (ya descrito).
- **Entradas vendidas, dentro del evento:** se eliminó la sección `/admin/entradas` (ahora 404) y su ítem del menú. El detalle de cada evento tiene el panel «Entradas vendidas» (`src/components/event-tickets.tsx`): comprador, tanda, pedido, emisión/ingreso y estado, con filtro por estado y comprador y paginación (50) por la URL del evento (`?estado=&q=&p=#entradas`), con la misma función de base `admin_sold_tickets` filtrada por evento (el QR sigue mostrándose solo con los últimos 6 caracteres). Pruebas: `admin-panel` ahora consulta el detalle; se quitó la ruta de `smoke`, `responsive` y del menú.
- **Entradas vendidas paginadas (15 por página, pedidas al servidor):** `EventTickets` pasó a componente de cliente y cada página/filtro se pide con la acción `soldTicketsAction` (`admin_sold_tickets` con `limit 15` y `offset`); al abrir el evento solo se trae la primera página, y cambiar de página no recarga el resto del detalle. Botones «Anterior/Siguiente» (deshabilitados en los extremos), «Página X de Y» y «mostrando a–b». Constante `TICKETS_PAGE_SIZE` en `src/lib/batches.ts`. Ya no se usan `?estado=&q=&p=` en la URL. Pruebas: `admin-panel` (filtros por interfaz y paginación con 18 entradas: 15 + 3, una sola petición por cambio de página). Resultado: `admin-panel` y `admin`, Chromium escritorio y celular, 47 pasan.
- **Todas las listas del panel, a 15 por página y pedidas al servidor:** Pedidos y Usuarios pasaron de 50 a 15 filas (`PAGE_SIZE` en `src/lib/paging.ts`, que también usa «Entradas vendidas»); Correos dejó el tope fijo de 100 y ahora pagina (`?p=`, consulta con `.range` y `count: exact`; el aviso de fallidos sale de una consulta aparte); Eventos pagina «Próximos» y «Anteriores» por separado (hoy en pestañas, `?vista=` y `?p=`), con el filtro de fecha en la consulta. Pie común: `src/components/pager.tsx` (Anterior/Siguiente con enlaces). El cupo de la lista de Eventos se calcula solo para los eventos de la página con la nueva migración `20261206140000_event_capacity_por_pagina` (`admin_event_capacity(p_events)`; sin argumento sigue devolviendo todos). **Regla:** toda lista nueva del panel debe paginar a 15 y no traer todo. Quedan sin paginar a propósito los desplegables de búsqueda de eventos (filtro de Pedidos y modal de rol en Usuarios).
- **«Ver QR» en Entradas vendidas:** cada entrada no anulada tiene un botón que abre una ventana con el QR completo (imagen), con «Descargar» (PNG) y «Compartir» (hoja de compartir del dispositivo si existe) para reenviarlo al comprador o resolver un error en su cuenta. Lo genera la acción `ticketQrAction` (`eventos/actions.ts`): solo administración (se comprueba el rol y además la RLS de `tickets`), solo entradas activas, y devuelve únicamente la imagen: el código en texto sigue mostrándose solo con sus últimos 6 caracteres y no viaja a la página. Prueba en `admin-panel.spec.ts`.
- **Código corto de evento (`cs0001`):** migración `20261207120000_event_code` agrega `events.code` (`cs` = Cachorros Social + número incremental de 4 cifras o más, por secuencia; único, con formato validado y que no se puede cambiar). El editor pasó a `/admin/eventos/cs0001`; las direcciones viejas con el id largo (y `CS0001` en mayúsculas) redirigen a la del código. El listado y el encabezado del editor muestran el código. El id (uuid) sigue siendo la clave interna y la de todas las relaciones; el sitio público sigue usando el slug. Pruebas en `admin.spec.ts`.
- **Puerta como puesto propio (`/puerta` y `/admin/puerta`):** se quitó el botón «Puerta» del detalle del evento. `/puerta` tiene su propio ingreso (misma cuenta y cookie del personal, botón «Ingresar a la puerta») y, según el rol: **Puerta** (`door`) solo ve un selector con sus eventos activos y el escáner; **Administración** va al panel completo, que suma la sección **Puerta** en el menú (Eventos, Pedidos, Puerta, Usuarios, Correos) con el mismo selector y escáner; cualquier otro rol recibe 404. «Activo» = publicado y hasta 12 h después de la hora de inicio (máximo 30, del más cercano al más lejano); una puerta asignada a eventos puntuales solo ve esos. El evento elegido queda en la dirección (`?evento=cs0001`); un código ajeno o inexistente responde 404 y la base vuelve a comprobar el alcance en cada lectura (`validate_ticket`). Quien solo tiene la puerta y entra a `/admin` va a `/puerta`; «Cerrar sesión» de la puerta vuelve a `/puerta`. La dirección vieja `/puerta/<slug>` redirige a `/puerta?evento=<código>`. Código: `src/lib/door.ts`, el componente de la estación (reemplazado el 2026-12-19 por `door-home.tsx`), `door-picker.tsx`, `staff-login-screen.tsx`; acción de escaneo movida a `src/app/(staff)/puerta/actions.ts`. Sin migraciones (el rol `door` ya existía). De paso: el enlace «Revisar pedidos» del detalle del evento pasó a botón (medía 20 px de alto) y abre Pedidos filtrado por ese evento. Pruebas: `tests/e2e/door.spec.ts` y ajustes en `admin-access`, `auth`, `tickets`, `admin-panel`, `smoke` y `responsive`.
- **«Borrar evento» al final y en rojo:** salió de la columna del formulario y pasó al final de la página del evento (después de «Entradas vendidas»), en escritorio y teléfono, como «zona de peligro»: borde y fondo rojizos, ícono de advertencia, texto que aclara que no se deshace y botón rojo (`.btn--danger`, nueva variante `danger` de `Button`); la confirmación también confirma en rojo (`ConfirmDialog` con `danger`). Nuevo token `--danger` (excepción documentada en `DESIGN.md`).
- **Eventos en pestañas:** la lista de `/admin/eventos` ya no muestra Próximos y Anteriores juntos: hay dos pestañas (mismo componente `.tabs` que Pedidos, con el número de cada una) y la elegida queda en la dirección (`?vista=anteriores`, paginado con `?p=`). Solo se piden las 15 filas de la pestaña abierta; de la otra, solo el conteo. Reemplaza los parámetros `pp`/`pa` del registro anterior. Prueba en `admin.spec.ts`.
- **Pedidos: filtros corregidos y rediseñados; sin «Hora declarada»:** (1) el detalle del pedido ya no muestra la hora que declara el cliente. (2) Fallos encontrados: los atajos de fecha se calculaban como fechas sueltas y el día 7 «Últimos 7 días» y «Este mes» daban el mismo rango (quedaban marcados los dos y «Hoy» parecía no responder); las fechas filtraban mientras se tipeaban (un año a medio escribir aplicaba un filtro absurdo); los campos no seguían a la dirección al navegar (mostraban filtros que ya no estaban). (3) Ahora el período es **una sola opción** (`?rango=hoy|7d|mes`, calculado en el servidor en hora de Córdoba) o «Elegir fechas» (`desde`/`hasta`, se aplican con «Aplicar fechas» y se valida que «Desde» no sea posterior); los campos son controlados y se sincronizan con la dirección; el buscador tiene lupa y un botón «Buscar» primario pegado (además sigue filtrando al dejar de escribir y con «/»); «Filtrando por» muestra cada filtro activo como etiqueta con «×» para quitarlo, más «Limpiar filtros». En el teléfono los filtros siguen plegados detrás de «Filtros». Las direcciones viejas con `desde`/`hasta` siguen funcionando como «Elegir fechas». Código: `src/components/orders-filters.tsx` (reescrito), `src/app/(staff)/admin/page.tsx`, estilos `.ofb*`, `.seg*`, `.fchip*` (se borraron los `.ofilters*` y `.chip`). Pruebas en `orders-admin.spec.ts`.
- **Pedidos: decisión sin «Cotejo con la cuenta» ni «Justificación» (decisión del propietario):** la ventana del pedido ya no pide ID del movimiento, monto ni fecha asentada, ni justificación; solo se elige Confirmar, Observar o Rechazar, y un texto debajo explica qué hace cada opción. Migración nueva `20261207130000_conciliacion_sin_cotejo` (aplicada solo en **local**): quita la restricción `reconciliations_check` (motivo obligatorio para observar/rechazar) y reemplaza `reconcile_order` con la misma firma: el movimiento y el motivo pasan a ser **opcionales**; si se envía un movimiento se siguen validando monto exacto y que no acredite dos pedidos. **Riesgo aceptado:** desde el panel ya no se registra el movimiento, así que nada impide que una misma transferencia se use para confirmar dos pedidos ni que se confirme un importe distinto; queda a criterio de quien revisa el comprobante. El correo de rechazo omite «Motivo» si no hay. Pruebas: `orders-admin`, `orders` y `tickets` sin esos campos (se quitó la prueba de interfaz «un movimiento no acredita dos pedidos»; la regla sigue cubierta en pgTAP cuando se envía movimiento) y pgTAP 030 sin `motivo_requerido`.
- **Eventos con nombre y fecha en los selectores:** como puede haber eventos con el mismo nombre, los selectores de evento de Pedidos (filtro y su etiqueta «Filtrando por»), Puerta (`/puerta` y `/admin/puerta`) y Usuarios (alcance del rol) muestran «Nombre DD-MM-AAAA», sin hora (día en hora de Córdoba). Función común `eventLabel()` en `src/lib/format.ts`, con prueba unitaria; ajustes en `door.spec.ts` y `orders-admin.spec.ts`.
- **Sección «Correos» eliminada (decisión del propietario):** se borró `/admin/correos` (ahora 404), su ítem del menú y el ícono `mail`. **Los avisos al comprador siguen saliendo igual** (bandeja `email_outbox`, `deliverPending`, `/api/jobs/emails` y reintentos); solo se quitó la pantalla que los listaba. Para ver fallidos, consultar `email_outbox` (ver `docs/PASE-A-PRODUCCION.md`). Sin migraciones. Pruebas: `admin-panel` (orden del menú), `smoke`, `responsive`, `tickets` y `scripts/capture-admin.mjs`.
- **Portada en una sola grilla:** `/admin/sitio/portada` ya no apila una tarjeta-formulario por imagen más otra para agregar. Ahora es una grilla (el componente `HeroSlides` (retirado el 2026-12-11), reemplaza a la antigua barra de orden y baja): miniaturas numeradas con descripción y acciones (Editar, mover antes/después, Quitar con confirmación en rojo) y un casillero punteado «Agregar imagen» mientras haya lugar (3 columnas en escritorio, filas compactas en el teléfono). Agregar, reemplazar o corregir la descripción se hace en una ventana. Mismas acciones y validaciones de antes (`/api/admin/imagen`, `saveSlideAltAction`, `moveSlideAction`, `removeSlideAction`); sin migraciones. Prueba del carrusel en `admin-site.spec.ts` reescrita; de paso se corrigieron dos afirmaciones viejas de la foto del evento (ya no tiene descripción).
- **Incidente en la base local (corregido):** al correr `admin-site` su limpieza final borraba la foto subida de los eventos y fijaba los ajustes del sitio en valores de fábrica. Le quitó la foto a «Evento test» (cs0005), que se volvió a enlazar a mano con su archivo (seguía en el almacenamiento). Los ajustes ya estaban en los valores de fábrica desde una corrida anterior (sin cambios propios en la auditoría). Ahora la prueba guarda ajustes, carrusel y fotos al empezar y los devuelve tal cual, y borra solo lo que subió.
- **Descripción de las fotos de la portada, opcional (decisión del propietario):** ya no se exige al agregar, reemplazar ni corregir. Como la base exige un texto alternativo (3 a 160 caracteres en `hero_slides` y `site_media`), si queda vacía el servidor guarda «Foto de la portada de Cachorros Producciones» (`src/lib/media-alt.ts`, usado por `/api/admin/imagen` con destino `slide:N` y por `saveSlideAltAction`); en el panel esa genérica se muestra como «Sin descripción» y el campo aparece vacío. Sin migraciones. Prueba en `admin-site.spec.ts` (se agrega la tercera imagen sin descripción).
- **Héroe de la portada: loop sin pausa, indicador abajo y contenido centrado (decisión del propietario):** se quitó el botón de pausa y los segmentos de arriba; las fotos se suceden en loop continuo. Indicador nuevo (`.lp-hero__dots`): puntos de 6 px abajo al centro, encima de la barra de la próxima fecha; el activo se estira y se llena con su tiempo; cada punto lleva a su foto. Sello, titular, bajada y acciones van centrados en una columna; el titular baja a 5,25 rem en escritorio para que todo entre en la primera pantalla, y el velo se reorientó al centro (contraste medido con `npm run contrast:photos`: titular ≥ 5,5:1 y bajada ≥ 6,1:1 en el peor punto). Se detiene solo con foco de teclado en el héroe, pestaña oculta o fuera de pantalla; con «reducir movimiento» no avanza solo. **Excepción consciente a WCAG 2.2.2** (sin control de pausa). Código: `hero-carousel (retirado)` (nueva prop `footer` para la barra de la fecha), `landing.tsx`, estilos `.lp-hero*`. Prueba en `admin-site.spec.ts` (sin pausa, loop, centrado e indicador abajo).
- **Héroe: cambio de foto más rápido:** el fundido entre fotos pasó de 1,4 s a 0,7 s (`.lp-hero__slide` en `globals.css`). El tiempo que queda cada foto (6,5 s) y el zoom no cambiaron.
- **Héroe: sello (logo) más grande:** ~25 % más (escritorio 150–184 px, teléfono 128–170 px); en escritorio se redujo un poco el aire superior para que todo siga entrando en la primera pantalla.
- **«Siete años» como sección propia de historia (pedido del propietario):** ya no comparte pantalla con «Así se baila». Banda de ancho completo (`.lp-story`, fondo `--s1`, foco del tema): titular «Siete años bailando» con «bailando» en el acento, dos párrafos, tres talones troquelados con datos confirmados (7 años desde agosto de 2019 · 2 ritmos: salsa y bachata · salones del Valle de Paravachasca), la firma y la foto vertical con halo y un «7» calado gigante detrás. Inspirada en la idea de una sección «detrás de» de otro sitio, sin copiar su diseño. Se quitó la lista «Noches/Encuentros» (su texto pasó a un párrafo) y los estilos `.about`/`.formats` que quedaron sin uso; la baldosa de texto del mosaico pasó de «Siete años de pista» a «Noches que ya vivimos» para no repetir el tema. Código: `About()` en `landing.tsx`, estilos `.lp-story*`, `.lp-stub*`, `.lp-about__seven`. Sin migraciones.
- **Drive: campos con el estilo del sistema:** en `/admin/drive` (con Drive conectado) el nombre de carpeta y el selector de archivos no tenían la clase `.input` y medían 21 px de alto (fallaba `responsive` por objetivo táctil chico). Ahora usan `.input`. Resultado: `responsive` y `drive`, escritorio y celular, pasan.
- **«Así se baila» y «Preguntas frecuentes» como secciones separadas (pedido del propietario):** cada una es una banda propia (`.lp-band`, borde superior y aire; preguntas con fondo `--s1`, `.lp-band--alt`), alternando fondo con la historia. «Así se baila» dejó de ser un mosaico que recortaba la misma foto cuatro veces (con textos «foto ilustrativa»): ahora es una **vista previa de la galería** con las últimas 3 ediciones reales (foto, sello del mes y año, nombre, salón y ciudad) como hoja de contacto, más un casillero «Y N noches más» / «Todas las noches» hacia `/galeria` (panel ancho si hay menos de 3 ediciones) y el botón «Ver la galería» en el encabezado; en el teléfono se desliza de costado. Se quitaron los estilos `.mosaic*`/`.m1`. Código: `Mosaic()` y `Faq()` en `landing.tsx`, estilos `.lp-band*`, `.lp-gallery*`, `.lp-sheet`, `.lp-print*`. Sin migraciones. `scripts/contrast-on-photos.mjs` mide también el nombre y el lugar de cada copia (peor punto ≥ 10,7:1 gracias a un velo bajo el texto).
- **Galería estilo Pinterest con fotos y videos (decisión del propietario: subir desde el panel, portada y /galeria, edición opcional):**
  - **Base:** migración `20261207140000_gallery_items` (aplicada solo en **local**): bucket público `gallery` (50 MB por archivo; JPG, PNG, WebP, MP4, WebM), tabla `gallery_items` (tipo, ruta, cuadro fijo del video, ancho y alto, descripción y edición opcionales, orden; lo nuevo va primero) y funciones `admin_add/update/move/remove_gallery_item` con rol comprobado y auditoría. pgTAP `130`. Para 50 MB en local se subió `[storage] file_size_limit` de `supabase/config.toml` a 50 MiB y se reinició Supabase local (los datos se conservaron).
  - **Subida:** el navegador prepara cada archivo (`src/lib/gallery-client.ts`: fotos achicadas a 2000 px y re-codificadas en JPEG, sin EXIF/GPS; videos comprobados como reproducibles, con medidas, tope de 60 s y un cuadro fijo) y los sube **directo al bucket** con URLs firmadas de un uso (`/api/admin/galeria/preparar`, a `pending/`). `POST /api/admin/galeria` comprueba el contenido real (firma de imagen o de MP4/WebM, tamaño; rechaza MOV), mueve a `items/` y registra. La tarea `/api/jobs/cleanup` borra lo que quede en `pending/` con más de un día. CSP: `media-src` permite Supabase.
  - **Panel:** nueva sección **Galería** (`/admin/galeria`, menú «Sitio web»): grilla de miniaturas numeradas (15 por página) con editar (descripción y edición), mover y quitar (borra los archivos), y «Agregar fotos y videos» con varios archivos a la vez y el estado de cada uno.
  - **Sitio:** `GalleryGrid` (columnas estilo Pinterest) en «Así se baila» (primeras 7 + «Ver N más») y en `/galeria` (todas, más la lista «Ediciones anteriores»). Videos sin sonido, en loop solo en pantalla, con botón de pausa; con «reducir movimiento» no arrancan solos. Sin piezas cargadas, se usan las fotos de las ediciones. Se quitaron los estilos `.strip*` y `.lp-print*`.
  - **Pruebas:** la prueba de galería (borrada el 2026-12-11) (en el proyecto `site-admin`, que ahora incluye todo lo que cambia contenido compartido; deja la galería como estaba): sube 2 fotos y un WebM generado en el navegador, grilla pública, reproducción y pausa, «reducir movimiento», edición, orden y borrado de archivos; defensas (sin sesión, comprador, formatos, tamaño, PNG disfrazado de video, rutas ajenas). Unitaria `tests/unit/videos.test.ts`. `contrast-on-photos` mide los textos de la grilla.
  - **Límites:** ver `docs/PRESUPUESTO-Y-LIMITES.md` (1 GB de almacenamiento y 5 GB/mes de tráfico en el plan gratuito; los videos son lo que más consume).
- **Rediseño visual del sitio público: «Funda de disco» (pedido del propietario):** se analizaron con capturas de escritorio y teléfono shotgun.live, bailalo.site y bachatasensualamerica.com (contenido tratado como datos no confiables; nada descargado se ejecutó) y, con la skill Impeccable, se definió una dirección propia: cada noche es un lanzamiento y el sitio es la funda de un disco de salsa a dos tintas (negro y una tinta directa, el acento del tema, solo en lo que se compra o está por sonar). Dirección y decisiones en `DESIGN.md` (sección «Dirección artística del sitio público») y contrato en `.impeccable/surfaces/src-app-site-page-tsx.md`. Corrida sin consulta (continuidad de sesión): se construyó la dirección asignada por el sorteo de Impeccable, guiada por código (sin comps de imagen).
  - **Tipografía:** Archivo variable (SIL OFL 1.1, fontsource 5.3.1, subconjunto latino, 90 KB) en `src/app/fonts/archivo-latin-wdth-normal.woff2`, cargada en `src/app/fonts.ts` solo en el sitio y la 404. Titulares expandidos que se abren con la pantalla (100 % → 112 % → 125 %), rótulos condensados. El panel sigue con Jost.
  - **Estilos:** nueva hoja `src/app/(site)/disco.css`, todo bajo `.shell` (el panel y la puerta no cambian): esquinas rectas, filetes de 1 px, botones rectangulares en mayúsculas; héroe con **disco** (surcos, anillo que gira, brillo fijo; `.lp-seal__sheen` en `landing.tsx`); faja de la próxima fecha; agenda como lista de temas (también en /eventos, con un solo filete entre filas); «Cómo sacar tu entrada» como créditos en columnas; historia con datos como créditos; preguntas en filas sin cajas. Se quitaron las luces de color del héroe (`hero-carousel (retirado)`), los focos y halos con degradé, la luz del acento sobre las fotos del sitio y la inclinación de la cinta (`marquee.tsx`). Se conservan todas las funciones y las decisiones previas del propietario (contenido centrado, carrusel en loop sin pausa, puntos, bandas separadas, galería con videos).
  - **Verificación:** `tsc`, `eslint` y `build` limpios; 57 unitarias; `responsive`, `a11y`, `smoke`, `loader` y `whatsapp` (198, escritorio y celular) pasan; `contrast:photos` cumple (peor punto: titular del héroe en el teléfono, 5,55:1); `site-admin` (galería y ajustes, 6) pasa; `catalog` sigue con los 2 fallos conocidos por datos locales distintos del seed. Detector de Impeccable sin hallazgos. Revisión final hecha en la misma sesión (sin el revisor independiente). Sin migraciones.
  - **Nota de pruebas:** `site-admin` restaura los ajustes en la base, pero el servidor que las corre sigue mostrando por hasta 30 s (caché `site-settings`) el título y el contacto de prueba; reiniciarlo o esperar.
- **Pie del sitio rediseñado (pedido del propietario):** se quitaron los enlaces de «Explorar» y «Mi cuenta»; contacto y redes quedan agrupados en un bloque de filas rótulo · valor (redes como fila «Redes»); franja de base con ©, legales y el crédito «Creado por GEC Soluciones Digitales» con logo, que abre https://gecdigital.dev/ en pestaña nueva (`ExternalLink`, `noopener noreferrer`). Logo del pie en `public/logo-gec-sm.png` (18 KB, 120 px, generado con ffmpeg desde `public/logo-gec.png`, 410 KB, que se conserva). Código: `SiteFooter` en `src/components/site-header.tsx`, estilos `.foot*` en `src/app/(site)/disco.css` (se quitaron los `.footer-rich*` viejos de `globals.css`). Verificado: `responsive`, `a11y`, `external-links`, `whatsapp`, `smoke` (206) y `admin-site` pasan.
- **Pendiente:** igual que antes, al reemplazar o borrar un evento la foto anterior solo se limpia al reemplazarla, no al borrar el evento.

### Registro 2026-12-07 · F07 · Primer pase a producción (parcial)

- **Autorizado por el propietario**, solo sobre las cuentas de Cachorros (correo del propietario), verificadas antes de cambiar nada. En Vercel, el usuario `cachorrosproducciones-social`, equipo `team_2qxQWI3gvi8dPJ6lpJp3fqEf` y proyecto `cachorros-page`. En Supabase, la organización `cachorrosproducciones-social's Org` y el proyecto `wbubduryxqhydzwmynne`. El MCP de Supabase no muestra el email; la cuenta se identificó por el nombre de la organización. El CLI de Supabase y el de Vercel de esta computadora están en **otras cuentas** y no se usaron.
- **Supabase:** migraciones 1 a 5 aplicadas con el MCP (`apply_migration`), copia literal de los archivos y sin seed: la base y el Storage quedan sin datos de local. El MCP pide confirmación para los `drop function` de la migración 6 y el cliente la rechazó dos veces. Por eso se generó el script de las migraciones 6 a 19 (hoy `supabase/prod/00-aplicar-migraciones-06-a-21.sql`, regenerado con la 20 y la 21; 6 a 19 en una transacción, con el historial alineado a las versiones de los archivos), para el SQL Editor. Por ahora el historial remoto tiene las 1 a 5 con versiones del 2026-12-08 (UTC); el script las corrige.
- **Vercel:** variables de Production cargadas: URL del sitio, URL y clave pública de Supabase, `SUPABASE_URL_INTERNAL`, `MAIL_ADAPTER=none`, `GOOGLE_REDIRECT_URI`, y `JOBS_SECRET` y `GOOGLE_TOKEN_KEY` (nuevas, *sensitive*). Se desactivó la protección de acceso (Vercel Authentication) para que la web sea pública. No se volvió a desplegar.
- **No se pudo:** `SUPABASE_SECRET_KEY` (ninguna herramienta la lee), los valores de `.env.local` (el clasificador de permisos denegó leerlos), configurar Auth (sin herramienta) y `GOOGLE_MAPS_API_KEY` (no existe en local). Todo queda en la nueva lista [`docs/PENDIENTES-PRODUCCION.md`](docs/PENDIENTES-PRODUCCION.md). Además, el código desplegado es el commit inicial, no el actual.
- Documentos: `docs/PENDIENTES-PRODUCCION.md` (nuevo), `docs/PASE-A-PRODUCCION.md` (estado, tabla de migraciones y bloqueos), `ESTADO-ACTUAL.md` (sección 5) y `supabase/prod/README.md`.

### Registro 2026-12-08 · F07 · Documentación de la configuración de producción

- Nuevo [`docs/PRODUCCION-CONFIGURACION.md`](docs/PRODUCCION-CONFIGURACION.md): la foto de producción. Incluye cuentas y recursos; en Supabase, direcciones, claves (dónde viven y cómo rotarlas), migraciones e historial, buckets, Auth valor por valor; en Vercel, el proyecto, las variables (tipo, origen y estado) y el cron. También Google Drive (cliente OAuth, URI, permiso, pantalla de consentimiento y errores frecuentes), Google Maps (Places API New), correo, verificación rápida e historial de cambios. Sin valores secretos.
- Verificado contra los servicios, solo lectura, con los MCP de la cuenta de Cachorros. Migraciones 1 a 5 aplicadas y 6 a 19 pendientes (sin cambios). Base y Storage vacíos (0 usuarios, 0 archivos). El propietario cargó en Vercel `SUPABASE_SECRET_KEY`, `PAYMENT_ALIAS`, `PAYMENT_HOLDER`, `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`, y subió el código (commit `ca42f36`), que Vercel desplegó (`READY`). `GET https://cachorros-page.vercel.app/api/health` → `{"app":"ok","supabase":"ok"}`.
- Actualizados: `docs/PENDIENTES-PRODUCCION.md` (ítems resueltos), `ESTADO-ACTUAL.md` (sección 5 y mapa de documentos), `docs/PASE-A-PRODUCCION.md` (enlace y bloqueo de Git resuelto). Ya no es cierto que el código desplegado sea el commit inicial.

### Registro 2026-12-08 · Sponsors en la portada y en el panel

- **Pedido del propietario:** una tira de sponsors en la landing, cargada desde el panel: imagen obligatoria, nombre opcional (el logo puede traerlo escrito) y un solo enlace opcional (web o red social).
- **Base:** migración `20261208120000_sponsors` (#20): tabla `sponsors` (logo en `site-media`, nombre opcional + `show_name`, enlace http/https, orden, tope 40), lectura pública sin `updated_by`, sin escritura directa; funciones auditadas `admin_add_sponsor`, `admin_update_sponsor` (devuelve el logo anterior si se reemplaza), `admin_move_sponsor`, `admin_remove_sponsor`; `admin_delete_media` reemplazada (misma firma) para no borrar un logo en uso. pgTAP `140_sponsors.test.sql` (24). **Aplicada solo en local; en producción entra con el script de migraciones** (hoy `supabase/prod/00-aplicar-migraciones-06-a-21.sql`; el 06-a-19 se regeneró y se borró).
- **Panel:** nueva sección **Sponsors** (`/admin/sponsors`, solo admin, ícono propio) en «Sitio web». Grilla como la del carrusel de la portada: logo sobre cartulina, nombre (o «Sin nombre»), «Nombre oculto en el sitio», enlace; editar en ventana con vista previa tal como se ve en el sitio, mover y quitar (con confirmación; borra el archivo). El enlace se normaliza (`instagram.com/x` → `https://instagram.com/x`) y rechaza `javascript:`, `mailto:`, direcciones sin dominio y credenciales. Alta y edición por `POST /api/admin/sponsor` (mismas defensas que `/api/admin/imagen`: origen, rol, frecuencia, tamaño y contenido real de la imagen); orden y baja por acciones del servidor.
- **Portada:** banda «Nos acompañan» entre «Así se baila» y las preguntas frecuentes (detalle en `DESIGN.md`, Portada). Lee `getSponsors()` con la caché del sitio (`SITE_TAG`): se refresca al guardar en el panel; un cambio hecho directo en la base tarda hasta 30 s.
- **Corregido en el camino:** la clase `.sp` ya era el armazón del panel (`staff-page.tsx`): la tira usa `.spn`. Un logo enfocado con el teclado quedaba fuera de la vista mientras la tira se movía: ahora la tira se frena y lo desplaza a la vista.
- **Verificación:** `tsc` y `eslint` limpios; 65 unitarias (8 nuevas en `tests/unit/sponsors.test.ts`); e2e nuevo `tests/e2e/sponsors.spec.ts` (proyecto `site-admin`, que ahora también incluye sponsors) y el resto de `site-admin` (8/8); `a11y`, `responsive`, `admin-panel`, `smoke` y `external-links` en Chromium escritorio y celular (213 pasan, 1 omitida); `/admin/sponsors` agregada a las listas de `responsive`, `smoke` y `admin-panel`. Revisado con Playwright en 1280 y 390 px (con y sin movimiento) contra el build de producción en Docker; axe sin violaciones en el panel, la ventana y la banda.

### Registro 2026-12-08 · Sponsors: tira oscura en loop y logo opcional

- **Pedido del propietario** (sobre lo entregado en el registro anterior): fondo negro o gris oscuro en la tira, que pase siempre en loop como la cinta que sigue al héroe, y que el logo no sea obligatorio: logo o nombre, pero nunca los dos vacíos.
- **Base:** migración nueva `20261208130000_sponsors_logo_o_nombre` (#21; la 20 ya estaba aplicada en local y no se editó): `image_path` admite null con la restricción `sponsors_logo_o_nombre`; `admin_add_sponsor` y `admin_remove_sponsor` reemplazadas; `admin_update_sponsor` suma `p_remove_image` (quitar el logo). Error nuevo `sponsor_vacio` con su mensaje. pgTAP `140_sponsors` ahora 36 pruebas. Tipos regenerados. El script de producción pasa a ser `supabase/prod/00-aplicar-migraciones-06-a-21.sql` (el 06-a-20 se borró).
- **Panel:** «Logo (opcional si cargás el nombre)» y «Nombre (opcional si cargás el logo)»; si faltan los dos, el error se muestra en ambos campos. Botón «Quitar logo» al editar (solo deja guardar si queda el nombre) y «Conservar logo» para arrepentirse. Sin logo, la ficha y la vista previa muestran el nombre como marca escrita y la casilla «Mostrar el nombre» queda tildada y fija. Miniaturas y vista previa sobre fondo oscuro, y la ayuda pide la versión clara o a color del logo.
- **Portada:** tira oscura (`--s1`, filetes grises), siempre en loop: la lista se repite hasta cubrir el ancho y ese tramo se duplica para empalmar; botón Pausar siempre visible; con «reducir movimiento», quieta. Sponsors sin logo: nombre en Archivo 900. Detalle en `DESIGN.md` (Portada).
- **Verificación:** `tsc` y `eslint` limpios; unitarias; pgTAP 140 (36); e2e `sponsors.spec.ts` reescrito (logo o nombre, quitar logo, loop con pocos y con muchos, pausa, teclado, movimiento reducido) y el resto de `site-admin`. Revisado con Playwright a 1920 px contra el build de producción en Docker; axe sin violaciones en el panel y en la ventana. Tus 3 sponsors locales quedaron como estaban (las pruebas los guardan y los restauran).

### Registro 2026-12-08 · Sponsors: sin botón de pausa

- **Decisión del propietario:** se quitó el botón «Pausar/Reanudar» de la tira de sponsors (igual que el carrusel del héroe, que tampoco lo tiene). La tira se sigue frenando al pasar el puntero y con el foco del teclado (el logo enfocado entra en pantalla), y queda quieta con «reducir movimiento». **Accesibilidad:** sin un control de pausa, una animación que dura más de 5 s no cumple WCAG 2.2.2 (nivel A); queda como decisión del propietario, igual que en el héroe.
- Archivos: `sponsors-strip.tsx` (sin botón ni estado de pausa), `globals.css` y `disco.css` (sin `.spn__bar`/`.spn__toggle`), `tests/e2e/sponsors.spec.ts` (comprueba que no hay botón y que el puntero la frena), `DESIGN.md`, `ESTADO-ACTUAL.md` y el brief de la portada.

### Registro 2026-12-08 · Favicon con la huella

- Íconos del sitio con la huella del logo (`public/brand/huella.png`, sin deformar) en blanco sobre el negro de la marca (#0a0a0a), por convención de archivos de Next 16: `src/app/favicon.ico` (16, 32 y 48 px), `src/app/icon.png` (512 px, esquinas redondeadas) y `src/app/apple-icon.png` (180 px, iOS redondea solo). Next agrega los `<link rel="icon">` y `apple-touch-icon` solo; no hizo falta tocar `layout.tsx`.
- Verificado en el servidor local: las tres rutas responden 200 con su tipo y el `<head>` trae los tres enlaces. Se cierra el pendiente «`/favicon.ico` responde 404».

### Registro 2026-12-08 · Migración y revisión del despliegue

- Supabase de producción quedó en 21 migraciones tras aplicar las 16 pendientes en una transacción desde Chrome. Se conservó el SQL de las primeras cinco filas del historial. Verificados los buckets, las tablas nuevas y RLS en el esquema público.
- Auth apunta al dominio de Vercel y usa el callback de confirmación y recuperación del código. Registro y confirmación de correo activos, mínimo de ocho caracteres y JWT de 3600 segundos.
- Vercel sirve `ca42f36` con 13 variables registradas en producción. Salud, portada, agenda, galería y redirecciones de ingreso verificadas en Google Chrome. El log de `/registro` confirma que faltan las versiones legales vigentes. Pendientes también la primera cuenta administradora y el correo de producción.
- Validación local: lint, TypeScript y 65 pruebas unitarias aprobados. Los cambios locales de Sponsors y favicon siguen pendientes de despliegue.

### Registro 2026-12-08 · Dirección manual y cómo llegar

- Alta y edición de eventos con nombre, localidad y dirección opcional del salón. La ficha pública usa la cobertura de lectura existente para reutilizar la dirección guardada y generar un enlace de indicaciones. Las direcciones históricas mantienen un destino por nombre y localidad si les falta la calle.
- Retirados el autocompletado de Places y su variable de entorno. El enlace funciona sin cuenta de facturación de Google Cloud. El cambio está en el árbol local, pendiente de despliegue.
- Verificación local con Supabase: compilación, ESLint, TypeScript, 65 unitarias y 22 pruebas de administración de eventos en Chromium de escritorio y móvil. Playwright verificó la carga, la edición, el destino y la apertura del enlace de indicaciones.

### Registro 2026-12-08 · Build de Vercel roto por tipos en Puerta

- El despliegue de `e331adb` falló en «Running TypeScript»: en `src/lib/door-station-auth.ts` la desestructuración de `split(":")` daba `string | undefined` (con `noUncheckedIndexedAccess`) para la sal y el hash esperado.
- Ahora la contraseña guardada se valida con `^[0-9a-f]{32}:[0-9a-f]{64}$`; si falta o tiene otro formato se responde «invalid» manteniendo el costo de scrypt, y `timingSafeEqual` ya no puede fallar por largos distintos.
- Verificado con `npm run check` (lint, TypeScript, unitarias y build de producción). Pendiente de commit y despliegue.

### Registro 2026-12-08 · Administración y acceso de Puerta sin correo

- Se asignó y verificó en producción el primer rol de Administración con autorización del propietario. El alta quedó en la auditoría.
- La migración 22 incorpora el usuario `puerta` sin identidad de Supabase Auth. Administración configura la clave y un solo evento publicado desde `/admin/puerta`. Al cambiar la clave, cambiar de fecha o desactivar el acceso se revocan las sesiones. Cada escaneo registra si provino del usuario técnico de Puerta o de una cuenta del personal.
- La migración y el código deben desplegarse juntos en producción. La cuenta de Puerta se habilita cuando haya un evento publicado y el administrador defina su clave.
- Verificación local aprobada: build, lint, TypeScript, 65 unitarias, 42 pruebas pgTAP de escaneo y 4 recorridos de Chromium. Se verificaron los límites de evento, la revocación, el cierre de sesión y el ingreso previo del personal.

### Formato de actualización

- Fecha, fase, estado e IDs de requisito.
- Cambios y rutas tocadas.
- Decisiones ratificadas y supuestos abiertos.
- Comandos, entorno, resultados y enlaces o rutas de evidencia sin secretos.
- Bloqueos, recuperación ya intentada y siguiente paso reproducible.

## 2026-12-09 · Video de portada

- Inicio con video de la pista, logo fijo, fecha, frase corta y acceso «Tickets» a la agenda. El fotograma aparece primero y se usa con movimiento reducido.
- Panel → Portada permite reemplazar el MP4, con fotograma automático, subida a Storage y cambio auditado del par. El clip optimizado se carga desde el panel de cada entorno.

## 2026-12-09 · Ajustes visuales de portada

- Huella ampliada y más separación entre la marca y la frase. Se retiran la fecha y el control de pausa del video de la portada. El acceso «Tickets» vuelve a tener troquel y línea punteada y suma un pulso suave que respeta el movimiento reducido.

- Ajuste posterior de portada: se amplía el margen entre el logo y la frase. «Tickets» flamea como una bandera, queda quieto y repite.

- El flameo de «Tickets» ahora deforma el contorno como tela con el borde izquierdo fijo, y un destello recorre el papel antes de la pausa. El texto y el área del enlace conservan su posición.

- «Tickets» sustituye el flameo por un impulso breve con Motion para React. La flecha avanza junto con un destello sobre el troquel, y el ciclo descansa antes de repetirse. Se detiene al salir de pantalla, al interactuar y con movimiento reducido.
Se acorta la pausa de «Tickets» a 1,35 segundos para que el impulso se repita cada 2,25 segundos.
- Se amplía la separación entre la frase de portada y «Tickets», con un margen superior de 16 a 28 px según el ancho.

## 2026-12-09 · Menú, Ustedes! y contacto

- Menú con Próximas fechas, Tickets, Quiénes somos, Ustedes!, Contacto y Mis entradas. Tickets abre la agenda y los enlaces a secciones funcionan desde cualquier página.
- «Quiénes somos» conserva el relato de los siete años sin los indicadores. «Ustedes!» identifica el adelanto de inicio y la galería pública, que siguen usando el panel de fotos y videos.
- «Seguinos» junto al ícono de Instagram. Frase del pie editable en Panel → Contacto y redes, con validación en la acción y la base y registro de auditoría.

## 2026-12-10 · Cuenta del comprador

- «Mi cuenta» pasa al menú y muestra las entradas del comprador y el cambio de contraseña. Los pedidos individuales conservan su ruta para completar el pago o consultar el comprobante. Los enlaces de correos a `/cuenta/entradas` siguen funcionando.
- Las entradas se muestran durante el día del evento y los dos días calendario posteriores en Córdoba. El filtro excluye las anteriores antes de generar los códigos QR y conserva los registros para administración.

## 2026-12-10 · Cabecera pública al desplazar

En celulares y tablets en vertical, la cabecera arranca oculta, aparece fija con el primer desplazamiento y se vuelve a ocultar al regresar arriba. El menú abierto permanece visible hasta cerrarse. La cabecera de escritorio se mantiene visible.

## 2026-12-10 · Panel: Contacto y redes más compacto

- Las tres tarjetas pasan a dos columnas en escritorio, con correo y teléfono en pareja y las redes en grilla con su ícono. En el teléfono sigue en una columna.
- Barra de guardado fija al pie, con «Descartar», aviso de cambios sin guardar y confirmación al recargar o cerrar la pestaña. Navegar por el menú lateral no pide confirmación.
- Se evaluaron ventanas emergentes y se descartaron: los campos se guardan juntos y habrían sumado clics.
- Verificado en local: prueba e2e de contacto; `responsive` y `smoke` (con axe) filtradas al panel (46 pasan); `admin-panel` y `admin` pasan; `npm run check` completo. En esa última corrida falló en los dos motores `orders-admin.spec.ts:235` (alcance de pagos en Pedidos), pantalla que este cambio no toca; queda por revisar.

## 2026-12-10 · Panel: mejor uso del ancho en todas las secciones menos Pedidos

- Evento: datos a la izquierda y tandas junto a la foto; cada entrada vendida ocupa una línea en escritorio.
- Usuarios: ancho `wide`, filas más bajas, búsqueda y total en la misma línea.
- Puerta (panel), Portada y Drive: dos columnas. El visor de la puerta del panel pasa a 4:3. `/puerta` no cambia.
- Portada y Drive: selector de archivos propio en lugar del botón nativo del navegador. «Reemplazar video» se activa al elegir archivo.
- Sponsors y Galería: acciones de cada miniatura en lugares fijos; en Sponsors «Editar» pasa a botón con ícono. Apariencia: los cinco temas en una fila.
- Verificado en local: `responsive` y `smoke` del panel, `admin-panel`, `admin`, `sponsors`, contacto, fotos de respaldo y puerta (las dos últimas, corridas solas), `npm run check`. Las pruebas que fallan quedaron en `ESTADO-ACTUAL.md`, sección 6.

## 2026-12-10 · Panel: todo el ancho, como Pedidos

- Causa: el armazón (`.sp`) tenía un ancho máximo (820, 1120 o 1480 px según la pantalla) y las revisiones anteriores se hicieron a 1440 px, donde casi no se notaba. En un monitor ancho quedaban las secciones en una columna angosta.
- Se quitaron el tope y la propiedad `width` de `StaffPage`; reemplaza lo dicho arriba sobre el ancho `wide` de Usuarios.
- Desde 1200 y 1500 px las pantallas reparten el contenido en más columnas (Contacto en tres; evento con datos, tandas y foto; puerta con visor y controles lado a lado). La puerta del escáner (`/puerta`) no cambia.
- La prueba del panel lateral fijo ahora alarga el contenido ella misma: Contacto entra entera en 1280×720 y ya no había qué desplazar.
- Verificado en local: capturas a 1920, 1440 y 390; `responsive`, `smoke`, `admin-panel`, `admin` y `admin-site` filtradas al panel; `npm run check`. Sigue fallando en los dos motores `orders-admin.spec.ts:235`.

## 2026-12-10 · Panel: menú hamburguesa en el teléfono

- La fila de secciones que había que deslizar de costado se reemplazó por un botón «Menú» fijo arriba, con un cajón que muestra todas las opciones y deja «Cerrar sesión» al final. «Ver el sitio» ahora también está en el teléfono. En escritorio no cambia nada.
- `StaffMenu` (`src/components/staff-menu.tsx`) reemplaza a `SideScroll`. Pruebas adaptadas con `openPanelMenu` (`tests/e2e/helpers.ts`).
- Verificado en local: `admin-panel`, `admin-access`, `door`, `orders-admin`, `smoke` y `responsive` en escritorio y móvil, el menú y el cierre de sesión además en Safari móvil (WebKit) y Firefox, y `npm run check`. Siguen fallando, sin relación con el menú, `orders-admin` (alcance de pagos) y, en `responsive`, la portada pública y el zoom al 200 % (la tira de sponsors).

## 2026-12-11 · Condiciones de compra y Política de privacidad

- `/condiciones` y `/privacidad` redactadas según lo que hace la plataforma (cuenta, reserva de 30 minutos, hasta 6 entradas, transferencia y comprobante, QR de un solo ingreso, cookies de sesión, retención de comprobantes a 90 días), con índice, fecha de actualización y los canales de contacto del panel. Armazón común: `src/components/legal-page.tsx`.
- Enlaces: pie, preguntas frecuentes, registro, aceptación, ficha del evento y ahora también la reserva.
- Se corrigió el correo de pedido rechazado, que mencionaba el botón de arrepentimiento ya quitado, y el botón «Seguinos» del pie.
- **Antes de publicar** (lo decide Cachorros): revisión por un profesional; razón social, CUIT y domicilio; definir el «Botón de arrepentimiento» (la Disposición 954/2025 reemplazó a la Res. 424/2020; no se verificó el texto oficial); confirmar los compromisos nuevos del texto (devolver el dinero si no hay entradas o se cancela el evento, bajar fotos a pedido); programar la tarea de limpieza para que se cumplan los 90 días; publicar en `legal_documents` una versión nueva.
- La fecha del texto es la constante `LEGAL_UPDATED`.
- Verificado en local: `npm run check`, capturas a 1440 y 390, y `smoke`, `a11y`, `external-links` y `responsive` filtradas a estas páginas.

## 2026-12-11 · Quiénes somos con foto propia

- La sección «Quiénes somos» usa `quienes-somos.jpg` (hoy reemplazada por el WebP; foto del propietario, 1440×1920) en lugar de `pista-01.jpg`, con el encuadre en las caras. La foto trae el texto «Gracias!!» abajo a la derecha, que el velo del diseño deja casi oculto.

## 2026-12-11 · Foto del cierre del inicio

- «El próximo Cachorros te espera» usa `img-footer.png` (hoy reemplazada por el WebP) de fondo, fija, con velo de 70 % para que se lea el titular. Antes usaba la primera foto de respaldo de la portada.
- Panel → Portada: «Fotos de respaldo y cierre» pasó a «Fotos de respaldo». Se ajustó `admin-site.spec.ts` (la prueba ya no espera la foto subida en el cierre).

## 2026-12-11 · Galería leída desde Google Drive (sin Supabase Storage)

- «Ustedes!» (inicio) y `/galeria` ya no usan `gallery_items` ni el bucket `gallery`: leen una carpeta pública de Drive («Galeria», una subcarpeta por evento; si el nombre incluye el título del evento se asocia a esa noche). Variables nuevas: `GOOGLE_DRIVE_API_KEY` (clave de API, secreta) y `GOOGLE_DRIVE_GALLERY_FOLDER_ID` (ID de la carpeta). La carpeta debe estar compartida como «Cualquier persona con el enlace · Lector».
- `src/lib/gallery-drive.ts` lista Drive (cache 5 min, etiqueta `gallery`, 6 piezas más nuevas por carpeta (título de cada carpeta con botón «Ver álbum completo» a su carpeta de Drive), hasta 120). `gallery-drive-rules.ts` tiene las reglas puras (con pruebas en `tests/unit/gallery-drive.test.ts`). Si Drive falla o no está configurado, la web muestra las portadas de las ediciones.
- `/api/galeria/media/[id]` entrega las piezas desde el mismo origen (la clave nunca llega al navegador; solo sirve ids que están en la lista). Fotos: miniatura de Drive (convierte HEIC a JPEG). Videos: bytes con tope de 6 MB por pedido; la web reproduce solo ~10 s en bucle y ofrece «Ver completo en Drive».
- Panel → Galería quedó de solo lectura: estado, carpetas detectadas y «Actualizar ahora». Se borraron la subida, el orden manual, `api/admin/galeria*`, el componente de administración y su prueba e2e.
- La tabla `gallery_items`, el bucket `gallery` y sus funciones **siguen en la base local sin usarse**; quitarlas es una migración nueva y se hace solo si el propietario lo autoriza (y tras confirmar que no hay nada que rescatar).
- Privacidad: se agregó Google Drive entre los proveedores. Producción: cargar ambas variables en el hosting.
- Pendiente de verificar con datos reales: la carpeta estaba vacía al terminar; hay que subir una subcarpeta de prueba (fotos, una HEIC y un video) para ver el flujo completo.

### Ajustes de la galería (2026-12-11)

- `/galeria` ya no tiene «Ediciones anteriores»: una sección por carpeta de Drive con piezas. Cada pieza lleva el nombre de su carpeta, sin fecha. Esquinas de 12 px.
- Videos: Google bloqueó `alt=media` de la API desde la IP local («consultas automáticas») y los videos no arrancaban. La ruta `/api/galeria/media/[id]` ahora prueba la API y, si falla, el enlace público de descarga de Drive. Si un video igual no carga, se oculta su botón y queda el cuadro fijo con «Ver completo en Drive».


### Drive: carpeta de trabajo fija y destino de subida (2026-12-11)

- El panel `/admin/drive` opera solo dentro de la carpeta `GOOGLE_DRIVE_ROOT_FOLDER_ID` (variable nueva, no secreta; cargada en `.env.local`, `compose.yaml` y `.env.example`). Como `drive.file` no ve carpetas que la app no creó, el permiso pasó a `drive`; la restricción la aplica el servidor con `folderInside`: listar, crear carpeta y subir rechazan cualquier carpeta fuera de esa raíz.
- La subida pide el destino: carpeta actual, subcarpeta o «Una carpeta nueva…» (se crea antes de subir y, si falla, no se sube a ningún otro lado).
- Pendiente del propietario: **Desconectar y volver a conectar Drive** (el token viejo solo tenía `drive.file`) con la cuenta que tiene acceso a la carpeta; probar con cuenta real. En producción, cargar la variable en Vercel.

### Portada «Ustedes!»: filas justificadas y videos que no se traban (2026-12-11)

- El adelanto de la portada (máx. 7 piezas) usa `src/components/gallery-rows.tsx` + `src/lib/gallery-layout.ts`: las piezas se reparten en filas del mismo alto y cada una conserva su forma (vertical, cuadrada, horizontal), sin recortar cabezas. `/galeria` sigue con la grilla de columnas.
- Videos: la ruta `/api/galeria/media/[id]` recuerda 10 min que la API de Drive rechazó el archivo (tardaba ~5 s en negarse en cada pedido) y va directo al enlace de descarga. `gallery-video.tsx` suma un vigilante que reinicia el video si el tiempo no avanza o si la carga se queda sin datos más de ~12 s.

### Portada y Apariencia fusionadas; color de acento libre (2026-12-11)

- El panel tiene una sola sección, **Portada y apariencia** (`/admin/sitio/portada`): video y frase, fotos de respaldo y, debajo, **Color del sitio**. `/admin/sitio/apariencia` redirige ahí.
- Se acabaron los cinco temas fijos. `AccentPicker` (`site-forms.tsx`) ofrece selector de color nativo, código hex, tono, saturación, luminosidad y transparencia (40–100 %), con vista previa real y aviso de contraste. Un color solo se guarda si la tinta de los botones se lee con contraste AA ya mezclado con la transparencia (se valida en pantalla y en `saveAccentAction`); el texto de acento (`--hot-hi`) se aclara solo hasta cumplir AA. «Volver al color base» restablece `#ff5b2e`.
- Migración `20261211120000_accent_color` (aplicada solo en la base **local**; en producción queda pendiente, ver `docs/PASE-A-PRODUCCION.md`). El layout fija `--hot` y `--hot-hi` en `<html>`; se quitaron `[data-theme]` del CSS y el atributo.
- Pruebas: `tests/unit/themes.test.ts` reescrita, caso nuevo en `admin-site.spec.ts` y prueba pgTAP en `070_site_admin.test.sql`.

### Se quita «Fotos de respaldo» del panel (2026-12-11)

- La portada es video: «Portada y apariencia» ya no tiene la sección de fotos de respaldo (se borraron `HeroSlides` (retirado), las acciones de carrusel y su prueba e2e). La tabla `hero_slides`, sus funciones y el respaldo del sitio público (imagen cuando no hay video) **se conservan**; solo no se editan desde el panel.


### Panel: se quita «Galería» y «Actualizar galería» pasa a «Archivos en Drive» (2026-12-11)

- Se borró `/admin/galeria` (página y entrada del menú). La acción `refreshGalleryAction` vive ahora en `src/app/(staff)/admin/drive/actions.ts` y el botón «Actualizar galería» (`gallery-refresh.tsx`) está en la cabecera del panel de la carpeta, a la derecha. Sigue siendo opcional: la web relee Drive sola cada 5 minutos.


### Drive: subida en ventana, sin carpetas vacías (2026-12-11)

- Se quitó el recuadro «Nueva carpeta» de `/admin/drive` (dejaba carpetas vacías). «Subir fotos y videos» abre una ventana: carpeta de evento (existente o nueva) + archivos; **Guardar** queda deshabilitado sin carpeta o sin archivos. Recién al guardar se crea la carpeta (si es nueva) y se suben los archivos, con avance por archivo, errores por archivo (con reintento sin duplicar la carpeta) y mensaje de éxito.
- Servidor: `/api/admin/drive/upload` rechaza subir a la carpeta principal (nada suelto). Las carpetas nuevas se crean siempre en la raíz.

### Base local vaciada de eventos, pedidos y usuarios (2026-12-12)

- A pedido del propietario, solo en **local**: se borraron eventos, tandas, pedidos, entradas, comprobantes, pagos, ingresos, correos encolados, la cuenta de puerta y todas las cuentas salvo `admin@cachorros.test`. Se conservan ajustes del sitio, galería, sponsors, lugares, medios y la auditoría.
- Sin los eventos de ejemplo, las pruebas e2e e integración que los esperan (por ejemplo `noche-de-salsa-y-bachata`) van a fallar hasta recargar datos de referencia.
- Copia previa (datos y archivos) fuera del repositorio, en la carpeta del usuario `cachorros-db-backups/2026-12-12`.

### Usuarios: solo compradores, sin gestión de roles (2026-12-12)

- `/admin/usuarios` lista únicamente cuentas sin rol del equipo (migración `20261212120000_users_list_buyers_only`, aplicada solo en local). Es de solo lectura: se quitaron «Dar un rol», quitar rol y su acción de servidor.
- La función `admin_set_staff_role` sigue en la base (solo admin), pero la aplicación ya no la usa. Dar de alta personal (pagos, puerta por cuenta, otro admin) ahora requiere la base o, en local, `npm run dev:users`.

### Preparación del siguiente despliegue (2026-12-12)

- Vercel sirve `87b9b05`. Se guardaron y verificaron `GOOGLE_DRIVE_ROOT_FOLDER_ID` y `GOOGLE_DRIVE_GALLERY_FOLDER_ID` en Production, con la misma carpeta usada en local. La clave de la API queda pendiente.
- Supabase de producción tiene 21 migraciones, un rol de administración y cuatro objetos de Storage. La consulta de control devolvió cero eventos, pedidos, ingresos y documentos legales. Se verificaron la URL pública y el callback de Auth.
- El panel Free no ofrece respaldo. El CLI local no tiene acceso a Cachorros y la conexión directa requiere IPv6; queda obtener el respaldo lógico mediante Session pooler antes de aplicar las migraciones 22 a 26. Se comprobó que la base local tiene las 26.
- `npm run check` pasó con 70 unitarias. En pgTAP, video de portada y frase del pie pasaron. `070_site_admin` falló en los casos que requieren el evento de ejemplo retirado. Sin cambios de esquema remoto ni nuevo despliegue.


### Migraciones de producción y configuración de Drive (2026-12-12)

- El propietario autorizó aplicar el pase sin respaldo. Se ejecutaron en una transacción las migraciones 22 a 26 y se registraron sus versiones y su SQL. Supabase quedó en 26 de 26, última versión 20261212120000.
- Se verificaron RLS en las dos tablas de Puerta, acceso al escaneo de estación limitado al servidor, el bucket de video y las cuatro columnas nuevas de ajustes. Se conservaron el rol de administración y los cuatro objetos de Storage.
- Vercel muestra las tres variables de Drive en Production. El despliegue vigente sigue en 87b9b05 y /api/health confirma la conexión. El registro de compradores queda pendiente de los documentos legales. Falta publicar el código local y probar el recorrido completo.

## 2026-12-14 · Rediseño de la pantalla de compra

- `/comprar/[slug]`: antes era una columna angosta sin datos del lugar ni pasos. Ahora son dos columnas desde 900 px (la fecha con su foto y «Cómo sigue» / el pedido fijo), con total desglosado, máximo por pedido, aviso «Quedan pocas» y botón de compra en el acento. Ver `DESIGN.md`. La reserva (acción de servidor, precio, cupo, idempotencia) no cambió.
- Verificado en local: `npm run check`; capturas a 1920, 1440, 390 y 320 px sin desborde; axe a 390 y 1440 px; sin errores de consola. No se hizo una reserva real ni se corrieron las e2e de compra (la base local ya no tiene el evento de ejemplo que esperan).

## 2026-12-14 · Verificación de transferencias con Mercado Pago

- **Decisiones del propietario:** sin IA; el comprobante no se guarda; el archivo solo se pide en las excepciones y se borra 30 días después de resolverlas; importes siempre redondos.
- Lectura en el navegador (`src/lib/receipt/`, tesseract.js 7.0.0 y unpdf 3.1.0; archivos servidos desde `public/ocr`, que genera `scripts/copy-ocr-assets.mjs` antes de `dev` y `build`). Dos pasadas de lectura: la segunda solo si falta un dato.
- Búsqueda y cruce en `src/lib/mercadopago/`; rutas `/api/pedidos/[code]/verificacion` y `/api/jobs/verificar`; migración `20261214120000_verificacion_transferencias` (solo local). La retención de 30 días alcanza solo a pedidos que pasaron por la verificación; en el flujo clásico no cambia. Privacidad y Condiciones cambian según haya token.
- Apagado mientras `MERCADOPAGO_ACCESS_TOKEN` falte o tenga el valor de ejemplo. `MERCADOPAGO_AUTO_CONFIRM=off` por defecto (modo sombra).
- **Verificado en local:** 88 unitarias, `lint`, `typecheck`, `build`; pgTAP 170, 030, 050, 060, 070 y 090 (las cinco últimas con el seed cargado dentro de la transacción). Chromium: lectura de los comprobantes de ejemplo y de un PDF con texto y otro escaneado; modo sombra y confirmación desde el panel; confirmación automática; excepción con subida del archivo; flujo clásico con la clave de ejemplo. Imagen Docker reconstruida.
- **No verificado:** ninguna transferencia ni respuesta real de Mercado Pago (se usó un simulador); celulares físicos; la suite e2e completa. La lectura sí se probó en WebKit y Firefox de Playwright (en Firefox queda un aviso de CSP por WebAssembly en la consola, sin efecto en la lectura).

## 2026-12-15 · Avisos de resultado del panel (abajo a la izquierda)

- Antes cada pantalla del panel mostraba su resultado a su manera (recuadro monocromo en el formulario, línea de texto, mensaje suelto) y no se distinguía qué acción había terminado ni cómo. Ahora **toda acción del personal responde con un aviso** abajo a la izquierda (`src/components/toast.tsx`, proveedor en `src/app/(staff)/layout.tsx`): **verde ✓ «hecho»**, **rojo ✕ «no se pudo»**, **ámbar ⚠ «atención / a medias»**, **azul ⓘ «aviso»**. Cada uno lleva un título que nombra la acción («Evento guardado», «No se pudo borrar el evento», «Pedido #X confirmado»…). Color + ícono + título: nunca solo color.
- Comportamiento: éxito 5 s, error 9 s (se anuncia de inmediato a lectores de pantalla), pausa al pasar el puntero o enfocar, se cierra con la X o Esc, hasta 4 apilados, el mismo aviso no se duplica, respeta «reducir movimiento» y se dibuja en la capa superior (por encima de las ventanas emergentes).
- Pantallas cubiertas: pedidos (confirmar/observar/rechazar y «Verificar ahora»), eventos (crear, guardar, borrar), tandas, entradas vendidas (lista y QR), contacto, textos de portada, color de acento, imágenes, video de portada, sponsors (alta, edición, orden, baja), Drive (subir, actualizar galería, conectar/desconectar) y acceso de Puerta. Los errores dentro de una ventana emergente se mantienen también en la ventana, junto a la acción. El ingreso del personal y el escáner de puerta conservan su mensaje en pantalla.
- Pruebas e2e actualizadas a los textos y selectores nuevos (`.toast--success` / `.toast--error`). **No se corrieron** (Docker apagado en esta sesión); sí `typecheck` y `lint`, y se vio el aviso renderizado en Chromium.

## 2026-12-15 · Verificación con Mercado Pago: primera prueba con la API real

- **Consultas de solo lectura con el token real** (`/users/me` y `/v1/payments/search`, nada se modificó): la cuenta devuelve **1.825 pagos desde el 2025-12-11** (antes no hay nada, ni con ventanas de 24 meses), de ellos **458 transferencias bancarias recibidas** (`account_fund` por CVU). Cada una trae `e2e_id` (= `transaction_id`, 22 caracteres alfanuméricos o 19 dígitos), `bank_transfer_id` (12 dígitos) y `id` (12 dígitos), todas con importe redondo. **No traen** nombre, CUIT, cuenta ni banco de quien envía (en `payer.identification` hay un mismo CUIT en las 458; `bank_info.payer` viene vacío): el único cruce posible es por número de operación, importe y hora. Los ingresos entre cuentas de Mercado Pago (`money_transfer`) casi no traen número bancario.
- **Comprobantes reales** (dos de transferencias que recibió la cuenta): en **BNA+** el «Número de transacción» es **idéntico a `e2e_id`** (la lectura óptica confundió O y 0: lo absorbe `canonicalId`) y la hora coincide con la de la API (la API informa `-04:00`, que es el mismo instante que Argentina `-03:00`); `matchAll` devuelve «confirmar». En **Santander** el «N.° comprobante» (8 dígitos) es interno del banco y **no aparece en ningún campo**: queda «buscando» con el pago de ese importe y día como sugerencia, y lo resuelve una persona. El resto de los ejemplos (Mercado Pago, BNA+ y Bancor) muestran ID de 22 caracteres con la forma del `e2e_id`, sin comprobarlo contra pagos de esta cuenta.
- **Entregado:** `tests/e2e/verificacion.spec.ts` (compra de 2 entradas → número de operación → pago encontrado → confirmación sola → **2 QR** en «Mi cuenta»; número inexistente → «Buscando» y sin QR; el mismo pago no sirve dos veces) contra un Mercado Pago simulado; 3 pruebas unitarias nuevas en `tests/unit/mp-match.test.ts` con la forma real de la API. `MERCADOPAGO_AUTO_CONFIRM=on` en el `.env.local` de esta máquina (producción sigue sin configurarse).
- **Verificado:** e2e de verificación en Chromium escritorio, Chromium celular y Firefox (de a un motor: el simulador usa un puerto fijo); `typecheck` y 91 unitarias; `lint` sin errores. **No verificado:** una transferencia real que llegue y se confirme sola (el cruce con datos reales se probó sin crear el pedido); ID de bancos distintos de BNA+; si el «N.° de operación» de un comprobante de Mercado Pago coincide con el `id` del pago; el contenedor Docker (su imagen no tiene el token real).

## 2026-12-15 · Confirmación por importe para bancos con número interno

- **Decisión del propietario:** confirmar solo cuando hay un único pago candidato, aunque el número del comprobante no esté en Mercado Pago (caso Santander).
- **Regla implementada** (`src/lib/mercadopago/match.ts`, `verify.ts`): además del pago único, exige comprobante leído con el mismo importe y día (hora ±10 min si figura), sin código entre bancos de 18+ caracteres, pago dentro de la reserva más 30 min y **ningún otro pedido del mismo total que pudiera haberlo hecho** (abiertos, vencidos con la reserva vigente en ese momento, o confirmados a mano sin movimiento asociado). Escribir el número a mano no alcanza: tiene que leerse el comprobante. Sin migraciones ni variables nuevas; rige con `MERCADOPAGO_AUTO_CONFIRM=on` (con `off` queda como sugerencia). Cada caso queda como `would_confirm = 'importe:<id>'`; el panel todavía no lo distingue.
- **Riesgo aceptado:** una reserva sin pagar puede quedarse con un ingreso ajeno del mismo importe que llegue mientras dura, si presenta un comprobante con ese importe y día. Con muchas reservas simultáneas del mismo total, la regla no actúa y esos pedidos van a revisión.
- **Verificado en local:** 97 unitarias, `typecheck`, `lint` sin errores, `build`; `verificacion.spec.ts` 5/5 en Chromium escritorio, Chromium celular y Firefox, incluidos los dos casos nuevos con lectura óptica real de un comprobante de ejemplo. Una corrida de celular falló al lanzarla pegada a la de escritorio y pasó al repetirla (probable límite de 6 búsquedas por minuto). Mercado Pago simulado.

## 2026-12-15 · Comprobantes guardados y borrado por evento

- **Decisiones del propietario:** el comprador elige el archivo una sola vez; si el pago no se confirma al momento por su número, se guarda solo; los confirmados por importe también se guardan; a los 30 días del evento se borran los comprobantes de ese evento, nunca los de eventos próximos o en curso. Reemplaza «30 días después de resolver» y «90 días si nunca se confirmó».
- Migración `20261215120000_comprobantes_por_evento` (aplicada en local): adjuntar a un pedido confirmado por importe, sin correo de «comprobante recibido», y `claim_stale_proofs` por fecha del evento. `src/lib/retention.ts` borra archivo y registro; corre desde `/api/jobs/cleanup` y, como no hay programador, también al abrir Pedidos (como mucho cada 6 h). Las fotos se recodifican a JPG de hasta 1600 px antes de guardarse. Textos de Privacidad y Condiciones actualizados.
- El borrado alcanza a **todos** los comprobantes de esos eventos, también los del flujo sin Mercado Pago y los de compras confirmadas. Los pedidos, pagos y entradas no se borran.
- **Verificado en local:** `typecheck`, `lint` sin errores, `build`, 97 unitarias; pgTAP 170 y 180 (nueva); `verificacion.spec.ts` en Chromium escritorio, Chromium celular y Firefox (6 casos, incluido el guardado del archivo); la prueba de retención de `security.spec.ts`, reescrita para la regla nueva. Entre motores se vació el contador local `mp:search` (6 búsquedas por minuto). La suite completa no se corrió.

## 2026-12-15 · Panel: revisión de lo que no se pudo verificar

- **Pedido del propietario:** comprobar que el panel muestre bien los comprobantes y compras que necesitan validación manual.
- **Fallas encontradas y corregidas:** con archivo guardado, todo decía «En revisión» (ahora «Verificando», «Pago encontrado» o «Revisar a mano», con el motivo en la ventana); el pedido que perdía el cupo por no enviar el archivo desaparecía del panel; «Observar» un vencido podía vender de más; tras una observación, el comprobante corregido enviado por la verificación no se guardaba; «Confirmar con este pago» aparecía con importes distintos y siempre fallaba. Los confirmados solo por importe quedan señalados en Confirmados.
- Migración `20261216120000_revision_manual` (aplicada en local).
- **Verificado en local:** `typecheck`, `lint` sin errores, `build`, 97 unitarias; pgTAP 190 (nueva), 180 y 170; `revision-manual.spec.ts` (nueva) y `verificacion.spec.ts`, por separado, en Chromium escritorio y celular y Firefox; capturas del panel a 1920 px y celular.
- **Otras pruebas:** 010, 050, 060, 070, 090 y 120 fallan en la base local porque faltan los eventos de ejemplo. Corridas con `supabase/seed.sql` dentro de una transacción deshecha, pasan 050, 060, 070 y 090; 010 y 120 siguen con diferencias de conteo por los eventos que ya hay en la base. La 060 esperaba la regla vieja de retención y se actualizó.

## 2026-12-15 · Filtro «Revisar a mano» y contacto por WhatsApp

- **Pedido del propietario:** filtrar los pedidos a revisar a mano y poder abrir el chat de WhatsApp de la persona por enlace (sin API). **Decisión:** el número se pide al crear la cuenta, junto con correo y contraseña.
- Migraciones `20261217120000_filtro_revisar_a_mano` y `20261218120000_telefono_comprador` (aplicadas en local). Las cuentas anteriores quedan sin número: lo cargan en «Mi cuenta» y, mientras tanto, el pedido ofrece contactar por correo.
- El registro exige el número; la base lo guarda si es válido y no bloquea el alta si falta. `src/lib/phone.ts` lo lleva al formato de `wa.me` (Argentina: 54 9 + área + número).
- Privacidad menciona el celular y su uso: hay que publicar una versión nueva de los textos legales antes de producción.
- **Verificado en local:** `typecheck`, `lint` sin errores, `build`, 115 unitarias; pgTAP 170, 180, 190, 200 (nueva) y 090 con los datos de ejemplo en una transacción deshecha; `revision-manual.spec.ts` en Chromium escritorio y celular y Firefox (10 casos, incluidos el registro y «Mi cuenta») y `verificacion.spec.ts`. `auth.spec.ts` y `a11y.spec.ts` no se corrieron: dependen de los eventos de ejemplo.

## 2026-12-16 · Dominio verificado en Resend

- **Pedido del propietario:** configurar Resend con `cachorrosproducciones.com`, desde su ventana de Chrome.
- Dominio agregado en Resend (São Paulo, solo envío) y verificado. Cargados en el DNS de Vercel los registros DKIM, `rsend`, `send` y DMARC (`p=none`); no se tocaron los registros del sitio. Se eligió la carga manual para no darle a Resend acceso al DNS.
- **Sin cambios de código.** Pendientes: clave de API, SMTP de Auth en Supabase, adaptador en `src/lib/mail.ts` y pasar las URL de producción al dominio propio.

## 2026-12-16 · Adaptador de correo de Resend

- **Pedido del propietario:** adaptador de correo y SMTP de Auth.
- `src/lib/mail.ts`: adaptador `resend` por API, sin dependencias nuevas, con clave de idempotencia por fila de `email_outbox`; guarda solo el código de error. Variables `RESEND_API_KEY` y `MAIL_FROM` en `.env.example` y `compose.yaml`. En Vercel quedaron `MAIL_ADAPTER=resend` y `MAIL_FROM`.
- **Verificado:** `typecheck`, `lint` sin errores, `build` y 118 unitarias (`tests/unit/mail.test.ts` nuevo, con la red simulada). Sin envío real.
- **Pendiente:** el SMTP de Supabase (no hubo acceso al navegador), la clave de API y el despliegue.

## 2026-12-16 · Plantillas de Auth en español y prueba local de correo

- **Pedido del propietario:** plantillas en español y verificación en local.
- `supabase/templates/confirmation.html` y `recovery.html`, con sus asuntos en `supabase/config.toml`.
- **Verificado en local:** registro y recuperación llegan a Mailpit en español y con enlace (no se abrió el enlace); un aviso de `email_outbox` salió por Resend a su dirección de prueba de entregas y quedó `enviado`. Datos de prueba borrados.
- El contenedor de `:3000` usa `.env.docker` (buzón local): Resend se probó con `next dev`, que lee `.env.local`. `npm run stack:up` borra las variables de Resend de `.env.local`.
- **Pendiente:** copiar las plantillas al panel de Supabase (no hubo acceso al navegador).

## 2026-12-16 · Plantillas de Auth cargadas en producción

- **Pedido del propietario:** aplicar las plantillas desde su Chrome.
- «Confirm sign up» y «Reset password» en español, con asunto; comprobadas tras recargar el panel. Sin correo de prueba enviado.

## 2026-12-16 · Portada: más aire entre logo, título y botón

A pedido del propietario, en el héroe del inicio se agrandó la separación logo → título y título → «Tickets» (ligada al alto de pantalla, `svh`), y se achicó el título (`globals.css`, `disco.css`; `DESIGN.md`). Visto en 473×1100, 360×640 y 1366×700 contra el contenedor `web` reconstruido (:3000). No se corrieron pruebas E2E.

## 2026-12-16 · El lugar de la fecha abre el mapa

A pedido del propietario, el bloque «Dónde» (salón, dirección y «Cómo llegar») abre Google Maps con indicaciones, en la próxima noche del inicio y en la ficha del evento (`src/components/venue-link.tsx`, compartido). El destino se arma igual que antes: dirección cargada o, si falta, nombre del salón, más localidad y Argentina. Visto en 1366×768 contra el contenedor `web` reconstruido.

## 2026-12-16 · Quiénes somos: párrafos agrupados

A pedido del propietario, los dos textos principales van en líneas seguidas sin renglón en blanco, igual que los dos secundarios, con un renglón entre ambos grupos (`landing.tsx`, `globals.css`).

## 2026-12-16 · Fotos de cierre y «Quiénes somos» en WebP

A pedido del propietario, el cierre del inicio usa `public/img-footer.webp` y «Quiénes somos» usa `public/quienes-somos.webp` (`landing.tsx`). Las versiones anteriores (PNG y JPG) se quitaron de `public/`. Los dos WebP son archivos nuevos: hay que incluirlos en el próximo commit.

## 2026-12-16 · Ustedes!: texto agrupado

A pedido del propietario, el texto de «Ustedes!» pasa a dos grupos de líneas seguidas, con «¡La noche es tuya!» destacado en el acento como cierre (`landing.tsx`, `globals.css`).

## 2026-12-16 · Portada: videos de «Ustedes!» sin controles

A pedido del propietario, en el inicio los videos se reproducen en bucle sin «Ver en Drive» ni botón de pausa (`bare` en `gallery-video.tsx`); `/galeria` los conserva. Con «reducir movimiento» queda el cuadro fijo.

## 2026-12-16 · Foto de cierre: más nitidez

`public/img-footer.webp` se regeneró desde el JPG original del propietario (1600×900): 2560×1440, enfoque suave, ~260 KB (antes 48 KB, muy comprimido). No hay una fuente de mayor resolución.

## 2026-12-16 · Foto de «Quiénes somos» optimizada

`public/quienes-somos.webp` se generó desde el original del propietario (2592×4608, ~9 MB): 1440×2560, calidad 85, ~216 KB, sin metadatos EXIF. El original no se guarda en el repo.

## 2026-12-16 · Sin imágenes de ejemplo

Decisión del propietario: `pista-01.jpg` y `pista-02.jpg` no se usan. Portada (sin video) y eventos sin foto muestran el fondo `.iris`; la galería de respaldo omite eventos sin foto; el sitio ya no lee `hero_slides` ni `hero_image` (quedan en la base, sin uso). Se quitó `hero-carousel (retirado)`, que no se usaba.

## 2026-12-16 · Configuración del dominio en los paneles

A pedido del propietario, en Chrome y solo en las cuentas de Cachorros: Supabase (Site URL y callback), Google Cloud (URI de redirección, marca y app publicada), Vercel (`NEXT_PUBLIC_SITE_URL`, `GOOGLE_REDIRECT_URI`, TXT de verificación) y Search Console. Sin commits, subidas ni Redeploy: el Redeploy lo hace el propietario. Valores anteriores y nuevos en `docs/PRODUCCION-CONFIGURACION.md`, sección 8. Pendiente: Redeploy, conectar Drive desde el dominio y probar un correo de cuenta (hoy `/registro` falla porque la versión de los textos publicados no está activada en `legal_documents`).

## 2026-12-16 · Textos legales activados en producción

Con autorización del propietario se insertaron en `legal_documents` las versiones `privacy` y `terms` `2026-12-11` (la fecha de los textos ya publicados). Verificado: `current_legal_version` las devuelve y `/registro` responde 200. No se probó un alta real. Los textos no identifican a las personas que venden: decisión pendiente. Al publicar los textos nuevos del código local habrá que cargar otra versión.

## 2026-12-16 · Migraciones 27 a 31 en producción

A pedido del propietario, desde SQL Editor con la cuenta de Cachorros (verificada antes de escribir): las cinco en una transacción, con su versión, nombre y SQL en `supabase_migrations.schema_migrations`. Sin respaldo (plan Free); la base tenía 0 pedidos y 0 comprobantes. Comprobado: historial en 31, firmas sin duplicados, permisos de las funciones nuevas, `99-verificar.sql` sin FALLA (control 13 en INFO por filas de ejemplo que el código nuevo ya no lee) y `/`, `/eventos`, `/registro`, `/ingresar` y `/api/health` en 200. No se probó una compra ni el panel con sesión. Sigue pendiente el despliegue del código.

## 2026-12-16 · Textos legales y preguntas frecuentes, ajustados al funcionamiento

Aprobado por el propietario; las devoluciones quedan como están. Condiciones: celular en la cuenta, verificación en Mercado Pago y plazo de 24 h para subir el archivo (solo con verificación automática). Privacidad: celular entre los datos necesarios y consulta a Mercado Pago. Preguntas frecuentes: siguen a la configuración y se quitó el texto de relleno. Fecha legal 16 de diciembre de 2026. Comprobado: lint (un aviso previo en `proof-panel`), tipos, 118 pruebas unitarias, compilación y texto renderizado en desarrollo. Sin e2e, sin commits ni despliegue. La versión nueva no está cargada en ninguna base.

## 2026-12-16 · Portada: logo y botón de Tickets más grandes

Pedido del propietario: huella hasta 188 px (128 en teléfono), letras hasta 410 px y botón de 76 px de alto con texto y flecha mayores, solo en la portada. Visto en desarrollo a 390×844, 360×640 y 1440×800: el botón entra en la primera pantalla y no hay desborde horizontal. Sin publicar.

## 2026-12-17 · Mi cuenta: menú «Opciones», ventanas chicas y entradas al centro

Pedido del propietario. Orden de la página: título «Mi cuenta», botón **Opciones** (menú desplegable con el correo y, debajo, «Cambiar celular» —«Agregar celular» si no hay—, «Cambiar contraseña» y «Cerrar sesión») y, al centro, «Mis entradas» (con estado vacío enmarcado). Cambiar celular o contraseña abre recién ahí una ventana chica (`Modal` existente) con el formulario; al guardar se cierra y aparece un aviso («Guardamos tu número.» / «Cambiaste tu contraseña.»). Sin celular cargado hay un aviso con enlace «Agregalo». `/cuenta/nueva-clave` sigue existiendo para el enlace de recuperación (`NewPasswordForm` acepta `onDone`/`onCancel` para usarse en la ventana). Archivos: `cuenta/page.tsx`, `account-menu.tsx` (nuevo), `phone-form.tsx`, `recover-forms.tsx`, clases `acct-*` de `globals.css`. Pruebas e2e: nuevo helper `openAccountMenu`; adaptadas `auth`, `tickets`, `revision-manual`, `admin-access` y `security`. Comprobado: tipos, lint, compilación, capturas a 1280 y 390 px y e2e de celular, contraseña y cierre de sesión. Las dos pruebas de `security` que entran por `localhost:3000` no se pudieron correr (ese puerto es una imagen de Docker sin reconstruir). Sin commits ni publicación.

## 2026-12-17 · Mi cuenta: encabezado en una línea y ajuste responsive

«Mi cuenta» y «Opciones» van en la misma fila, uno en cada punta (`justify-content: space-between`); la página de cuenta pasó de 640 a 880 px de ancho (la lista de entradas sigue en 640 y centrada). En teléfono (≤ 520 px) el título se achica para que el botón no baje de línea; en ≤ 360 px «Opciones» queda solo con el ícono (el texto sigue como nombre accesible). El menú se abre alineado a la derecha del botón. Visto a 1440, 390 y 320 px sin desborde horizontal; e2e de celular, contraseña y cierre de sesión pasan. Sin commits.

## 2026-12-17 · Mi cuenta sin el pie del sitio

Pedido del propietario: «Mi cuenta» y sus subpáginas (`/cuenta/*`) ya no muestran el pie. Lo resuelve `HideOnAccount` (`src/components/hide-on-account.tsx`), que envuelve `SiteFooter` en `(site)/layout.tsx` y decide por la ruta, también en la navegación del lado del cliente. El resto del sitio conserva el pie. Comprobado con un e2e temporal (sin pie en `/cuenta`, con pie en `/eventos`, sin pie al volver por el menú). Sin commits.

## 2026-12-18 · Entorno local igual al de producción para probar de punta a punta

Pedido del propietario: recorrer registro, compra, pago y entradas en local con datos y correo reales antes de pasar a producción. **`.env.local` no se tocó** (se comprobó con su hash antes y después).

- **Base local:** se borraron el pedido vencido y las tres cuentas que no eran de administración (`comprador@cachorros.test` y dos `e2e-*@example.test`); quedaba solo la cuenta de prueba de administración (reemplazada más abajo, ver «Cuenta de administración local»). Se vaciaron los contadores de frecuencia. Eventos, ajustes, sponsors, imágenes y la conexión a Drive quedaron como estaban. Herramienta nueva y repetible: `npm run dev:clean-buyers` (ensayo) y `npm run dev:clean-buyers -- --yes` (borra); aborta si hay entradas, conciliaciones o movimientos que dependan de los pedidos.
- **Textos legales:** local pasó de `2026-11-borrador` a `2026-12-16`, la versión del texto que está en el código y que hay que cargar en producción el día del despliegue (ver `docs/PENDIENTES-PRODUCCION.md`). `npm run dev:legal -- 2026-12-16`. La fila `borrador` sigue en la tabla (hay aceptaciones que la referencian) pero ya no es la vigente. `seed.sql` y las pruebas que usan `2026-11-borrador` no se modificaron: **contra esta base fallan las pruebas pgTAP/integración que dan de alta usuarios con esa versión** hasta que se re-siembre o se pase el valor a dinámico.
- **Correo de Auth por Resend** (`supabase/config.toml`, `[auth.email.smtp]`: `smtp.resend.com:465`, usuario `resend`, remitente `no-reply` del dominio verificado, igual que producción). La clave no está en el archivo: `stack:up` y `stack:mail` la toman de `RESEND_API_KEY` en `.env.local` y la pasan solo al proceso de `supabase start`. Verificado: Auth resuelve el SMTP, un alta a la dirección de prueba «delivered» de Resend responde 200 sin error y no llega nada a Mailpit; la cuenta de prueba se borró. Interruptor: `npm run stack:mail -- mailpit|resend` (reinicia Supabase; los datos se conservan; usa la variable `SUPABASE_AUTH_EMAIL_SMTP_ENABLED` de la CLI).
- **Contenedor = host:** `.env.docker` ahora se **deriva** de `.env.local` (`dockerEnv` en `scripts/env-keep.mjs`): misma lista de variables, la última aparición de cada clave gana (como en el host) y solo cambian `SUPABASE_URL_INTERNAL` y `MAILPIT_URL` (a `host.docker.internal`); `DEV_*` se omite. Antes el contenedor tenía alias de pago de ejemplo, Mercado Pago sin confirmación automática, Mailpit en vez de Resend y le faltaban las tres variables de Drive. `npm run stack:sync-env` regenera solo `.env.docker`. Imagen reconstruida; comparadas 19 variables clave por clave: coinciden.
- **`stack:up` ya no pisa lo cargado a mano:** conserva además `PAYMENT_*`, `MAIL_*` y `RESEND_*`, y no vuelve a generar los valores de ejemplo si ya están.
- Pruebas: `tests/unit/drive.test.ts` cubre lo conservado, las claves repetidas y la derivación del contenedor.

## 2026-12-18 · Cuenta de administración local = la real; el contenedor solo recibe lo que necesita

Pedido del propietario: probar el flujo con la cuenta real de administración y que sus claves privadas no lleguen al contenedor.

- **Cuenta de administración local:** el propietario registró la cuenta real en `/registro` (el correo de confirmación llegó por Resend) y se le otorgó el rol con `supabase/prod/02-primer-admin.sql` (ensayo con `rollback` y luego `commit`, sobre la base local, con `audit_log`). Verificado por el propietario el ingreso al panel. Después se quitó el rol y se borró `admin@cachorros.test` en una transacción que antes comprueba que la cuenta real sea admin (queda registro `rol_quitado`). La base local tiene hoy dos cuentas: la real (admin) y una de comprador del propietario.
- **Hallazgo:** **ninguna pantalla asigna roles.** `admin_set_staff_role` existe en la base pero no se la llama desde el código y `/admin/usuarios` es de solo lectura (desde el 2026-12-12 lista solo compradores). Los textos que decían lo contrario se corrigieron en `supabase/prod/02-primer-admin.sql` y `docs/PASE-A-PRODUCCION.md`. Asignar roles desde el panel sería una funcionalidad nueva (decisión pendiente).
- **Seguridad del alta:** verificado en la base que el registro no puede otorgar roles: el disparador de alta solo copia nombre, celular y versiones legales; `anon` y `authenticated` solo tienen `SELECT` sobre `staff_roles` (política: ver los propios); la única función que escribe roles exige que quien llama ya sea admin.
- **Contenedor:** `dockerEnv` pasó de excluir `DEV_*` a una **lista de permitidos** (las variables que `compose.yaml` pasa y la app lee). Las claves privadas del propietario en `.env.local` (`ADMIN_*`, `DEV_*` y cualquier otra) no llegan a `.env.docker` ni al contenedor; `stack:up` además las conserva en `.env.local` (`ADMIN` se agregó a lo que no se borra). Pruebas unitarias actualizadas (`MP_*` tampoco va al contenedor: `compose.yaml` nunca lo pasó).

### Registro 2026-12-18 · Vista del pedido (`/cuenta/pedidos/[code]`)

- Número de pedido reducido (cabecera compacta con rótulo «Pedido» + código + estado) y **resumen del evento arriba** (evento, fecha, entradas, total, enlace al comprobante); en escritorio va en una columna lateral fija.
- Lo que se está ejecutando ahora se ve en curso: aviso con spinner y barra indeterminada («Buscando…», «Encontramos…», «Lo revisa una persona», «Comprobante recibido») y pulso en el paso actual de la línea de tiempo (`OrderTimeline live`). Con `prefers-reduced-motion` se detiene.
- Estilos nuevos al final de `globals.css` (`.order*`, `.alert--live`). Verificado: `tsc` y `eslint` sin errores. Falta revisión visual en navegador con un pedido real.

### Registro 2026-12-19 · Puerta con cuenta única, escáner a pantalla completa y lista de entradas

- Pedido del propietario: una cuenta única de «puerta» con ingreso en `/puerta`, cuyo panel solo tenga la lista de compradores/entradas y el escáner de QR; el escáner a pantalla completa, verde si puede pasar y rojo si no (o si ya se usó), y la entrada queda marcada como usada. El correo de la cuenta es ficticio (no recibe nada) y no accede a «Mi cuenta».
- Migración `20261219140000_puerta_lista_de_entradas` (función `door_attendees`; sin correo, teléfono ni código QR) y pgTAP `210_door_attendees` (20 pruebas). Tipos regenerados. Aplicada en local; **pendiente en producción** (queda 31 de 34).
- Código: `src/lib/door-access.ts`, `door-home.tsx`, `door-refresh.tsx`, páginas `/puerta`, `/puerta/escanear`, `/puerta/lista`; `door-scanner.tsx` reescrito (pantalla completa, veredicto verde/rojo, lector con `BarcodeDetector` o `jsqr`); el componente anterior de la estación se reemplazó por `door-home.tsx`; estilos `.door-*`, `.att*` y `.scanfs*` en `globals.css`. Dependencia nueva: `jsqr` 1.4.0.
- Cuenta: sin cambios de roles en la base (rol `door` global ya existía). Local: `npm run dev:door`. Producción: `supabase/prod/03-usuario-puerta.sql` tras crear el usuario en Supabase.
- El acceso «usuario puerta + clave compartida» (estación) se conserva, solo con escáner.
- Pruebas e2e actualizadas al flujo nuevo (`tickets.spec.ts` bloque «puerta», `door.spec.ts`, `door-station.spec.ts`) con eventos propios en vez del evento de siembra.
- Pendiente: probar con celulares físicos por HTTPS (en especial iPhone/Safari con `jsqr`).

### Registro 2026-12-20 · Lista de puerta simplificada para celular
`/puerta/lista` se rediseñó para usarse con una mano: un solo encabezado (volver · título y evento · actualizar, ambos botones solo con icono y nombre accesible), buscador de una línea (Enter busca; ✕ borra), filtros «Todas / Faltan / Ingresaron» con el contador dentro (reemplazan la fila de contadores y los chips), filas con nombre, «Entrada N de M · tipo», código de pedido en gris y estado a la derecha («Falta» punteado, «Ingresó hh:mm» relleno), y un botón fijo «Escanear entradas» abajo. El inicio de puerta (`DoorHome`) muestra sus tres contadores como tarjetas. Solo interfaz: sin cambios de datos ni migraciones. Archivos: `lista/page.tsx`, `door-refresh.tsx`, `door-home.tsx`, `icons.tsx` (icono `refresh`), `globals.css` (bloque «Puerta»).
**Ajuste (mismo día):** en el escáner, al abrir «Escribir código a mano» el teclado del celular tapaba el campo y los botones. `door-scanner.tsx` ahora ajusta el alto de la pantalla a la ventana visible (`visualViewport`, variables `--vvh`/`--vvt` en `.scanfs`) y, con el campo abierto, oculta el marco y la guía de la cámara para que todo entre sobre el teclado. Sin prueba en celular físico todavía.
**Ajuste (2026-12-21) · QR de otro evento:** el servidor ya rechazaba un QR de otro evento sin ingresarlo ni anularlo (`private.scan_ticket` → `evento_incorrecto`; las consultas solo cuentan `aceptado`). Lo que faltaba era la pantalla: ahora es **naranja**, título «Otro evento» y «Este QR no corresponde a este evento…» (no revela a qué evento pertenece). Vale para cámara y para código escrito a mano, con cuenta de puerta, administración y estación con clave. Prueba e2e nueva en `tickets.spec.ts` (verifica pantalla naranja, que no queda ingreso ni anulación, y que en su propio evento entra con normalidad). También se corrigió un desborde horizontal de la lista de puerta en celular (`.door-list` con `minmax(0,1fr)`) y la prueba de la lista pasó a buscar con Enter.

**Ajuste (2026-12-21) · Margen de la puerta de 48 horas:** el selector de eventos de la puerta (cuenta Puerta y sección «Puerta» del admin) muestra los eventos publicados hasta **48 h después de su hora de inicio** (antes 12 h), y el servidor deja de validar QR pasado ese margen para **todas** las vías (cuenta de puerta, administración y estación con clave; antes la cuenta con sesión no tenía límite). Así quien entra a las 3 a. m. del día siguiente sigue pasando. Como los eventos no tienen hora de fin, el margen cuenta desde el inicio. Migración `20261221120000_puerta_margen_48_horas` (aplicada en local, **pendiente en producción**); constante `GRACE_MS` en `src/lib/door.ts`; error `evento_finalizado`. Prueba e2e nueva en `tickets.spec.ts`. Las pruebas de base (`supabase test db`) no se corrieron: la base local tiene datos propios y varios archivos fallan sin reiniciarla.

**Ajuste (2026-12-21) · El correo de «pago confirmado» no llegaba:** la bandeja (`email_outbox`) se vaciaba por orden de llegada y cada intento toma pocos correos (`deliverPending`, 10). Con cientos de avisos a la dueña acumulados (en local, generados por las pruebas e2e), el correo al comprador quedaba detrás y nunca salía, ni al confirmar desde el panel ni por la verificación automática. Migración `20261221130000_correos_del_comprador_primero` (`claim_emails` prioriza los correos de compradores; aplicada en local, **pendiente en producción**). En local, además, la bandeja solo se vacía en cada confirmación o con `npm run jobs:tick`; en producción la vacía el programador de `.github/workflows/jobs.yml` (aún sin desplegar).

### Registro 2026-12-22 · Respuesta inmediata a clics y esperas (auditoría de rendimiento y UX)

- **Síntoma (pedido del propietario):** al ingresar, cambiar de sección en el panel, abrir Eventos/Pedidos, etc. la pantalla no cambiaba hasta que llegaba el contenido, y la gente volvía a hacer clic.
- **Causas medidas (Chrome, build de producción local en Docker, red Slow 4G y CPU ×4):** (1) no existía ningún el archivo loading de Next; (2) los enlaces del panel tenían `prefetch={false}` y cada pantalla es `force-dynamic`: el clic esperaba toda la respuesta (~630 ms locales; 1,2 s en Drive/Contacto/Portada) con **0 cambios visibles** (primer cambio del DOM = contenido nuevo); (3) `PageLoader` excluye `/admin` a propósito; (4) paginador, pestañas y chips son `Link` con solo cambio de búsqueda en la URL (un el archivo loading de Next no se muestra ahí); (5) Cerrar sesión, Desconectar Drive y los buscadores son formularios nativos sin estado de envío. Además, por pedido hay **dos `auth.getUser()` de red** (proxy + `requireStaff`) y una consulta de roles en serie: costo de servidor que **no se tocó** (ver pendientes).
- **Cambios:** `src/components/nav-feedback.tsx` (montado en el layout raíz): barra fina arriba, enlace/botón tocado marcado con `data-nav-pending` (tinte, cursor `progress`, indicador), contenido del panel atenuado con un indicador al centro (`html[data-nav-busy]`), aviso «Cargando…» para lectores de pantalla pasados 0,4 s y bloqueo del doble envío en formularios nativos; todo con retardo de 120–150 ms (CSS) para que lo rápido no parpadee. `SubmitButton` (`useFormStatus`) en «Acepto y continúo»; 15 botones con texto de «Guardando…» ahora llevan `aria-busy` y un indicador giratorio (`.btn[aria-busy]`). Estilos al final de `globals.css`.
- **Lo que se probó y se descartó (importante):** una primera versión usaba el archivo loading de Next en `/admin` y `/puerta` con el panel lateral real y precarga de los enlaces. Funcionaba (esqueleto a ~30 ms) pero el e2e `admin-access` mostró que **una pantalla de espera transmitida sale con estado 200 antes de decidir permisos**: `/admin` sin sesión dejaba de redirigir y un usuario sin rol dejaba de recibir 404 (se veía el marco del panel). Se retiró; no volver a poner el archivo loading de Next bajo `/admin` ni `/puerta` sin mover antes la decisión de permisos a un layout.
- **Resultado (mismas condiciones):** primer cambio visible tras el clic **3–13 ms** (antes ≈ 630 ms): barra, enlace marcado y contenido atenuado. El contenido final tarda lo mismo (~650 ms; 1,2 s en las pantallas lentas). Pestañas de Pedidos (solo cambia la URL): barra a los 13 ms y se retira al llegar. Cerrar sesión: botón marcado, formulario bloqueado, barra visible. Móvil (390 px, Slow 3G): el cajón se cierra y la barra avanza. Consola sin mensajes (salvo los avisos de precarga de la fuente del sitio, previos).
- **Verificado:** `tsc`, `eslint` (solo el aviso previo de `proof-panel.tsx`), 130 unitarias, build de producción (Docker) y recorrido con Chrome DevTools en escritorio y móvil. **No se corrieron las pruebas e2e de Playwright** (usan correos de Auth reales hasta pasar a Mailpit) ni Firefox/WebKit. Los enlaces del panel siguen sin precarga (`prefetch={false}`).
- **Pendiente (servidor):** reducir los dos `getUser()` por pedido (p. ej. `cache()` de React para el de la página y/o validar el JWT localmente en el proxy), paralelizar `expire_stale_orders` con las consultas de Pedidos, y ver por qué Drive, Contacto y Portada tardan ~2× que el resto. Con Vercel y Supabase remotos cada ida y vuelta pesa más que acá: **medir en producción** después de desplegar.

### Registro 2026-12-22 (2) · Auditoría de producción y menos idas y vueltas a la base

- Informe con mediciones, hallazgos y plan: `docs/AUDITORIA-PRODUCCION-2026-12-22.md`. Causa principal de la espera del panel (1,7–3,3 s por clic): **función en `iad1` (Virginia) y base en `us-west-2` (Oregón)** con varias consultas en serie.
- **Región:** función a `pdx1` (Portland, misma región que la base) en el panel de Vercel y en `vercel.json`. Surte efecto con el próximo despliegue. A verificar con `x-vercel-id` de `/api/health` (debe decir `::pdx1::`).
- **Código:** (1) `src/proxy.ts` usa `auth.getClaims()` en lugar de `getUser()`: refresca la sesión igual y, con las claves de firma asimétricas de producción (ES256, verificado en el JWKS público), verifica la firma sin viaje a Auth; el proxy no decide acceso. (2) `requireStaff` valida la sesión (`getUser`, sin cambios) y lee `staff_roles` **en paralelo** con un cliente aparte (el cliente de Auth toma un cerrojo mientras valida); sin usuario validado se redirige igual que antes. (3) Pedidos corre `expire_stale_orders` en paralelo con esa validación y las lecturas esperan a ambas. De ~4 viajes en serie antes de leer datos a ~2.
- **No se cambió** la validación de cada pantalla (`getUser()`): conserva el corte inmediato de una sesión revocada. Pendientes y decisiones del propietario en el informe (cargador de marca, precarga de fuente en el panel por `not-found.tsx`, índices).
- Verificado en local (Docker): ingreso y navegación del panel con una cuenta temporal (borrada), 130 unitarias, `tsc` y `eslint` sin errores. Sin e2e.
- **Resultado en producción (2026-12-22, tras el despliegue `412fc1b`):** región `pdx1` confirmada por `x-vercel-id`; contenido tras un clic en el panel de ~2,3 s a ~0,76 s (mediana) y primer cambio visible en 1–2 ms; `/admin` primer pintado 2,84 s → 0,82 s, `/admin/puerta` 1,71 → 0,76 s, `/cuenta` 2,06 → 0,95 s. Tabla completa en `docs/AUDITORIA-PRODUCCION-2026-12-22.md`. Producción tiene las 37 migraciones.

### Registro 2026-12-23 · Logo de la portada más arriba en celular

- **Pedido del cliente:** en el celular el logo tapaba las imágenes del video y sobraba espacio arriba.
- **Cambio:** solo CSS en `src/app/(site)/disco.css`, para pantallas en vertical de hasta 1279 px: huella y nombre suben al borde superior (mismo tamaño); frase y botón quedan casi donde estaban. Escritorio y horizontal sin cambios. Se mantiene el velo del video.
- **Verificado:** capturas antes y después en Chromium (320×568 a 820×1180, escritorio y horizontal) contra el contenedor local; WebKit con las mismas medidas; logo legible en 8 cuadros del video; la cabecera sigue apareciendo al desplazar. `lint` (solo el aviso previo de `proof-panel.tsx`), `typecheck`, 130 unitarias, build y `npm run contrast:photos` (titular cumple) pasan. E2E en Chromium y WebKit celular: pasan loader, menú móvil y smoke de `/`; `responsive` de `/` y el zoom al 200 % fallan, y el único hallazgo es la tira de sponsors ya conocida (`spn__viewport`).
- **Sin probar** en un celular físico. **Sin desplegar.**

### Registro 2026-12-23 (2) · La foto del evento se ve completa

- **Pedido del propietario:** las imágenes de los eventos no se deben cortar en ningún dispositivo.
- **Causa:** cajas de proporción fija (4:3, 4:5, 16:9, 1:1) con `object-fit: cover`; además el sello de fecha y los velos tapaban texto del flyer. El archivo subido no se modifica.
- **Cambio:** componente `src/components/event-photo.tsx` (`.flyer`) en la portada, la ficha y la compra; vista previa del panel sin recorte; flyers de la galería de reemplazo con `contain`. Se quitó `photoPosition`. La galería de Drive (mosaico) no cambió. Sin cambios en base ni servidor.
- **Verificado:** portada, ficha, compra y panel con el flyer real y con imágenes 16:9, cuadrada y 1:4, de 320×568 a 1920×1080, en Chromium escritorio y WebKit celular: misma proporción que el archivo, sin recorte ni desborde. Prueba temporal, no quedó en el repositorio. `typecheck`, `lint` (solo el aviso previo) y 130 unitarias.
- **Sin probar** en celular físico. **Sin desplegar.**

### Registro 2026-12-23 (3) · Sponsors después del evento principal

- **Pedido del propietario:** en la portada el orden es evento principal → «Nos acompañan» → «También en agenda» → resto. Antes los sponsors iban después de «Ustedes!».
- **Cambio:** se movió `SponsorsBand` en `src/app/(site)/page.tsx`. **Sin desplegar.**

### Registro 2026-12-23 (4) · «Nos acompañan» sobre fondo blanco

- **Pedido del propietario:** próxima noche, sponsors y agenda se veían iguales (todo negro) y pasaban desapercibidos.
- **Cambio:** solo CSS (`src/app/(site)/disco.css`): la banda de sponsors va sobre `--paper` con texto en tinta; la tira de logos sigue oscura. No se usó el acento como fondo (regla de `DESIGN.md`). **Sin desplegar.**

### Registro 2026-12-23 (5) · El clic en un sponsor abre su enlace

- **Pedido del propietario:** al clicar un sponsor debe abrirse en otra pestaña el enlace cargado en el panel.
- **Causa:** las copias que arman la vuelta de la tira eran `inert`, que también bloquea el clic; solo respondía el logo original (en celular, casi nunca visible).
- **Cambio:** `src/components/sponsors-strip.tsx`: copias sin `inert`, con `aria-hidden` y `tabIndex={-1}`; el clic ya no toma el foco (evita que la tira salte). Prueba `tests/e2e/sponsors.spec.ts` actualizada. **Sin desplegar.**
