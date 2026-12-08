# Cachorros Producciones

Sitio y sistema de venta de entradas de **Cachorros Producciones** (noches y encuentros de salsa y bachata, Córdoba): landing, agenda y galería, compra por transferencia con comprobante, conciliación manual en un panel, entradas con QR de ingreso único y control de puerta.

**Estado (2026-12-06):** funcionalidad completa y verificada **en local**. **Producción no existe todavía**: no hay proyecto de Supabase remoto, ni dominio, ni hosting definido. Lo que falta para publicar está en [`docs/PASE-A-PRODUCCION.md`](docs/PASE-A-PRODUCCION.md).

> ## ▶ Para retomar el proyecto (otro chat, otra IA u otra persona)
> **Leé primero [`ESTADO-ACTUAL.md`](ESTADO-ACTUAL.md).** Tiene la foto de hoy, cómo arrancar, el mapa de la arquitectura, los pendientes y las reglas de trabajo.
>
> ## ⚠ La documentación es VIVA
> Estos archivos **se actualizan a medida que el proyecto cambia**, en el mismo trabajo en que cambia. La tabla «qué actualizar y cuándo» está al principio de [`ESTADO-ACTUAL.md`](ESTADO-ACTUAL.md). Si una afirmación de un documento ya no es cierta, se corrige o se borra.

## Índice

| Archivo | Uso |
|---|---|
| **[ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)** | **Punto de entrada.** Foto actual, arranque, arquitectura, pendientes, reglas y mantenimiento de la documentación. |
| [ENTREGA-Y-CONTINUIDAD.md](ENTREGA-Y-CONTINUIDAD.md) | **Historial**: un registro por avance (cambios, decisiones, comandos, resultados) y formato de traspaso entre agentes. |
| [docs/PASE-A-PRODUCCION.md](docs/PASE-A-PRODUCCION.md) | **Runbook de migraciones y salida a producción**: orden de las migraciones, qué `db push` no lleva, variables, procedimiento y bloqueos. |
| [supabase/prod/](supabase/prod/README.md) | Scripts SQL **manuales** de producción: datos de referencia, primer administrador y verificación. |
| [PRODUCT.md](PRODUCT.md) | Identidad, alcance, público y supuestos operativos. |
| [SDD.md](SDD.md) | Requisitos numerados, arquitectura, datos y criterios de aceptación. |
| [DESIGN.md](DESIGN.md) | Sistema visual **implementado** (si difiere del código, manda el código). |
| [CALIDAD-Y-DESPLIEGUE.md](CALIDAD-Y-DESPLIEGUE.md) | Matriz de pruebas, controles de seguridad, Docker y criterios de lanzamiento. |
| [README-LOCAL.md](README-LOCAL.md) | Cómo levantar, verificar y detener el entorno local. |
| [.env.example](.env.example) | Variables de entorno (sin secretos), con cuáles son obligatorias en producción. |
| [docs/SEGURIDAD-CHECKLIST.md](docs/SEGURIDAD-CHECKLIST.md) | Controles de seguridad: estado y pendientes (MFA, sesiones). |
| [docs/DECISION-REQ10.md](docs/DECISION-REQ10.md) | Histórico: por qué la conciliación con Mercado Pago no se automatizó (la herramienta de reportes se retiró del panel el 2026-12-06). |
| [docs/PRESUPUESTO-Y-LIMITES.md](docs/PRESUPUESTO-Y-LIMITES.md) | Peso medido, consumo estimado y qué confirmar con los proveedores. |
| [docs/ANALISIS-LANDING.md](docs/ANALISIS-LANDING.md) | Qué se tomó de la referencia para la portada y qué no. |
| [design/DISENO.md](design/DISENO.md) | Propuesta de diseño F01 (prototipo, capturas, decisiones, licencias). |
| [PROMPT-CLAUDE-CODE.md](PROMPT-CLAUDE-CODE.md) | Prompt inicial histórico para arrancar el diseño con Claude Code. |
| `AGENTS.md` · `CLAUDE.md` | Instrucciones para agentes de IA; apuntan a `ESTADO-ACTUAL.md`. |

## Reglas que valen siempre

- **No se toca producción ni ningún servicio remoto** (cuentas, Supabase remoto, hosting, correo, dominio) **sin autorización expresa del propietario**, operación por operación.
- **No se inicializa Git, no se hacen commits ni subidas** sin que el propietario lo pida. (Hoy el proyecto **no está bajo Git**: estos documentos son el único registro. Pedir que se cree el repositorio es muy recomendable.)
- Las **migraciones** (`supabase/migrations/`) son la fuente de verdad del esquema; una vez aplicada en un ambiente compartido, **no se edita**: se agrega otra.
- Los botones, nombres de estados y decisiones funcionales se rigen por el SDD.
