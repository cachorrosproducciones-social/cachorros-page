-- Puerta: un evento sigue disponible para escanear hasta 48 horas después de su hora de inicio (antes 12 horas, y la cuenta
-- con sesión no tenía límite). Las noches arrancan tarde y la gente entra de madrugada o al día siguiente.
-- Pasado ese margen el evento deja de aparecer en el selector y ningún QR se valida (cuenta de puerta, administración o estación).
-- La duración de la sesión de la estación (12 h) NO cambia: solo la ventana del evento.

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
  if not exists (select 1 from public.events e where e.id = p_event_id and e.status = 'published' and e.starts_at >= now() - interval '48 hours') then
    raise exception 'evento_finalizado' using errcode = 'P0001';
  end if;
  return query select * from private.scan_ticket(p_event_id, p_code, v_uid, null);
end;
$$;

create or replace function public.configure_door_station(p_event_id uuid default null, p_password_hash text default null)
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
                      and e.starts_at >= now() - interval '48 hours')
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

create or replace function public.open_door_station(p_password_hash text, p_token_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- Serializa el alta de sesiones con cambios de destino o de clave.
  perform 1 from private.door_station s join public.events e on e.id = s.event_id
  where s.username = 'puerta' and s.password_hash = p_password_hash and e.status = 'published'
    and e.starts_at >= now() - interval '48 hours'
  for update of s;
  if not found then return false; end if;
  delete from private.door_station_sessions where expires_at <= now();
  insert into private.door_station_sessions (token_hash, expires_at) values (p_token_hash, now() + interval '12 hours');
  return true;
end;
$$;

create or replace function public.read_door_station(p_token_hash text)
returns table (id uuid, code text, title text, starts_at timestamptz, entered_n integer, total_n integer)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.code, e.title, e.starts_at, totals.entered_n, totals.total_n
  from private.door_station s
  join public.events e on e.id = s.event_id
  cross join lateral private.ticket_scan_counts(e.id) totals
  where s.username = 'puerta' and e.status = 'published' and e.starts_at >= now() - interval '48 hours'
    and exists (select 1 from private.door_station_sessions ds where ds.token_hash = p_token_hash and ds.expires_at > now());
$$;

create or replace function public.scan_door_station(p_token_hash text, p_event_id uuid, p_code text)
returns table (outcome public.scan_result, first_scanned_at timestamptz, ticket_seq integer, ticket_total integer, type_name text, entered_n integer, total_n integer)
language plpgsql security definer set search_path = ''
as $$
declare scanned record;
begin
  perform 1 from private.door_station s join public.events e on e.id = s.event_id
  where s.username = 'puerta' and e.id = p_event_id and e.status = 'published'
    and e.starts_at >= now() - interval '48 hours'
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
