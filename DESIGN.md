# DESIGN.md · Cachorros Producciones

Sistema visual del producto, derivado de la interfaz implementada (`src/app/globals.css`, `src/components/`) y de la propuesta aprobada (`design/DISENO.md`). Si algo de acá contradice el código, manda el código y se corrige este archivo.

## Identidad

Noche, monocromo, celular en mano. Fondo casi negro, texto blanco, bloques invertidos (blanco con tinta negra) solo para lo que hay que ver primero: entrada válida, QR, botón principal. La huella, el lettering y la firma del logo se usan **sin deformar** (`public/brand/`). El resto del sistema sale de sus formas: círculos (almohadillas, «O»), triángulos («A») y píldoras. La interfaz no usa color para comunicar estado: va con forma y palabra. El color vive en las fotos y en el acento de compra.

## Color (variables en `:root`)

| Token | Valor | Uso | Contraste sobre `--bg` |
|---|---|---|---|
| `--bg` | `#0a0a0a` | Fondo | — |
| `--s1` `--s2` `--s3` | `#141414` `#1d1d1d` `#2a2a2a` | Tarjeta, elevado, relleno de barra | — |
| `--line` | `#2c2c2c` | Separadores | decorativo |
| `--line-strong` | `#767676` | Bordes de controles | 3,9:1 (UI) |
| `--dim` | `#9a9a9a` | Apoyo | 6:1 |
| `--mute` | `#b4b4b4` | Texto secundario | 9,6:1 |
| `--text` / `--paper` | `#f4f4f4` | Texto, bloques invertidos | 18:1 |
| `--ink` | `#0a0a0a` | Tinta sobre bloques invertidos | — |

Estrategia: neutros para la interfaz y un único acento (`--hot`, «brasa») para comprar. **Las fotos van a color natural** y se unifican con un tratamiento común (sección «Fotos»). Fuera de las fotos, sin degradados decorativos.

## Tipografía

- **Titulares:** Jost 900, mayúsculas, `line-height: .92`, `text-wrap: balance`. Escala: `d-xl` (portada/ficha, hasta 6 rem), `d-l` (títulos de página, hasta 4 rem), `d-m` 2 rem, `d-s` 1.4 rem. Autoalojada (`src/app/fonts`, SIL OFL).
- **Interfaz y formularios:** Atkinson Hyperlegible Next 400–800, 17 px base, números tabulares. Autoalojada, SIL OFL.
- El lettering original **no** se reemplaza ni se imita.
- No hay eyebrows ni numeraciones de sección: el titular lleva el peso.

## Forma y espacio

- Botón: píldora, 52 px de alto (44 px compacto), borde 2 px. Campo: 14 px de radio, 52 px, borde `--line-strong`. Tarjeta: 20 px.
- Contenedor: 1200 px con `--gutter` (5vw acotado a 1.25–3 rem); cabecera, héroe, página y pie comparten el mismo borde.
- Entrada: tarjeta blanca con borde troquelado (máscara radial) y línea de corte punteada.

## Estados (forma + palabra, nunca solo color)

| Estado | Tratamiento |
|---|---|
| Confirmado / a la venta / válida | Píldora blanca con tilde en círculo |
| En revisión / próximamente | Borde blanco con reloj |
| Observado / envío tardío / ya usado | Triángulo de advertencia; relleno rayado |
| Rechazado / no válido | Cuadrado tachado; texto tachado |
| Agotado / vencido / finalizado | Borde punteado, gris |
| Puerta | Pantalla completa: ícono 96 px + frase en Jost 900 + datos mínimos |

## Movimiento

CSS para foco, hover, estados, esqueletos, cinta y hoja del menú (`<dialog>` nativo, 240 ms). **Motion para React** (`motion/react`, `MotionConfig reducedMotion="user"` en `motion-provider.tsx`) para: entrada de la tira de la galería (opacidad + 16 px), y pasos de compra (`AnimatePresence`, 220 ms, 14 px). Curva `cubic-bezier(.16,1,.3,1)`. Con `prefers-reduced-motion`: cinta y esqueleto detenidos, sin transformaciones, solo fundido. La cuenta regresiva y el resultado de puerta no se animan.

## Accesibilidad aplicada

Enlace «Ir al contenido», foco visible de 3 px + separación (`--focus`), foco movido al título en cada paso de compra y resultado de puerta, `role="status"`/`"alert"` en mensajes, errores con ícono + texto + `aria-describedby`, `aria-current` en navegación, hoja de menú con foco atrapado y Esc. Verificado con axe (0 violaciones) en 16 rutas × 3 navegadores/viewports.

## Pedido y panel (F04)

- El pedido es la pantalla central de la compra: cuenta regresiva (texto, no animación), datos de pago con copiado, carga con progreso real y una línea de tiempo de cuatro pasos. Cada estado (reservado, en revisión, observado, confirmado, vencido, rechazado) tiene ícono, palabra y un aviso con la acción siguiente.
- El panel de producción reutiliza el sistema (listas de filas, píldoras de estado, campos con error nombrado). La navegación lateral pasa a una fila de pestañas en móvil; las grillas de dos columnas colapsan a una por debajo de 640 px.

## Entradas y puerta (F05)

- La entrada es una tarjeta blanca troquelada con el QR en un recuadro blanco puro de alto contraste (PNG generado en el servidor). Anulada: borde punteado, ícono de cuadrado tachado y sin QR.
- La puerta responde en pantalla completa con ícono, frase en Jost 900 y datos mínimos; el foco va al resultado. «Ya usado» muestra la hora del primer ingreso; «Sin conexión» nunca simula una admisión.

## Auditoría de accesibilidad (F06)

El texto sobre fotos se mide contra el fondo real (`npm run contrast:photos`): los pies de foto llevan un velo de 97 %→85 % y texto en el color de lectura principal; el héroe usa un velo de 68 % bajo el titular. A 320 px nada se desborda: los títulos de portada y cierre escalan con `clamp(1.8rem, 8.6vw, …)`, las píldoras de estado pasan a varias líneas y ningún hijo de una grilla impone su ancho mínimo.

## Portada: héroe en carrusel

Hasta **3 fotos** cargadas desde `/admin/sitio/portada` ocupan todo el fondo del héroe y se alternan solas (6,5 s cada una): fundido de 1,4 s y un zoom lento de 1,16 → 1,04 (la cámara se acerca a la pista). Encima, dos focos del color del tema derivan en `soft-light` (luces de pista). Un velo oscuro de abajo hacia arriba (y de izquierda a derecha en escritorio) asegura la lectura con cualquier foto: titular ≥ 6,7:1 y bajada ≥ 9:1 medidos con `npm run contrast:photos`.

- **Segmentos de progreso** (`.lp-hero__bars`), como los de una historia de Instagram, de donde llega la gente: uno por foto, cada uno es un botón (28 px de alto) que lleva a su foto. El avance lo dispara el fin de la animación del segmento activo, así barra y foto nunca se desfasan.
- **Pausa** (botón de 44 px, `aria-pressed`): obligatoria por WCAG 2.2.2. El carrusel también se detiene mientras el foco está en el texto o los controles, y con la pestaña oculta. Con `prefers-reduced-motion` arranca en pausa, sin zoom ni luces; si la persona aprieta «Reproducir», avanza con corte directo.
- **Titular** abajo a la izquierda, Jost 900 hasta 6 rem; entra palabra por palabra (cada palabra sube desde detrás de su línea, solo CSS, se ve sin JS).
- **Botón-entrada** (`.ticketbtn`): muescas laterales y talón troquelado, en el acento. La acción secundaria es un enlace subrayado con flecha.
- **Sello giratorio** (`.lp-seal`): huella y lettering al centro, anillo con «Salsa · 1 2 3 · 5 6 7 · Bachata · 1 2 3 tap»; a la derecha del titular en escritorio, arriba en el teléfono, oculto en horizontal de teléfono.
- Debajo, la **barra de la próxima fecha**. Con una sola foto no hay segmentos ni pausa.

### Rendimiento del héroe (medido con `node scripts/hero-perf.mjs`)

Solo se animan `transform` y `opacity`: la barra de progreso escala (`scaleX`), nunca cambia `width`. Las fotos del carrusel **no** llevan `filter` (el grado lo da un velo fijo), las que no se ven quedan `visibility:hidden` y solo se cargan la actual y la siguiente. Las luces son degradés translúcidos **sin** `mix-blend-mode` y el sello **sin** `backdrop-filter`. Cuando el héroe sale de pantalla (IntersectionObserver → `data-offscreen`) se congelan todas sus animaciones y el avance. Resultado: con el héroe quieto, layout y pintura en 0 y el trabajo de render pasó de 38 a 18 ms/s (escritorio) y de 34 a 14 ms/s (móvil).

## Portada: animaciones de scroll (Motion)

Toda la portada vive en un solo `MotionScope` (LazyMotion + `reducedMotion="user"`) y las piezas están en `src/components/scroll-motion.tsx`. Un gesto por tipo de elemento, nunca el mismo fundido en todo:

- **Words**: los titulares de sección entran palabra por palabra; cada palabra sube desde detrás de su línea (máscara con `clip-path` que solo recorta por debajo, para no cortar los costados de las letras).
- **Sr**: `rise` (texto y bloques suben y aparecen), `zoom` (fotos y bloque de compra se acercan), `stamp` (el sello de fecha cae girando con resorte), `stub` (talones de la entrada).
- **Stagger**: grupos que entran en cadena (talones de la entrada, fechas de la agenda, preguntas, mosaico, formatos).
- **Parallax** (`useScroll` + `useTransform`): el número calado de la próxima noche, el «7» y la foto del cierre se desplazan a otra velocidad que el scroll.
- **ScrollX**: la cinta del conteo se corre de costado mientras se baja, además de su marcha propia.
- **Héroe**: al bajar, el primer plano sube y se apaga y las fotos quedan atrás.

Las entradas se disparan una sola vez (`whileInView`, `once`). Con movimiento reducido no hay transformaciones ni desplazamientos ligados al scroll: solo fundido. Lo que se mueve en cada cuadro (parallax, cinta, héroe) tiene capa propia (`will-change: transform`). Medido con `node scripts/hero-perf.mjs` (trabajo de render por segundo): héroe quieto ≈ 16–19 ms/s; desplazando ≈ 66 ms/s en escritorio y 45 ms/s en móvil, unos 1,1 ms por cuadro a 60 fps.

## Fotos

Las fotos se ven **a color natural**. Para que cualquiera de ellas (de día o de noche, rojas o amarillas, las de ejemplo o las propias que lleguen) parezca de la misma casa, todas pasan por el mismo tratamiento («noche de pista»), definido una sola vez en `globals.css`:

1. **Grado:** `--photo-grade: saturate(.88) contrast(1.06) brightness(.92)` sobre la imagen (apenas menos saturación y brillo; el color sigue siendo el de la foto).
2. **Sombra:** degradé desde abajo hacia el negro del sitio (82 % → 0 en el 58 % de la altura), viñeta en los bordes y un velo leve arriba; la foto «se hunde» en el fondo de la página.
3. **Luz brasa:** degradé diagonal del acento en `mix-blend-mode: soft-light` (esquina superior izquierda), que ata las fotos al acento sin teñirlas.

Se aplica a `.feature__photo`, `.about__photo`, `.mosaic__inner`, `.strip [role=listitem]`, `.cover` (pseudoelementos `::before`/`::after`, z-index 1) y, como filtro, al héroe y al cierre (que además llevan su velo propio para el texto). Lo que va sobre la foto (sello de fecha, pie) tiene z-index 2. Una foto nueva solo necesita estar dentro de uno de esos contenedores. El contraste del texto sobre fotos se verifica con `npm run contrast:photos` (oculta la barra inferior y el botón de WhatsApp al medir, porque flotan sobre el contenido).

## Acento «brasa» y WhatsApp

- `--hot:#ff5b2e` (hover `--hot-hi:#ff7a52`): solo para la **llamada a comprar** (`.btn--hot`, `.btn--lg`), la barra de próxima fecha, el sello de fecha y el bloque de compra de «La próxima noche». Texto sobre el acento: tinta `#0a0a0a` (6,4:1). Nunca comunica un estado por color solo: los estados siguen con forma + palabra.
- Botón de WhatsApp: `#25D366` + glifo blanco, `position: fixed`, abajo a la derecha (`.wa`); sobre la barra inferior del teléfono. No se usa en pantallas de personal.
- Enlaces a otros sitios: siempre `ExternalLink` (pestaña nueva, `noopener noreferrer`, aviso para lectores de pantalla).

## Temas y panel de administración (F08)

- **Temas por temática** (`src/lib/themes.ts` ↔ `[data-theme="…"]` en `globals.css`): Brasa `#ff5b2e` (base), Bachata `#ff4d94`, Fusión `#9b7bff`, Dorado `#ffc233`, Clásico `#f4f4f4`. Cada uno define solo `--hot` y `--hot-hi`; el resto del acento (`--hot-dim`, sombras, velos de las fotos, hover de la barra de fecha) se deriva con `color-mix`. Una prueba unitaria exige que ambas fuentes coincidan y que todos cumplan AA (tinta sobre el acento, acento sobre fondo y tarjeta). Un tema nuevo = una entrada en `themes.ts`, un bloque en el CSS y el id en la restricción `theme` de la base.
- **Panel:** interfaz de lectura rápida (modo Operar): listas sobrias en vez de tarjetas de métricas, filtros por GET (se pueden compartir y recargar), estados con forma + palabra, controles ≥ 44 px, navegación lateral agrupada que en el teléfono pasa a una barra horizontal.

## Imágenes del sitio: se reemplazan, no se acumulan

La foto de cada evento tiene **una sola imagen** y la portada tiene **hasta 3** (tabla `hero_slides`, posiciones 1–3 sin huecos). Cada lugar usa la tarjeta de reemplazo (`ImageReplacer`): muestra la actual (o la vista previa de la nueva), pide la descripción y, al subir, reemplaza a la actual y borra la anterior. En la portada, cada tarjeta suma «Antes / Después» para ordenar y «Quitar» con confirmación en dos pasos (sin modal); la base impide dejar la portada sin imágenes y no deja borrar del registro de medios una imagen en uso. No hay biblioteca.

## Pedidos (una pantalla, dos secciones)

`/admin` es la pantalla de trabajo diaria: pestañas **Pendientes / Confirmados** (con contador), una fila de búsqueda y filtros (todo por dirección, filtra solo al elegir) y debajo lista + detalle. La decisión de conciliación vive en el detalle de un pendiente con comprobante; el estado de cada pedido se dice con forma y palabra («Esperando pago», «En revisión», «Observado», «Confirmado»). En el teléfono los filtros se acomodan en dos columnas y el detalle queda debajo de la lista.

## Navegación del panel (/admin)

Tres niveles: **quién está adentro** (bloque «Panel · Administración/Pagos») → **grupo** (Operación, Administración, Sitio web: título en mayúsculas pequeñas, separador y aire) → **pantalla** (ícono de trazo + etiqueta, 44 px de alto). Segunda capa neutra (`--s1`) para distinguir la navegación del contenido; fija al desplazarse en escritorio.
- **Pantalla actual:** fondo teñido con el acento (`--hot` al 15 %), trazo del acento de 1,5 px, ícono en el acento, texto en peso 800 y una **flecha** al final, además de `aria-current="page"`: se reconoce por forma y peso, no solo por color. Sin franja lateral de color.
- **Estados:** hover (fondo `--s2`, texto pleno), foco de teclado (anillo del sistema), presión (`--s3`), contador de pendientes en Conciliación (píldora del acento con `aria-label`).
- **Teléfono:** barra horizontal con los grupos separados por una línea, que se centra sola en la pantalla actual y se desvanece en los bordes; sin prefetch de páginas autenticadas.
- Cada acción de la cabecera (Cerrar sesión) y «Ver el sitio» (pestaña nueva) quedan fuera de la lista de secciones.

## Sin rótulos de demostración

El sitio, el panel y la cuenta del comprador no llevan avisos «Demostración», «Modo demostración», «Foto ilustrativa» ni «… de ejemplo» (se quitó el componente `DemoTag`). Queda **uno solo**, de seguridad y no decorativo: «Datos bancarios de ejemplo» en la pantalla de pago, que aparece únicamente si no está configurado el alias real (`PAYMENT_ALIAS`). Con la configuración de producción no se muestra.

## Panel de producción: «cabina de luces»

Modo Operar: precisión y lectura rápida, dentro del mismo mundo (negro, el acento del tema, Jost para títulos, Atkinson para leer).

- **Un solo armazón** (`StaffPage`, `src/components/staff-page.tsx`): navegación lateral + encabezado común (título en Jost 900, para qué sirve la pantalla, acciones a la derecha y, si corresponde, «← volver») y un ancho según la tarea: `narrow` (formularios: contacto, portada, Mercado Pago, Drive), `normal` (listas y tablero) y `wide` (editor de evento). Todas arrancan en el mismo borde.
- **Bloques** (`Panel`): superficie `--s1`, borde `--line`, radio 18 px, encabezado propio. Nunca tarjetas dentro de tarjetas: adentro de un bloque las secciones se separan con línea (tandas, filas).
- **Filas** (`.lrow`): fecha en bloque (`DateTile`, la misma lengua que la agenda pública), título + datos, y a la derecha estado, cupo y flecha.
- **Cupo** (`Meter`): barra del acento con el número siempre escrito («17 de 120»): no depende del color.
- **Tablero (Resumen)**: primero lo que pide acción (pedidos esperando revisión, en el acento), después la próxima noche (cuánto falta, cupo tomado, accesos a editar, puerta y ficha), atajos y una franja de cifras divididas por línea.
- **Usuarios**: una línea por persona en escritorio (iniciales · quién · roles · compras); el círculo de iniciales va en el acento si la persona tiene rol del equipo.
- **Pedidos en el teléfono**: los filtros se pliegan detrás de «Filtros» (con el número de filtros activos) para que la lista aparezca primero; abiertos, quedan abiertos entre recargas (`filtros=1` en la dirección).
- **Ingreso del personal** (`/admin/ingresar`): pantalla propia, distinta del ingreso de compradores: a un lado la marca y «Detrás de la pista» sobre un foco del acento con líneas verticales tenues; al otro el formulario, con botón para mostrar la clave y enlace al ingreso del sitio.

## Sesiones separadas: sitio y panel

El sitio (compradores) y el panel (personal y puerta) usan **cookies de sesión distintas**: `sb-cachorros-auth-token` y `sb-cachorros-staff-token` (`src/lib/supabase/config.ts`). Todo `/admin`, `/puerta` y `/api/admin` usa la del personal (`getStaffUser`, `createClient("staff")`); el resto, la del sitio. Entrar o salir de una no toca la otra, aunque sea el mismo navegador. Cada zona cierra su propia sesión (`/auth/logout` y `/admin/salir`) con alcance local, y el rechazo por «puerta equivocada» también cierra solo la sesión recién abierta. Una sesión de comprador no vale en el panel: `/admin` la trata como «sin sesión» y lleva al ingreso del personal.

## Responsive (verificado)

Barrido automático de 320 a 3840 px en todas las pantallas (`tests/e2e/responsive.spec.ts`). Reglas que lo sostienen: grillas con `minmax(0,1fr)`; `overflow-wrap:anywhere` en datos de personas; objetivos táctiles ≥ 44 px (mínimo 24 px); texto ≥ 12 px; horizontal de teléfono (alto ≤ 520 px) con barras compactas; desde 2200 px la escala de `rem` crece (125 %, y 150 % desde 3000 px) junto con `--maxw`.

## Portada (landing)

La portada cuenta **la noche en el orden en que se vive** (contrato en `.impeccable/surfaces/src-app-site-page-tsx.md`): héroe en carrusel (la puerta) → banda del conteo → «La próxima noche» como cartel → también en agenda → «Cómo sacar tu entrada» como **una entrada con cuatro talones** → siete años → mosaico → preguntas frecuentes → cierre sobre la primera foto del carrusel → pie. Cabecera fija; `--gutter` alinea todo al mismo borde.

- **Banda del conteo** (`.lp-band`): la cinta blanca, inclinada −2°, alterna nombres y el conteo del baile (salsa «1 2 3 · 5 6 7», bachata «1 2 3 tap») en letra calada. Decorativa (`aria-hidden`), quieta con movimiento reducido.
- **Cartel de la próxima noche** (`.lp-feature__ghost`): el día del evento, enorme y calado en el acento, detrás de la ficha.
- **Entrada de cuatro talones** (`.lp-ticket`): tarjeta tinta sobre la banda invertida, separada por líneas de corte punteadas con muescas; el último talón («Recibí tu QR») va en el acento con tinta encima.
- **Siete años**: un «7» calado detrás del titular.

## Divergencias respecto del prototipo aprobado

- La portada es más larga que la del prototipo (el propietario la pidió más completa).

- No hay selector «Próximas / Galería» dentro de las páginas: Agenda y Galería ya están en la navegación (cabecera, menú, barra inferior y pie), y duplicarlos confunde.
- La tira de la galería usa scroll nativo con imán, sin desplazamiento automático.
- La hoja del menú móvil se anima con CSS, no con Motion (el `<dialog>` nativo da foco y Esc gratis).

## Pendientes de marca (no resolubles desde el diseño)

Logo vectorial (los derivados actuales salen de un JPEG), fotos y videos propios (las dos actuales son CC BY 2.0 de terceros: el crédito de la licencia está en el pie del sitio; ya no llevan rótulo sobre la foto), datos reales de fechas, salones, precios y alias.
