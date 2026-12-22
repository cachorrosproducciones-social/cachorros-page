# Auditoría de producción · 2026-12-22

**Alcance:** `https://www.cachorrosproducciones.com/` (portada), `/admin` (Pedidos), `/admin/puerta` y `/cuenta`, con las sesiones que ya estaban abiertas en Chrome (administración y comprador). **Solo lectura:** se recargó y se navegó; no se guardó, borró ni envió nada, y no se tocó la configuración de Vercel ni de Supabase. Al abrir Pedidos la propia aplicación corre su limpieza habitual (`expire_stale_orders`, depuración de comprobantes); es su comportamiento normal.

**Condiciones de medida:** Chrome de escritorio del propietario, desde Argentina, **sin limitación de red ni de CPU**, caché ignorada en cada recarga. Son pocas corridas de una sola persona: sirven para ver el orden de magnitud y la causa, no son un promedio estadístico. Se vuelve a medir con el mismo método después de cada cambio.

## 1. Resumen

El problema que se siente («aprieto y no pasa nada, después cambia») tiene **dos partes** y producción las muestra a las dos:

1. **Falta de respuesta visible** (el código ya la corrige en local, **sin desplegar**): cada clic en el panel tarda entre **1,7 y 3,3 s** y durante todo ese tiempo la pantalla no cambia en nada (el primer cambio visible coincide con la llegada del contenido).
2. **Latencia de servidor** (la causa de que la espera sea tan larga, y **no está resuelta**): la función de Vercel corre en **Virginia (`iad1`)** y la base de datos de Supabase está en **Oregón (`us-west-2`)**. Cada pantalla del panel hace varias consultas **en serie** a la base, y cada una cruza el continente. Un pedido de red ya trae su propio costo: el usuario está en Argentina y entra por el borde de São Paulo (`gru1`) a una función en Virginia.

Lo demás (portada, accesibilidad, buenas prácticas) está bien.

## 2. Mediciones

| Pantalla | TTFB | Primer pintado (FCP) | LCP | Carga completa | Peso | Observación |
|---|---|---|---|---|---|---|
| `/` (portada) | 111 ms | 820 ms | 1,19 s (video de portada) | 1,95 s | 539 KB | CLS 0; consola limpia |
| `/cuenta` | 176 ms | **2,06 s** | 2,06 s | 2,19 s | 572 KB | el contenido llega tarde: espera a la sesión y a la base |
| `/admin` (Pedidos) | 57 ms | **2,84 s** | 2,84 s | 2,94 s | 354 KB | TTFB bajo = la respuesta empieza pronto pero el contenido va por *streaming* tras las consultas |
| `/admin/puerta` | 62 ms | **1,71 s** | 1,71 s | 1,81 s | 353 KB | |

**Navegación dentro del panel (clic en el panel lateral, 10 recorridos):** contenido listo entre **1,76 s (Usuarios)** y **3,29 s (Eventos)**; mediana ≈ 2,3 s. En todos, *primer cambio visible = contenido listo*: cero respuesta mientras tanto. Cada pedido `_rsc` pesa ~3,5 KB y aun así tiene **TTFB de 0,45 a 1,44 s y 0,8 a 1,8 s de descarga** (el servidor va enviando por tandas a medida que termina cada consulta). El peso del código no es el problema: la espera es de servidor.

**Navegación del sitio (comprador):** el cargador de marca aparece a los 3 ms (bien), pero la pantalla queda lista recién a ~1,9 s en `/eventos` y `/galeria`.

**Región (prueba directa):** `x-vercel-id: gru1::iad1::…` en `/api/health`; la respuesta tarda **344–665 ms** para *una sola* consulta a Supabase (un archivo estático del mismo dominio, desde caché: 71 ms). Proyecto de Supabase: `us-west-2`. No hay `vercel.json` en el repositorio, así que la región es la predeterminada.

**Lighthouse (portada, móvil):** Accesibilidad 100 · Buenas prácticas 100 · SEO **63** · Navegación para agentes 100. El único fallo de SEO es `noindex, nofollow` (decisión conocida: se activa al publicar).

**Consola:** portada y `/cuenta` sin mensajes. En `/admin` hay avisos repetidos de **recursos precargados y no usados** (la fuente `archivo_latin_wdth_normal` y una hoja de estilos): el panel precarga recursos del sitio público que no usa.

**Supabase (asesor de rendimiento):** solo avisos informativos: 13 claves foráneas sin índice y 5 índices sin uso. Con los volúmenes actuales **no explican** la demora; no hay consultas lentas por falta de índices.

## 3. Hallazgos, por prioridad

| # | Hallazgo | Impacto | Evidencia | Estado |
|---|---|---|---|---|
| H1 | Sin respuesta visible a los clics del panel | Alto (UX) | primer cambio = contenido, 1,7–3,3 s | **Corregido** (barra, enlace marcado, contenido atenuado, botones; sin el archivo loading de Next, ver el registro del 2026-12-22). Falta desplegar |
| H2 | Función en `iad1` y base en `us-west-2` | **Alto (la mayor parte de la espera)** | `x-vercel-id`, región de Supabase, TTFB de `_rsc` | Sin corregir. Requiere cambio de configuración en producción |
| H3 | Varias idas y vueltas **en serie** a la base por pantalla | Alto (multiplica a H2) | dos `auth.getUser()` por pedido (proxy + página), consulta de roles, `expire_stale_orders` antes de leer Pedidos, `payment_checks` después | Sin corregir |
| H4 | El cargador de marca fuerza una vuelta completa de la moneda (hasta ~1,6 s) antes de abrir | Medio (sitio público) | listo a ~1,9 s en `/eventos` y `/galeria` | Decisión de diseño del propietario |
| H5 | El panel precarga fuente y CSS del sitio público | Bajo | 25 avisos en la consola de `/admin` | Sin corregir |
| H6 | `robots: noindex` | Conocido | Lighthouse SEO 63 | Se resuelve al publicar |
| H7 | Imágenes de marca algo grandes (`huella.png` 600×540 mostrada a 188×169) | Bajo | oversized images | Sin corregir |
| H8 | Índices faltantes / sin uso en la base | Muy bajo hoy | asesor de Supabase | Revisar cuando haya volumen |

## 4. Plan

El orden es por impacto sobre lo que la persona siente. Cada paso se mide **antes y después** con el mismo método (carga de `/admin`, 10 clics en el panel lateral, `/api/health`).

### Paso 0 · Desplegar lo que ya está hecho (H1)
- Código (`nav-feedback.tsx`, `submit-button.tsx`, estilos y `aria-busy` en botones). **No** se usa el archivo loading de Next: una pantalla de espera transmitida sale con estado 200 antes de decidir permisos y rompía las redirecciones y los 404 del panel (lo detectó el e2e `admin-access`). Ver el registro del 2026-12-22 en `ENTREGA-Y-CONTINUIDAD.md`.
- Antes de subir: correr `npm run check`, y las pruebas e2e del panel contra un build local **con el correo en Mailpit** (`npm run stack:mail -- mailpit`), en Chromium escritorio y celular, más Firefox y WebKit para la precarga de los enlaces del panel (antes dio errores de consola en WebKit con enlaces privados).
- **Subir a `main` despliega en producción:** lo hace el propietario o se hace solo con su pedido expreso.
- Resultado esperado: el primer cambio visible pasa de 1,7–3,3 s a menos de 15 ms. El tiempo hasta el contenido no cambia todavía.

### Paso 1 · Región de la función (H2). **Requiere autorización: toca producción**
- Poner la función en la región de la base: `vercel.json` con `{ "regions": ["pdx1"] }` (Portland, la más cercana a `us-west-2`) o el mismo ajuste en el panel de Vercel (*Settings → Functions → Region*).
- Efecto esperado: cada ida y vuelta a la base baja de ~70–90 ms a pocos milisegundos; la ida y vuelta del usuario a la función sube algo (Argentina → Oregón), pero se paga **una vez por pedido** y no por consulta. Con ~6 consultas en serie la ganancia neta esperada es de varios cientos de milisegundos; **es una estimación: se confirma midiendo**.
- Alternativa de fondo (más grande): mover la base a São Paulo (`sa-east-1`) y la función a `gru1`, lo mejor para público argentino. Implica proyecto nuevo, migración de datos, Auth, Storage y secretos, y una ventana de corte: **no se recomienda ahora**; se evalúa si tras el Paso 2 la espera sigue alta.
- Verificación: `x-vercel-id` debe mostrar la región nueva; repetir las mediciones de la sección 2.

### Paso 2 · Menos idas y vueltas por pantalla (H3). Código local
1. **Una sola validación de sesión por pedido:** hoy el `proxy` hace `auth.getUser()` y luego la página hace otro. Evaluar `auth.getClaims()` (verifica la firma del JWT localmente si el proyecto usa claves de firma asimétricas; con la clave simétrica antigua también consulta al servidor de Auth). **Primero** confirmar en la documentación de la versión instalada (`@supabase/ssr` 0.12, `supabase-js` 2.119) y en la configuración del proyecto (*JWT Signing Keys*) y decidir con el propietario: es un control de seguridad (revocación de sesión), no se cambia sin esa decisión. Ahorro mínimo sin tocar seguridad: envolver `getUser` en `cache()` de React para que layout y página no lo repitan dentro de un mismo pedido.
2. **Roles junto con la sesión:** `requireStaff` consulta `staff_roles` después de validar al usuario. Unirlo en una sola función de la base (`rpc`) o lanzarlo en paralelo con las consultas de la pantalla cuando no dependa del resultado. Requiere migración nueva si se crea una función.
3. **Pedidos (`/admin`):** `expire_stale_orders` se ejecuta *antes* de leer. Pasarla a `after()` o al programador (`/api/jobs/cleanup`, ya existente en GitHub Actions) y leer en paralelo; hoy los pendientes se calculan sobre datos recién vencidos, así que hay que confirmar con el propietario que un pedido vencido puede verse unos segundos como pendiente. Incluir `payment_checks` en la consulta principal (o resolverla en el mismo `Promise.all`).
4. **Resto de pantallas** (Eventos, Usuarios, Sponsors, Contacto, Portada, Drive): revisar cada `page.tsx` buscando `await` encadenados que no dependan entre sí y paralelizarlos. Drive y Contacto/Portada ya se vieron ~2× más lentas que el resto en local: empezar por ahí.
- Pruebas: pgTAP si se agrega función; e2e de `orders-admin`, `admin-access` y `admin-panel` (control de permisos incluido: el caso de `orders-admin.spec.ts:235` ya figura como pendiente de revisar en `ESTADO-ACTUAL.md`).
- Resultado esperado: de ~6–8 viajes en serie a ~3.

### Paso 3 · Sitio público (H4, H5, H7)
- **Cargador de marca:** permitir que abra en cuanto la ruta esté lista, con un mínimo corto (p. ej. 500–600 ms) en lugar de esperar la vuelta completa, o saltarlo cuando la ruta destino ya está lista. Es decisión de diseño de marca: se propone y decide el propietario.
- **Panel sin recursos del sitio:** ubicar por qué `/admin` precarga `archivo_latin_wdth_normal` y la hoja de estilos del sitio (probable origen: la fuente y `disco.css` se importan en un layout compartido) y limitarlos al grupo `(site)`.
- **Imágenes de marca:** `huella.png` y similares en una resolución acorde al tamaño mostrado (dos veces el tamaño en pantalla alcanza).

### Paso 4 · Base de datos y SEO (H6, H8). Sin urgencia
- Índices de claves foráneas y baja de índices sin uso: **migración nueva** (nunca editar una aplicada); solo cuando haya volumen real y siempre con `EXPLAIN` sobre las consultas del panel.
- `noindex` → indexable al publicar (ya figura en `docs/PASE-A-PRODUCCION.md`, sección 8).

## 5. Estado de aplicación (2026-12-22, tarde)

Aplicados: Paso 0 (respuesta visible), Paso 1 (región `pdx1` en panel y `vercel.json`) y parte del Paso 2 (`getClaims()` en el proxy, roles en paralelo, limpieza de Pedidos en paralelo). Pendientes: resto del Paso 2 (consultas de Drive/Contacto/Portada), Paso 3 (cargador de marca, precarga de la fuente por `src/app/not-found.tsx`, imágenes) y Paso 4. Las mediciones posteriores al despliegue están al final del registro de `ENTREGA-Y-CONTINUIDAD.md`.

## 5. Resultado después del despliegue (2026-12-22, mismo Chrome y método)

Despliegue `dpl_Aqai9Pvx…` (commit `412fc1b`), estado READY. `x-vercel-id` pasó de `gru1::iad1` a **`gru1::pdx1`** (región confirmada).

| Medida | Antes | Después |
|---|---|---|
| Primer cambio visible tras un clic en el panel | 1,7–3,3 s (= llegada del contenido) | **1–2 ms** |
| Contenido listo tras un clic en el panel (10 recorridos) | 1,76–3,29 s, mediana ≈ 2,3 s | **0,48–1,45 s, mediana ≈ 0,76 s** |
| `/admin`, primer pintado / carga | 2,84 s / 2,94 s | **0,82 s / 0,83 s** |
| `/admin/puerta`, primer pintado / carga | 1,71 s / 1,81 s | **0,76 s / 0,80 s** |
| `/cuenta`, primer pintado / carga | 2,06 s / 2,19 s | **0,95 s / 1,10 s** |
| Consola (errores) | — | sin errores |

Las pantallas más lentas siguen siendo Archivos en Drive (1,45 s) y Eventos (hasta 1,3 s en frío). La primera visita a una función fría suma ~1 s extra (se vio en `/cuenta`: 1,9 s en frío, 0,6 s después).

## 6. Qué no se hizo y limitaciones

- No se probaron flujos que escriben (comprar, subir comprobante, confirmar pedidos, guardar ajustes) para no alterar datos reales: la latencia de esas acciones se infiere de las lecturas.
- No se midió en celular real ni con red móvil; con redes lentas la diferencia entre «con» y «sin» respuesta visible es todavía mayor.
- Las cifras de mejora de los pasos 1 y 2 son **estimaciones razonadas**, no resultados: se reemplazan por mediciones al aplicarlos.
- No se leyeron los registros de ejecución de Vercel para separar tiempo de función y tiempo de red (la herramienta de registros no se usó en esta pasada); es un buen complemento antes del Paso 2.
