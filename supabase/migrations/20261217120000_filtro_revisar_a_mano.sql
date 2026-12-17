-- Filtro «Revisar a mano» en Pedidos: solo los pendientes que la verificación no pudo decidir sola.

create or replace function public.staff_orders(p_section text, p_search text default null, p_event uuid default null, p_status text default null,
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
     or (p_status is not null and p_status not in ('en_revision', 'observado', 'reservado', 'tardio', 'revisar')) then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  return query
    select b.order_id, b.code, b.buyer_name, b.buyer_email, b.event_id, b.event_title, b.quantity, b.total_cents, b.status, b.late, b.created_at, b.expires_at,
           b.declared_at, b.has_proof, b.last_reason, b.operation_id, b.movement_id, b.confirmed_at, b.tickets, b.entered, count(*) over ()
    from private.staff_orders_base(v_uid, p_search, p_event, p_from, p_to) b
    where b.section = p_section
      and (p_status is null or (p_status = 'tardio' and b.status = 'vencido') or b.status = p_status
           -- «Revisar a mano»: en revisión y la verificación no pudo decidir sola
           or (p_status = 'revisar' and b.status = 'en_revision'
               and exists (select 1 from public.payment_checks c where c.order_id = b.order_id and c.state = 'excepcion')))
    order by case when v_sort = 'importe_desc' then b.total_cents end desc nulls last,
             case when v_sort = 'importe_asc' then b.total_cents end asc nulls last,
             case when v_sort = 'antiguos' then b.section_at end asc nulls last,
             b.section_at desc, b.order_id
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
