-- Tandas sin límite de cupo (solo con fecha de cierre). Se guardan con quota = 1.000.000 (ver src/lib/batches.ts): la reserva y la
-- protección de cupo no cambian. Lo único que debe ignorarlas es el total por evento del panel: no tiene sentido sumar «un millón».
create or replace function public.admin_event_capacity()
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
  group by tt.event_id;
end;
$$;
