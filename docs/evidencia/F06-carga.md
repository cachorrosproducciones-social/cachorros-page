# Prueba de carga local · 2026-11-22

**Volumen de referencia (supuesto, a confirmar con Cachorros):** 60 personas comprando a la vez al abrir la venta, 8 puntos de lectura, 300 lecturas públicas. Máquina de desarrollo con Docker Desktop: sirve para comparar y detectar cuellos de botella, **no** como garantía del plan gratuito de Supabase/Netlify.


| Operación | n | p50 ms | p95 ms | p99 ms | máx ms | resultado |
|---|---|---|---|---|---|---|
| Inicio de sesión simultáneo (Auth) | 60 | 237 | 287 | 290 | 290 |  |
| Reservar (último cupo incluido) | 60 | 107 | 143 | 145 | 145 | 60/60 reservas, errores: ninguno |
| Agenda por API (concurrencia 50) | 300 | 49 | 176 | 263 | 380 |  |
| Agenda por HTTP, primeras 25 respuestas (arranque en frío) | 25 | 247 | 253 | 253 | 253 |  |
| Agenda por HTTP en régimen (concurrencia 25) | 175 | 148 | 481 | 725 | 737 | errores: 0 |
| Adjuntar comprobante | 60 | 38 | 50 | 50 | 50 | 60/60 |
| Conciliar (confirmar + emitir tickets) | 60 | 5 | 24 | 27 | 27 | 60/60 |
| Puerta: primera lectura | 59 | 7 | 32 | 41 | 41 | aceptados 59/59, errores 0 |
| Puerta: segunda lectura (ya usado) | 59 | 7 | 10 | 10 | 10 | ya usado 59/59 |

**Carrera de un mismo QR con 8 escáneres simultáneos:** 1 ingreso(s) aceptado(s) (debe ser exactamente 1).

**Pico de CPU y memoria por contenedor durante la prueba (muestreo cada 2,5 s):**

| Contenedor | CPU máx % | Memoria máx MiB |
|---|---|---|
| cachorros-web-1 | 0.0 | 65 |
| supabase_db_cachorros-local | 114.2 | 257 |
| supabase_studio_cachorros-local | 0.0 | 296 |
| supabase_pg_meta_cachorros-local | 0.2 | 146 |
| supabase_storage_cachorros-local | 0.0 | 82 |
| supabase_rest_cachorros-local | 418.0 | 123 |
| supabase_inbucket_cachorros-local | 0.0 | 20 |
| supabase_auth_cachorros-local | 404.8 | 24 |
| supabase_kong_cachorros-local | 11.2 | 187 |
