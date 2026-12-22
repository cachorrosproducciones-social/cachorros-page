-- Lista de entradas para la puerta (pedido del propietario, 2026-12-19).
-- La persona de la puerta ve, por evento, quién compró cada entrada y si ya ingresó. Se agrega UNA función de lectura; el
-- escaneo y el ingreso único no cambian (public.validate_ticket / private.scan_ticket).
--
-- Qué se muestra: nombre de quien compró, «entrada N de M» de su pedido, tipo, código del pedido (para encontrarlo cuando
-- alguien lo dicta) y si ingresó (con la hora). NUNCA correo ni celular. El QR (el código opaco del ticket) tampoco sale de la
-- base: la lista no sirve para entrar.
-- Alcance: el mismo que door_stats y validate_ticket (rol puerta del evento o global, o administración).

create or replace function public.door_attendees(p_event_id uuid, p_search text default null, p_state text default null, p_limit integer default 50, p_offset integer default 0)
returns table (seq integer, total integer, holder_name text, order_code text, type_name text, ticket_status text, entered_at timestamptz, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('door', 'admin') and (s.event_id is null or s.event_id = p_event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if p_state is not null and p_state not in ('faltan', 'ingresaron') then raise exception 'datos_invalidos' using errcode = '22023'; end if;
  if v_q is not null then v_q := replace(replace(replace(left(v_q, 80), '\', '\\'), '%', '\%'), '_', '\_'); end if;

  return query
  select x.seq, x.total, x.holder_name, x.order_code, x.type_name, x.ticket_status, x.entered_at, count(*) over ()
  from (
    select t.seq,
           (select count(*)::integer from public.tickets o2 where o2.order_id = t.order_id) as total,
           p.full_name as holder_name,
           o.code as order_code,
           tt.name as type_name,
           t.status::text as ticket_status,
           (select min(sc.scanned_at) from public.scans sc where sc.ticket_id = t.id and sc.result = 'aceptado') as entered_at
    from public.tickets t
    join public.orders o on o.id = t.order_id
    join public.profiles p on p.id = t.holder_id
    join public.ticket_batches b on b.id = t.batch_id
    join public.ticket_types tt on tt.id = b.ticket_type_id
    where t.event_id = p_event_id
      and (v_q is null or p.full_name ilike '%' || v_q || '%' or o.code ilike v_q || '%')
  ) x
  where p_state is null
     or (p_state = 'ingresaron' and x.entered_at is not null)
     or (p_state = 'faltan' and x.entered_at is null and x.ticket_status = 'activo')
  order by lower(x.holder_name), x.order_code, x.seq
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
revoke execute on function public.door_attendees(uuid, text, text, integer, integer) from public, anon;
grant execute on function public.door_attendees(uuid, text, text, integer, integer) to authenticated;
