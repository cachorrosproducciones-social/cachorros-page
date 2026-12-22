# supabase/prod · scripts MANUALES de producción

> **Última actualización:** 2026-12-06 · **Se actualiza cuando:** cambia lo que una base de producción necesita sin ser esquema (datos de referencia, arranque, verificaciones). Si agregás una migración que exige datos de referencia nuevos, sumá aquí el paso y anotalo en [`docs/PASE-A-PRODUCCION.md`](../../docs/PASE-A-PRODUCCION.md).

## Por qué existe esta carpeta

`supabase/migrations/` lleva **el esquema** (tablas, funciones, políticas, buckets). `supabase db push` lo aplica en orden y registra el historial. Pero una base de producción recién creada **no queda lista para operar** solo con eso, porque hay datos que hoy viven únicamente en `supabase/seed.sql`, y el seed **nunca debe correr en producción** (sus fechas, salones y textos son ficticios).

Lo que falta tras aplicar las migraciones:

| Qué falta | Consecuencia si no se carga | Script |
|---|---|---|
| Versiones legales vigentes (`legal_documents`) | El registro de compradores **falla** (`currentLegalVersions()` lanza «No hay versiones legales vigentes publicadas») | `01-referencia.sql` |
| Al menos un salón (`venues`) | Ya no impide crear eventos (el salón se crea desde la dirección del evento), pero `99-verificar.sql` lo sigue pidiendo | `01-referencia.sql` |
| La primera cuenta administradora | Nadie puede entrar al panel. `admin_set_staff_role` exige un admin existente: hay que arrancar «desde afuera» | `02-primer-admin.sql` |

## Cómo se usan

1. Se corren **a mano**, una sola vez por ambiente, contra la base de producción, **con autorización expresa del propietario** (ver el runbook).
2. Cada script tiene al principio variables marcadas `EDITAR`. **Si quedó alguna sin cambiar, el script aborta**: no hay forma de cargar valores de ejemplo por descuido.
3. **Dos pasadas.** Tal como están, terminan en `rollback` (ensayo: imprimen lo que cargarían y no guardan nada). Si el resultado es correcto, se cambia la **última línea** por `commit;` y se corre de nuevo. Todos son idempotentes: repetirlos no duplica nada.
4. `99-verificar.sql` es solo lectura: se corre después de aplicar las migraciones y de estos scripts, y también sirve como control periódico.

Se pueden pegar en el editor SQL de Supabase o correr con `psql`. No dependen de variables de `psql`.

## Contenido

- `00-aplicar-migraciones-06-a-21.sql` conserva el lote preparado originalmente. **Producción ya tiene las 21 migraciones desde el 2026-12-08.** Para esa aplicación se usó el mismo cuerpo de migraciones con una revisión que alineó las cinco versiones existentes y preservó su SQL. El lote de arranque queda como referencia histórica.
- `01-referencia.sql`: versiones legales + salón(es). **Los textos legales reales los define Cachorros**; este script solo registra *qué versión rige y desde cuándo* (el texto está en `src/app/(site)/privacidad` y `condiciones`).
- `02-primer-admin.sql`: da el rol `admin` a una cuenta **ya creada y con correo confirmado** (registrarse primero desde el sitio o crearla en Auth).
- `03-usuario-puerta.sql`: da el rol `door` global a la cuenta de puerta (creada antes en Supabase → Authentication → Add user, con *Auto Confirm User*, correo ficticio). Rechaza cuentas con pedidos o con otros roles. Requiere la migración 34.
- `04-version-legal.sql`: registra la versión legal `2026-12-16` (privacy y terms) desde el momento de ejecutarlo. Dos pasadas (ensayo → `commit`); correrlo el día en que sale el código con el texto nuevo.
- `99-verificar.sql`: controles de solo lectura. Cada fila dice `OK`, `FALLA` o `INFO`.

## Cómo se probaron (y qué NO se probó)

El 2026-12-06 se ejecutaron contra la **base local** con `psql` (contenedor de Postgres de Supabase local): las protecciones abortan si queda `EDITAR` o si la versión legal se llama «borrador»; el ensayo imprime lo que cargaría y termina en `rollback` sin dejar cambios; correr cada script dos veces no duplica filas; `99-verificar.sql` devuelve 14 filas y detecta lo que debe (en local marca `FALLA` los controles 07 y 12 porque el seed trae una versión «borrador» y «Salón de ejemplo»).

**No se probaron** pegados en el editor SQL de Supabase (la web): ese editor puede tratar distinto un `begin`/`rollback` explícito y mostrar solo el último resultado de varios `select`. **La primera vez, ensayá en un proyecto de prueba** y, si el editor no muestra todos los resultados, corré los `select` finales de a uno o usá `psql`.

## Alcance de los scripts de referencia 01, 02 y 99

- No toca el esquema ni el historial de migraciones.
- No crea usuarios, no define contraseñas, no guarda secretos.
- No carga eventos ni precios: eso lo hace el equipo desde el panel (`/admin/eventos`).
