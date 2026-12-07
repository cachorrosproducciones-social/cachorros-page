-- F08d · «Pedidos» unificado (antes Conciliación + Pedidos): dos secciones, Pendientes y Confirmados, con búsqueda y filtros.
-- Solo lectura, para pagos y administración (con el mismo alcance por evento que la cola de conciliación). Las decisiones siguen
-- haciéndose con public.reconcile_order. El filtrado vive en la base (un solo lugar) y se pagina ahí.

-- Filas de pedidos con todo lo que la pantalla necesita, ya filtradas por rol/alcance, búsqueda, evento y fechas.
-- «Pendientes» = reservado, en revisión, observado o vencido con comprobante tardío; «Confirmados» = confirmado.
-- La fecha de un pendiente es la de creación; la de un confirmado, la de su confirmación (hora de Córdoba).
create function private.staff_orders_base(p_uid uuid, p_search text, p_event uuid, p_from date, p_to date)
returns table (order_id uuid, code text, buyer_name text, buyer_email text, event_id uuid, event_title text, quantity integer, total_cents integer,
               status text, late boolean, created_at timestamptz, expires_at timestamptz, declared_at timestamptz, has_proof boolean, last_reason text,
               operation_id text, movement_id text, confirmed_at timestamptz, tickets integer, entered integer, section text, section_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select x.order_id, x.code, x.buyer_name, x.buyer_email, x.event_id, x.event_title, x.quantity, x.total_cents, x.status, x.late, x.created_at, x.expires_at,
         x.declared_at, x.has_proof, x.last_reason, x.operation_id, x.movement_id, x.confirmed_at, x.tickets, x.entered, x.section, x.section_at
  from (
    select b.*,
           case when b.status in ('reservado', 'en_revision', 'observado') or (b.status = 'vencido' and b.late) then 'pendientes'
                when b.status = 'confirmado' then 'confirmados' end as section,
           case when b.status = 'confirmado' then coalesce(b.confirmed_at, b.created_at) else b.created_at end as section_at
    from (
      select o.id as order_id, o.code, p.full_name as buyer_name, u.email::text as buyer_email, o.event_id, e.title as event_title,
             (select coalesce(sum(oi.quantity), 0)::integer from public.order_items oi where oi.order_id = o.id) as quantity,
             o.total_cents, o.status::text as status, o.late, o.created_at, o.expires_at,
             (select max(pp.declared_at) from public.payment_proofs pp where pp.order_id = o.id) as declared_at,
             exists (select 1 from public.payment_proofs pp where pp.order_id = o.id) as has_proof,
             (select rc.reason from public.reconciliations rc where rc.order_id = o.id order by rc.decided_at desc limit 1) as last_reason,
             (select pp.operation_id from public.payment_proofs pp where pp.order_id = o.id order by pp.created_at desc limit 1) as operation_id,
             (select pm.external_id from public.payment_movements pm where pm.order_id = o.id) as movement_id,
             (select rc.decided_at from public.reconciliations rc where rc.order_id = o.id and rc.decision = 'confirmar' order by rc.decided_at desc limit 1) as confirmed_at,
             (select count(*)::integer from public.tickets t where t.order_id = o.id and t.status = 'activo') as tickets,
             (select count(distinct sc.ticket_id)::integer from public.scans sc join public.tickets t on t.id = sc.ticket_id where t.order_id = o.id and sc.result = 'aceptado') as entered
      from public.orders o
      join public.events e on e.id = o.event_id
      left join public.profiles p on p.id = o.user_id
      left join auth.users u on u.id = o.user_id
      where exists (select 1 from public.staff_roles s where s.user_id = p_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id))
        and (p_event is null or o.event_id = p_event)
    ) b
  ) x
  where x.section is not null
    and (p_from is null or (x.section_at at time zone 'America/Argentina/Cordoba')::date >= p_from)
    and (p_to is null or (x.section_at at time zone 'America/Argentina/Cordoba')::date <= p_to)
    and (btrim(coalesce(p_search, '')) = ''
         or position(lower(btrim(p_search)) in lower(x.code)) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.buyer_name, ''))) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.buyer_email, ''))) > 0
         or position(lower(btrim(p_search)) in lower(x.event_title)) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.operation_id, ''))) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.movement_id, ''))) > 0
         -- un importe: «12000», «12.000» o «$ 12.000»
         or (btrim(p_search) ~ '^[$[:space:]0-9.]+$' and length(regexp_replace(p_search, '[^0-9]', '', 'g')) between 1 and 9
             and x.total_cents = regexp_replace(p_search, '[^0-9]', '', 'g')::bigint * 100));
$$;

create function public.staff_orders(p_section text, p_search text default null, p_event uuid default null, p_status text default null,
                                    p_from date default null, p_to date default null, p_sort text default null, p_limit integer default 30, p_offset integer default 0)
returns table (order_id uuid, code text, buyer_name text, buyer_email text, event_id uuid, event_title text, quantity integer, total_cents integer,
               status text, late boolean, created_at timestamptz, expires_at timestamptz, declared_at timestamptz, has_proof boolean, last_reason text,
               operation_id text, movement_id text, confirmed_at timestamptz, tickets integer, entered integer, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_sort text := coalesce(p_sort, case when p_section = 'pendientes' then 'antiguos' else 'recientes' end);
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin')) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_section not in ('pendientes', 'confirmados')
     or v_sort not in ('antiguos', 'recientes', 'importe_desc', 'importe_asc')
     or (p_status is not null and p_status not in ('en_revision', 'observado', 'reservado', 'tardio')) then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  return query
    select b.order_id, b.code, b.buyer_name, b.buyer_email, b.event_id, b.event_title, b.quantity, b.total_cents, b.status, b.late, b.created_at, b.expires_at,
           b.declared_at, b.has_proof, b.last_reason, b.operation_id, b.movement_id, b.confirmed_at, b.tickets, b.entered, count(*) over ()
    from private.staff_orders_base(v_uid, p_search, p_event, p_from, p_to) b
    where b.section = p_section
      and (p_status is null or (p_status = 'tardio' and b.status = 'vencido') or b.status = p_status)
    order by case when v_sort = 'importe_desc' then b.total_cents end desc nulls last,
             case when v_sort = 'importe_asc' then b.total_cents end asc nulls last,
             case when v_sort = 'antiguos' then b.section_at end asc nulls last,
             b.section_at desc, b.order_id
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
revoke execute on function public.staff_orders(text, text, uuid, text, date, date, text, integer, integer) from public, anon;
grant execute on function public.staff_orders(text, text, uuid, text, date, date, text, integer, integer) to authenticated;

-- Cuántos hay en cada sección y estado, con los mismos filtros de búsqueda, evento y fechas (el estado no filtra los contadores).
create function public.staff_orders_counts(p_search text default null, p_event uuid default null, p_from date default null, p_to date default null)
returns table (pendientes bigint, para_revisar bigint, observados bigint, reservados bigint, tardios bigint, confirmados bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin')) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
    select count(*) filter (where b.section = 'pendientes'),
           count(*) filter (where b.status = 'en_revision'),
           count(*) filter (where b.status = 'observado'),
           count(*) filter (where b.status = 'reservado'),
           count(*) filter (where b.status = 'vencido'),
           count(*) filter (where b.section = 'confirmados')
    from private.staff_orders_base(v_uid, p_search, p_event, p_from, p_to) b;
end;
$$;
revoke execute on function public.staff_orders_counts(text, uuid, date, date) from public, anon;
grant execute on function public.staff_orders_counts(text, uuid, date, date) to authenticated;
