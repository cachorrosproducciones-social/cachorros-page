# Decisión: conciliación asistida con Mercado Pago (REQ-10)

> **Actualización 2026-12-15 (vigente, decisión del propietario):** con bancos de número interno se confirma por importe cuando hay un único pago candidato. Se implementó con condiciones para que no se lo lleve otro pedido (ver `SDD.md` REQ-05b y `src/lib/mercadopago/match.ts`). Riesgo aceptado: una reserva sin pagar puede quedarse con un ingreso ajeno del mismo importe (por ejemplo, un movimiento que no es una entrada) que llegue mientras dura, si presenta un comprobante con ese importe y día.
>
> **Actualización 2026-12-15 (primera prueba con la API real, solo lectura):** `GET /v1/payments/search` devuelve las transferencias recibidas desde el 2025-12-11 (458 por CVU) con `e2e_id`, `bank_transfer_id` e `id`; **no** informa quién envía (ni nombre, ni CUIT, ni banco). El «Número de transacción» de BNA+ es idéntico a `e2e_id`; el «N.° comprobante» de Santander es interno y no está en la API (se resuelve a mano con el pago sugerido); la API da la hora en `-04:00`, igual instante que Argentina `-03:00`. Detalle y límites de lo probado en `ENTREGA-Y-CONTINUIDAD.md` (2026-12-15).
>
> **Actualización 2026-12-14 (vigente):** el propietario pidió verificar las transferencias sin revisión manual. Se implementó contra la **API de pagos** (`GET /v1/payments/search`), no contra reportes, con lectura del comprobante en el dispositivo (tesseract.js y unpdf, sin IA). La confirmación automática queda **apagada por defecto** (`MERCADOPAGO_AUTO_CONFIRM=off`, «modo sombra»: sugiere y confirma una persona). Antes de encenderla: token real, transferencias de prueba desde distintos bancos para comprobar **qué número del comprobante aparece en la API** (no está verificado; las transferencias desde bancos pueden llegar sin datos del remitente y algunos números ser internos del banco) y un evento completo en modo sombra sin coincidencias equivocadas.
>
> **Actualización 2026-12-06:** el propietario decidió no usar la carga de reportes. Se retiró del panel (`/admin/mercadopago` ahora redirige a `/admin`, y se borraron la herramienta, `src/lib/mercadopago/` y sus pruebas). La conciliación es solo manual en «Pedidos». Lo de abajo queda como historia de la evaluación.

Fecha: 2026-11-22 · Estado: **la automatización queda DESACTIVADA; la conciliación manual es la vía oficial.**

## Contexto
Las ventas son por transferencia. Producción confirma cada pago comparando el comprobante con el movimiento real. Se evaluó si un reporte de Mercado Pago permite confirmar solo.

## Decisión
1. Se construyó una **herramienta asistida** (`/admin/mercadopago`): sube un reporte CSV, muestra una vista previa que no cambia nada y, con confirmación explícita de una persona, confirma por la misma función transaccional y auditada de la conciliación manual. El servidor recalcula todo desde el archivo.
2. «Inequívoca» significa, todo a la vez: número de operación declarado = id del movimiento, importe exacto, moneda ARS, movimiento no anterior a la reserva (5 min de tolerancia), y sin duplicados ni reclamos cruzados. Todo lo demás va a revisión manual.
3. **No hay confirmación automática.** Nadie queda con entrada sin que una persona la apruebe.

## Por qué no se automatiza
- Los nombres de columna del reporte son un **mapeo supuesto**: no se probó con un reporte real de Cachorros.
- Un falso positivo emite entradas reales (dinero y aforo); un falso negativo solo cuesta un minuto de revisión.
- No hay retroalimentación de producción todavía (volumen, formatos, demoras del reporte).

## Qué hace falta para reconsiderarlo
1. Autorización de Cachorros y un reporte real (sin datos de terceros en el repositorio).
2. Validar el mapeo de columnas y los casos de borde con ese reporte (fecha, monto, referencia vacía, duplicado, demora).
3. Un evento real operado con la herramienta asistida y registro de aciertos/errores de sugerencias.
4. Criterio de aceptación acordado (por ejemplo, 0 falsos positivos en N eventos) y un interruptor de configuración con registro de quién lo activa.

## Verificación hecha
29 pruebas unitarias con reportes sintéticos (incluida la lista de T08) y un e2e de la vista previa y la confirmación.
