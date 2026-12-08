-- Código corto e incremental de cada evento para las direcciones del panel: cs0001, cs0002… («cs» = Cachorros Social).
-- El id (uuid) sigue siendo la clave interna y la de todas las relaciones; el código solo sirve para identificarlo a la vista.
-- Se asigna solo al crear (por defecto de la columna) y no cambia nunca.

create sequence public.events_code_seq as integer start 1;

alter table public.events add column code text;

-- Los eventos que ya existen reciben su código en el orden en que se crearon.
with ordered as (
  select id, row_number() over (order by created_at, id) as n from public.events
)
update public.events e set code = 'cs' || lpad(o.n::text, 4, '0') from ordered o where o.id = e.id;

select setval('public.events_code_seq', greatest((select count(*) from public.events), 1), (select count(*) from public.events) > 0);

alter table public.events
  alter column code set default ('cs' || lpad(nextval('public.events_code_seq')::text, 4, '0')),
  alter column code set not null,
  add constraint events_code_key unique (code),
  add constraint events_code_format check (code ~ '^cs[0-9]{4,}$');

alter sequence public.events_code_seq owned by public.events.code;
grant usage on sequence public.events_code_seq to authenticated; -- quien administra inserta eventos con su sesión (RLS)

-- El código no se edita: las direcciones guardadas o compartidas siguen funcionando.
create function private.events_code_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.code is distinct from old.code then raise exception 'codigo_inmutable' using errcode = 'P0001'; end if;
  return new;
end;
$$;

create trigger events_code_immutable before update of code on public.events
  for each row execute function private.events_code_immutable();
