-- La lista de eventos del panel se pagina (15 por página): el cupo y las retenidas se calculan solo para los eventos de la página.
-- Sin argumento sigue devolviendo todos (las pruebas y otros usos no cambian). Se reemplaza la función porque cambia su firma.
drop function public.admin_event_capacity();

create function public.admin_event_capacity(p_events uuid[] default null)
returns table (event_id uuid, quota bigint, held bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
  select tt.event_id,
         coalesce(sum(tb.quota), 0)::bigint,
         coalesce(sum(least(private.batch_held(tb.id), tb.quota)), 0)::bigint
  from public.ticket_types tt
  join public.ticket_batches tb on tb.ticket_type_id = tt.id
  where tb.quota < 1000000
    and (p_events is null or tt.event_id = any (p_events))
  group by tt.event_id;
end;
$$;
revoke execute on function public.admin_event_capacity(uuid[]) from public, anon;
grant execute on function public.admin_event_capacity(uuid[]) to authenticated;
