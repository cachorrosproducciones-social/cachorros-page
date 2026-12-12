# Especificación del sistema

Versión 0.1 · próxima fase: diseño y base local. Las reglas listadas como propuestas pueden parametrizarse y se validan antes de una publicación comercial.

## Requisitos y aceptación

| ID | Requisito | Aceptación observable |
|---|---|---|
| REQ-01 | Inicio, agenda, galería, ficha por edición, contacto e Instagram. | Cada ficha publicada tiene enlace directo, fecha, lugar, precio, condiciones y estado. Los borradores quedan fuera de páginas públicas, sitemap y metadatos. Agenda vacía y evento agotado tienen estados claros. |
| REQ-02 | Registro con nombre, correo y contraseña, correo verificado, inicio y recuperación. Aceptación expresa de privacidad y condiciones. | Casillas inicialmente vacías. Registrar versión y fecha de aceptación del lado servidor, con finalización reintentable. El correo verificado y la aceptación vigente habilitan comprar. El comprador recupera pedidos y QR desde su cuenta. |
| REQ-03 | Reservar entradas según tipo, tanda, cupos y ventana de venta. | El servidor congela precio, cantidad y total. Dos reservas concurrentes por el último cupo nunca generan sobreventa. Repetir un envío devuelve el mismo pedido. |
| REQ-04 | Pagar por transferencia y adjuntar comprobante. | El pedido muestra titular, alias/CVU, total ARS y vencimiento. Acepta JPEG, PNG y PDF válidos, con tope inicial propuesto de 5 MiB. Se puede reintentar una carga fallida. El comprobante recibido queda en revisión. |
| REQ-05 | Conciliar manualmente y gestionar excepciones. | Producción revisa el comprobante contra la cuenta y decide confirmar, observar o rechazar. **Decisión del propietario (2026-12-07):** el panel no pide identificador, monto ni fecha del movimiento ni justificación; la base los acepta como opcionales y, si se envía un movimiento, exige monto exacto y que acredite como máximo un pedido. Toda decisión deja auditoría. |
| REQ-06 | Emitir y recuperar entradas. | Confirmar el pago genera exactamente un ticket activo por unidad, atómicamente y con reintentos seguros. El titular puede ver sus QR desde el celular hasta el final del segundo día calendario posterior al evento, en hora de Córdoba. Un pedido pendiente o rechazado no expone QR. |
| REQ-07 | Validar un solo ingreso. | Operadores habilitados para el evento escanean o ingresan el código en una pantalla autenticada. Dos escaneos simultáneos del mismo QR devuelven un solo ingreso aceptado. Se distingue ya usado, inválido, anulado y evento incorrecto. |
| REQ-08 | Administrar operación. | Producción crea eventos (se publican al crearse: sin estados, con enlace generado solo y dirección del salón con sugerencias de Google Maps), los borra con confirmación, y gestiona tipos, tandas, aforo, cupos, media, y pedidos. Puede pausar venta sin bloquear el acceso a tickets ya emitidos. Roles de acceso se asignan por canal administrativo. |
| REQ-09 | Avisos por correo y estado de compra. | Confirmación de cuenta y recuperación funcionan. Los avisos de compra y revisión enlazan a la sesión y al pedido. Los reintentos de correo no repiten la emisión ni cambian el resultado del pago. |
| REQ-10 | Evaluar integración Mercado Pago al final. **(2026-12-06: la herramienta de reportes se retiró; la conciliación es manual.)** | Probar con autorización y registrar cobertura, latencia e identificadores. Automatización desactivada por configuración hasta demostrar coincidencia inequívoca. La aprobación manual cubre casos ambiguos y la eventual falta de API adecuada. |
| REQ-11 | Privacidad y atención al comprador. **Actualizado 2026-11-25: la plataforma no tiene devoluciones ni «Botón de arrepentimiento» (decisión del propietario); se atiende por WhatsApp/Instagram.** | Política versionada, canal para datos personales y procedimiento de cancelación/devolución. Preparar un «Botón de arrepentimiento» público, destacado y sin registro. Confirmar plazos y tratamiento de los eventos, incluida cualquier comprobación de identidad, antes de publicar. [Disposición 954/2025](https://www.argentina.gob.ar/normativa/nacional/disposici%C3%B3n-954-2025-417152/texto) · [Complemento 3/2026](https://www.argentina.gob.ar/normativa/nacional/disposici%C3%B3n-3-2026-423007/texto) |
| REQ-12 | Accesibilidad, diseño y animación. | Navegación por teclado, foco visible, contraste AA, etiquetas accesibles, mensajes de estado y preferencia de movimiento reducido. En móvil se puede completar compra y escaneo. El estado nunca depende solo de color, gesto, animación o audio. |
| REQ-13 | Ejecución local y promoción reproducible. | La app y Supabase funcionan con Docker y datos de prueba. Las migraciones se reproducen desde una base de prueba vacía. La promoción usa archivos revisados, verificación local y autorización expresa para el entorno remoto. |

## Arquitectura propuesta

- Next.js App Router, TypeScript estricto y Supabase para Auth, Postgres y Storage. Páginas públicas renderizadas en servidor y con caché donde corresponda. Área personal, panel y puerta dinámicos. Dominios de eventos, compras, conciliación y acceso con límites claros y funciones de negocio reutilizables.
- **Dos sesiones separadas (2026-12-06):** compradores y personal usan cookies distintas (`sb-cachorros-auth-token` y `sb-cachorros-staff-token`); el panel, la puerta y `/api/admin` usan la del personal. Ver `ESTADO-ACTUAL.md`, sección 3.
- La sesión Supabase se valida en servidor en lecturas privadas y mutaciones. Aplicar RLS y permisos mínimos en base. Transacciones de inventario, pago y puerta viven en Postgres. Usar validación con Zod en bordes de servidor.
- CSS para estados e interacciones simples, **Motion para React** en transiciones de agenda, galería, navegación o modales donde aporte continuidad. Componentes animados pequeños, animaciones de opacidad y transformación, alternativa con `prefers-reduced-motion`. Aplazar video y código interactivo fuera del primer render cuando sea posible. [Accesibilidad de Motion](https://motion.dev/docs/react-accessibility)
- Correo con Supabase Auth y SMTP para registro y recuperación. Para avisos de pedidos, adaptador transaccional con bandeja persistente, clave de deduplicación y reintentos. Definir proveedor y cuotas cuando se conozcan dominio y volumen. Siempre mostrar el estado en la cuenta.
- Netlify Free es la opción preferida según la prioridad de costo. Supabase Free para producción inicial y Docker para todo el entorno de desarrollo. Confirmar compatibilidad con las versiones estables que el agente fije, tráfico, créditos, almacenamiento y correo antes del lanzamiento. [Uso comercial en Netlify](https://www.netlify.com/platform/) · [Next.js en Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) · [Supabase Free](https://supabase.com/pricing)

## Superficies y acceso

| Superficie | Acceso y contenido |
|---|---|
| `/`, `/eventos`, `/eventos/[slug]`, `/galeria` | Público. Portada editorial, agenda, ficha con precio y cupos, galería (leída de Google Drive) e historial confirmado. |
| `/cuenta` y `/cuenta/entradas` (enlace histórico) | Titular autenticado. Entradas dentro de la ventana de visibilidad y cambio de contraseña. |
| `/cuenta/pedidos/[code]` | Titular autenticado. Estado y comprobante del pedido, accesibles desde la compra o el enlace enviado por correo. |
| `/comprar/[slug]` | Cuenta verificada con aceptación vigente. Selección, reserva, transferencia y adjunto. |
| `/admin` (con su ingreso propio `/admin/ingresar`), `/puerta` (con su propio ingreso; administración también en `/admin/puerta`) | Personal con permisos asignados. Conciliación y gestión en producción. Puerta restringida al evento asignado y a los datos mínimos para admitir. |
| `/privacidad`, `/condiciones` | Público. Información. (Sin `/arrepentimiento`: la plataforma no tiene devoluciones; decisión del propietario, 2026-11-25.) |

## Datos y estados

| Datos | Invariantes |
|---|---|
| Perfiles, aceptaciones, staff | Perfil ligado a Auth. Aceptación versionada por persona y documento. Roles administrador, operador de pagos y operador de puerta con alcance de evento cuando corresponda. |
| Eventos, salones, tipos, tandas y media | Eventos borrador, publicados, cancelados o finalizados. Disponibilidad derivada de fechas, cupos y pausa de ventas. Edición de aforo protegida contra reservas activas. |
| Pedidos e ítems | Precios históricos en centavos enteros, moneda ARS, propietario, estado y vencimiento. Idempotencia por usuario y operación. Bloquear inventario en orden estable para reservas que abarquen más de un tipo. |
| Comprobantes, movimientos y conciliaciones | Bucket privado. Identificador de movimiento único por cuenta y proveedor. Distinguir hora declarada por el cliente y fecha asentada por la cuenta receptora. Guardar evidencia mínima de revisión. |
| Tickets, escaneos y auditoría | Un ticket por unidad confirmada. Código aleatorio no predecible y sin datos personales. Mantenerlo recuperable solo por su propietario con acceso protegido, validar en servidor y mantener únicos los ingresos aceptados. |
| Solicitudes y envíos | Registro de contacto, estado y referencia operativa. Eventos de correo deduplicados. Los flujos de devolución autorizados invalidan tickets según la resolución registrada y preservan historial. **Hoy no hay devoluciones ni solicitudes de arrepentimiento** (decisión del propietario, 2026-11-25): las funciones están apagadas por las migraciones `20261125231453` y `20261125232013`, sin borrar datos; reactivarlas exige una migración nueva. |

**Compra.** `reservado → en_revision → confirmado`. Alternativas: `vencido`, `observado`, `rechazado`, `cancelado`, `devuelto`. Si vence una reserva sin comprobante, se libera una sola vez. Si se recibe antes de vencer, pasa a revisión y conserva el cupo hasta la resolución o el límite operativo configurable. Un envío tardío abre una excepción. Puede reasignarse cupo en una transacción si todavía hay disponibilidad o derivarse a resolución de pago. No crear un QR en esos casos hasta que se confirme el pedido.

**Pago.** Comparar transferencia real, destino, moneda e importe exactos. Una coincidencia solo por monto, fecha, imagen o nombre debe quedar en revisión. Registrar los destinos de cuenta de forma segura. Aprobación, consumo de reserva y emisión ocurren juntos, incluido un trabajo de notificación diferida. Reversión y acceso concurrentes respetan la misma transacción y dejan auditoría.

**Evaluación tardía.** Considerar el reporte asíncrono de Todas las transacciones. Confirmar que el movimiento de un envío directo al CVU aparezca en el reporte y que el identificador compartido con el comprobante sea estable y único. El campo de referencia externa puede quedar vacío. Medir también demoras y accesibilidad desde varios orígenes. Aplicar al flujo de reportes la misma operación transaccional que ya usa el panel manual. [API de reportes](https://www.mercadopago.com.ar/developers/es/docs/reports/account-money/api) · [Campos del reporte](https://www.mercadopago.com.ar/developers/es/docs/reports/account-money/report-fields)

**Puerta.** Los QR contienen identificadores opacos. El escaneo valida operador, evento, estado y vigencia en servidor antes de marcar el ingreso. Escaneo en línea como supuesto inicial y conectividad a verificar por salón. Con red caída, informar «Sin conexión» y permitir reintentar sin simular admisión. Una contingencia de puerta debe conservar una única fuente de validación, por ejemplo un dispositivo único conectado por red móvil.
