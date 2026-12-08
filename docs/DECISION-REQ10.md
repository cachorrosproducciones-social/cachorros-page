# Decisión: conciliación asistida con Mercado Pago (REQ-10)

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
