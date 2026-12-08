-- La estación de QR no tiene cuenta en Auth ni permisos en el panel.
create table private.door_station (
  username text primary key check (username = 'puerta'),
  event_id uuid references public.events(id) on delete set null,
  password_hash text not null check (password_hash ~ '^[0-9a-f]{32}:[0-9a-f]{64}$')
);
create table private.door_station_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null
);
alter table private.door_station enable row level security;
alter table private.door_station_sessions enable row level security;
revoke all on private.door_station, private.door_station_sessions from public, anon, authenticated, service_role;

alter table public.scans
  alter column operator_id drop not null,
  add column station_username text references private.door_station(username),
  add constraint scans_one_operator check (num_nonnulls(operator_id, station_username) = 1);

create function private.scan_ticket(p_event_id uuid, p_code text, p_user uuid, p_station text)
returns table (outcome public.scan_result, first_scanned_at timestamptz, ticket_seq integer, ticket_total integer, type_name text)
language plpgsql
set search_path = ''
as $$
declare
  t      public.tickets%rowtype;
  v_scan bigint;
  v_res  public.scan_result;
  v_first timestamptz;
begin
  p_code := btrim(coalesce(p_code, ''));
  if p_code = '' or char_length(p_code) > 80 then v_res := 'invalido'; end if;

  if v_res is null then select * into t from public.tickets where code = p_code; end if;
  if v_res is null and t.id is null then v_res := 'invalido'; end if;

  if v_res = 'invalido' then
    insert into public.scans (ticket_id, event_id, operator_id, station_username, result) values (null, p_event_id, p_user, p_station, 'invalido');
    return query select 'invalido'::public.scan_result, null::timestamptz, null::integer, null::integer, null::text;
    return;
  end if;

  if t.event_id <> p_event_id then v_res := 'evento_incorrecto';
  elsif t.status = 'anulado' then v_res := 'anulado';
  end if;

  if v_res is null then
    insert into public.scans (ticket_id, event_id, operator_id, station_username, result) values (t.id, p_event_id, p_user, p_station, 'aceptado')
    on conflict (ticket_id) where result = 'aceptado' do nothing
    returning id into v_scan;
    if v_scan is not null then
      v_res := 'aceptado';
    else
      v_res := 'ya_usado';
      select min(sc.scanned_at) into v_first from public.scans sc where sc.ticket_id = t.id and sc.result = 'aceptado';
      insert into public.scans (ticket_id, event_id, operator_id, station_username, result) values (t.id, p_event_id, p_user, p_station, 'ya_usado');
    end if;
  else
    insert into public.scans (ticket_id, event_id, operator_id, station_username, result) values (t.id, p_event_id, p_user, p_station, v_res);
  end if;

  return query
    select v_res, v_first, t.seq,
           (select count(*)::integer from public.tickets x where x.order_id = t.order_id),
           (select tt.name from public.ticket_batches b join public.ticket_types tt on tt.id = b.ticket_type_id where b.id = t.batch_id);
end;
$$;
revoke all on function private.scan_ticket(uuid, text, uuid, text) from public, anon, authenticated, service_role;
create function private.ticket_scan_counts(p_event_id uuid)
returns table (entered_n integer, total_n integer)
language plpgsql stable
set search_path = ''
as $$
begin
  return query select
    (select count(*)::integer from public.scans sc where sc.event_id = p_event_id and sc.result = 'aceptado'),
    (select count(*)::integer from public.tickets t where t.event_id = p_event_id and t.status = 'activo');
end;
$$;
revoke all on function private.ticket_scan_counts(uuid) from public, anon, authenticated, service_role;

create or replace function public.validate_ticket(p_event_id uuid, p_code text)
returns table (outcome public.scan_result, first_scanned_at timestamptz, ticket_seq integer, ticket_total integer, type_name text)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('door', 'admin') and (s.event_id is null or s.event_id = p_event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query select * from private.scan_ticket(p_event_id, p_code, v_uid, null);
end;
$$;

create or replace function public.door_stats(p_event_id uuid)
returns table (entered_n integer, total_n integer)
language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('door', 'admin') and (s.event_id is null or s.event_id = p_event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query select * from private.ticket_scan_counts(p_event_id);
end;
$$;

create function public.configure_door_station(p_event_id uuid default null, p_password_hash text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_admin uuid := private.require_admin();
begin
  if p_event_id is null then
    update private.door_station set event_id = null where username = 'puerta';
  else
    if p_password_hash is null or p_password_hash !~ '^[0-9a-f]{32}:[0-9a-f]{64}$'
       or not exists (select 1 from public.events e where e.id = p_event_id and e.status = 'published'
                      and e.starts_at >= now() - interval '12 hours')
    then
      raise exception 'datos_invalidos' using errcode = 'P0001';
    end if;
    insert into private.door_station (username, event_id, password_hash)
    values ('puerta', p_event_id, p_password_hash)
    on conflict (username) do update set event_id = excluded.event_id, password_hash = excluded.password_hash;
  end if;

  delete from private.door_station_sessions where expires_at > now();
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_admin, case when p_event_id is null then 'puerta_desactivada' else 'puerta_configurada' end,
          'door_station', p_event_id, jsonb_build_object('username', 'puerta'));
end;
$$;
revoke all on function public.configure_door_station(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.configure_door_station(uuid, text) to authenticated;

create function public.door_station_assignment()
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  return (select event_id from private.door_station where username = 'puerta');
end;
$$;
revoke all on function public.door_station_assignment() from public, anon, authenticated, service_role;
grant execute on function public.door_station_assignment() to authenticated;

create function public.door_station_password()
returns text
language sql stable security definer set search_path = ''
as $$
  select password_hash from private.door_station where username = 'puerta' and event_id is not null;
$$;

create function public.open_door_station(p_password_hash text, p_token_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- Serializa el alta de sesiones con cambios de destino o de clave.
  perform 1 from private.door_station s join public.events e on e.id = s.event_id
  where s.username = 'puerta' and s.password_hash = p_password_hash and e.status = 'published'
    and e.starts_at >= now() - interval '12 hours'
  for update of s;
  if not found then return false; end if;
  delete from private.door_station_sessions where expires_at <= now();
  insert into private.door_station_sessions (token_hash, expires_at) values (p_token_hash, now() + interval '12 hours');
  return true;
end;
$$;

create function public.close_door_station(p_token_hash text)
returns void
language sql security definer set search_path = ''
as $$
  delete from private.door_station_sessions where token_hash = p_token_hash;
$$;

create function public.read_door_station(p_token_hash text)
returns table (id uuid, code text, title text, starts_at timestamptz, entered_n integer, total_n integer)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.code, e.title, e.starts_at, totals.entered_n, totals.total_n
  from private.door_station s
  join public.events e on e.id = s.event_id
  cross join lateral private.ticket_scan_counts(e.id) totals
  where s.username = 'puerta' and e.status = 'published' and e.starts_at >= now() - interval '12 hours'
    and exists (select 1 from private.door_station_sessions ds where ds.token_hash = p_token_hash and ds.expires_at > now());
$$;

create function public.scan_door_station(p_token_hash text, p_event_id uuid, p_code text)
returns table (outcome public.scan_result, first_scanned_at timestamptz, ticket_seq integer, ticket_total integer, type_name text, entered_n integer, total_n integer)
language plpgsql security definer set search_path = ''
as $$
declare scanned record;
begin
  perform 1 from private.door_station s join public.events e on e.id = s.event_id
  where s.username = 'puerta' and e.id = p_event_id and e.status = 'published'
    and e.starts_at >= now() - interval '12 hours'
  for share of s, e;
  if not found then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform 1 from private.door_station_sessions ds where ds.token_hash = p_token_hash and ds.expires_at > now() for share;
  if not found then raise exception 'sin_permiso' using errcode = '42501'; end if;

  select * into strict scanned from private.scan_ticket(p_event_id, p_code, null, 'puerta');
  return query select scanned.outcome, scanned.first_scanned_at,
    case when scanned.outcome <> 'evento_incorrecto' then scanned.ticket_seq end,
    case when scanned.outcome <> 'evento_incorrecto' then scanned.ticket_total end,
    case when scanned.outcome <> 'evento_incorrecto' then scanned.type_name end,
    totals.entered_n, totals.total_n
  from private.ticket_scan_counts(p_event_id) totals;
end;
$$;

revoke all on function public.door_station_password(), public.open_door_station(text, text),
  public.close_door_station(text), public.read_door_station(text), public.scan_door_station(text, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.door_station_password(), public.open_door_station(text, text),
  public.close_door_station(text), public.read_door_station(text), public.scan_door_station(text, uuid, text)
  to service_role;
