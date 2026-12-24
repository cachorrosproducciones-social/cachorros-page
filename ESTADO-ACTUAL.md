# Estado actual del proyecto · punto de entrada

> **Si llegás acá desde otro chat u otra IA: leé este archivo primero, entero.** Es una *foto* de cómo está el proyecto hoy. El *historial* (qué se hizo y cuándo) está en [`ENTREGA-Y-CONTINUIDAD.md`](ENTREGA-Y-CONTINUIDAD.md).
>
> **Última actualización:** 2026-12-23 · **Última verificación contra el código y las pruebas:** 2026-12-14 (sección 6).

## ⚠ Esta documentación está VIVA: actualizala a medida que trabajes

Nada de lo que se sabe del proyecto debe vivir solo en un chat. **Todo cambio que deje el proyecto distinto a lo que dicen estos archivos se documenta en el mismo trabajo**, no «después». Tabla de qué tocar:

| Si… | Actualizá |
|---|---|
| Hacés cualquier cambio visible o de comportamiento | Un registro nuevo al final de [`ENTREGA-Y-CONTINUIDAD.md`](ENTREGA-Y-CONTINUIDAD.md) (formato en esa misma página) **y** las secciones 4 y 5 de este archivo si cambia el estado o hay algo pendiente. |
| Agregás o cambiás una **migración** o el esquema | La tabla de migraciones de [`docs/PASE-A-PRODUCCION.md`](docs/PASE-A-PRODUCCION.md) (sección 3) y, si exige datos de referencia, [`supabase/prod/`](supabase/prod/README.md). |
| El código lee una **variable de entorno** nueva | [`.env.example`](.env.example) y la sección 7 de `docs/PASE-A-PRODUCCION.md`. |
| Cambiás el **diseño** (componentes, tokens, movimiento) | [`DESIGN.md`](DESIGN.md). |
| Cambiás un **requisito, regla de negocio o decisión del propietario** | [`SDD.md`](SDD.md) / [`PRODUCT.md`](PRODUCT.md) y el registro correspondiente. |
| Cambiás un control de **seguridad** | [`docs/SEGURIDAD-CHECKLIST.md`](docs/SEGURIDAD-CHECKLIST.md). |
| Resolvés (o descubrís) un **bloqueo para publicar** | Sección 8 de `docs/PASE-A-PRODUCCION.md` y la sección 5 de este archivo. |
| Agregás un script, comando o «trampa» del entorno | La sección 2 o 7 de este archivo. |

Al terminar: cambiá la fecha de «Última actualización» de los archivos que tocaste y **corré `npm run docs:check`**: comprueba que los enlaces y rutas citadas existan, que la tabla de migraciones de `docs/PASE-A-PRODUCCION.md` coincida con `supabase/migrations/`, que las variables de entorno del código estén en `.env.example` y que no haya secretos ni correos reales. No reemplaza tu criterio (no sabe si el texto es cierto), pero atrapa lo que se rompe en silencio. **Si una afirmación de estos documentos ya no es cierta, corregila o borrala: un documento desactualizado es peor que no tenerlo.**

---

## 1. Qué es

**Cachorros Producciones** organiza noches y encuentros de salsa y bachata en Córdoba (Valle de Paravachasca). Esta aplicación es su sitio y su sistema de venta: **landing** con la próxima fecha, **agenda y galería**, **compra de entradas por transferencia** con comprobante, **verificación con Mercado Pago** (opcional) y **conciliación manual** en un panel, **entradas con QR de ingreso único** y **control de puerta**. Español de Argentina (voseo), zona horaria `America/Argentina/Cordoba`, importes en ARS.

Tres públicos: **compradores** (sitio y «Mi cuenta», con entradas visibles hasta el final del segundo día posterior al evento en Córdoba), **producción** (panel `/admin`) y **puerta** (`/puerta`: ingreso propio con una cuenta única de puerta que solo ve el escáner a pantalla completa y la lista de entradas del evento; administración la tiene también en `/admin/puerta`). La cabecera pública comienza oculta en celulares y tablets en vertical y aparece fija al desplazar la página. Detalle y alcance: [`PRODUCT.md`](PRODUCT.md), requisitos numerados y criterios de aceptación: [`SDD.md`](SDD.md).

## 2. Cómo arrancar y trabajar

**Requisitos:** Node 22 (`>=22.12 <23`; el contenedor usa 22.23.3), Docker Desktop con contenedores Linux, Supabase CLI (viene como dependencia: se usa con `npx supabase`). Guía completa: [`README-LOCAL.md`](README-LOCAL.md).

```powershell
npm ci
npm run stack:up        # levanta Supabase local + Next en Docker y genera .env.local / .env.docker
npm run dev:users       # crea un comprador y un admin LOCALES (contraseñas aleatorias en .env.local, no se imprimen)
npm run stack:health    # comprueba Auth, REST, Mailpit, Studio, Postgres, Next y la ruta contenedor→Supabase
npm run stack:down      # detiene todo; los datos locales se conservan
npm run stack:sync-env  # regenera SOLO .env.docker desde .env.local (el contenedor ve lo mismo que el host)
npm run stack:mail -- resend|mailpit   # correo de Auth: reales (Resend) o buzón local (reinicia Supabase; conserva datos)
npm run dev:clean-buyers [-- --yes]    # borra pedidos y cuentas que no son admin (ensayo sin --yes)
npm run dev:legal -- 2026-12-16        # registra la versión legal vigente en la base local
npm run dev:door                       # crea/actualiza la cuenta de puerta LOCAL (puerta@cachorros.test; clave aleatoria en .env.local como DEV_DOOR_PASSWORD, no se imprime)
```

**Puertos locales:** app en Docker **3000** · API de Supabase **59321** · Postgres **59322** · Studio **59323** · Mailpit **59324** · app con recarga (perfil `dev`) **3001**. Los 593xx son a propósito: en la máquina original Windows reserva el rango 54285–54884.

**Comandos de calidad** (todos desde la raíz): `npm run lint` · `npm run typecheck` · `npm test` (unitarias) · `npm run test:e2e` (Playwright) · `npm run test:db` (pgTAP) · `npm run check` (lint + typecheck + unitarias + build) · `npm run docs:check` (la documentación coincide con el código).

**Reconstruir el contenedor** después de cambiar código (la app en `:3000` es una imagen, no se actualiza sola):

```powershell
docker compose --env-file .env.docker up -d --build web
```

**Scripts útiles** (`scripts/`): `capture-admin.mjs` (capturas del panel con un admin temporal), `capture-ui.mjs`, `capture-landing.mjs`, `contrast-on-photos.mjs` (contraste del texto sobre fotos), `hero-perf.mjs` (costo de render del héroe y del scroll), `verify-docs.mjs` (`npm run docs:check`), `page-weight.mjs`, `load-test.mjs`, `dev-users.mjs`, `dev-orders.mjs`, `stack.mjs`.

**Probar la verificación de transferencias (e2e con simulador):** la prueba levanta un Mercado Pago falso en el puerto 59711 y necesita una app que apunte a él (el contenedor de `:3000` no sirve: no tiene el token real ni esa variable). Con `next dev` ya corriendo, compilá aparte (`npm run build`; dev y build no se pisan) y levantá `MERCADOPAGO_ACCESS_TOKEN=simulado MERCADOPAGO_AUTO_CONFIRM=on MERCADOPAGO_API_URL=http://127.0.0.1:59711 npx next start --hostname 127.0.0.1 --port 3005`; después `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3005 PLAYWRIGHT_NO_SERVER=1 MP_SIMULATOR=1 npx playwright test verificacion --project=desktop-chromium` (un archivo y un proyecto por vez: juntos superan el límite de 6 búsquedas por minuto y fallan). `revision-manual` (la revisión en el panel) se corre igual; sin `MP_SIMULATOR` corre todo menos el reintento del comprador. `verificacion` sin `MP_SIMULATOR` se saltea.

### Trampas conocidas del entorno (ahorran horas)

- **Local = producción (desde 2026-12-18):** el correo de Auth sale por Resend (`[auth.email.smtp]` en `supabase/config.toml`) y los avisos de compra también (`MAIL_ADAPTER=resend`); `.env.docker` es **derivado** de `.env.local` (no se edita a mano) y solo recibe las variables que la app necesita (lista de permitidos en `scripts/env-keep.mjs`: `DEV_*`, `ADMIN_*` y cualquier clave privada tuya se quedan en el host) y las versiones legales locales son las mismas que en producción (`2026-12-16`). **Antes de correr pruebas automáticas** (`test:e2e`, `test:integration`, `test:db`) que dan de alta usuarios `*@example.test` o leen Mailpit: `npm run stack:mail -- mailpit` (si no, se intentan enviar correos reales a direcciones falsas y se gasta la cuota de Resend); después `npm run stack:mail -- resend`. Esas pruebas además usan `2026-11-borrador`: fallan contra la base actual hasta re-sembrar (`stack:reset-db`) o parametrizar la versión.
- **Drive y el host:** el callback de Google es `http://localhost:3000/...`; conectar Drive solo desde `http://localhost:3000/admin/ingresar` (la sesión es por dirección). El resto del flujo, por `http://127.0.0.1:3000`, que es la `site_url` de Auth y la base de los enlaces de los correos de compra: abrir esos enlaces en el mismo navegador/host con el que se compró.
- **Puertos y servidores:** si ya hay un `next dev` de este proyecto corriendo, otro falla con *«Another next dev server is already running»*. Para probar contra lo que ya corre: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 PLAYWRIGHT_NO_SERVER=1 npx playwright test …`. Los servidores temporales de prueba se levantaron en 3005/3006: matalos al terminar. Tras `next build`, **reiniciá** `next start`: un servidor viejo sirve archivos CSS que ya no existen.
- **El proyecto `site-admin` de Playwright muta los ajustes globales del sitio** (contacto, portada, color de acento) y, al terminar, **devuelve todo como estaba** (ajustes, carrusel y fotos de los eventos, guardados al empezar; desde el 2026-12-07). Salvedad: si la foto de «Fusión de fin de año» era una subida propia, la prueba la reemplaza y el archivo anterior se borra.
- **Las pruebas crean y borran usuarios** en la base local (`tests/helpers/local.ts`), pero **se acumulan cuentas de prueba** (cuando una corrida se interrumpe o una suite no limpia): al 2026-12-06 había 417 usuarios, 385 de ellos con rol de personal, casi todos de pruebas (`Persona de Prueba`, `Registro …`, `*@example.test`). No afectan al sitio, pero ensucian `/admin/usuarios`. Limpieza pendiente (no se borró nada sin pedirlo).
- **`.next` y `test-results`:** no descomprimir trazas de Playwright dentro de `test-results/`: `tsc` las toma como código del proyecto y falla.
- **Edición con scripts de shell:** en Bash las barras invertidas de una expresión regular pueden perderse al pasar por un *heredoc* (`/\/admin\//` queda `//admin//`). Para código con regex, editá con el editor de archivos.
- **Fechas del seed:** ver «Pruebas que fallan hoy» (sección 6).
- **Línea de comandos del CLI de Supabase:** opera sobre **local** salvo `--remote`. Ver `docs/PASE-A-PRODUCCION.md`.

## 3. Arquitectura (mapa para orientarse)

**Stack** (versiones fijadas en `package.json`): Next.js **16.4** (App Router, `proxy` en vez de `middleware`) · React **19.3** · TypeScript **6.0** · Motion **14.14** (`motion/react`) · Zod 4 · Supabase (`@supabase/ssr` 0.12, `supabase-js` 2.119) sobre Postgres 17 · Vitest 5 · Playwright 1.65. **Next 16 tiene cambios que tu entrenamiento puede no conocer:** `AGENTS.md` pide leer `node_modules/next/dist/docs/` antes de escribir código.

**Carpetas**

| Ruta | Qué hay |
|---|---|
| `src/app/(site)/` | Sitio público y cuenta del comprador: `/`, `/eventos`, `/eventos/[slug]`, `/galeria`, `/comprar/[slug]`, `/cuenta`, `/cuenta/entradas`, `/cuenta/pedidos/[code]`, `/cuenta/aceptar`, `/cuenta/nueva-clave`, `/ingresar`, `/registro`, `/recuperar`, `/condiciones`, `/privacidad`. |
| `src/app/(staff)/` | Panel y puerta: `/admin` (Pedidos), `/admin/{eventos,eventos/[id],puerta,usuarios,sponsors,drive,sitio,sitio/portada}`, `/admin/ingresar`, `/admin/salir`, `/puerta` (inicio con contadores y dos accesos), `/puerta/escanear` (escáner a pantalla completa), `/puerta/lista` (lista de entradas) y `/puerta/[evento]`, que solo redirige. |
| `src/app/api/` | `health`, `admin/{comprobante/[code],imagen,sponsor,drive/*}`, `galeria/media/[id]`, `pedidos/[code]/{comprobante,verificacion}`, `jobs/{emails,cleanup,verificar}`. |
| `src/app/auth/` | `callback` (enlaces de correo) y `logout` (sesión de comprador). |
| `src/components/` | UI. Landing: `landing.tsx`, `scroll-motion.tsx`, `marquee.tsx`, `reveal.tsx`, `sponsors-band.tsx` + `sponsors-strip.tsx` (tira «Nos acompañan»). Panel: `staff-page.tsx` (armazón), `staff-ui.tsx`, `staff-side.tsx`, `orders-workspace.tsx`, `event-admin.tsx`, `users-list.tsx`, `HeroSlides` (retirado), `sponsors-admin.tsx`, `image-replacer.tsx`, `toast.tsx` (avisos de resultado abajo a la izquierda). |
| `src/lib/` | `auth.ts` (guardas), `supabase/` (clientes y cookies), `catalog.ts`, `orders.ts`, `tickets.ts`, `site-settings.ts`, `gallery.ts` (+ `gallery-drive.ts`, `gallery-drive-rules.ts`, `gallery-shared.ts`, `gallery-client.ts`), `sponsors.ts` (+ `sponsors-shared.ts`), `themes.ts`, `mail.ts`, `drive/`, `rate-limit.ts`, `origin.ts`, `files.ts`, `format.ts`, `receipt/` (lectura del comprobante en el navegador), `mercadopago/` (búsqueda y cruce de pagos). |
| `supabase/` | `migrations/` (fuente de verdad del esquema), `tests/database/` (pgTAP), `seed.sql` (**solo local**), `prod/` (scripts manuales de producción), `config.toml` (**solo local**). |
| `tests/` | `unit/`, `integration/`, `e2e/`, `helpers/`. |
| `docs/`, `design/` | Documentación y propuesta de diseño (ver sección 9). |

**Dos sesiones separadas (decisión del 2026-12-06).** El sitio (compradores) y el panel (personal y puerta) usan **cookies distintas**: `sb-cachorros-auth-token` y `sb-cachorros-staff-token` (`src/lib/supabase/config.ts`). Las rutas `/admin`, `/puerta` y `/api/admin` usan la del personal (`getStaffUser()`, `createClient("staff")`, `requireStaff()`); el resto, la del sitio (`getUser()`, `requireUser()`, `requireBuyer()`). Entrar o salir de una no toca la otra; cada cierre de sesión es de alcance local. Una sesión de comprador **no vale** en el panel (se trata como «sin sesión» y lleva a `/admin/ingresar`). **Excepción deliberada:** `/api/admin/comprobante/[code]` la usan el personal *y* el comprador (su propio comprobante desde «Mis pedidos»): prueba primero la sesión del personal y si no, la del comprador; quién ve qué lo decide la base (RLS). Al sumar una ruta nueva bajo `/api/admin`, decidí a qué público sirve.

**Autorización:** la RLS y las funciones `SECURITY DEFINER` de la base son la autoridad; la capa de Next valida el formato para dar mensajes claros. Los roles (`admin`, `payments`, `door`, este último por evento) viven en `staff_roles` y se leen en cada pedido (no del JWT): quitar un rol corta el acceso de la misma sesión. Cada cambio sensible queda en `audit_log`.

**Datos** (esquema `public`): `profiles`, `legal_documents`, `acceptances`, `staff_roles`, `venues`, `events`, `ticket_types`, `ticket_batches`, vista `agenda`, `orders`, `order_items`, `payment_proofs`, `payment_checks`, `payment_movements`, `reconciliations`, `tickets`, `scans`, `email_outbox`, `rate_limits`, `audit_log`, `site_settings` (una sola fila), `site_media`, `hero_slides`, `gallery_items`, `drive_connection`, `regret_requests` (apagada). Buckets: `comprobantes` (privado), `site-media` (público) y `gallery` (público; sin uso desde que la galería se lee de Drive).

**Caché:** el sitio lee ajustes y catálogo con `unstable_cache` (etiquetas `site-settings` y `catalog`, vencen a los 30 s y 15 s) y el panel las invalida al guardar. La portada (`/`) es dinámica.

**Seguridad de transporte:** `src/proxy.ts` agrega CSP con *nonce* por pedido, refresca la sesión **de la zona que corresponde** y no decide acceso. Mutaciones con sesión exigen mismo origen (`src/lib/origin.ts`). Límites de frecuencia en la base (`rate_limit_hit`).

**Sitio público, dirección visual «Funda de disco»** (2026-12-07): Archivo variable (`src/app/fonts.ts`) y `src/app/(site)/disco.css`, todo bajo `.shell`; el panel no cambia. Ver `DESIGN.md`.

**Portada (landing):** video MP4 de hasta 4 MB y fotograma público en `hero-media`, editables desde Panel → Portada. Huella grande y fija, frase editable y botón «Tickets» troquelado con impulso breve, flecha animada y destello sutil con Motion para React, y enlace a la agenda. En celular y tablet en vertical el logo va arriba y la frase con el botón abajo, para despejar el video (2026-12-23, **sin desplegar**). La foto de cada evento se muestra entera, sin recortes ni elementos encima, en portada, ficha, compra y panel (2026-12-23, **sin desplegar**). Sin video cargado (y en eventos sin foto) se muestra un fondo negro, gris y blanco tornasolado: el sitio no usa imágenes de ejemplo. El cierre usa `public/img-footer.webp`. Se conserva el contenido de las bandas inferiores.

**Panel:** un solo armazón (`StaffPage` + `Panel` + `Meter` + `DateTile`), un ancho por tarea, bloques con encabezado propio y filas de lista; ingreso del personal en una pantalla propia. Sin rótulos de «demostración». Detalle y razones: `DESIGN.md`.

## 4. Qué está hecho

| Área | Estado | Notas |
|---|---|---|
| Sitio público (landing, agenda, ficha, galería) | Verificado en local | Landing rediseñada con carrusel y animaciones de scroll. La galería se lee de Google Drive (ver abajo). |
| Galería desde Drive (`/galeria`, «Ustedes!»; botón «Actualizar galería» en `/admin/drive`) | Código y pruebas unitarias listas; **falta probar con fotos reales** (la carpeta estaba vacía) | Carpeta pública con enlace + `GOOGLE_DRIVE_API_KEY` y `GOOGLE_DRIVE_GALLERY_FOLDER_ID`. Ya no hay sección Galería en el panel: «Actualizar galería» está en «Archivos en Drive». `gallery_items` y el bucket `gallery` quedaron sin uso. |
| Sponsors (`/admin/sponsors` y tira «Nos acompañan» de la portada) | Verificado en local (2026-12-08) | Logo y nombre opcionales pero no ambos vacíos (sin logo, el nombre se muestra como marca escrita; con logo, el nombre se puede ocultar), un enlace opcional, orden, hasta 40. Tira oscura siempre en loop (se repite para cubrir el ancho); sin botón de pausa (decisión del propietario): se frena con el puntero y con el teclado y queda quieta con «reducir movimiento». Migraciones 20 y 21 aplicadas en producción. La interfaz de Sponsors está en cambios locales pendientes de despliegue. |
| Cuenta del comprador, compra por transferencia, comprobantes privados | Verificado en local | Reserva de 30 min, precio congelado, un solo uso de cada QR. |
| Conciliación manual y «Pedidos» (Pendientes/Confirmados) | Verificado en local | La conciliación es **manual**: cada pedido abre una ventana con la decisión (Confirmar, Observar o Rechazar; desde el 2026-12-07 sin cotejo del movimiento ni justificación, por decisión del propietario). La carga de reportes de Mercado Pago se retiró del panel el 2026-12-06 (ver `docs/DECISION-REQ10.md`). |
| Verificación de transferencias con Mercado Pago | Implementada. Con **token real** (2026-12-15): la API devuelve las transferencias recibidas y el cruce por número de operación funciona con un comprobante real de BNA+; el flujo comprar → verificar → QR por entrada pasa en e2e **con un Mercado Pago simulado**. Falta una transferencia real que se confirme sola | Sin `MERCADOPAGO_ACCESS_TOKEN` todo funciona como antes (se sube el archivo y el número se completa solo). Con token, el archivo se guarda solo si el pago no se confirma al momento por su número o se confirmó por importe; **los comprobantes se borran 30 días después del evento** (nunca de uno próximo o en curso), al abrir Pedidos o con `/api/jobs/cleanup`. Confirmación automática: `off` por defecto; `on` en el `.env.local` de esta máquina. Bancos que muestran un número interno (Santander) se confirman por importe solo si hay un único pago posible y ningún otro pedido pudo hacerlo (decisión del propietario, 2026-12-15; regla en `SDD.md` REQ-05b); si hay dudas, lo resuelve una persona. Esos casos quedan marcados en `payment_checks.would_confirm` como `importe:<id>` y en el panel como «Confirmado por importe». En Pendientes, «Revisar a mano» señala lo que no se pudo verificar; un pedido que perdió el cupo por no enviar el archivo figura como «Cupo liberado» hasta que se confirme o se rechace. El filtro «Revisar a mano» deja solo esos. Al crear la cuenta se pide el celular; desde el pedido se abre el chat con un enlace `wa.me` (sin API) o, si la cuenta es anterior y no lo cargó en «Mi cuenta», se ofrece el correo. Ver `docs/DECISION-REQ10.md`. |
| Entradas con QR y puerta | Verificado en local | Probado con diez escáneres leyendo el mismo QR a la vez (un solo ingreso aceptado); **no** probado con celulares físicos por HTTPS. |
| Eventos del panel | Verificado en local (2026-12-06) | «Nuevo evento» es una ventana (nombre, fecha, dirección, descripción): el enlace público se genera solo, **no hay estados** (se publica al crear) y se puede **borrar con confirmación** (si tiene pedidos o entradas la base lo impide). «Pausar la venta» solo existe al editar. `/admin/eventos/nuevo` redirige a la lista. |
| Panel `/admin` (eventos con sus cifras, entradas, usuarios, portada y apariencia, contacto, Drive) | Verificado en local | Rediseñado el 2026-12-06; ese mismo día los detalles y formularios cortos pasaron a **ventanas emergentes** (`src/components/modal.tsx`: pedido, rol, tanda, confirmaciones de borrado). |
| Puerta (`/puerta` y `/admin/puerta`) | Verificado en local (2026-12-19) | Ingreso propio; la cuenta de puerta (rol `door`) ve **solo**: inicio con contadores, **escáner a pantalla completa** (verde «Puede pasar» / rojo «Entrada ya usada» o «No puede pasar») y **lista de entradas** (rediseñada para celular el 2026-12-20: filtros con contador y botón fijo «Escanear entradas»; nombre del comprador, «Entrada N de M», estado; sin correo ni teléfono). Admin: sección «Puerta» en el panel con lo mismo. Detalle en «Puerta con cuenta única» abajo. |
| Código corto de evento | Verificado en local (2026-12-07) | El panel usa `/admin/eventos/cs0001` (`events.code`, incremental e inmutable); el id largo redirige. |
| QR de cada entrada vendida | Verificado en local (2026-12-07) | «Ver QR» en el detalle del evento: imagen descargable/compartible, solo admin y solo entradas activas. |
| Listas del panel paginadas | Verificado en local (2026-12-07) | Pedidos, Usuarios, Eventos (pestañas Próximos y Anteriores) y Entradas vendidas: 15 por página, pedidas al servidor (`src/lib/paging.ts`, `Pager`). |
| Sesiones separadas sitio/panel | Verificado en local | Pruebas e2e dedicadas en `admin-access.spec.ts`. |
| Google Drive | **Sin probar con cuenta real**; desde 2026-12-11 trabaja solo dentro de `GOOGLE_DRIVE_ROOT_FOLDER_ID` con permiso `drive` (hay que reconectar) y la subida (ventana, con Guardar) exige carpeta de evento: existente o nueva | Ver `ENTREGA-Y-CONTINUIDAD.md` (registro 2026-12-03). |
| Devoluciones / arrepentimiento | **Apagadas** | Decisión del propietario; reversibles por migración nueva. |
| **Producción** | **37 de 37 migraciones** (verificado en solo lectura el 2026-12-22: coincide con `supabase/migrations/`); código desplegado hasta el commit `412fc1b` (2026-12-22) | Ver sección 5, `docs/PENDIENTES-PRODUCCION.md` y `docs/PASE-A-PRODUCCION.md`. |

## 5. Pendientes y decisiones abiertas

**Producción verificada (2026-12-12):** Vercel sirve el commit 87b9b05 y /api/health confirma la conexión a Supabase. Auth redirige al sitio público. Supabase registra las 26 migraciones, conserva el rol de administración y los cuatro objetos de Storage, y sigue sin documentos legales, eventos ni pedidos. Se verificaron las tres variables de Drive en Vercel para el próximo despliegue. Faltan publicar el código nuevo, probar Drive con la cuenta real y completar las tareas de salida. Ver [Configuración](docs/PRODUCCION-CONFIGURACION.md) y [Pendientes](docs/PENDIENTES-PRODUCCION.md).

**Correo y dominio (2026-12-16):** dominio en el proyecto de Vercel y verificado en Resend; clave y SMTP de Auth cargados por el propietario; plantillas de confirmación y recuperación en español en el panel y en `supabase/templates/`. Falta probar un correo de cuenta real. El adaptador `resend` (`src/lib/mail.ts`) se probó en local y está sin desplegar. URL del dominio cargadas en Vercel, Supabase y Google; app OAuth publicada; Search Console verificado. Producción sirve `831fc05` y **falta el Redeploy** (lo hace el propietario). Versiones legales `2026-12-11` activas: `/registro` responde y la venta está abierta.

**Bloquean publicar** (detalle en `docs/PASE-A-PRODUCCION.md`, sección 8): correo de producción (falta la clave de Resend, el SMTP de Auth y desplegar el adaptador); pasar `robots` a indexable; revisión profesional de los textos legales, identificación del vendedor y decisión sobre el botón de arrepentimiento; `PAYMENT_ALIAS`/`PAYMENT_HOLDER` reales; fotos propias en lugar de las CC BY de terceros; MFA de administración; valores de sesión y límites de Auth remotos; destino de despliegue (no hay `netlify.toml`; hay `Dockerfile`); cuentas reales del equipo; contenido real.

**Funcionalidad que falta aunque no bloquee:**
- **Verificación con Mercado Pago, para encenderla:** (token real y primera lectura de la API: hechos el 2026-12-15) ~~una transferencia real que se confirme sola~~ (hecha el 2026-12-18, Galicia → Mercado Pago, ver abajo); comprobantes de BBVA, Macro, Brubank, Ualá, Naranja X, Cuenta DNI, MODO y otros; **programador para `/api/jobs/verificar` (sin él, un pago solo se busca mientras la pantalla del pedido está abierta; hay uno listo en `.github/workflows/jobs.yml` que despierta cada 5 min pero solo actúa si hay pedidos «a término» o correos en cola; inerte hasta cargar `SITE_URL` y `JOBS_SECRET` en GitHub y subirlo a `main`)**; cargar las variables en producción (las migraciones 27 a 31 ya están aplicadas); publicar una versión nueva de los textos legales; un evento en modo sombra antes de `MERCADOPAGO_AUTO_CONFIRM=on`.
- **Salones:** el panel pide nombre, localidad y dirección manual. La ficha pública y la próxima noche del inicio muestran la dirección guardada; todo el bloque del lugar, con «Cómo llegar», es un enlace a Google Maps sin configuración de API ni facturación. Si falta calle y número, usa el nombre del salón y la localidad. El servidor reutiliza el salón por nombre y localidad.
- **Acceso Puerta sin correo:** cuenta `puerta` con una clave y un evento asignado desde `/admin/puerta`. Acceso separado del panel. La migración 22 ya está en producción. Falta desplegar el código y configurar la estación.
- **No hay pantalla para publicar versiones legales** (`legal_documents`): hoy solo por SQL (`supabase/prod/01-referencia.sql`).
- «Quiénes somos» cuenta los siete años de actividad en el texto y enlaza desde el menú. «Ustedes!» usa la galería de fotos y videos en inicio y en /galeria. El pie incorpora «Seguinos» en Instagram y su frase se edita en Panel → Contacto y redes.
- Prueba de carga y consumo contra los planes (`docs/PRESUPUESTO-Y-LIMITES.md`).

**Repositorio:** Git en `cachorrosproducciones-social/cachorros-page`, rama `main`. **Cada push a `main` se despliega solo en producción (Vercel).** Commits y subidas **solo a pedido del propietario**.

## 6. Verificación (2026-12-06)

**Actualización del 2026-12-12:** `npm run check` pasó completo (70 unitarias). La base local tiene las 26 migraciones. Las pruebas pgTAP de video y frase del pie pasaron. La prueba `070_site_admin` falló en los casos que usan el evento y la tanda de ejemplo retirados de la base local.

| Qué | Resultado |
|---|---|
| `npm run lint`, `npm run typecheck`, `next build` | Sin errores |
| `npm test` (unitarias) | 48/48 (tras quitar las 12 de Mercado Pago) |
| pgTAP (`npm run test:db`) | Todo pasa **salvo `010_catalog_rls` test 7** (fecha del seed) |
| `supabase db diff --schema public,storage` | *No schema changes found*: las migraciones reproducen el esquema local |
| `supabase/prod/99-verificar.sql` en local | Sin `FALLA` salvo los dos controles que *deben* fallar en local (versión legal «borrador» y salones de ejemplo del seed) |

**e2e (Playwright): la suite completa NO se corrió de una sola vez.** Se corrieron subconjuntos, en distintos momentos de los días 2026-12-05 y 2026-12-06; cada fila es una corrida real:

| Suites | Motores | Contra | Resultado |
|---|---|---|---|
| `admin-site`, `a11y`, `smoke`, `flows` (tras Motion y rendimiento del héroe) | Chromium escritorio y celular, Firefox, WebKit celular (`admin-site` solo Chromium) | build de producción local | 232 pasan, 4 omitidas |
| `responsive` (más `admin-site`) | Chromium escritorio y celular | build de producción local | `responsive` pasa entero (barrido 320–3840 px y zoom de texto al 200 %); `admin-site` falló 1 vez (mensaje de confirmación del carrusel), se corrigió y pasó en la fila anterior |
| `auth`, `admin-access` (sesiones separadas) | Chromium, Firefox, WebKit celular | contenedor Docker | 63 pasan |
| `admin-panel`, `admin`, `orders-admin`, `admin-access`, `smoke`, `a11y`, `tickets`, `drive`, `security`, `responsive`, `admin-site` (rediseño del panel) | Chromium escritorio y celular | build de producción local | 277 pasan, 26 fallan por cambios de comportamiento ya corregidos; al repetir `admin-panel`, `mercadopago`, `tickets`, `orders-admin` y `responsive`: 139/139 |
| `smoke`, `a11y`, `catalog`, `admin-panel`, `admin-access`, `flows`, `orders` (tras quitar los rótulos) | Chromium escritorio y celular | contenedor Docker | 192 pasan; fallan `catalog` (fecha del seed) y 4 de `orders` (regresión del comprobante, **corregida después**) |
| `orders`, `orders-admin`, `tickets`, `security` (tras corregir el comprobante) | Chromium escritorio, celular y Firefox | contenedor Docker | 126 pasan |
| `orders`, `tickets`, `security`, `smoke`, `flows`, `orders-admin`, `admin`, `admin-panel`, `admin-access`, `a11y` (tras las ventanas emergentes y quitar Mercado Pago) | Chromium escritorio y celular | build de producción local (:3001) | 250 pasan, 2 omitidas |
| `orders`, `orders-admin`, `admin`, `admin-panel` (ídem) | Firefox y WebKit celular | build de producción local (:3001) | 75 pasan, 1 omitida |
| `admin-site` (ídem) y `responsive` filtrado a las rutas del panel | Chromium escritorio y celular | build de producción local (:3001) | 4 y 24 pasan |

**Lo que NO se volvió a correr después del último cambio de código:** `responsive` completo (solo se corrió la parte del panel; el barrido del sitio público no se repitió desde antes de quitar los rótulos), `drive`, `catalog`, `auth`, el panel en el contenedor Docker de :3000 (la imagen se reconstruyó el 2026-12-14, pero el panel no se volvió a probar contra ella), `whatsapp`, `external-links`, `loader`, y los tests de integración de Vitest (`npm run test:integration`). **Antes de publicar, correr la suite completa de una vez** (`npm run test:e2e`, que incluye los cuatro motores) y registrar el resultado acá.

**Pruebas que fallan hoy, y por qué:** `supabase/tests/database/010_catalog_rls.test.sql` (test 7) y `tests/e2e/catalog.spec.ts` («la agenda muestra estados…») esperan que «Fusión de fin de año» esté en *próximamente*, pero `seed.sql` fija el inicio de venta de esa tanda en `now() + 10 días` **al momento de sembrar**; pasados esos 10 días ya está a la venta. No es un defecto del producto. Arreglo: re-sembrar con `npm run stack:reset-db -- --yes` (**borra la base local**: usuarios de prueba, imágenes subidas, ajustes) o volver las pruebas independientes de la fecha. Decisión pendiente.

**Además, vistas el 2026-12-10** (contra `next dev` en :3001):
- `responsive.spec.ts`, inicio `/` (anchos chicos y zoom al 200 %): marca como recortada la tira de sponsors cuando hay sponsors cargados. Es sitio público.
- `orders-admin.spec.ts:235` (alcance del rol Pagos en Pedidos): ve 1 fila donde espera 0. **Revisar: es un control de permisos.**
- Intermitentes, pasan solas y fallaron al correr varias juntas: `admin-site.spec.ts` (fotos de respaldo; no carga la foto del cierre) y `door-station.spec.ts`.

**Verificación del 2026-12-14 (verificación de transferencias):** `lint`, `typecheck`, `build` y 88 unitarias pasan. pgTAP 170 (nueva) pasa; 030, 050, 060, 070 y 090 pasan corridas con el seed cargado dentro de su transacción. Sin ese recurso, varias fallan porque la base local no tiene los eventos de ejemplo; con él, 010 y 120 todavía difieren por el evento propio de la base local. Recorridos en Chromium contra un Mercado Pago simulado: pasan. La suite e2e completa no se corrió.

**Verificación del 2026-12-15 (Mercado Pago real, solo lectura):** ver `ENTREGA-Y-CONTINUIDAD.md`. `tests/e2e/verificacion.spec.ts` pasa en Chromium escritorio, Chromium celular y Firefox (un motor por vez); `typecheck` y 97 unitarias pasan (con la confirmación por importe, 5 casos e2e en los tres); `lint` sin errores (1 aviso previo en `proof-panel.tsx`). La e2e se saltea sola si no se la apunta al simulador.

**Verificación del 2026-12-18 (transferencia real, local, token real en solo lectura):** pedido de $6.000, comprobante de Galicia (nº de operación y ID COELSA de 22 caracteres). El lector leyó una «O» por un «0» y el cruce lo toleró. Mercado Pago tardó unos 5 minutos en mostrar el pago en `/v1/payments/search`; en cuanto apareció, la pantalla del pedido (que consulta cada tanto) lo confirmó por número (`payment_movements` y 1 entrada creados). **Hallazgo:** la demora de Mercado Pago es de minutos, así que la confirmación NO puede depender de la pantalla abierta. El código ya lo prevé (`POST /api/jobs/verificar`, que recorre todos los pedidos pendientes sin sesión), pero nada lo llamaba: ni local ni producción tenían programador. Agregados `npm run jobs:tick` (programador local, cada minuto; `-- --once` hace una pasada) y `.github/workflows/jobs.yml` (cada 5 min, para producción).

**Programador que solo trabaja cuando hace falta (2026-12-18):** `GET /api/jobs/verificar` es una sonda barata (no llama a Mercado Pago): devuelve `{verification:{pending,due},emails}`. El programador pasa al `POST` solo si `due > 0` (o hay correos). Un pedido está «a término» según `src/lib/mercadopago/schedule.ts`: no antes de 3 min de presentado el comprobante, luego cada ~4 min los primeros 15 min, cada ~9 min hasta las 2 h y cada ~28 min hasta las 72 h (`tests/unit/mp-schedule.test.ts`). Sin pedidos esperando, cada vuelta es una consulta a la base y nada más. `npm run lint`, `typecheck`, 126 unitarias y `build` pasan. **No se probó contra el stack local** (Docker estaba apagado al terminar): falta reconstruir el contenedor web y correr `npm run jobs:tick -- --once`. Comprobado: `jobs:tick -- --once` responde 200 con `ran:true` sin ninguna sesión de comprador. No se repitió la compra con la pantalla cerrada.

**Un solo correo al comprador (2026-12-19, decisión del propietario):** se quitó «Recibimos tu comprobante»; llega únicamente «Pago confirmado» cuando las entradas con su QR están listas. Se mantienen «pedido observado» y «pedido rechazado» (piden una acción). Migración `20261219120000_un_solo_correo_de_entradas` (aplicada en local; **pendiente en producción**, que queda con 31 de 32). Se quitó la plantilla de `src/lib/mail.ts`. Verificado: pgTAP 050 (42 de 42, con eventos de ejemplo y la versión legal del seed cargados dentro de su transacción), typecheck y 126 unitarias. **`tests/e2e/tickets.spec.ts` está adaptada (cuenta los correos del comprador) pero no corrió:** la base local no tiene el evento de ejemplo que usa.

**Avisos a la dueña (2026-12-19, pedido del propietario):** correo a la casilla de la dueña cuando (1) alguien reserva o compra y (2) hay que validar a mano: la verificación con Mercado Pago pasó a excepción, encontró un pago y espera confirmación (modo sombra), o se subió un comprobante y la verificación automática no está activa. Migración `20261219130000_aviso_a_la_duena` (aplicada en local; **pendiente en producción**, que queda con 31 de 33). Los avisos usan la misma bandeja con reintentos y salen al destinatario `owner`, que `src/lib/mail.ts` reemplaza por `MAIL_OWNER_TO`: **la dirección no está en el repositorio (es público) ni en la base**. **Falta cargar `MAIL_OWNER_TO` en Vercel con la casilla indicada por el propietario** (y en local no está cargada: con `MAIL_ADAPTER=resend` los correos locales salen de verdad). Verificado: disparadores en una transacción deshecha (reserva → 1 aviso; excepción → 1 aviso y ninguno en el reintento; comprobante sin verificación → 1 aviso; el comprador no recibe nada), pgTAP 050 (42) y 170 (24) con los datos del seed cargados dentro de su transacción, 7 unitarias de `mail`. No se envió ningún correo real.

**Puerta con cuenta única (2026-12-19, pedido del propietario):** una sola cuenta de puerta, con correo ficticio (de la forma `puerta@<dominio de la marca>`, sin buzón: no recibe nada) y clave elegida, que ingresa por `/puerta` y no puede abrir el panel ni «Mi cuenta» ni ingresar por el sitio de compradores (las cuentas del personal ya están bloqueadas en `/ingresar`). Es una cuenta de Supabase Auth con el rol `door` global (sin evento), sin migración de roles: se crea en el panel de Supabase (Authentication → Add user, *Auto Confirm User*) y se le da el rol con `supabase/prod/03-usuario-puerta.sql`. Pantallas: `/puerta` (contadores y dos botones), `/puerta/escanear` (cámara a pantalla completa; el veredicto ocupa toda la pantalla: **verde** «Puede pasar» que se cierra solo a los 1,6 s, **rojo** «Entrada ya usada» con la hora del primer ingreso, «No puede pasar» para anulada, de otra fecha o inválida; hay un campo manual como respaldo) y `/puerta/lista` (paginada de a 15, búsqueda por nombre o código de pedido, filtros Todas/Faltan/Ingresaron). El marcado «usada» lo hace la base: `validate_ticket` + índice único `scans_one_accepted_per_ticket` (un solo ingreso aceptado aun con varios celulares). Migración `20261219140000_puerta_lista_de_entradas` (función `door_attendees`, solo lectura, mismos permisos que `door_stats`; no devuelve correo, teléfono ni el código QR; aplicada en local, **pendiente en producción**). Lector: `BarcodeDetector` si existe y, si no (iPhone/Safari), `jsqr` (dependencia nueva, Apache-2.0). El acceso «usuario `puerta` + clave compartida» de `/admin/puerta` se conserva (solo escáner, sin lista). **No probado con celulares físicos por HTTPS.** Pruebas: pgTAP `210_door_attendees` (20), e2e en `tickets.spec.ts` (bloque «puerta»), `door.spec.ts` y `door-station.spec.ts`.

**Entrada ya usada en «Mi cuenta» (2026-12-20):** si una entrada ya ingresó por la puerta, la tarjeta muestra «Ya ingresó», oculta el QR y dice que ese QR ya se utilizó y cuándo. Migración `20261220120000_mis_entradas_ya_usadas` (función `my_ticket_entries`, aplicada en local, **pendiente en producción**). Sin prueba e2e todavía.

**Compartir cada entrada (2026-12-19, pedido del propietario):** en «Mi cuenta» cada entrada ya era un QR propio (un ticket por unidad, un solo uso); ahora cada una tiene su botón «Compartir esta entrada» (`src/components/share-ticket.tsx`, dentro de `TicketCard`). Arma una imagen con evento, fecha, el QR y «Entrada N de M · Sirve para un solo ingreso» y la manda con la Web Share API (menú nativo: WhatsApp, Instagram, Mensajes…); si el navegador no puede compartir archivos (computadora) la descarga. Sin cambios en la base ni en el servidor. Verificado con Playwright en Chromium escritorio y celular (`tests/e2e/tickets.spec.ts`, 2 pruebas nuevas, con el menú de compartir simulado) y a ojo con una captura de la imagen generada. **No probado en un teléfono real** (WhatsApp/Instagram reales, Safari en iPhone): el menú lo dibuja el sistema operativo.

**Respuesta a clics y esperas (2026-12-22):** barra de progreso global, enlace marcado y contenido atenuado (`nav-feedback.tsx`, todo del lado del navegador; **no** usar el archivo loading de Next en `/admin` ni `/puerta`: rompe redirecciones y 404) y botones con `aria-busy`. Primer cambio visible: ~630 ms → <15 ms. Sin e2e ni WebKit/Firefox todavía; pendiente la parte de servidor (dos `getUser()` por pedido). Detalle en `ENTREGA-Y-CONTINUIDAD.md`. **Auditoría de producción (2026-12-22):** causa principal de la espera = función en Virginia y base en Oregón; se movió la función a `pdx1` (`vercel.json` y panel de Vercel), el proxy usa `getClaims()` y `requireStaff`/Pedidos paralelizan consultas. Ver `docs/AUDITORIA-PRODUCCION-2026-12-22.md`.

## 7. Cuentas y datos locales

- **Desde 2026-12-18 la cuenta de administración local es la cuenta REAL de producción** (la misma persona/correo; contraseña propia de local, independiente de producción). `admin@cachorros.test` y los compradores de prueba se borraron. Los roles del equipo **no se asignan desde el panel** (no hay pantalla): se otorgan por SQL con `supabase/prod/02-primer-admin.sql` sobre una cuenta ya registrada y confirmada. `DEV_ADMIN_*` en `.env.local` ya no corresponde a una cuenta existente: **no corras `npm run dev:users`** (volvería a crear las cuentas demo). `npm run dev:clean-buyers` borra todo lo que no sea admin, incluida cualquier cuenta de comprador de prueba que hayas registrado.
- `npm run dev:users` crea un **comprador** (`comprador@cachorros.test`) y un **admin** (`admin@cachorros.test`) locales; las contraseñas se generan al azar y se guardan en `.env.local` (`DEV_*`). `.env.local` no se versiona y `stack:up` no lo pisa.
- Las pruebas y `capture-admin.mjs` crean cuentas temporales y las borran.
- La base local tiene datos propios del propietario (imágenes subidas, ajustes). **No ejecutar `stack:reset-db` sin avisar.**

## 8. Reglas de trabajo

1. **No tocar producción ni servicios remotos sin autorización expresa** (cuentas, proyecto de Supabase, hosting, correo, dominio). **No hacer commits, subidas ni `git init` sin que el propietario lo pida.**
2. Una migración aplicada en un ambiente compartido **no se edita**: se agrega otra.
3. Seguir `DESIGN.md` y `SDD.md`; no inventar APIs: confirmar versión instalada y documentación oficial.
4. Después de cambios importantes: lint, typecheck, pruebas y build; verificar la interfaz en el navegador (escritorio y celular).
5. Ningún secreto en archivos, logs ni chats.

## 9. Mapa de documentos

| Archivo | Para qué |
|---|---|
| **`ESTADO-ACTUAL.md`** (este) | Foto actual y reglas de mantenimiento. **Empezar acá.** |
| [`ENTREGA-Y-CONTINUIDAD.md`](ENTREGA-Y-CONTINUIDAD.md) | Historial: un registro por avance, con cambios, decisiones, comandos y resultados. |
| [`docs/PASE-A-PRODUCCION.md`](docs/PASE-A-PRODUCCION.md) | Runbook de migraciones, datos de referencia, configuración y bloqueos de salida. |
| [`docs/PRODUCCION-CONFIGURACION.md`](docs/PRODUCCION-CONFIGURACION.md) | Foto de producción: cuentas, Supabase (migraciones, Storage, Auth), Vercel (proyecto, variables, cron), Google Drive y Maps, correo, dónde vive cada secreto y cómo rotarlo. |
| [`docs/PENDIENTES-PRODUCCION.md`](docs/PENDIENTES-PRODUCCION.md) | Lista de tareas para terminar el pase a producción. |
| [`supabase/prod/README.md`](supabase/prod/README.md) | Scripts SQL manuales de producción y su verificación. |
| [`PRODUCT.md`](PRODUCT.md) · [`SDD.md`](SDD.md) | Producto, requisitos numerados, arquitectura y criterios de aceptación. |
| [`DESIGN.md`](DESIGN.md) | Sistema visual **implementado** (manda el código si hay diferencias). |
| [`CALIDAD-Y-DESPLIEGUE.md`](CALIDAD-Y-DESPLIEGUE.md) | Matriz de pruebas, seguridad, Docker y criterios de lanzamiento. |
| [`README-LOCAL.md`](README-LOCAL.md) | Entorno local paso a paso. |
| [`docs/SEGURIDAD-CHECKLIST.md`](docs/SEGURIDAD-CHECKLIST.md) | Controles de seguridad: estado y pendientes. |
| [`docs/AUDITORIA-PRODUCCION-2026-12-22.md`](docs/AUDITORIA-PRODUCCION-2026-12-22.md) | Auditoría de rendimiento y UX de producción (mediciones, hallazgos y plan por pasos). |
| [`docs/DECISION-REQ10.md`](docs/DECISION-REQ10.md) · [`docs/PRESUPUESTO-Y-LIMITES.md`](docs/PRESUPUESTO-Y-LIMITES.md) · [`docs/ANALISIS-LANDING.md`](docs/ANALISIS-LANDING.md) | Decisiones y mediciones puntuales. |
| [`design/`](design/DISENO.md) | Propuesta de diseño F01 (prototipo, capturas, licencias). |
| `AGENTS.md` / `CLAUDE.md` | Instrucciones para agentes de IA (apuntan a este archivo). |
