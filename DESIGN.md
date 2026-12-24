# DESIGN.md · Cachorros Producciones

Sistema visual del producto, derivado de la interfaz implementada (`src/app/globals.css`, `src/components/`) y de la propuesta aprobada (`design/DISENO.md`). Si algo de acá contradice el código, manda el código y se corrige este archivo.

## Dirección artística del sitio público: «Funda de disco» (2026-12-07)

Cada noche de Cachorros es un **lanzamiento**, y el sitio es la funda de un disco de salsa y bachata, impresa a dos tintas: **tapa** (video de la pista con logo fijo), **faja** (la próxima fecha), **contratapa con la lista de temas** (agenda), **créditos** (cómo sacar la entrada), **notas interiores** (siete años) y **hoja de contactos** (galería). Contrato completo en `.impeccable/surfaces/src-app-site-page-tsx.md`.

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

- **Respuesta a la espera (2026-12-22):** todo clic de navegación responde en menos de 50 ms. `NavFeedback` dibuja una barra de 3 px con el acento arriba y marca el enlace o botón tocado (`data-nav-pending`: tinte, cursor `progress`, indicador giratorio); los indicadores esperan 120 ms para no parpadear. Mientras llega la pantalla nueva el contenido del panel se atenúa con un indicador al centro (`html[data-nav-busy]`); no hay el archivo loading de Next (ver el registro del 2026-12-22 en `ENTREGA-Y-CONTINUIDAD.md`: rompe redirecciones y 404). Un botón que espera al servidor lleva `aria-busy` (indicador giratorio y texto «Guardando…»). Con «reducir movimiento» la barra y el atenuado quedan fijos, sin animación.

En la portada el movimiento viene del video de la pista. El logo y el texto quedan fijos.

CSS para foco, hover, estados, esqueletos, cinta y hoja del menú (`<dialog>` nativo, 240 ms). **Motion para React** (`motion/react`, `MotionConfig reducedMotion="user"` en `motion-provider.tsx`) para: entrada de la tira de la galería (opacidad + 16 px), y pasos de compra (`AnimatePresence`, 220 ms, 14 px). Curva `cubic-bezier(.16,1,.3,1)`. Con `prefers-reduced-motion`: cinta y esqueleto detenidos, sin transformaciones, solo fundido. La cuenta regresiva y el resultado de puerta no se animan.

## Accesibilidad aplicada

Enlace «Ir al contenido», foco visible de 3 px + separación (`--focus`), foco movido al título en cada paso de compra y resultado de puerta, `role="status"`/`"alert"` en mensajes, errores con ícono + texto + `aria-describedby`, `aria-current` en navegación, hoja de menú con foco atrapado y Esc. Verificado con axe (0 violaciones) en 16 rutas × 3 navegadores/viewports.

## Pedido y panel (F04)

- El pedido es la pantalla central de la compra: cuenta regresiva (texto, no animación), datos de pago con copiado, carga con progreso real y una línea de tiempo de cuatro pasos. Cada estado (reservado, en revisión, observado, confirmado, vencido, rechazado) tiene ícono, palabra y un aviso con la acción siguiente.
- El panel de producción reutiliza el sistema (listas de filas, píldoras de estado, campos con error nombrado). La navegación lateral pasa a un menú hamburguesa en móvil; las grillas de dos columnas colapsan a una por debajo de 640 px.

**Elegir cantidad (`/comprar/[slug]`, `.checkout`, 2026-12-14).** Desde 900 px, dos columnas: a la izquierda la fecha que se compra (foto, nombre, cuándo y dónde) y debajo «Cómo sigue» (cuatro pasos numerados entre filetes, el último en tinta directa); a la derecha el pedido, fijo al desplazar, con filete `--hot` arriba, tanda y precio, cantidad con su máximo, total con el desglose y el botón de compra en `--hot`. En el teléfono va en una columna: la foto pasa a miniatura para que total y botón entren en la primera pantalla. Con 10 entradas o menos, estado «Quedan pocas» (forma y palabra).

## Entradas y puerta (F05)

- La entrada es una tarjeta blanca troquelada con el QR en un recuadro blanco puro de alto contraste (PNG generado en el servidor). Anulada: borde punteado, ícono de cuadrado tachado y sin QR.
- La puerta responde en pantalla completa con ícono, frase en Jost 900 y datos mínimos; el foco va al resultado. **Excepción funcional a la paleta monocroma:** el veredicto es **verde `#0a7d3c`** (puede pasar) o **rojo `#b42318`** (no puede pasar), con texto blanco (contraste 5,2:1 y 6,5:1), porque en la puerta se lee a un metro y de reojo; siempre acompañado de ícono y frase, nunca solo color. «Ya usado» muestra la hora del primer ingreso; «Sin conexión» nunca simula una admisión.

## Auditoría de accesibilidad (F06)

El texto sobre fotos se mide contra el fondo real (`npm run contrast:photos`): los pies de foto llevan un velo de 97 %→85 % y texto en el color de lectura principal; el héroe usa un velo de 68 % bajo el titular. A 320 px nada se desborda: el título de portada escala con `clamp(1.5rem, 7.2vw, …)` (con aire amplio, ligado al alto de pantalla, respecto del logo y del botón) y el de cierre con `clamp(1.8rem, 8.6vw, …)`, las píldoras de estado pasan a varias líneas y ningún hijo de una grilla impone su ancho mínimo.

## Foto del evento (flyer)

La foto de un evento suele ser un flyer con texto: se ve **entera**, con su proporción real, en la próxima noche de la portada, la ficha, la compra y la vista previa del panel (`EventPhoto`, clase `.flyer`). Sin recortes, velos, filtro de color ni sello de fecha encima; si es muy alta manda el tope de alto (`85svh`) y queda centrada. El sello de la fecha y `.cover` quedan solo para cuando no hay foto. En la galería de reemplazo (sin piezas de Drive) los flyers van con `contain`.

## Portada con video

La portada muestra video MP4 en silencio, huella grande y fija, frase editable y un botón **Tickets** con troquel y perforado que abre la agenda. Motion para React levanta brevemente el boleto, acompaña el impulso con un avance de la flecha y un reflejo tenue, y hace una pausa de 1,35 segundos antes de repetir. El ciclo se detiene fuera de pantalla y al interactuar con el enlace. Con movimiento reducido el boleto queda quieto. El fotograma se carga primero y queda visible con movimiento reducido o ante un fallo de reproducción. Antes del primer video se usa la primera foto de respaldo.

En celular y tablet en vertical (hasta 1279 px) la huella y el nombre van arriba, cerca del borde, y la frase y el botón quedan en la parte baja: así se despeja la franja entre el logo y la frase (el video se mueve: en algunos momentos el logo igual pasa sobre alguien) (pedido del cliente, 2026-12-23). Escritorio y celular horizontal mantienen todo el bloque centrado.

El video y su fotograma se reemplazan en `/admin/sitio/portada`. El MP4 tiene un tope de 4 MB. Se recomienda un fragmento corto a 720 px de ancho, sin audio y preparado para arranque progresivo. El fotograma y el clip usan el mismo encuadre. El cierre («El próximo Cachorros te espera») tiene foto propia fija, `public/img-footer.webp` (la gente del salón), con un velo de 70 %; ya no depende de las fotos de respaldo.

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

- **Color de acento libre** (`src/lib/themes.ts`): el administrador lo elige en «Portada y apariencia» con un selector (color, tono, saturación, luminosidad y transparencia 40–100 %). `deriveAccent` produce `--hot` (puede llevar `color-mix` con transparencia) y `--hot-hi` (texto de acento, opaco, aclarado hasta AA sobre fondo y tarjeta); el layout los pone en `<html>`. Base: `#ff5b2e` (igual a `:root`). Un color solo se acepta si la tinta `#0a0a0a` sobre él, ya mezclado con la transparencia, da ≥ 4,5:1 (lo exige la pantalla, la acción de servidor y una prueba unitaria).
- **Panel:** interfaz de lectura rápida (modo Operar): listas sobrias en vez de tarjetas de métricas, filtros por GET (se pueden compartir y recargar), estados con forma + palabra, controles ≥ 44 px, navegación lateral agrupada que en el teléfono pasa a un menú hamburguesa.

## Imágenes del sitio: se reemplazan, no se acumulan

La foto de cada evento tiene **una sola imagen** y la portada es **un video** (el panel ya no edita fotos de respaldo; la tabla `hero_slides`, posiciones 1–3 sin huecos). La foto del evento usa la tarjeta de reemplazo (`ImageReplacer`). Lo que había de grilla y ventana de edición del carrusel se retiró el 2026-12-11. No hay biblioteca.

## Pedidos (una pantalla, dos secciones)

`/admin` es la pantalla de trabajo diaria: pestañas **Pendientes / Confirmados** (con contador), una fila de búsqueda y filtros (todo por dirección, filtra solo al elegir) y debajo lista + detalle. La decisión de conciliación vive en el detalle de un pendiente con comprobante; el estado de cada pedido se dice con forma y palabra («Esperando pago», «En revisión», «Observado», «Confirmado»). En el teléfono los filtros se acomodan en dos columnas y el detalle queda debajo de la lista.

## Navegación del panel (/admin)

Tres niveles: **quién está adentro** (bloque «Panel · Administración/Pagos») → **grupo** (Administración —Eventos, Pedidos, Puerta, Usuarios— y Sitio web; quien solo concilia pagos ve «Pagos» con Pedidos: título en mayúsculas pequeñas, separador y aire) → **pantalla** (ícono de trazo + etiqueta, 44 px de alto). Segunda capa neutra (`--s1`) para distinguir la navegación del contenido; fija al desplazarse en escritorio.
- **Pantalla actual:** fondo teñido con el acento (`--hot` al 15 %), trazo del acento de 1,5 px, ícono en el acento, texto en peso 800 y una **flecha** al final, además de `aria-current="page"`: se reconoce por forma y peso, no solo por color. Sin franja lateral de color.
- **Estados:** hover (fondo `--s2`, texto pleno), foco de teclado (anillo del sistema), presión (`--s3`), contador de pendientes en Conciliación (píldora del acento con `aria-label`).
- **Teléfono** (pedido del propietario 2026-12-10: la fila deslizable escondía opciones): barra fija arriba con el logo y el botón «Menú» (con el contador de pedidos para revisar). Abre un cajón desde la derecha con los mismos grupos, «Ver el sitio» y, siempre al final, «Cerrar sesión» (`StaffMenu`, `<dialog>` modal). Se cierra con la X, tocando afuera, con Escape o al elegir una opción. Sin prefetch de páginas autenticadas.
- Cada acción de la cabecera (Cerrar sesión) y «Ver el sitio» (pestaña nueva) quedan fuera de la lista de secciones.

## Puerta

**Inicio** (`/puerta`): selector «Evento» (solo los activos por fecha), contadores (ingresaron / faltan / total) y dos botones grandes: «Escanear entradas» (principal) y «Lista de entradas». **Escáner** (`/puerta/escanear`): `.scanfs`, **pantalla completa** (cámara de fondo, barra superior con «Salir», evento y contador; el veredicto cubre toda la pantalla; verde se cierra solo, rojo espera «Siguiente» o un toque). **Lista** (`/puerta/lista`): filas `.att` con nombre, «Entrada N de M · tipo · Pedido #código» y estado (Ingresó HH:MM / Falta / Anulada), búsqueda y filtros en chips. En `/puerta` (rol Puerta) va con la barra superior mínima (logo y «Cerrar sesión») y sin panel lateral; en `/admin/puerta` va dentro del panel, con los títulos un nivel más abajo. El ingreso de `/puerta` reutiliza la pantalla del ingreso del personal (`StaffLoginScreen`) con su propio rótulo.

## Filtros de listas (Pedidos)

Buscador con lupa y botón «Buscar» primario dentro de la misma píldora (no un botón suelto que se pierde). Selectores que se aplican al elegir. Rangos de fecha como **control segmentado de una sola opción** (`.seg`, `role=radiogroup`): nunca dos atajos marcados; las fechas propias se aplican con un botón explícito, nunca mientras se escriben. Lo activo se resume en «Filtrando por» con etiquetas quitables (`.fchip`, «×» y `aria-label` «Quitar el filtro …»). Los campos siempre reflejan la dirección.

**Eventos en selectores:** siempre «Nombre DD-MM-AAAA» (sin hora), con `eventLabel()` de `src/lib/format.ts`, porque puede haber eventos con el mismo nombre.

## Listas del panel

Toda lista del panel muestra **15 filas por página** y pide al servidor solo esa página (límite/desplazamiento en la consulta, nunca «traer todo y cortar»). Pie común `Pager` (`listfoot`: «Página X de Y · a–b de N», Anterior/Siguiente) que no se dibuja si todo entra en una página. Constante única: `PAGE_SIZE` en `src/lib/paging.ts`.

## Sin rótulos de demostración

El sitio, el panel y la cuenta del comprador no llevan avisos «Demostración», «Modo demostración», «Foto ilustrativa» ni «… de ejemplo» (se quitó el componente `DemoTag`). Queda **uno solo**, de seguridad y no decorativo: «Datos bancarios de ejemplo» en la pantalla de pago, que aparece únicamente si no está configurado el alias real (`PAYMENT_ALIAS`). Con la configuración de producción no se muestra.

**Contacto y redes** (2026-12-10): dos columnas (`.cform`) y barra de guardado fija (`.cform__bar`) con «Descartar» y «Guardar cambios», activos solo con cambios. En el teléfono la barra muestra solo los dos botones.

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

- **Un solo armazón** (`StaffPage`, `src/components/staff-page.tsx`): navegación lateral + encabezado común (título en Jost 900, para qué sirve la pantalla, acciones a la derecha y, si corresponde, «← volver») y **todo el ancho disponible**, como Pedidos (pedido del propietario 2026-12-10: sin tope de ancho ni columna angosta). El espacio se reparte en columnas, no se deja vacío: los formularios de una sección van lado a lado (`.duo`, `.door-admin`, `.drv-cols`), desde 1500 px Contacto, el evento y la puerta suman columnas, y los archivos se eligen con `.filedrop`, no con el botón nativo. Revisar cada cambio del panel también a 1920 px, además de 1440 y 390.
- **Bloques** (`Panel`): superficie `--s1`, borde `--line`, radio 18 px, encabezado propio. Nunca tarjetas dentro de tarjetas: adentro de un bloque las secciones se separan con línea (tandas, filas).
- **Filas** (`.lrow`): fecha en bloque (`DateTile`, la misma lengua que la agenda pública), título + datos, y a la derecha estado, cupo y flecha.
- **Cupo** (`Meter`): barra del acento con el número siempre escrito («17 de 120»): no depende del color.
- **Cifras del evento** (detalle de cada evento; ya no hay tablero «Resumen»): una franja de cifras divididas por línea (recaudado, pedidos confirmados, entradas activas, ya ingresaron, entradas tomadas) y, si hay, el aviso de pedidos esperando revisión.
- **Usuarios**: una línea por persona en escritorio (iniciales · quién · compras). Solo cuentas compradoras; no se dan ni se quitan roles desde el panel.
- **Pedidos**: los filtros se pliegan (en el teléfono y en escritorio) detrás de «Filtros» (con el número de filtros activos) para que la lista aparezca primero; abiertos, quedan abiertos entre recargas (`filtros=1` en la dirección).
- **Ingreso del personal** (`/admin/ingresar`): pantalla propia, distinta del ingreso de compradores: a un lado la marca y «Detrás de la pista» sobre un foco del acento con líneas verticales tenues; al otro el formulario, con botón para mostrar la clave y enlace al ingreso del sitio.

## Sesiones separadas: sitio y panel

El sitio (compradores) y el panel (personal y puerta) usan **cookies de sesión distintas**: `sb-cachorros-auth-token` y `sb-cachorros-staff-token` (`src/lib/supabase/config.ts`). Todo `/admin`, `/puerta` y `/api/admin` usa la del personal (`getStaffUser`, `createClient("staff")`); el resto, la del sitio. Entrar o salir de una no toca la otra, aunque sea el mismo navegador. Cada zona cierra su propia sesión (`/auth/logout` y `/admin/salir`) con alcance local, y el rechazo por «puerta equivocada» también cierra solo la sesión recién abierta. Una sesión de comprador no vale en el panel: `/admin` la trata como «sin sesión» y lleva al ingreso del personal.

## Responsive (verificado)

Barrido automático de 320 a 3840 px en todas las pantallas (`tests/e2e/responsive.spec.ts`). Reglas que lo sostienen: grillas con `minmax(0,1fr)`; `overflow-wrap:anywhere` en datos de personas; objetivos táctiles ≥ 44 px (mínimo 24 px); texto ≥ 12 px; horizontal de teléfono (alto ≤ 520 px) con barras compactas; desde 2200 px la escala de `rem` crece (125 %, y 150 % desde 3000 px) junto con `--maxw`.

## Portada (landing)

La portada cuenta **la noche en el orden en que se vive** (contrato en `.impeccable/surfaces/src-app-site-page-tsx.md`): video con logo fijo (la puerta) → banda del conteo → «La próxima noche» como cartel → «Nos acompañan» (sponsors, solo si hay; pedido del propietario 2026-12-23) → también en agenda → «Cómo sacar tu entrada» como **una entrada con cuatro talones** → «Quiénes somos» → «Ustedes!» (vista previa de la galería) → preguntas frecuentes → cierre sobre la primera foto de respaldo → pie. En escritorio la cabecera se mantiene visible. En celulares y tablets en vertical la cabecera se oculta al estar arriba y aparece fija al desplazar la página. `--gutter` alinea todo al mismo borde.

- **Banda del conteo** (`.lp-band`): la cinta blanca, **derecha** (filete impreso; antes inclinada −2°), alterna nombres y el conteo del baile (salsa «1 2 3 · 5 6 7», bachata «1 2 3 tap») en letra calada. Decorativa (`aria-hidden`), quieta con movimiento reducido.
- **Cartel de la próxima noche** (`.lp-feature__ghost`): el día del evento, enorme y calado en el acento, detrás de la ficha.
- **Créditos: cómo sacar tu entrada** (`.lp-ticket`): sobre la cartulina blanca, cuatro columnas (filas en el teléfono) entre filetes de tinta, cada paso con su número grande en Archivo expandida (la secuencia sí informa); el último («Recibí tu QR») en tinta directa con tinta negra encima.
- **Agenda como lista de temas** (`.event`, también en /eventos): filas entre filetes; a la izquierda el día en Archivo 900 y el mes condensado, separados del título por un filete vertical (punteado si está agotado o cancelado); título en Archivo 800, datos en condensada mayúscula, estado con forma y palabra.
- **Quiénes somos**: historia del proyecto y sus siete años dentro del relato. Dos párrafos y firma junto a la foto, en una columna en el teléfono.
- **Bandas de sección**: historia, galería y preguntas son bandas separadas (`.lp-band`: borde superior y aire propio; `.lp-band--alt` con fondo `--s1`), alternando fondo para que no se lean como un bloque: historia `--s1` → galería `--bg` → preguntas `--s1`.
- **Ustedes! (adelanto de la galería del público)** y **/galeria**: grilla **estilo Pinterest** (`GalleryGrid`, `.pin`): columnas de alto libre (2 en el teléfono, 3 desde 900 px, 4 en /galeria desde 1200 px), esquinas apenas redondeadas (12 px), cada pieza con su proporción reservada (`aspect-ratio` acotado entre 0,6 y 1,8 para que nada desbalancee las columnas), número «01…» abajo a la izquierda y el nombre de su carpeta de Drive (sin fecha). `/galeria` se divide en una sección por carpeta que tenga piezas (lo suelto en la raíz, al final). Las piezas vienen de Google Drive. Fotos y **videos** conviven: el video muestra su cuadro fijo, no se descarga hasta verse, se reproduce sin sonido solo sus primeros 10 s, en bucle y **solo mientras está en pantalla**, con enlace «Ver completo en Drive», con botón visible de pausa/reproducir (44 px); con «reducir movimiento» no arranca solo. La portada muestra las primeras 7 y un casillero final «Ver N más» → /galeria; sin piezas cargadas, se arma con la foto de cada edición finalizada. El orden de lectura baja por columna (es una galería, no una lista).

- **Nos acompañan (sponsors)** (`SponsorsBand` + `SponsorsStrip`, clases `.lp-sponsors` y `.spn`): como los sellos y auspiciantes impresos en la contratapa. La banda va **sobre cartulina blanca** (pedido del propietario 2026-12-23: entre la próxima noche y la agenda, todo negro, pasaba desapercibida). Titular «Nos acompañan» con rótulo condensado en tinta, y debajo una **tira oscura a sangre** (`--s1` sobre la banda blanca, con filetes `--line-strong` arriba y abajo; pedido del propietario 2026-12-08: los logos claros y a color se leen mejor que sobre cartulina) con los logos en **casilleros iguales** (13,5 rem; 9,5 rem en el teléfono) entre filetes `--line`, el logo **contenido** (nunca recortado) y el nombre opcional debajo en condensada mayúscula (`--mute`, hasta 2 líneas). **Sin logo**, el nombre es la marca: Archivo 900 en mayúsculas, hasta 3 líneas. Los logos van a color: es la marca del sponsor, no se tiñe. Cada sponsor con enlace es un `ExternalLink` (pestaña nueva); al pasar el puntero, filete blanco de 3 px abajo; foco con contorno blanco **por dentro** del casillero. **Movimiento:** siempre en loop, como la cinta que sigue al héroe: la lista se repite las veces necesarias para cubrir el ancho (pocos sponsors también pasan sin huecos) y ese tramo se duplica para empalmar la vuelta; las copias son `aria-hidden` y quedan fuera del Tab, pero **se pueden clicar** (abren el enlace igual que la original). Velocidad constante (40 px/s). **Sin botón de pausa** (decisión del propietario 2026-12-08, como el héroe): se detiene con el puntero y con el foco del teclado (la tira pasa a desplazarse a mano y el logo enfocado entra en pantalla). Con «reducir movimiento», quieta y desplazable de costado. Sin sponsors, la banda no existe. En el panel (`/admin/sponsors`) los logos se ven sobre el mismo fondo oscuro, para notar a tiempo un logo negro que no se vería.
- **Preguntas frecuentes**: filas entre filetes, sin cajas; la pregunta abierta marca su ícono en tinta directa.
- **Pie (contratapa)**: con acceso desde «Contacto» en la navegación. Arriba, la marca con su frase editable y **un solo bloque «Contacto y redes»** en filas rótulo · valor entre filetes (WhatsApp, correo, teléfono y dirección si están cargados, y las redes como fila «Redes» con la invitación «Seguinos» junto al ícono de Instagram y botones de 48 px para las demás redes). Abajo, una franja con © y año, los legales (Privacidad, Condiciones) y el crédito **«Creado por GEC Soluciones Digitales»** con su logo (`public/logo-gec-sm.png`, 120 px derivado de `public/logo-gec.png`), enlace externo a https://gecdigital.dev/ en pestaña nueva. Deja aire abajo (y a la derecha en escritorio) para que el botón flotante de WhatsApp no tape nada.

## Divergencias respecto del prototipo aprobado

- La portada es más larga que la del prototipo (el propietario la pidió más completa).

- La cabecera y el menú ofrecen Próximas fechas, Tickets, Quiénes somos, Ustedes!, Contacto y Mi cuenta. El menú móvil también ofrece un acceso directo a Mis entradas. Tickets lleva a la agenda para elegir evento, y Contacto lleva al pie de la página visible.
- «Mi cuenta» (`/cuenta`): título, botón «Opciones» (menú desplegable con el correo, cambiar celular, cambiar contraseña y cerrar sesión) y «Mis entradas» al centro. Cambiar celular o contraseña abre una ventana chica (`Modal`); los formularios no están a la vista (clases `acct-*`).
- La tira de la galería usa scroll nativo con imán, sin desplazamiento automático.
- La hoja del menú móvil se anima con CSS, no con Motion (el `<dialog>` nativo da foco y Esc gratis).

## Pendientes de marca (no resolubles desde el diseño)

Logo vectorial (los derivados actuales salen de un JPEG), fotos y videos propios (las dos actuales son CC BY 2.0 de terceros: el crédito de la licencia está en el pie del sitio; ya no llevan rótulo sobre la foto), datos reales de fechas, salones, precios y alias.

## Verificación del pago (2026-12-14)

En el pedido, con Mercado Pago configurado, `ReceiptVerifier` usa las mismas piezas de la carga (`.drop`, `.facts`, `.field`, `.progress`, `.alert`): muestra lo leído para que la persona lo controle antes de enviar. En una excepción manda la carga del archivo y el reintento queda plegado (`.disclosure`). El panel agrega los estados «Verificando», «Pago encontrado» y «Sin verificar», el botón «Verificar ahora en Mercado Pago» y «Confirmar con este pago» dentro de la ventana del pedido.

## Avisos de resultado del panel (2026-12-15)

Toasts abajo a la izquierda (`src/components/toast.tsx`; clases `.toast*` en `globals.css`). Es la **única** excepción al panel monocromo: el significado se refuerza con color semántico (verde `#4ade80` hecho, rojo `#f87171` error, ámbar `#fbbf24` atención, azul `#60a5fa` aviso) **más** ícono y título propio, así que no depende solo del color. Uso: `useToast()` (`success|error|warning|info`) o `<Announce msg>` para estados `{ ok, text, title }`; `<FlashToast>` para resultados que llegan por redirección (`?ok=`/`?error=`). Título = la acción («Tanda borrada»), texto = el efecto o el motivo.

## Sin imágenes de ejemplo (2026-12-16)

La portada usa solo el video cargado en el panel y los eventos solo su foto. Cuando falta alguno se pinta `.iris` (`globals.css`): negro, gris y blanco tornasolados, quieto. No se usan fotos de ejemplo como respaldo.
