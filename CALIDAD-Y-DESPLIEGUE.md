# Calidad, Docker y salida a producción

## Matriz de verificación

Cada fila exige evidencia local. Registrar comando o escenario, entorno, resultado y evidencia redactada. Las capturas y trazas con datos sintéticos se conservan localmente o como artefactos de CI sin credenciales.

| Prueba | Requisitos | Nivel y escenarios mínimos |
|---|---|---|
| T01 | REQ-01, REQ-08 | Playwright público y staff. Publicar un borrador, abrir la URL directa, revisar agenda vacía, agotado, cancelado, galería y ausencia de metadatos de borradores. |
| T02 | REQ-02, REQ-09 | Playwright con correo local. Registro, casillas sin preselección, confirmación, recuperación, retorno seguro al evento, rechazo de una cuenta no verificada, aviso y reintento. Integración para aceptación persistida y deduplicación de correos. |
| T03 | REQ-03 | Unitarias para importes y vencimiento. Integración con Postgres y conexiones independientes para último cupo, varias tandas, reintento, cambios de precio y liberación única. |
| T04 | REQ-04 | Playwright móvil para copiar monto y alias, subir un archivo válido, ver el estado tras recarga y reintentar. Integración para tamaño, tipo real, permisos, archivo parcial y expiración de enlace firmado. |
| T05 | REQ-05, REQ-06 | Playwright con roles para pedir corrección, reenviar, confirmar y ver todos los QR. Integración para movimiento repetido, importes distintos, reintento, aprobación concurrente, reversión y reserva expirada. |
| T06 | REQ-07 | Playwright para QR válido, ya usado, cancelado, sala o evento equivocado, operador sin permiso, cámara denegada y entrada manual. Integración para dos escáneres al mismo tiempo. Validación en celulares físicos por red local HTTPS y en el salón o red representativa. |
| T07 | REQ-02, REQ-04 a REQ-08 | pgTAP y pruebas de autorización por usuario A, B, anónimo y cada rol. Verificar aislamiento de pedidos, comprobantes y tickets, mutaciones sensibles en servidor y prevención de autoasignación de roles. |
| T08 | REQ-10 | *(Retirada el 2026-12-06: la herramienta de reportes ya no existe; queda solo la conciliación manual.)* Unitarias e integración con reportes sintéticos de fecha, monto, referencia vacía, duplicado, fichero demorado y coincidencias ambiguas. Prueba externa controlada al final, solo si Cachorros la autoriza. |
| T09 | REQ-11 | Playwright para acceso público a privacidad y arrepentimiento, solicitud sin sesión y estado en producción. Validar correo y flujo operativo con los responsables. |
| T10 | REQ-12 | Playwright en Chromium de escritorio y móvil, con un segundo motor para el recorrido crítico. Teclado, foco, contraste, axe, 375–390 px y escritorio, movimiento reducido, cámara y red. Revisar consola, solicitudes fallidas y accesos de red inesperados. |
| T11 | REQ-13 | Arranque en entorno limpio, reconstrucción de la base local, semillas, health checks y suite completa. Ensayar migración sobre el esquema anterior y revisar ausencia de deriva. Build de producción local con credenciales locales de prueba. |

Medir latencia de admisión y compra con un volumen acordado, registrar picos de CPU y ancho de banda con fixtures y comprobar la disponibilidad con concurrencia realista. Playwright usa cuentas y adjuntos sintéticos. La configuración de CI se prepara localmente y se activa cuando haya repositorio aprobado. Comandos objetivo definidos por la implementación: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:integration`, `npm run test:db`, `npm run test:e2e` y `npm run build`. RLS se comprueba con pgTAP y servidor real local. Las pruebas de carreras requieren conexiones independientes.

Skills por tarea: **frontend-test** para Playwright, **frontend-debug** cuando exista una falla reproducible, **supabase** y **supabase-postgres-best-practices** para Auth, RLS, Storage, SQL y base. Seguir las guías de seguridad de la skill Supabase y OWASP para cargas. Revisar dependencias y resultados de Supabase Security Advisors. [Supabase Database Testing](https://supabase.com/docs/guides/local-development/testing/overview) · [Playwright Projects](https://playwright.dev/docs/test-projects) · [OWASP File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)

## Controles de seguridad

- RLS más permisos explícitos en todas las superficies expuestas. Roles y asignaciones controlados en servidor. Restringir funciones privilegiadas, fijar su ruta de búsqueda e incluir autoría y evento en los controles de acceso. MFA para administración de producción. Revisar caducidad de sesiones y revocación del staff.
- Bucket privado para comprobantes, validación de firma real del tipo de archivo y tamaño, nombres generados y URLs firmadas de vigencia corta emitidas tras autorizar. Evitar renombrados como mecanismo de validación. Servir adjuntos de revisión de forma segura y definir cómo retirar archivos rechazados o abandonados.
- Aplicar límites de frecuencia a registro, recuperación, compras, carga, solicitudes públicas y escaneo. Mantener cookies y redirecciones seguras, cabeceras adecuadas y protección de orígenes en mutaciones con sesión.
- Credenciales de servicio y Mercado Pago solo en servidor, por ambiente y fuera de versionado. Excluir QR, comprobantes, datos bancarios, tokens y correos sin redactar de logs. Auditar aprobaciones, anulaciones y escaneos con actor, referencia y fecha. Restringir acceso operativo al mínimo y confirmar plazo de retención y eliminación.
- Revisar consultas y datos accesibles como anónimo, comprador, producción y puerta. No publicar hasta corregir hallazgos bloqueantes de acceso, integridad y privacidad.

## Arquitectura local con Docker

1. Inventariar Docker Desktop o motor compatible con contenedores Linux, disponibilidad de Docker Compose y puertos. Detectar versiones instaladas y fijar las elegidas en el proyecto, sin adivinar APIs. Versionar lockfile cuando el propietario autorice Git.
2. Supabase CLI crea y levanta su propio conjunto de contenedores con Postgres, Auth, Storage, Studio y correo local. Next.js corre en un contenedor administrado por Compose. Un script con soporte para Windows coordina inicio, salud, salida ordenada y estado. Versionar `supabase/config.toml`, Dockerfile, Compose y ejemplos de variables.
3. Resolver explícitamente la URL pública de Supabase para navegador y la ruta alcanzable desde el contenedor con una red Docker o pasarela del host comprobada. Verificar cookies, Auth, redirecciones de correo y URLs firmadas en ambos contextos. Documentar los puertos efectivos y el acceso HTTPS para cámara en celular.
4. Sembrar datos ficticios y simular Mercado Pago y avisos externos mediante adaptadores. Dejar un recorrido reproducible desde registro hasta escaneo. Ejecutar resets solo sobre la instancia local de prueba descartable y documentar su efecto.

Referencia: [Supabase local con CLI](https://supabase.com/docs/guides/local-development).

## Migraciones, MCP y configuración remota

**Fuente de verdad:** `supabase/migrations/<timestamp>_<descripcion>.sql`. Diseñar cambios pequeños y ordenados. La primera secuencia cubre perfiles y políticas, catálogo, inventario y pedidos, Storage y conciliación, tickets y puerta, solicitudes y correo. Auditar cambios de tipos, índices, constraints, permisos, funciones y Storage. Mantener fixtures sintéticos fuera de cualquier promoción.

**Flujo local:** escribir migraciones y pruebas → levantar stack aislado → reproducir desde cero → comprobar actualización desde el esquema anterior → generar tipos → revisar el SQL y ejecutar la matriz. Mantener migraciones ya aplicadas inmutables y corregir con otra migración. Separar cambios destructivos y respaldar con una recuperación ensayada.

**Flujo remoto, sujeto a solicitud expresa:** crear o identificar el proyecto de Cachorros, verificar identificador y organización, iniciar MCP en modo de solo lectura y con alcance al proyecto. Comparar historial, esquema, RLS y advisors. Preparar una única ruta de aplicación. Si el cliente y la política habilitan escrituras en el entorno objetivo, una instancia autorizada y acotada puede aplicar el SQL exacto de los archivos mediante la herramienta de migración. Verificar enseguida historial, orden y correspondencia con los archivos. Si MCP no permite conservar la trazabilidad de las migraciones locales, usar la CLI enlazada como única vía de aplicación y MCP para verificación. La guía de Supabase desaconseja conectar MCP a datos de producción: por defecto aplicar desde una terminal con control humano y verificar con acceso de solo lectura a metadatos, sin exponer registros de clientes. [Supabase MCP y seguridad](https://supabase.com/docs/guides/ai-tools/mcp)

**Configuración:** distinguir URL y clave publicable de Supabase, y secretos de servidor para tareas privilegiadas, SMTP, correo transaccional y conciliación. Documentar nombres y propósito en `.env.example` sin valores reales. Configurar variables en Netlify con alcance de entorno y Auth/SMTP/redirecciones en Supabase mediante el panel o interfaz oficial disponible. Mantener autenticación local con correo capturado. El SMTP predeterminado de Supabase está limitado para pruebas y requiere un SMTP propio para altas públicas. [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp)

## Criterios de lanzamiento

1. Matriz local aprobada, incluyendo compra, conciliación manual, QR, un solo ingreso y recuperación de errores. Documentar limitaciones del modo de pago evaluado.
2. Dueño de las cuentas, primer evento y contenidos reales confirmados. Enlaces de contacto, políticas, devoluciones, identidad del vendedor, correo y reglas de compra aprobados. Verificar HTTPS, orígenes de Auth y correo en el dominio elegido.
3. Medir si el uso estimado cabe en Netlify Free y Supabase Free. Netlify documenta 300 créditos mensuales para Free. Revisar el consumo de despliegues, tráfico y cómputo. Comprimir imágenes, priorizar posters sobre video pesado y medir el tamaño de comprobantes y el volumen de correos. Acordar contingencia si el cupo gratuito compromete una fecha. [Planes y créditos de Netlify](https://www.netlify.com/pricing/) · [Planes de Supabase](https://supabase.com/pricing)
4. Desplegar únicamente tras autorización. Respaldar lo necesario, verificar migraciones, variables y un recorrido mínimo en producción con datos y transacciones autorizados. Si falla, revertir el despliegue cuando corresponda, pausar ventas y conservar pedidos y auditoría. Corregir el esquema hacia adelante con una migración revisada.
5. Conservar guía de operación, responsables, ruta para recuperar una fecha y registro final de la conciliación, las pruebas y los límites medidos.
