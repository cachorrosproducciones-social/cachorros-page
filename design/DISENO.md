# Propuesta de diseño F01 · Cachorros Producciones

Estado: **aprobada por el propietario (2026-11-21)**. Sin handoff en Claude Design: el diseño se realizó íntegramente en este proyecto. La interfaz implementada está en `src/` y su sistema documentado en [../DESIGN.md](../DESIGN.md); este paquete queda como referencia aprobada.
Todo el contenido visible es **material de demostración**: fechas, salones, precios, nombres, alias bancarios, comprobantes y QR son ficticios.

## Cómo verla (sin Claude)

- Abrir [prototype/index.html](prototype/index.html) en cualquier navegador (HTML/CSS/JS estático, sin build). Tiene un conmutador «Simular movimiento reducido».
- Capturas exportadas en [screenshots/](screenshots/). Regenerar con `npm run design:screens`.
- Tablero completo: [screenshots/tablero-completo.png](screenshots/tablero-completo.png).

## Decisiones de diseño

| Tema | Decisión | Por qué |
|---|---|---|
| Dirección | **Noche, monocromo.** Fondo casi negro, texto blanco, bloques invertidos (blanco con tinta negra) solo para lo que hay que ver primero. | El logo es blanco sobre negro. Se compra y se entra de noche, con el celular en la mano. La dirección vino fijada por el brief (monocromo, logo, alcance), por eso no se corrió una ronda de alternativas. |
| Logo | Huella, lettering y firma salen del original **sin deformar**, recortados con transparencia (`prototype/assets/brand/`). El original está en `public/brand/logo-original.jpeg`. | Compromiso de marca. Se recomienda pedir el vectorial al cliente. |
| Titulares | **Jost 900**, mayúsculas. | Futura de construcción geométrica: la A es un triángulo y la O un círculo, como en el lettering. No imita el logo; lo acompaña. SIL OFL, autoalojada. |
| Interfaz y formularios | **Atkinson Hyperlegible Next**, números tabulares. | Letras diseñadas para no confundirse (I/l/1, O/0): importa en alias, importes y códigos. SIL OFL, autoalojada. |
| Paleta | Grises neutros: `#0A0A0A`, `#141414`, `#1D1D1D`, línea `#767676`, apoyo `#9A9A9A`, secundario `#B4B4B4`, texto `#F4F4F4`. | Contrastes sobre `#0A0A0A`: texto 18:1, secundario 9,6:1, apoyo 6:1 (AA), bordes de control 3,9:1. |
| Forma | Círculos y píldoras (almohadillas y «O» del logo), tarjeta de entrada con borde troquelado. | El sistema nace de las formas del logo. |
| Estado | Ícono dibujado + palabra + tratamiento de borde/relleno. Confirmado: relleno blanco con tilde. En revisión: reloj. Observado/ya usado: triángulo y rayas. Rechazado: cuadrado tachado. Agotado: borde punteado. | REQ-12: el estado nunca depende solo del color. |
| Puerta | Pantalla completa con resultado en una frase grande, ícono y datos mínimos. «Ya usado» muestra cuándo y dónde ingresó. | Lectura en un segundo, con poca luz y sin depender del color. |
| Copy | Voseo argentino, mensajes concretos, líneas de `PRODUCT.md` al pie de la letra. | Tono de la marca. |
| Expresividad | Solo en portada (foto grande, titular, cinta «Salsa · Bachata») y galería (tira de fotos). Compra, cuenta, producción y puerta son quietas y rápidas. | Tono editorial en inicio/galeria; lectura rápida donde se paga y se entra. |

## Pantallas cubiertas

| Pantalla | Captura | Estados representados |
|---|---|---|
| Portada + agenda (móvil) | [movil-01-portada](screenshots/movil-01-portada.png) | A la venta |
| Agenda (móvil) | [movil-02-agenda](screenshots/movil-02-agenda.png) | A la venta, venta futura, agotado |
| Ficha (móvil) | [movil-03-ficha](screenshots/movil-03-ficha.png) | A la venta |
| Registro y consentimiento | [movil-04-registro](screenshots/movil-04-registro.png) | Casillas vacías, botón deshabilitado |
| Checkout | [movil-05-checkout](screenshots/movil-05-checkout.png) | Cantidad, total, reserva de 30 min |
| Transferencia y comprobante | [movil-06-transferencia](screenshots/movil-06-transferencia.png) | Reservado, cuenta regresiva |
| Estado del pedido | [movil-07-estado-pedido](screenshots/movil-07-estado-pedido.png) | En revisión, sin QR |
| Mis entradas | [movil-08-mis-entradas](screenshots/movil-08-mis-entradas.png) | Entrada con QR |
| Puerta: escáner | [movil-09-puerta-escaner](screenshots/movil-09-puerta-escaner.png) | En línea |
| Puerta: válida | [movil-10-puerta-valida](screenshots/movil-10-puerta-valida.png) | Aceptada |
| Puerta: ya usado | [movil-11-puerta-ya-usado](screenshots/movil-11-puerta-ya-usado.png) | QR ya usado |
| Botón de arrepentimiento | [movil-12-arrepentimiento](screenshots/movil-12-arrepentimiento.png) | Público, sin registro |
| Portada, agenda y galería (escritorio) | [escritorio-01](screenshots/escritorio-01-portada-agenda.png) | — |
| Ficha con compra fija (escritorio) | [escritorio-02](screenshots/escritorio-02-ficha.png) | — |
| Conciliación (escritorio) | [escritorio-03](screenshots/escritorio-03-conciliacion.png) | En revisión, envío tardío, observado |
| Sistema (logo, paleta, tipografía, componentes) | [sistema](screenshots/sistema.png) | — |
| Estados | [estados](screenshots/estados.png) | Vacío, cargando, sin red, error de carga, confirmado, agotado, QR no válido |
| Movimiento | [movimiento](screenshots/movimiento.png) | Demos y cuadro |

## Movimiento

CSS para foco, hover, estados y controles. **Motion para React** solo donde orienta (portada, galería, cambio de lista, pasos de compra, hojas). Opacidad y transformación, curva exponencial de salida, 120–240 ms (portada 700 ms). El cuadro por interacción, con la variante de movimiento reducido, está en la sección «Movimiento» del prototipo y en [screenshots/movimiento.png](screenshots/movimiento.png).

Reglas fijas:
- Con `prefers-reduced-motion`: sin cinta, sin esqueleto animado, sin reveal; corte instantáneo o fundido de 80 ms.
- La cuenta regresiva de la reserva es texto, no animación. El resultado de la puerta cambia de inmediato.
- Implementación futura: `motion/react` con `MotionConfig reducedMotion="user"`. El prototipo HTML no usa Motion (es estático); las demos son CSS.

## Recursos y licencias

Inventario completo en [ASSETS.md](ASSETS.md). Resumen: 2 fotos CC BY 2.0 (Wikimedia Commons) (el prototipo las muestra en escala de grises; el sitio las usa a color con el tratamiento de DESIGN.md), 2 tipografías SIL OFL, el logo del cliente. **Las fotos no son de Cachorros** y están rotuladas así en el prototipo; hay que reemplazarlas por material propio antes de publicar.

## Estado de Claude Design

El propietario decidió **no** hacer el handoff en la web de Claude Design. No hay paquete exportado ni se prevé.

## Para el propietario: qué aprobar

1. Dirección nocturna monocromática y el uso del logo (huella, lettering, firma).
2. Jost 900 para titulares y Atkinson Hyperlegible Next para interfaz.
3. Que lo expresivo viva solo en portada y galería.
4. El copy de ejemplo y los textos de estado.

Pendientes que no puede resolver el diseño: vectorial del logo, fotos y videos propios, aforo, fecha inicial, datos bancarios reales, textos legales, plazo y trámite del arrepentimiento.

## Límites conocidos de esta propuesta

- Los QR son dibujos de ejemplo, no códigos válidos.
- Los recortes de logo se obtuvieron de un JPEG; con el vectorial salen más nítidos.
- No se midió contraste automático sobre cada pantalla; los cálculos son de la paleta. La auditoría con axe llega con la interfaz real (T10).
- No hay video. Las fotos pesan ~150 KB cada una (ya recomprimidas).
- Es un tablero de revisión, no la interfaz del producto: el código de producción se escribe en F03 en adelante, con este prototipo como referencia aprobada.
- Aún no se ejecutaron la reseña final de Impeccable ni `DESIGN.md`: se generan al implementar la interfaz.
