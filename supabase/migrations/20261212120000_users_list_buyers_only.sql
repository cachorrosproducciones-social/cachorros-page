-- La sección «Usuarios» del panel lista solo cuentas compradoras: se excluye a quien tenga cualquier rol del equipo.
-- Misma firma y permisos (solo admin); el filtro va en la consulta para que el total y la paginación sean correctos.
create or replace function public.admin_list_users(p_search text default null, p_limit integer default 100, p_offset integer default 0)
returns table (user_id uuid, email text, full_name text, created_at timestamptz, last_sign_in_at timestamptz, email_confirmed boolean,
               roles jsonb, orders_count bigint, tickets_count bigint, spent_cents bigint, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_q text := lower(btrim(coalesce(p_search, '')));
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
  select u.id, u.email::text, p.full_name, u.created_at, u.last_sign_in_at, (u.email_confirmed_at is not null),
         coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'role', s.role, 'event_id', s.event_id, 'event_title', e.title) order by s.id)
                   from public.staff_roles s left join public.events e on e.id = s.event_id where s.user_id = u.id), '[]'::jsonb),
         (select count(*) from public.orders o where o.user_id = u.id),
         (select count(*) from public.tickets t where t.holder_id = u.id and t.status = 'activo'),
         coalesce((select sum(o.total_cents) from public.orders o where o.user_id = u.id and o.status = 'confirmado'), 0)::bigint,
         count(*) over ()
  from auth.users u
  left join public.profiles p on p.id = u.id
  where not exists (select 1 from public.staff_roles sr where sr.user_id = u.id) -- solo compradores: ninguna cuenta del equipo
    and (v_q = '' or position(v_q in lower(u.email)) > 0 or position(v_q in lower(coalesce(p.full_name, ''))) > 0)
  order by u.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;
