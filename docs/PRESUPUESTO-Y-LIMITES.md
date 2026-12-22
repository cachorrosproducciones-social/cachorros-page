# Presupuesto y límites (Netlify Free + Supabase Free)

Fecha: 2026-11-22. Lo MEDIDO sale de `docs/evidencia/` (`F06-peso-de-paginas.md`, `F06-carga.md`). Lo que dependa de las condiciones vigentes de cada plan **no se pudo verificar desde este entorno**: hay que confirmarlo en <https://www.netlify.com/pricing/> y <https://supabase.com/pricing> antes de publicar (criterio de lanzamiento 3 de `CALIDAD-Y-DESPLIEGUE.md`). Netlify Free documenta 300 créditos mensuales según ese documento; cómo se descuenta cada despliegue, solicitud y GB hay que leerlo en su tabla de créditos.

## 1. Lo medido (máquina de desarrollo)

| Dato | Valor | Fuente |
|---|---|---|
| Peso de una visita a la portada (caché vacía, sin comprimir) | ~1,2 MB (JS 609 KB, imágenes ~465 KB, fuentes 59 KB, CSS 29 KB, HTML 59 KB) | F06-peso-de-paginas |
| Agenda / ficha | 0,6 MB / 0,9 MB | ídem |
| Registro (carga el cliente de Supabase) | ~1,0 MB | ídem |
| Comprobante máximo | 5 MiB (tope de la base y del bucket) | migración |
| Imágenes de demostración | ~200 KB cada una (a color, recomprimidas) | `public/media/` |
| 60 personas reservando a la vez | p95 143 ms por reserva, 60/60 sin sobreventa | F06-carga |
| Inicio de sesión simultáneo de 60 | p95 287 ms; Auth llegó a ~400 % de CPU de un núcleo | F06-carga |
| Puerta: 59 lecturas con 8 escáneres | p95 32 ms; un mismo QR leído por 8 a la vez → 1 ingreso | F06-carga |
| Memoria en reposo del stack local | web ~65–115 MiB; base ~230–260 MiB | F06-carga |

## 2. Estimación de consumo (fórmulas con los datos de arriba)

Los supuestos de volumen son **de referencia** (Cachorros debe confirmar aforo, ventas esperadas y escáneres):

- **Ancho de banda por 1 000 visitas** a la portada: ~1,2 GB sin comprimir; con compresión de la plataforma el HTML, JS y CSS suelen bajar a un tercio, así que ~0,5–0,7 GB (las imágenes ya están comprimidas). Un evento con 5 000 visitas a la portada ≈ 3 GB. *Estimación, no medición.*
- **Almacenamiento de comprobantes**: 300 pedidos × ~1 MB ≈ 300 MB por evento; la retención automática (`/api/jobs/cleanup`, 90 días por defecto) borra los de pedidos que nunca se confirmaron. Los de pedidos confirmados se conservan hasta definir el plazo legal.
- **Galería (fotos y videos)**: bucket público `gallery`. Las fotos se achican en el navegador a 2000 px (≈ 0,3–0,8 MB cada una); los videos van tal cual, hasta 50 MB y 60 s (pedir clips cortos en 720p: ≈ 5–15 MB). Ejemplo: 200 fotos + 30 videos ≈ 150 MB + 300 MB ≈ **0,45 GB de los 1 GB del plan gratuito**. **Tráfico**: los videos no se descargan hasta que se ven (`preload="none"`, cuadro fijo antes) y solo se reproducen en pantalla; aun así cada reproducción completa de un clip de 10 MB son 10 MB de salida: 500 reproducciones ≈ 5 GB, el tope mensual del plan gratuito. Si la galería se usa mucho, pasar a plan pago o subir los videos a un servicio de video. Lo que queda en `gallery/pending/` (subidas abandonadas) lo borra `/api/jobs/cleanup` al día siguiente.
- **Base de datos**: cada pedido ≈ 1 fila de pedido + ítems + tickets + auditoría; órdenes de magnitud de KB por pedido: 10 000 pedidos caben holgados en cualquier plan.
- **Correo**: por compra sale 1 aviso (entradas listas, al confirmarse el pago; desde el 2026-12-19 ya no hay correo de «comprobante recibido») + 1–2 de Auth (confirmación; recuperación). 300 compradores ≈ 900–1 200 correos. **El SMTP predeterminado de Supabase no sirve para altas públicas**: hace falta un proveedor propio (decisión de F07). **Resend, plan Free (visto el 2026-12-16): 100 correos por día y 3 000 por mes.** Con 3–4 correos por compra, el tope diario alcanza para unas 25–33 compras en un día: para una salida a la venta con más demanda hace falta un plan pago.
- **Despliegues** (Netlify): cada despliegue consume créditos; conviene desplegar solo versiones revisadas.

## 3. Riesgos y contingencia

| Riesgo | Mitigación hecha | Pendiente |
|---|---|---|
| Pico de inicio de sesión al abrir ventas (Auth es lo más pesado) | El registro/ingreso corre en Auth; el resto de las operaciones es muy liviano | Ensayo con el volumen real y límites de Auth del plan |
| Peso de la portada | Logos de cabecera de 8–10 KB; imágenes comprimidas | Fotos reales optimizadas (WebP/AVIF); (`LazyMotion` ya aplicado: −51 KB en portada y galería) |
| Agenda con lecturas repetidas | Caché de datos públicos de 15 s con invalidación al editar | Revisar con CDN/ISR de Netlify |
| Cupo gratuito agotado en una fecha | — | Acordar contingencia con Cachorros (subir de plan, pausar ventas, venta presencial) |
| Límites de frecuencia | Contador compartido en Postgres (`rate_limit_hit`) | Valores definitivos de Auth (registro, recuperación, correos) en el panel remoto |

## 4. Para confirmar con el proveedor antes de publicar

1. Créditos de Netlify Free que consume un despliegue, un GB de ancho de banda y una invocación de función; compatibilidad de Next 16 con el adaptador vigente.
2. Límites de Supabase Free: base de datos, almacenamiento, tráfico de salida, usuarios activos, conexiones, correo de Auth, pausa por inactividad.
3. Si el volumen estimado cabe en ambos; si no, decisión de plan o contingencia (punto 3).
