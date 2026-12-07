# Prompt de arranque para Claude Code

Copiar desde «Actuá como responsable» hasta el final y abrir Claude Code con la carpeta del SDD como directorio de trabajo.

---

Actuá como responsable de diseño y configuración local inicial de Cachorros Producciones. Tu alcance es **F01 y la base local de F02** de `ENTREGA-Y-CONTINUIDAD.md`. Leé `README.md`, `PRODUCT.md`, `SDD.md` y `CALIDAD-Y-DESPLIEGUE.md`. El dueño del proyecto revisa el diseño y puede continuar con cualquier agente.

## Diseño con Claude Design e Impeccable

1. Encontrá y leé la skill **Impeccable** instalada en el equipo. En el entorno original está en `C:/Users/Gaston/.agents/skills/impeccable/SKILL.md`. Usá su contexto de proyecto y sus guías de nuevo trabajo y diseño. Tratá el logo, el monocromo y el alcance funcional como compromisos de marca. Antes de editar UI, aplicá la guía de implementación que indique la skill.
2. Abrí **Claude Design** con `/design` si la versión instalada lo ofrece. Si el cliente local no dispone del comando, usá Claude Design en la web con el flujo oficial de handoff y, si hace falta, el paquete exportado. Conservá referencia, capturas y un resumen de decisiones dentro del proyecto. El flujo está documentado por Anthropic. [Claude Design](https://support.claude.com/en/articles/14604416-get-started-with-claude-design)
3. Prepará una propuesta inicial en grises, blanco y negro. Usá `E:/Trabajo/Freelance/Clientes/Cachorros/Assets/logo.jpeg` como referencia real. La huella y el lettering son activos de marca. Probá una tipografía de titulares de construcción geométrica y una tipografía legible para formularios. Cubrí la portada y agenda, ficha, registro y consentimiento, checkout, carga de comprobante, estado del pedido, Mis entradas, conciliación y acceso en puerta. Representá estados vacíos, cargando, sin red, error, confirmado, agotado y QR ya usado donde correspondan.
4. Usá fotos o videos ilustrativos de pista y baile con licencia verificada y atribución registrada. Cualquier artista, sala, fecha o precio ficticio debe estar identificado como material de demostración. Proponé copy argentino apoyado en `PRODUCT.md`.
5. Mostrá el recorrido móvil y de escritorio y un cuadro de movimiento por interacción. Usá CSS para foco, estados y controles, y **Motion para React** para las transiciones que mejoren orientación. Mostrá la variante de movimiento reducido. Reservá el movimiento expresivo para la portada y el archivo. Podés preparar infraestructura mientras la propuesta se revisa. El diseño aprobado fija la referencia antes de implementar la interfaz visual.

## Configuración local inicial

6. Verificá las versiones disponibles de Node, Docker, Compose y Supabase CLI. Elegí versiones estables compatibles de Next.js, TypeScript y dependencias, consultando documentación oficial y Context7 cuando esté disponible. Prepará los manifiestos, lockfile, Dockerfile, Compose, `supabase/config.toml`, `.env.example` sin secretos y comandos documentados. Conservá el contenido SDD en la raíz.
7. Prepará arranque y verificación de Next.js y de los servicios Supabase en Docker. Revisá navegador y contenedor contra la URL local de Supabase. Documentá arranque, puertos efectivos, comprobación de salud, parada y datos de prueba. Aplicá las skills **supabase** y **supabase-postgres-best-practices** antes de tocar datos, migraciones o políticas. En esta fase, dejá las migraciones funcionales y de negocio para F03–F05.
8. Prepará scripts de lint, tipos, unitarias, integración, DB y Playwright según lo que ya exista en esta fase. Usá la skill **frontend-test** para ejercer el arranque real en desktop y móvil y revisar consola y red. Diferenciá pruebas ejecutadas de pruebas futuras de la matriz. Si Docker o una herramienta falla, registrá evidencia y procurá una alternativa local dentro del alcance.

## Entrega de la fase

Actualizá `ENTREGA-Y-CONTINUIDAD.md` con decisiones, archivos y rutas relativas, versiones, comandos, pruebas reales, bloqueos y próxima fase. Entregá un paquete de diseño que el próximo agente pueda leer fuera de Claude, con enlaces a la propuesta y capturas exportadas cuando estén disponibles. Presentá el diseño al propietario para aprobación. La inicialización de Git, commits, subidas, aprovisionamiento de cuentas, aplicación de migraciones remotas y publicación requieren una solicitud explícita del propietario. Usá exclusivamente servicios y datos locales durante este arranque. Conservá las futuras credenciales fuera de la conversación y del proyecto.
