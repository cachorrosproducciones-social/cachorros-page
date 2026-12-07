-- F08 · Panel de administración: ajustes del sitio (contacto, redes, portada, tema), biblioteca de medios,
-- usuarios y roles, y entradas vendidas.
-- Principios (los mismos de las migraciones anteriores): RLS en todo lo expuesto, sin permisos de escritura directos,
-- funciones privilegiadas con search_path fijo, comprobación de rol DENTRO del cuerpo y auditoría de cada cambio.

-- ------------------------------------------------------------------ ajustes del sitio (una sola fila)
create table public.site_settings (
  id boolean primary key default true check (id),   -- siempre true: garantiza una única fila

  -- contacto
  whatsapp_number  text not null default '5493547564055' check (whatsapp_number ~ '^[0-9]{10,15}$'),
  whatsapp_message text not null default 'Hola Cachorros, quería hacerles una consulta.' check (char_length(btrim(whatsapp_message)) between 1 and 200),
  contact_email    text check (contact_email is null or (char_length(contact_email) <= 120 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  contact_phone    text check (contact_phone is null or char_length(contact_phone) between 5 and 40),
  contact_address  text check (contact_address is null or char_length(contact_address) between 3 and 160),

  -- redes sociales: solo https y solo el dominio de cada red (nada de javascript:, data: ni sitios ajenos)
  instagram_url text default 'https://www.instagram.com/cachorros.producciones/' check (instagram_url is null or (char_length(instagram_url) <= 200 and instagram_url ~* '^https://(www\.)?instagram\.com/[A-Za-z0-9._/?=&%-]+$')),
  facebook_url  text check (facebook_url  is null or (char_length(facebook_url)  <= 200 and facebook_url  ~* '^https://(www\.|m\.)?(facebook\.com|fb\.com)/[A-Za-z0-9._/?=&%-]+$')),
  tiktok_url    text check (tiktok_url    is null or (char_length(tiktok_url)    <= 200 and tiktok_url    ~* '^https://(www\.)?tiktok\.com/[A-Za-z0-9@._/?=&%-]+$')),
  youtube_url   text check (youtube_url   is null or (char_length(youtube_url)   <= 200 and youtube_url   ~* '^https://(www\.)?(youtube\.com|youtu\.be)/[A-Za-z0-9@._/?=&%-]+$')),

  -- portada: una imagen incluida en el sitio (/media/…) o un objeto del bucket público «site-media»
  hero_image    text not null default '/media/pista-02.jpg' check (hero_image ~ '^(/media/[A-Za-z0-9._-]+|[A-Za-z0-9][A-Za-z0-9._/-]{0,198})$' and hero_image !~ '\.\.'),
  hero_alt      text not null default 'Pareja bailando en una pista (foto ilustrativa)' check (char_length(btrim(hero_alt)) between 5 and 160),
  hero_title    text not null default 'Salsa y bachata para encontrarnos en la pista' check (char_length(btrim(hero_title)) between 5 and 120),
  hero_subtitle text not null default 'Noches, encuentros y fusiones en el Valle de Paravachasca. Siete años bailando.' check (char_length(hero_subtitle) <= 200),

  -- apariencia: temas predefinidos por temática (cada uno verificado en contraste en la hoja de estilos)
  theme text not null default 'brasa' check (theme in ('brasa', 'bachata', 'fusion', 'dorado', 'clasico')),

  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.site_settings (id) values (true);

alter table public.site_settings enable row level security;
revoke all on table public.site_settings from anon, authenticated;
-- Contenido público, pero SIN la columna updated_by (el id interno de quien editó): privilegio por columna.
grant select (whatsapp_number, whatsapp_message, contact_email, contact_phone, contact_address, instagram_url, facebook_url, tiktok_url, youtube_url, hero_image, hero_alt, hero_title, hero_subtitle, theme, updated_at) on table public.site_settings to anon, authenticated;
create policy site_settings_select_all on public.site_settings for select to anon, authenticated using (true);
-- Sin permisos de escritura: se modifica solo con public.update_site_settings (admin).

create function public.update_site_settings(p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_keys text[] := array['whatsapp_number','whatsapp_message','contact_email','contact_phone','contact_address','instagram_url','facebook_url','tiktok_url','youtube_url','hero_image','hero_alt','hero_title','hero_subtitle','theme'];
  k      text;
  v_changed text[] := '{}';
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (v_keys)) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
    v_changed := v_changed || k;
  end loop;

  -- Cadena vacía = «sin dato» en los campos opcionales; los obligatorios fallan por restricción (23514/23502).
  update public.site_settings set
    whatsapp_number  = case when p_patch ? 'whatsapp_number'  then regexp_replace(coalesce(p_patch->>'whatsapp_number', ''), '[^0-9]', '', 'g') else whatsapp_number end,
    whatsapp_message = case when p_patch ? 'whatsapp_message' then btrim(p_patch->>'whatsapp_message') else whatsapp_message end,
    contact_email    = case when p_patch ? 'contact_email'    then nullif(btrim(coalesce(p_patch->>'contact_email', '')), '') else contact_email end,
    contact_phone    = case when p_patch ? 'contact_phone'    then nullif(btrim(coalesce(p_patch->>'contact_phone', '')), '') else contact_phone end,
    contact_address  = case when p_patch ? 'contact_address'  then nullif(btrim(coalesce(p_patch->>'contact_address', '')), '') else contact_address end,
    instagram_url    = case when p_patch ? 'instagram_url'    then nullif(btrim(coalesce(p_patch->>'instagram_url', '')), '') else instagram_url end,
    facebook_url     = case when p_patch ? 'facebook_url'     then nullif(btrim(coalesce(p_patch->>'facebook_url', '')), '') else facebook_url end,
    tiktok_url       = case when p_patch ? 'tiktok_url'       then nullif(btrim(coalesce(p_patch->>'tiktok_url', '')), '') else tiktok_url end,
    youtube_url      = case when p_patch ? 'youtube_url'      then nullif(btrim(coalesce(p_patch->>'youtube_url', '')), '') else youtube_url end,
    hero_image       = case when p_patch ? 'hero_image'       then btrim(p_patch->>'hero_image') else hero_image end,
    hero_alt         = case when p_patch ? 'hero_alt'         then btrim(p_patch->>'hero_alt') else hero_alt end,
    hero_title       = case when p_patch ? 'hero_title'       then btrim(p_patch->>'hero_title') else hero_title end,
    hero_subtitle    = case when p_patch ? 'hero_subtitle'    then btrim(coalesce(p_patch->>'hero_subtitle', '')) else hero_subtitle end,
    theme            = case when p_patch ? 'theme'            then p_patch->>'theme' else theme end,
    updated_at = now(), updated_by = v_uid
  where id;

  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'ajustes_sitio_actualizados', 'site_settings', null, jsonb_build_object('campos', to_jsonb(v_changed)));
end;
$$;
revoke execute on function public.update_site_settings(jsonb) from public, anon;
grant execute on function public.update_site_settings(jsonb) to authenticated;

-- ------------------------------------------------------------------ biblioteca de medios
-- Bucket PÚBLICO de lectura (son imágenes del sitio, visibles para todos). Sin políticas de escritura:
-- solo el servidor (clave de servicio, tras comprobar rol admin y el contenido real del archivo) sube y borra objetos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

create table public.site_media (
  id          uuid primary key default gen_random_uuid(),
  path        text not null unique check (path ~ '^[a-z0-9][a-z0-9/-]*\.(jpg|png|webp)$' and char_length(path) <= 120),
  alt         text not null check (char_length(btrim(alt)) between 3 and 160),
  mime_type   text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes  integer not null check (size_bytes between 1 and 5242880),
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.site_media enable row level security;
revoke all on table public.site_media from anon, authenticated;
grant select on table public.site_media to authenticated;
create policy site_media_select_admin on public.site_media for select to authenticated using (
  exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
);

-- El servidor sube el objeto y después registra la imagen con la sesión del admin (el rol se comprueba acá, no solo en la aplicación).
create function public.admin_register_media(p_path text, p_alt text, p_mime_type text, p_size_bytes integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  insert into public.site_media (path, alt, mime_type, size_bytes, uploaded_by) values (p_path, btrim(p_alt), p_mime_type, p_size_bytes, v_uid) returning id into v_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'medio_subido', 'site_media', v_id, jsonb_build_object('path', p_path));
  return v_id;
end;
$$;
revoke execute on function public.admin_register_media(text, text, text, integer) from public, anon;
grant execute on function public.admin_register_media(text, text, text, integer) to authenticated;

-- Devuelve la ruta del objeto para que el servidor lo borre del bucket. No deja borrar una imagen en uso (portada o portada de un evento).
create function public.admin_delete_media(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); m public.site_media%rowtype;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into m from public.site_media where id = p_id for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if exists (select 1 from public.site_settings where hero_image = m.path)
     or exists (select 1 from public.events where cover_path = m.path) then
    raise exception 'medio_en_uso' using errcode = 'P0001';
  end if;
  delete from public.site_media where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'medio_eliminado', 'site_media', p_id, jsonb_build_object('path', m.path));
  return m.path;
end;
$$;
revoke execute on function public.admin_delete_media(uuid) from public, anon;
grant execute on function public.admin_delete_media(uuid) to authenticated;

-- ------------------------------------------------------------------ usuarios y roles (solo admin)
create function public.admin_list_users(p_search text default null, p_limit integer default 100, p_offset integer default 0)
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
  where v_q = '' or position(v_q in lower(u.email)) > 0 or position(v_q in lower(coalesce(p.full_name, ''))) > 0
  order by u.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;
revoke execute on function public.admin_list_users(text, integer, integer) from public, anon;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;

-- Dar o quitar un rol de personal. Salvaguardas: no se puede quitar el último admin ni el propio rol de admin;
-- admin y pagos son globales; puerta puede ser de un evento o de todos. Todo queda auditado.
create function public.admin_set_staff_role(p_user uuid, p_role public.staff_role, p_event uuid, p_grant boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null) then raise exception 'usuario_inexistente' using errcode = 'P0001'; end if;
  if p_role in ('admin', 'payments') and p_event is not null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  if p_event is not null and not exists (select 1 from public.events e where e.id = p_event) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;

  if p_grant then
    insert into public.staff_roles (user_id, role, event_id) values (p_user, p_role, p_event) on conflict do nothing;
  else
    if p_role = 'admin' and p_user = v_uid then raise exception 'no_te_quites_admin' using errcode = 'P0001'; end if;
    if p_role = 'admin' and not exists (select 1 from public.staff_roles s where s.role = 'admin' and s.user_id <> p_user) then raise exception 'ultimo_admin' using errcode = 'P0001'; end if;
    delete from public.staff_roles where user_id = p_user and role = p_role and event_id is not distinct from p_event;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, case when p_grant then 'rol_otorgado' else 'rol_quitado' end, 'staff_role', p_user, jsonb_build_object('role', p_role, 'event_id', p_event));
end;
$$;
revoke execute on function public.admin_set_staff_role(uuid, public.staff_role, uuid, boolean) from public, anon;
grant execute on function public.admin_set_staff_role(uuid, public.staff_role, uuid, boolean) to authenticated;

-- ------------------------------------------------------------------ entradas vendidas y resumen (solo admin)
-- El código del QR es una credencial de ingreso: la lista muestra solo sus últimos 6 caracteres (para soporte), nunca completo.
create function public.admin_sold_tickets(p_event uuid default null, p_status text default null, p_search text default null, p_limit integer default 100, p_offset integer default 0)
returns table (ticket_id uuid, code_tail text, seq integer, status text, issued_at timestamptz, voided_at timestamptz, order_id uuid, order_code text,
               event_id uuid, event_title text, type_name text, batch_name text, price_cents integer, holder_id uuid, holder_name text, holder_email text,
               entered_at timestamptz, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_q text := lower(btrim(coalesce(p_search, '')));
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_status is not null and p_status not in ('activo', 'anulado', 'ingreso') then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  return query
  select t.id, right(t.code, 6), t.seq, t.status::text, t.issued_at, t.voided_at, o.id, o.code,
         e.id, e.title, tt.name, tb.name, oi.unit_price_cents, t.holder_id, p.full_name, u.email::text,
         (select min(sc.scanned_at) from public.scans sc where sc.ticket_id = t.id and sc.result = 'aceptado'),
         count(*) over ()
  from public.tickets t
  join public.orders o on o.id = t.order_id
  join public.events e on e.id = t.event_id
  join public.ticket_batches tb on tb.id = t.batch_id
  join public.ticket_types tt on tt.id = tb.ticket_type_id
  left join public.order_items oi on oi.order_id = t.order_id and oi.batch_id = t.batch_id
  left join public.profiles p on p.id = t.holder_id
  left join auth.users u on u.id = t.holder_id
  where (p_event is null or t.event_id = p_event)
    and (p_status is null or (p_status = 'ingreso' and exists (select 1 from public.scans sc where sc.ticket_id = t.id and sc.result = 'aceptado')) or t.status::text = p_status)
    and (v_q = '' or position(v_q in lower(coalesce(p.full_name, ''))) > 0 or position(v_q in lower(coalesce(u.email, ''))) > 0 or position(v_q in lower(o.code)) > 0)
  order by t.issued_at desc, t.seq
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;
revoke execute on function public.admin_sold_tickets(uuid, text, text, integer, integer) from public, anon;
grant execute on function public.admin_sold_tickets(uuid, text, text, integer, integer) to authenticated;

create function public.admin_overview()
returns table (users_count bigint, staff_count bigint, orders_confirmed bigint, orders_in_review bigint, tickets_active bigint, tickets_entered bigint, revenue_cents bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query select
    (select count(*) from auth.users),
    (select count(distinct user_id) from public.staff_roles),
    (select count(*) from public.orders where status = 'confirmado'),
    (select count(*) from public.orders where status = 'en_revision'),
    (select count(*) from public.tickets where status = 'activo'),
    (select count(distinct ticket_id) from public.scans where result = 'aceptado'),
    coalesce((select sum(total_cents) from public.orders where status = 'confirmado'), 0)::bigint;
end;
$$;
revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

