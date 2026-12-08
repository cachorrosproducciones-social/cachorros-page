# DESIGN.md · Cachorros Producciones

Sistema visual del producto, derivado de la interfaz implementada (`src/app/globals.css`, `src/components/`) y de la propuesta aprobada (`design/DISENO.md`). Si algo de acá contradice el código, manda el código y se corrige este archivo.

## Dirección artística del sitio público: «Funda de disco» (2026-12-07)

Cada noche de Cachorros es un **lanzamiento**, y el sitio es la funda de un disco de salsa y bachata, impresa a dos tintas: **tapa** (héroe con la pista en movimiento), **faja** (la próxima fecha), **contratapa con la lista de temas** (agenda), **créditos** (cómo sacar la entrada), **notas interiores** (siete años) y **hoja de contactos** (galería). Contrato completo en `.impeccable/surfaces/src-app-site-page-tsx.md`.

**Por qué este mundo.** El público baila con discos: las tapas de salsa de los setenta (foto a sangre, tipografía pesada, una tinta directa) y la contratapa con la lista de temas son objetos que conoce de memoria. Ese mundo ya es monocromo con una tinta, que es exactamente la marca: negro y blanco más el acento del tema.

**Qué se tomó de las referencias (analizadas con capturas de escritorio y teléfono, 2026-12-07) y qué no.**
- *Shotgun*: tipografía expandida y pesada en mayúsculas como voz de marca; el evento como protagonista; la entrada como objeto. **No** se copia su grilla de tarjetas ni su vitrina de la app.
- *Báilalo*: la foto real de pista a sangre y la acción de compra a la vista en la primera pantalla. **No**: el neón rosa con degradés, las píldoras de todo, la cursiva serif de acento ni las cifras sin respaldo («+300», «12 años»).
- *Bachata Sensual America*: cada edición con fecha y ciudad bien legibles. **No**: la serif de catálogo, las tarjetas de íconos iguales ni los afiches con texto incrustado.

**Reglas del mundo.**
- **Dos tintas.** Negro de funda y cartulina blanca; la **tinta directa** (el acento del tema) solo toca lo que está sonando: comprar, la próxima fecha, la cuenta regresiva y el paso «Recibí tu QR». Nunca tiñe fotos ni decora fondos.
- **Sin degradés decorativos, sin vidrio, sin brillos de color.** Los únicos degradés son material o función: los velos de lectura sobre fotos, los surcos del disco y su brillo.
- **Esquinas rectas** (2 px): cartulina cortada. Filetes de 1 px separan filas y columnas; nada de tarjetas redondeadas.
- **Un solo objeto redondo:** el disco con su etiqueta. (El botón de WhatsApp conserva el círculo verde de su marca.)
- La profundidad es calendario: cada fila de la agenda y cada pieza de la galería llevan fecha o edición.
- El panel y la puerta **no** cambian: el mundo vive bajo `.shell` en `src/app/(site)/disco.css` (layout del sitio y 404).

## Identidad

Noche, monocromo, celular en mano. Fondo casi negro, texto blanco, bloques invertidos (blanco con tinta negra) solo para lo que hay que ver primero: entrada válida, QR, botón principal. La huella, el lettering y la firma del logo se usan **sin deformar** (`public/brand/`). En el panel, el resto del sistema sale de sus formas: círculos (almohadillas, «O»), triángulos («A») y píldoras; en el sitio público manda la «Funda de disco» (arriba): rectángulos, filetes y un solo objeto redondo, el disco. La interfaz no usa color para comunicar estado: va con forma y palabra. El color vive en las fotos y en el acento de compra.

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

- **Titulares del sitio público:** **Archivo** variable (Omnibus-Type, SIL OFL, `src/app/fonts/archivo-latin-wdth-normal.woff2`, cargada con `next/font/local` en `src/app/fonts.ts` solo en el sitio). Peso 900 en mayúsculas, `line-height: .9`, tracking −0,015 em. El **ancho se abre con la pantalla** (`--wd`: 100 % en el teléfono, 112 % desde 600 px, 125 % expandida desde 1100 px): la tapa se lee expandida en escritorio sin desbordar en 320 px. Escala bajo `.shell`: `d-l` hasta 3,6 rem, héroe hasta 4,4 rem.
- **Rótulos y lista de temas:** Archivo condensada (`--wd-label` 84 %), 600–800, mayúsculas con tracking .08–.18 em: navegación, fechas, datos de la agenda, «Cuándo / Dónde», títulos del pie, número de pieza.
- **Panel y puerta:** siguen con Jost 900 (`--font-jost`), sin cambios.
- **Interfaz y formularios:** Atkinson Hyperlegible Next 400–800, 17 px base, números tabulares. Autoalojada, SIL OFL.
- El lettering original **no** se reemplaza ni se imita.
- No hay eyebrows ni numeraciones de sección: el titular lleva el peso.

## Forma y espacio

- **Sitio público:** botón rectangular (radio 2 px), 52 px de alto (44 px compacto), etiqueta en Archivo 700 mayúscula con tracking .05 em; campo y tarjeta con radio 2 px (`--r-pill`, `--r-ctl`, `--r-box` redefinidos bajo `.shell`). Filas separadas por filete `--line-strong` de 1 px.
- **Panel:** botón píldora, campo 14 px, tarjeta 20 px (sin cambios).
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

El gesto propio del sitio es **el disco** del héroe: el anillo con el conteo gira despacio (30 s por vuelta) mientras el brillo de los surcos queda fijo, como la luz sobre un vinilo que gira; la etiqueta (huella y lettering) no gira ni se deforma. Con movimiento reducido, quieto.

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

Hasta **3 fotos** cargadas desde `/admin/sitio/portada` ocupan todo el fondo del héroe y se alternan solas (6,5 s cada una): fundido de 0,7 s (era 1,4 s; el propietario lo pidió más ágil el 2026-12-07) y un zoom lento de 1,16 → 1,04 (la cámara se acerca a la pista). Los dos focos de color que derivaban encima se quitaron con la «Funda de disco» (eran degradés decorativos). Un velo oscuro en el centro (donde va el texto) y en la base asegura la lectura con cualquier foto: titular ≥ 5,5:1 y bajada ≥ 6,1:1 en el peor punto, medidos con `npm run contrast:photos`.

- **Loop continuo, sin botón de pausa** (decisión del propietario, 2026-12-07): las fotos se suceden sin fin. Para no dejar a nadie atrapado en el movimiento, se detiene solo mientras el foco del **teclado** está en el texto o el indicador, con la pestaña oculta o el héroe fuera de pantalla; con `prefers-reduced-motion` **no avanza solo** (se cambia desde el indicador, con corte directo y sin zoom). Es una excepción consciente a WCAG 2.2.2 (pausa de contenido que se mueve más de 5 s).
- **Indicador de fotos** (`.lp-hero__dots`): abajo y al centro, encima de la barra de la próxima fecha; chico y sutil. Un punto de 6 px por foto; el activo se estira a 22 px y se llena con el tiempo que le queda (solo `scaleX`). Cada punto es un botón de 28×24 px que lleva a su foto. El avance lo dispara el fin de esa animación, así indicador y foto nunca se desfasan.
- **Contenido centrado** en una columna: sello (logo) arriba, titular (Jost 900, `text-wrap:balance`, hasta 5,25 rem en escritorio para que todo entre en la primera pantalla), bajada, botón-entrada y enlace secundario. El velo oscurece el centro (donde está el texto) y la base; los bordes quedan más vivos.
- **Botón principal** (`.ticketbtn`): rectángulo en tinta directa, etiqueta en Archivo 800 semiexpandida, flecha en su propio campo separada por un filete. La acción secundaria es un enlace en mayúsculas con subrayado fino y flecha.
- **El disco** (`.lp-seal`, antes «sello»): surcos alrededor de una etiqueta negra con huella y lettering, anillo con «Salsa · 1 2 3 · 5 6 7 · Bachata · 1 2 3 tap» en Archivo condensada que gira, y un brillo fijo (`.lp-seal__sheen`); encima del titular, oculto en horizontal de teléfono.
- Debajo, **la faja** (barra de la próxima fecha, `.nextbar`): banda rectangular con filete de tinta directa arriba, día en bloque, título, lugar, precio y acción. Con una sola foto no hay indicador.

### Rendimiento del héroe (medido con `node scripts/hero-perf.mjs`)

Solo se animan `transform` y `opacity`: la barra de progreso escala (`scaleX`), nunca cambia `width`. Las fotos del carrusel **no** llevan `filter` (el grado lo da un velo fijo), las que no se ven quedan `visibility:hidden` y solo se cargan la actual y la siguiente. Las luces son degradés translúcidos **sin** `mix-blend-mode` y el sello **sin** `backdrop-filter`. Cuando el héroe sale de pantalla (IntersectionObserver → `data-offscreen`) se congelan todas sus animaciones y el avance. Resultado: con el héroe quieto, layout y pintura en 0 y el trabajo de render pasó de 38 a 18 ms/s (escritorio) y de 34 a 14 ms/s (móvil).

## Portada: animaciones de scroll (Motion)

Toda la portada vive en un solo `MotionScope` (LazyMotion + `reducedMotion="user"`) y las piezas están en `src/components/scroll-motion.tsx`. Un gesto por tipo de elemento, nunca el mismo fundido en todo:

- **Words**: los titulares de sección entran palabra por palabra; cada palabra sube desde detrás de su línea (máscara con `clip-path` que solo recorta por debajo, para no cortar los costados de las letras).
- **Sr**: `rise` (texto y bloques suben y aparecen), `zoom` (fotos y bloque de compra se acercan), `stamp` (el sello de fecha cae girando con resorte), `stub` (talones de la entrada).
- **Stagger**: grupos que entran en cadena (talones de la entrada, fechas de la agenda, preguntas, vista previa de la galería, datos de la historia).
- **Parallax** (`useScroll` + `useTransform`): el número calado de la próxima noche, el «7» y la foto del cierre se desplazan a otra velocidad que el scroll.
- **ScrollX**: la cinta del conteo se corre de costado mientras se baja, además de su marcha propia.
- **Héroe**: al bajar, el primer plano sube y se apaga y las fotos quedan atrás.

Las entradas se disparan una sola vez (`whileInView`, `once`). Con movimiento reducido no hay transformaciones ni desplazamientos ligados al scroll: solo fundido. Lo que se mueve en cada cuadro (parallax, cinta, héroe) tiene capa propia (`will-change: transform`). Medido con `node scripts/hero-perf.mjs` (trabajo de render por segundo): héroe quieto ≈ 16–19 ms/s; desplazando ≈ 66 ms/s en escritorio y 45 ms/s en móvil, unos 1,1 ms por cuadro a 60 fps.

## Fotos

Las fotos se ven **a color natural**. Para que cualquiera de ellas (de día o de noche, rojas o amarillas, las de ejemplo o las propias que lleguen) parezca de la misma casa, todas pasan por el mismo tratamiento («noche de pista»), definido una sola vez en `globals.css`:

1. **Grado:** `--photo-grade: saturate(.88) contrast(1.06) brightness(.92)` sobre la imagen (apenas menos saturación y brillo; el color sigue siendo el de la foto).
2. **Sombra:** degradé desde abajo hacia el negro del sitio (82 % → 0 en el 58 % de la altura), viñeta en los bordes y un velo leve arriba; la foto «se hunde» en el fondo de la página.
3. **Luz brasa:** degradé diagonal del acento en `mix-blend-mode: soft-light`. **Solo en el panel**: en el sitio público se quita (`disco.css`), porque la tinta directa no tiñe fotos.

Se aplica a `.feature__photo`, `.about__photo`, `.pin__item--image`/`.pin__item--video` (y `.pin__media` como filtro), `.strip [role=listitem]`, `.cover` (pseudoelementos `::before`/`::after`, z-index 1) y, como filtro, al héroe y al cierre (que además llevan su velo propio para el texto). Lo que va sobre la foto (sello de fecha, pie) tiene z-index 2. Una foto nueva solo necesita estar dentro de uno de esos contenedores. El contraste del texto sobre fotos se verifica con `npm run contrast:photos` (oculta la barra inferior y el botón de WhatsApp al medir, porque flotan sobre el contenido).

## Acento «brasa» y WhatsApp

- `--hot:#ff5b2e` (hover `--hot-hi:#ff7a52`): solo para la **llamada a comprar** (`.btn--hot`, `.btn--lg`), la barra de próxima fecha, el sello de fecha y el bloque de compra de «La próxima noche». Texto sobre el acento: tinta `#0a0a0a` (6,4:1). Nunca comunica un estado por color solo: los estados siguen con forma + palabra.
- Botón de WhatsApp: `#25D366` + glifo blanco, `position: fixed`, abajo a la derecha (`.wa`); sobre la barra inferior del teléfono. No se usa en pantallas de personal.
- Enlaces a otros sitios: siempre `ExternalLink` (pestaña nueva, `noopener noreferrer`, aviso para lectores de pantalla).

## Temas y panel de administración (F08)

- **Temas por temática** (`src/lib/themes.ts` ↔ `[data-theme="…"]` en `globals.css`): Brasa `#ff5b2e` (base), Bachata `#ff4d94`, Fusión `#9b7bff`, Dorado `#ffc233`, Clásico `#f4f4f4`. Cada uno define solo `--hot` y `--hot-hi`; el resto del acento (`--hot-dim`, sombras, velos de las fotos, hover de la barra de fecha) se deriva con `color-mix`. Una prueba unitaria exige que ambas fuentes coincidan y que todos cumplan AA (tinta sobre el acento, acento sobre fondo y tarjeta). Un tema nuevo = una entrada en `themes.ts`, un bloque en el CSS y el id en la restricción `theme` de la base.
- **Panel:** interfaz de lectura rápida (modo Operar): listas sobrias en vez de tarjetas de métricas, filtros por GET (se pueden compartir y recargar), estados con forma + palabra, controles ≥ 44 px, navegación lateral agrupada que en el teléfono pasa a una barra horizontal.

## Imágenes del sitio: se reemplazan, no se acumulan

La foto de cada evento tiene **una sola imagen** y la portada tiene **hasta 3** (tabla `hero_slides`, posiciones 1–3 sin huecos). La foto del evento usa la tarjeta de reemplazo (`ImageReplacer`). La portada es **una sola grilla** (`HeroSlides`, `.slides`): cada imagen es una miniatura numerada con su descripción y acciones (Editar, mover antes/después con íconos de 44 px y Quitar con confirmación en rojo), y el último casillero, punteado, es «Agregar imagen» mientras haya lugar; en el teléfono las miniaturas pasan a filas compactas. Agregar, reemplazar o corregir la descripción se hace en una ventana (vista previa, archivo y descripción **opcional**: vacía se guarda la genérica de `src/lib/media-alt.ts` y la miniatura dice «Sin descripción»); al subir, reemplaza a la actual y borra la anterior; la base impide dejar la portada sin imágenes y no deja borrar del registro de medios una imagen en uso. No hay biblioteca.

## Pedidos (una pantalla, dos secciones)

`/admin` es la pantalla de trabajo diaria: pestañas **Pendientes / Confirmados** (con contador), una fila de búsqueda y filtros (todo por dirección, filtra solo al elegir) y debajo lista + detalle. La decisión de conciliación vive en el detalle de un pendiente con comprobante; el estado de cada pedido se dice con forma y palabra («Esperando pago», «En revisión», «Observado», «Confirmado»). En el teléfono los filtros se acomodan en dos columnas y el detalle queda debajo de la lista.

## Navegación del panel (/admin)

Tres niveles: **quién está adentro** (bloque «Panel · Administración/Pagos») → **grupo** (Administración —Eventos, Pedidos, Puerta, Usuarios— y Sitio web; quien solo concilia pagos ve «Pagos» con Pedidos: título en mayúsculas pequeñas, separador y aire) → **pantalla** (ícono de trazo + etiqueta, 44 px de alto). Segunda capa neutra (`--s1`) para distinguir la navegación del contenido; fija al desplazarse en escritorio.
- **Pantalla actual:** fondo teñido con el acento (`--hot` al 15 %), trazo del acento de 1,5 px, ícono en el acento, texto en peso 800 y una **flecha** al final, además de `aria-current="page"`: se reconoce por forma y peso, no solo por color. Sin franja lateral de color.
- **Estados:** hover (fondo `--s2`, texto pleno), foco de teclado (anillo del sistema), presión (`--s3`), contador de pendientes en Conciliación (píldora del acento con `aria-label`).
- **Teléfono:** barra horizontal con los grupos separados por una línea, que se centra sola en la pantalla actual y se desvanece en los bordes; sin prefetch de páginas autenticadas.
- Cada acción de la cabecera (Cerrar sesión) y «Ver el sitio» (pestaña nueva) quedan fuera de la lista de secciones.

## Puerta

Puesto de una sola columna (máx. 560 px): selector «Evento» (solo los activos por fecha) arriba y el escáner debajo. En `/puerta` (rol Puerta) va con la barra superior mínima (logo y «Cerrar sesión») y sin panel lateral; en `/admin/puerta` va dentro del panel, con los títulos un nivel más abajo. El ingreso de `/puerta` reutiliza la pantalla del ingreso del personal (`StaffLoginScreen`) con su propio rótulo.

## Filtros de listas (Pedidos)

Buscador con lupa y botón «Buscar» primario dentro de la misma píldora (no un botón suelto que se pierde). Selectores que se aplican al elegir. Rangos de fecha como **control segmentado de una sola opción** (`.seg`, `role=radiogroup`): nunca dos atajos marcados; las fechas propias se aplican con un botón explícito, nunca mientras se escriben. Lo activo se resume en «Filtrando por» con etiquetas quitables (`.fchip`, «×» y `aria-label` «Quitar el filtro …»). Los campos siempre reflejan la dirección.

**Eventos en selectores:** siempre «Nombre DD-MM-AAAA» (sin hora), con `eventLabel()` de `src/lib/format.ts`, porque puede haber eventos con el mismo nombre.

## Listas del panel

Toda lista del panel muestra **15 filas por página** y pide al servidor solo esa página (límite/desplazamiento en la consulta, nunca «traer todo y cortar»). Pie común `Pager` (`listfoot`: «Página X de Y · a–b de N», Anterior/Siguiente) que no se dibuja si todo entra en una página. Constante única: `PAGE_SIZE` en `src/lib/paging.ts`.

## Sin rótulos de demostración

El sitio, el panel y la cuenta del comprador no llevan avisos «Demostración», «Modo demostración», «Foto ilustrativa» ni «… de ejemplo» (se quitó el componente `DemoTag`). Queda **uno solo**, de seguridad y no decorativo: «Datos bancarios de ejemplo» en la pantalla de pago, que aparece únicamente si no está configurado el alias real (`PAYMENT_ALIAS`). Con la configuración de producción no se muestra.

## Ventanas emergentes del panel (`Modal`, `ConfirmDialog`)

Detalles, decisiones y formularios cortos se resuelven en una ventana; las tareas largas con dirección propia siguen siendo páginas (un modal no reemplaza a la navegación).

- **Base:** `<dialog>` nativo (`src/components/modal.tsx`): foco atrapado, Esc y clic en el fondo cierran (en las ventanas con formulario el fondo **no** cierra, para no perder lo escrito: quedan Esc, la X y «Cancelar»), la página detrás queda inerte y el foco vuelve al control que la abrió. Se monta solo mientras está abierta (cada apertura arranca limpia). Nombre accesible por el título; botón «Cerrar ventana» de 48 px.
- **Forma:** panel `--s1`, borde `--line-strong`, radio 20 px, encabezado (título en Atkinson 800 + línea de apoyo, p. ej. el estado), cuerpo que se desplaza y **pie fijo con las acciones** (la principal primero, «Cancelar» ghost). Tamaños `sm` (460), `md` (660), `lg` (880). Hasta 720 px es una hoja a pantalla completa (las chicas, anclada abajo) y respeta `prefers-reduced-motion`.
- **Mientras guarda** no se puede cerrar (`busy`). Los errores del servidor van **dentro** de la ventana, junto al formulario, y no desaparecen solos; el resultado exitoso se anuncia **fuera** (`role="status"`) porque la ventana se cierra al guardar.
- **Borrar o quitar** usa `ConfirmDialog`: título con el nombre de lo que se pierde, texto de qué pasa, dos botones con verbo («Conservar» —con el foco— y «Borrar tanda»). Sin rojo en general: la jerarquía es forma y palabra, como el resto del sistema. **Única excepción, pedida por el propietario:** lo destructivo y sin vuelta atrás (borrar un evento) usa el rojo de peligro `--danger` (`#ff6b6b`, ≥ 4,5:1 sobre fondo y tarjeta; tinta sobre él ≥ 7:1): la «zona de peligro» (`.danger-zone`, borde y fondo teñidos, ícono de advertencia y título en rojo) va **al final de la página** del evento, a todo el ancho en escritorio y en teléfono (botón a lo ancho en el teléfono), con el botón `.btn--danger` (contorno rojo, se rellena al pasar el mouse) y el «Borrar evento» de la confirmación también en rojo (`ConfirmDialog danger`). Siempre con verbo: el rojo nunca es el único indicio.
- **Usos:** pedido (detalle y decisión), rol de un usuario, tanda (editar/agregar/borrar), quitar imagen de la portada. **No** usarla para: editor de evento, contacto, apariencia, Drive, nuevo evento.
- **Filas que abren una ventana** son `<button aria-haspopup="dialog">` (Pedidos: `.orows .row`, con flecha); no son enlaces.

## Panel de producción: «cabina de luces»

Modo Operar: precisión y lectura rápida, dentro del mismo mundo (negro, el acento del tema, Jost para títulos, Atkinson para leer).

- **Un solo armazón** (`StaffPage`, `src/components/staff-page.tsx`): navegación lateral + encabezado común (título en Jost 900, para qué sirve la pantalla, acciones a la derecha y, si corresponde, «← volver») y un ancho según la tarea: `narrow` (formularios: contacto, portada, Drive), `normal` (listas y tablero) y `wide` (editor de evento). Todas arrancan en el mismo borde.
- **Bloques** (`Panel`): superficie `--s1`, borde `--line`, radio 18 px, encabezado propio. Nunca tarjetas dentro de tarjetas: adentro de un bloque las secciones se separan con línea (tandas, filas).
- **Filas** (`.lrow`): fecha en bloque (`DateTile`, la misma lengua que la agenda pública), título + datos, y a la derecha estado, cupo y flecha.
- **Cupo** (`Meter`): barra del acento con el número siempre escrito («17 de 120»): no depende del color.
- **Cifras del evento** (detalle de cada evento; ya no hay tablero «Resumen»): una franja de cifras divididas por línea (recaudado, pedidos confirmados, entradas activas, ya ingresaron, entradas tomadas) y, si hay, el aviso de pedidos esperando revisión.
- **Usuarios**: una línea por persona en escritorio (iniciales · quién · roles · compras); el círculo de iniciales va en el acento si la persona tiene rol del equipo.
- **Pedidos**: los filtros se pliegan (en el teléfono y en escritorio) detrás de «Filtros» (con el número de filtros activos) para que la lista aparezca primero; abiertos, quedan abiertos entre recargas (`filtros=1` en la dirección).
- **Ingreso del personal** (`/admin/ingresar`): pantalla propia, distinta del ingreso de compradores: a un lado la marca y «Detrás de la pista» sobre un foco del acento con líneas verticales tenues; al otro el formulario, con botón para mostrar la clave y enlace al ingreso del sitio.

## Sesiones separadas: sitio y panel

El sitio (compradores) y el panel (personal y puerta) usan **cookies de sesión distintas**: `sb-cachorros-auth-token` y `sb-cachorros-staff-token` (`src/lib/supabase/config.ts`). Todo `/admin`, `/puerta` y `/api/admin` usa la del personal (`getStaffUser`, `createClient("staff")`); el resto, la del sitio. Entrar o salir de una no toca la otra, aunque sea el mismo navegador. Cada zona cierra su propia sesión (`/auth/logout` y `/admin/salir`) con alcance local, y el rechazo por «puerta equivocada» también cierra solo la sesión recién abierta. Una sesión de comprador no vale en el panel: `/admin` la trata como «sin sesión» y lleva al ingreso del personal.

## Responsive (verificado)

Barrido automático de 320 a 3840 px en todas las pantallas (`tests/e2e/responsive.spec.ts`). Reglas que lo sostienen: grillas con `minmax(0,1fr)`; `overflow-wrap:anywhere` en datos de personas; objetivos táctiles ≥ 44 px (mínimo 24 px); texto ≥ 12 px; horizontal de teléfono (alto ≤ 520 px) con barras compactas; desde 2200 px la escala de `rem` crece (125 %, y 150 % desde 3000 px) junto con `--maxw`.

## Portada (landing)

La portada cuenta **la noche en el orden en que se vive** (contrato en `.impeccable/surfaces/src-app-site-page-tsx.md`): héroe en carrusel (la puerta) → banda del conteo → «La próxima noche» como cartel → también en agenda → «Cómo sacar tu entrada» como **una entrada con cuatro talones** → siete años → «Así se baila» (vista previa de la galería) → «Nos acompañan» (sponsors, solo si hay) → preguntas frecuentes → cierre sobre la primera foto del carrusel → pie. Cabecera fija; `--gutter` alinea todo al mismo borde.

- **Banda del conteo** (`.lp-band`): la cinta blanca, **derecha** (filete impreso; antes inclinada −2°), alterna nombres y el conteo del baile (salsa «1 2 3 · 5 6 7», bachata «1 2 3 tap») en letra calada. Decorativa (`aria-hidden`), quieta con movimiento reducido.
- **Cartel de la próxima noche** (`.lp-feature__ghost`): el día del evento, enorme y calado en el acento, detrás de la ficha.
- **Créditos: cómo sacar tu entrada** (`.lp-ticket`): sobre la cartulina blanca, cuatro columnas (filas en el teléfono) entre filetes de tinta, cada paso con su número grande en Archivo expandida (la secuencia sí informa); el último («Recibí tu QR») en tinta directa con tinta negra encima.
- **Agenda como lista de temas** (`.event`, también en /eventos): filas entre filetes; a la izquierda el día en Archivo 900 y el mes condensado, separados del título por un filete vertical (punteado si está agotado o cancelado); título en Archivo 800, datos en condensada mayúscula, estado con forma y palabra.
- **Siete años (las notas interiores)**: banda propia de ancho completo (`.lp-story`, fondo `--s1` plano), separada de la galería. Titular «Siete años **bailando**» (la última palabra en el acento, color plano), dos párrafos, los datos como **créditos** en columnas entre filetes (`.lp-stub`: número en el acento, rótulo condensado y detalle; solo datos confirmados) y la firma; al lado, la foto vertical recta con sombra y un «7» calado gigante detrás (parallax). En el teléfono, todo en una columna con la foto al final.
- **Bandas de sección**: historia, galería y preguntas son bandas separadas (`.lp-band`: borde superior y aire propio; `.lp-band--alt` con fondo `--s1`), alternando fondo para que no se lean como un bloque: historia `--s1` → galería `--bg` → preguntas `--s1`.
- **Así se baila (adelanto de la galería)** y **/galeria**: grilla **estilo Pinterest** (`GalleryGrid`, `.pin`): columnas de alto libre (2 en el teléfono, 3 desde 900 px, 4 en /galeria desde 1200 px), esquinas rectas (hoja de contactos), cada pieza con su proporción reservada (`aspect-ratio` acotado entre 0,6 y 1,8 para que nada desbalancee las columnas), número «01…» abajo a la izquierda y, si tiene edición pública, nombre y mes. Fotos y **videos** conviven: el video muestra su cuadro fijo, no se descarga hasta verse, se reproduce sin sonido y en loop **solo mientras está en pantalla**, con botón visible de pausa/reproducir (44 px); con «reducir movimiento» no arranca solo. La portada muestra las primeras 7 y un casillero final «Ver N más» → /galeria; sin piezas cargadas, se arma con la foto de cada edición finalizada. El orden de lectura baja por columna (es una galería, no una lista).

- **Nos acompañan (sponsors)** (`SponsorsBand` + `SponsorsStrip`, clases `.lp-sponsors` y `.spn`): como los sellos y auspiciantes impresos en la contratapa. Titular «Nos acompañan» con rótulo condensado, y debajo una **tira oscura a sangre** (`--s1` sobre la banda `--bg`, con filetes `--line-strong` arriba y abajo; pedido del propietario 2026-12-08: los logos claros y a color se leen mejor que sobre cartulina) con los logos en **casilleros iguales** (13,5 rem; 9,5 rem en el teléfono) entre filetes `--line`, el logo **contenido** (nunca recortado) y el nombre opcional debajo en condensada mayúscula (`--mute`, hasta 2 líneas). **Sin logo**, el nombre es la marca: Archivo 900 en mayúsculas, hasta 3 líneas. Los logos van a color: es la marca del sponsor, no se tiñe. Cada sponsor con enlace es un `ExternalLink` (pestaña nueva); al pasar el puntero, filete blanco de 3 px abajo; foco con contorno blanco **por dentro** del casillero. **Movimiento:** siempre en loop, como la cinta que sigue al héroe: la lista se repite las veces necesarias para cubrir el ancho (pocos sponsors también pasan sin huecos) y ese tramo se duplica para empalmar la vuelta; las copias son `inert` + `aria-hidden`. Velocidad constante (40 px/s). **Sin botón de pausa** (decisión del propietario 2026-12-08, como el héroe): se detiene con el puntero y con el foco del teclado (la tira pasa a desplazarse a mano y el logo enfocado entra en pantalla). Con «reducir movimiento», quieta y desplazable de costado. Sin sponsors, la banda no existe. En el panel (`/admin/sponsors`) los logos se ven sobre el mismo fondo oscuro, para notar a tiempo un logo negro que no se vería.
- **Preguntas frecuentes**: filas entre filetes, sin cajas; la pregunta abierta marca su ícono en tinta directa.
- **Pie (contratapa)**: sin listas de navegación (ya están en la cabecera, el menú y la barra inferior). Arriba, la marca con su frase y **un solo bloque «Contacto y redes»** en filas rótulo · valor entre filetes (WhatsApp, correo, teléfono y dirección si están cargados, y las redes como fila «Redes» con botones cuadrados de 48 px). Abajo, una franja con © y año, los legales (Privacidad, Condiciones) y el crédito **«Creado por GEC Soluciones Digitales»** con su logo (`public/logo-gec-sm.png`, 120 px derivado de `public/logo-gec.png`), enlace externo a https://gecdigital.dev/ en pestaña nueva. Deja aire abajo (y a la derecha en escritorio) para que el botón flotante de WhatsApp no tape nada.

## Divergencias respecto del prototipo aprobado

- La portada es más larga que la del prototipo (el propietario la pidió más completa).

- No hay selector «Próximas / Galería» dentro de las páginas: Agenda y Galería ya están en la navegación (cabecera, menú, barra inferior y pie), y duplicarlos confunde.
- La tira de la galería usa scroll nativo con imán, sin desplazamiento automático.
- La hoja del menú móvil se anima con CSS, no con Motion (el `<dialog>` nativo da foco y Esc gratis).

## Pendientes de marca (no resolubles desde el diseño)

Logo vectorial (los derivados actuales salen de un JPEG), fotos y videos propios (las dos actuales son CC BY 2.0 de terceros: el crédito de la licencia está en el pie del sitio; ya no llevan rótulo sobre la foto), datos reales de fechas, salones, precios y alias.
