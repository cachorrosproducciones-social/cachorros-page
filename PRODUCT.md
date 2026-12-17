# Cachorros Producciones

## Plataforma

Web responsive en español de Argentina. Compra y escaneo pensados para un celular. Zona horaria comercial `America/Argentina/Cordoba`, importes en ARS. Conservar fechas absolutas en el servidor y mostrar día, mes, año y hora local al público.

## Identidad y audiencia

Cachorros Producciones organiza noches y encuentros de salsa y bachata en Córdoba, Argentina, con distintos formatos y salones del Valle de Paravachasca. Celebró siete años de actividad en agosto de 2026. Instagram es el canal principal para anunciar fechas y compartir resúmenes. [Instagram de Cachorros](https://www.instagram.com/cachorros.producciones/)

- **Público.** Personas que llegan desde una historia o un enlace compartido, quieren saber cuándo y dónde se baila, pagar desde el celular y encontrar su QR el día del evento.
- **Producción.** Personas que publican fechas, controlan cupos, cotejan transferencias recibidas y resuelven excepciones.
- **Puerta.** Personal que debe resolver un ingreso con rapidez, leer el resultado sin depender del color y reaccionar ante un QR ya usado.

## Marca y contenido

- Identidad monocromática con la huella original, lettering geométrico y firma manuscrita. La tipografía original del lettering no está identificada. Mantenerla como parte del logo y probar para titulares una geométrica de peso alto. Usar una sans legible para formularios y paneles. La selección final se documentará al aprobar el diseño.
- Logo disponible en `E:/Trabajo/Freelance/Clientes/Cachorros/Assets/logo.jpeg`. En la implementación, incorporar el original al proyecto con una ruta relativa y exportar derivados web sin deformarlo.
- Usar recursos visuales ilustrativos con licencia comercial verificable. Registrar autor, URL de origen, licencia y fecha de consulta. **Decisión del propietario (2026-12-06): el sitio, el panel y la cuenta del comprador NO llevan rótulos de «demostración», «foto ilustrativa» ni «… de ejemplo»** (se quitó el componente `DemoTag`); no volver a agregarlos. Se mantiene el crédito de licencia de las fotos de terceros en el pie del sitio (lo exige CC BY) y el aviso de seguridad «Datos bancarios de ejemplo» que solo aparece si falta el alias real. **Antes de publicar, reemplazar las fotos de terceros por fotos propias** (Panel → Portada y foto de cada evento). Usar fechas, salones y precios de ejemplo solo en prototipos, datos de prueba y entornos locales (`supabase/seed.sql` nunca va a producción).
- Primeras líneas de copy propuestas: «Salsa y bachata para encontrarnos en la pista», «Ver próximas fechas», «Sacá tu entrada», «Mis entradas», «Comprobante recibido. Estamos verificando tu transferencia». Usar voseo y mensajes concretos. Evitar publicar artistas, cupos o colaboraciones sin validar.
- Tono visual editorial en inicio y galería, con interfaz de lectura rápida en compra, cuenta, producción y puerta. [Referencia funcional de Báilalo](https://bailalo.site/)

## Alcance base del lanzamiento

Sitio público, agenda y galería, ficha individual, cuenta obligatoria con datos mínimos, compra por transferencia, comprobantes privados, conciliación manual, tickets con QR de ingreso único, panel de producción, control de puerta y atención de excepciones. Con Mercado Pago configurado, el comprobante se lee en el dispositivo (no se guarda) y el pago se busca solo; la revisión manual queda para las excepciones (decisión del 2026-12-14, pendiente de probar con transferencias reales). Las cuentas de producción se crearán después a nombre de Cachorros y el dominio está pendiente.

Supuestos para diseñar y probar desde ahora: una reserva inicial configurable de 30 minutos, escaneo en línea, un tipo general y soporte para tipos y tandas configurables. Sin inscripciones de invitados, promociones, venta de consumiciones ni tienda en el alcance inicial mientras no se confirmen. El aforo, tiempos de revisión, volumen esperado, cantidad de escáneres, política de saldos y condiciones de devolución deben cerrarse antes de publicar; se pueden definir y probar escenarios locales mientras tanto.
