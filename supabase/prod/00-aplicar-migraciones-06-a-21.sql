-- Cachorros Producciones · proyecto wbubduryxqhydzwmynne
-- Aplica las migraciones 6 a 21 de supabase/migrations/ (copia literal, sin cambios) y alinea el historial
-- con las versiones de los archivos locales. Todo en UNA transacción: si algo falla, no queda nada aplicado.
-- Pegar completo en Supabase → SQL Editor → Run. NO contiene datos de la base local.
begin;
do $g$ begin if to_regclass('public.rate_limits') is not null then raise exception 'La migración 6 ya está aplicada: no correr este script de nuevo.'; end if; end $g$;

-- =================================================================== 20261122184405_rate_limits_retention_operation.sql
-- F06 · Límite de frecuencia compartido, retención de comprobantes abandonados y número de operación declarado.
--
-- Límite de frecuencia: la contabilidad vive en Postgres, no en la memoria de un proceso. Funciona igual con una instancia
-- (Docker), varias, o funciones sin estado (Netlify). Ventana fija por clave, un UPSERT atómico por pedido.
-- Retención: solo comprobantes de pedidos que NUNCA se confirmaron (rechazados, cancelados, vencidos sin envío tardío).
-- Los de pedidos confirmados o devueltos se conservan hasta que el propietario defina el plazo legal.

-- ------------------------------------------------------------------ límite de frecuencia
create table public.rate_limits (
  key          text primary key check (char_length(key) <= 200),
  window_start timestamptz not null default now(),
  hits         integer not null default 0
);
alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from anon, authenticated;   -- sin acceso desde el cliente

-- Devuelve true si la solicitud entra dentro del cupo de la ventana. Solo el servidor (clave de servicio) la llama.
create function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_hits integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;
revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- Limpieza de claves vencidas (la llama el programador).
create function public.purge_rate_limits(p_older_than_seconds integer default 86400)
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (delete from public.rate_limits where window_start < now() - make_interval(secs => p_older_than_seconds) returning 1)
  select count(*)::integer from gone
$$;
revoke execute on function public.purge_rate_limits(integer) from public, anon, authenticated;
grant execute on function public.purge_rate_limits(integer) to service_role;

-- ------------------------------------------------------------------ retención de comprobantes abandonados
create function public.claim_stale_proofs(p_days integer, p_limit integer default 50)
returns table (proof_id uuid, storage_path text)
language sql
security definer
set search_path = ''
as $$
  select pp.id, pp.storage_path
  from public.payment_proofs pp join public.orders o on o.id = pp.order_id
  where pp.created_at < now() - make_interval(days => p_days)
    and (o.status in ('rechazado', 'cancelado') or (o.status = 'vencido' and not o.late))
    and not exists (select 1 from public.payment_movements m where m.order_id = o.id)
  order by pp.created_at
  limit greatest(p_limit, 1)
$$;
create function public.delete_stale_proof(p_proof_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.payment_proofs where id = p_proof_id;
  insert into public.audit_log (actor, action, entity, entity_id) values (null, 'comprobante_eliminado_por_retencion', 'payment_proof', p_proof_id);
end;
$$;
revoke execute on function public.claim_stale_proofs(integer, integer) from public, anon, authenticated;
revoke execute on function public.delete_stale_proof(uuid) from public, anon, authenticated;
grant execute on function public.claim_stale_proofs(integer, integer) to service_role;
grant execute on function public.delete_stale_proof(uuid) to service_role;

-- ------------------------------------------------------------------ número de operación declarado (REQ-05/REQ-10)
-- Identificador que el comprador copia de su comprobante. Es la clave de una eventual coincidencia inequívoca con el
-- movimiento real; NO prueba nada por sí solo: la decisión sigue siendo de una persona (o de una regla explícita y auditable).
alter table public.payment_proofs add column operation_id text check (operation_id is null or operation_id ~ '^[0-9A-Za-z._-]{4,40}$');

drop function public.attach_payment_proof(uuid, text, text, integer, timestamptz);
create function public.attach_payment_proof(p_order_id uuid, p_storage_path text, p_mime_type text, p_size_bytes integer, p_declared_at timestamptz default null, p_operation_id text default null)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  o       public.orders%rowtype;
  v_late  boolean;
  v_new   public.order_status;
  r       record;
  v_fits  boolean := true;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;

  select * into o from public.orders where id = p_order_id and user_id = v_uid for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if o.status not in ('reservado', 'vencido', 'observado') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;

  v_late := o.status = 'vencido' or (o.status = 'reservado' and o.expires_at <= now());

  if v_late then
    perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
    for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
      if r.quota - private.batch_held(r.batch_id) < r.quantity then v_fits := false; end if;
    end loop;
    v_new := case when v_fits then 'en_revision'::public.order_status else 'vencido'::public.order_status end;
  else
    v_new := 'en_revision';
  end if;

  insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes, declared_at, operation_id)
  values (o.id, p_storage_path, p_mime_type, p_size_bytes, p_declared_at, nullif(btrim(coalesce(p_operation_id, '')), ''));

  update public.orders set status = v_new, late = o.late or v_late, updated_at = now() where id = o.id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'comprobante_recibido', 'order', o.id, jsonb_build_object('late', v_late, 'status', v_new, 'mime', p_mime_type, 'size', p_size_bytes));
  return v_new;
end;
$$;
revoke execute on function public.attach_payment_proof(uuid, text, text, integer, timestamptz, text) from public, anon;
grant execute on function public.attach_payment_proof(uuid, text, text, integer, timestamptz, text) to authenticated;

-- La cola de conciliación ahora trae el número de operación declarado y la fecha de reserva (para cotejar con el reporte).
drop function public.conciliation_queue();
create function public.conciliation_queue()
returns table (order_id uuid, code text, buyer_name text, event_title text, quantity integer, total_cents integer, status public.order_status, late boolean, created_at timestamptz, declared_at timestamptz, has_proof boolean, last_reason text, operation_id text)
language plpgsql stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin')) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
    select o.id, o.code, p.full_name, e.title,
           (select coalesce(sum(oi.quantity), 0)::integer from public.order_items oi where oi.order_id = o.id),
           o.total_cents, o.status, o.late, o.created_at,
           (select max(pp.declared_at) from public.payment_proofs pp where pp.order_id = o.id),
           exists (select 1 from public.payment_proofs pp where pp.order_id = o.id),
           (select rc.reason from public.reconciliations rc where rc.order_id = o.id order by rc.decided_at desc limit 1),
           (select pp.operation_id from public.payment_proofs pp where pp.order_id = o.id order by pp.created_at desc limit 1)
    from public.orders o
    join public.events e on e.id = o.event_id
    join public.profiles p on p.id = o.user_id
    where (o.status in ('en_revision', 'observado') or (o.status = 'vencido' and o.late))
      and exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id))
    order by o.created_at;
end;
$$;
revoke execute on function public.conciliation_queue() from public, anon;
grant execute on function public.conciliation_queue() to authenticated;


-- =================================================================== 20261125010335_site_admin_panel.sql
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



-- =================================================================== 20261125231453_disable_regret_requests.sql
-- F08b · Sin devoluciones ni solicitudes de arrepentimiento (decisión del propietario).
-- Se apaga la función pública que recibía solicitudes (nadie las atendería: la pantalla de gestión se quitó) y la de gestión.
-- NO se borran la tabla ni sus datos (cambio no destructivo y reversible: volver a otorgar EXECUTE/SELECT lo reactiva).
revoke execute on function public.submit_regret(text, text) from public, anon, authenticated;
revoke execute on function public.update_regret(uuid, text, text) from public, anon, authenticated;
revoke select on table public.regret_requests from authenticated;


-- =================================================================== 20261125232013_disable_refunds.sql
-- F08c · Sin devoluciones de pedidos (decisión del propietario): se apaga la función que anulaba los tickets de un pedido ya pagado.
-- Cambio no destructivo y reversible: la función, los tickets anulados existentes y el estado «devuelto» se conservan;
-- volver a otorgar EXECUTE la reactiva. Cancelar la PROPIA reserva antes de pagar (cancel_my_order) no cambia.
revoke execute on function public.refund_order(uuid, text) from public, anon, authenticated;


-- =================================================================== 20261126002321_staff_orders.sql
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


-- =================================================================== 20261126140000_hero_sin_fusiones.sql
-- Cachorros organiza salsa y bachata (no hay «fusiones»): se corrige el texto por defecto de la portada.
-- Solo se reemplaza el valor si todavía es el original; un texto editado por el administrador no se toca.
alter table public.site_settings
  alter column hero_subtitle set default 'Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.';

update public.site_settings
set hero_subtitle = 'Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.'
where hero_subtitle = 'Noches, encuentros y fusiones en el Valle de Paravachasca. Siete años bailando.';


-- =================================================================== 20261203130000_drive_connection.sql
-- Google Drive: una sola conexión (la cuenta de Cachorros). El token de renovación se guarda CIFRADO por la aplicación.
-- Solo el servidor (service_role) lo lee o escribe: ni anónimos ni usuarios con sesión, tampoco el admin, tienen acceso a la tabla.
create table public.drive_connection (
  id                boolean primary key default true check (id),
  refresh_token_enc text not null,
  root_folder_id    text not null,
  account_email     text,
  connected_by      uuid not null,
  connected_at      timestamptz not null default now()
);
alter table public.drive_connection enable row level security;
revoke all on table public.drive_connection from public, anon, authenticated;
grant select, insert, update, delete on table public.drive_connection to service_role;

-- Auditoría de lo que se hace con Drive. La llama el servidor después de comprobar que quien pide es administrador.
create function public.drive_log(p_actor uuid, p_action text, p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action is null or p_action not in ('drive_conectado', 'drive_desconectado', 'drive_carpeta_creada', 'drive_subida_iniciada') then
    raise exception 'datos_invalidos';
  end if;
  insert into public.audit_log (actor, action, entity, detail) values (p_actor, p_action, 'drive', coalesce(p_detail, '{}'::jsonb));
end;
$$;
revoke all on function public.drive_log(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.drive_log(uuid, text, jsonb) to service_role;


-- =================================================================== 20261205120000_hero_slides.sql
-- Portada en carrusel: hasta 3 imágenes que se alternan solas en el héroe de la página de inicio.
-- Mismos principios que el resto del panel: lectura pública, sin permisos de escritura directos, funciones con search_path fijo,
-- rol admin comprobado DENTRO de cada función y auditoría de cada cambio. Cada imagen subida se registra en site_media.

create table public.hero_slides (
  position   smallint primary key check (position between 1 and 3),
  image_path text not null check (image_path ~ '^(/media/[A-Za-z0-9._-]+|[A-Za-z0-9][A-Za-z0-9._/-]{0,198})$' and image_path !~ '\.\.'),
  alt        text not null check (char_length(btrim(alt)) between 3 and 160),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.hero_slides enable row level security;
revoke all on table public.hero_slides from anon, authenticated;
-- Contenido público, sin la columna updated_by (id interno de quien editó).
grant select (position, image_path, alt, updated_at) on table public.hero_slides to anon, authenticated;
create policy hero_slides_select_all on public.hero_slides for select to anon, authenticated using (true);

-- Valores iniciales: la imagen de portada actual y la segunda foto incluida en el sitio.
insert into public.hero_slides (position, image_path, alt)
select 1, s.hero_image, s.hero_alt from public.site_settings s where s.id;
insert into public.hero_slides (position, image_path, alt)
select 2, '/media/pista-01.jpg', 'Pareja bailando y sonriendo (foto ilustrativa)'
where not exists (select 1 from public.hero_slides where image_path = '/media/pista-01.jpg');

-- Coloca (o reemplaza) la imagen de una posición. Devuelve la ruta anterior para que el servidor la borre si era una subida.
create function public.admin_set_hero_slide(p_position smallint, p_path text, p_alt text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_old text;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_position is null or p_position not between 1 and 3 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  -- Una posición nueva va siempre a continuación de la última: no quedan huecos.
  if not exists (select 1 from public.hero_slides where position = p_position)
     and p_position <> coalesce((select max(position) from public.hero_slides), 0) + 1 then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  select image_path into v_old from public.hero_slides where position = p_position for update;
  insert into public.hero_slides (position, image_path, alt, updated_at, updated_by)
  values (p_position, btrim(p_path), btrim(p_alt), now(), v_uid)
  on conflict (position) do update set image_path = excluded.image_path, alt = excluded.alt, updated_at = now(), updated_by = v_uid;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'portada_imagen_colocada', 'hero_slide', null, jsonb_build_object('posicion', p_position, 'path', btrim(p_path)));
  return v_old;
end;
$$;
revoke execute on function public.admin_set_hero_slide(smallint, text, text) from public, anon;
grant execute on function public.admin_set_hero_slide(smallint, text, text) to authenticated;

-- Corrige solo la descripción de una imagen ya cargada.
create function public.admin_set_hero_slide_alt(p_position smallint, p_alt text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.hero_slides set alt = btrim(p_alt), updated_at = now(), updated_by = v_uid where position = p_position;
  if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'portada_descripcion_actualizada', 'hero_slide', null, jsonb_build_object('posicion', p_position));
end;
$$;
revoke execute on function public.admin_set_hero_slide_alt(smallint, text) from public, anon;
grant execute on function public.admin_set_hero_slide_alt(smallint, text) to authenticated;

-- Quita una imagen y corre las siguientes un lugar (sin huecos). La portada nunca queda sin imagen.
-- Devuelve la ruta quitada para que el servidor la borre del bucket si era una subida.
create function public.admin_remove_hero_slide(p_position smallint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_old text; r record;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform 1 from public.hero_slides for update;
  if (select count(*) from public.hero_slides) <= 1 then raise exception 'portada_sin_imagen' using errcode = 'P0001'; end if;
  delete from public.hero_slides where position = p_position returning image_path into v_old;
  if v_old is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  for r in select position from public.hero_slides where position > p_position order by position loop
    update public.hero_slides set position = r.position - 1 where position = r.position;
  end loop;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'portada_imagen_quitada', 'hero_slide', null, jsonb_build_object('posicion', p_position, 'path', v_old));
  return v_old;
end;
$$;
revoke execute on function public.admin_remove_hero_slide(smallint) from public, anon;
grant execute on function public.admin_remove_hero_slide(smallint) to authenticated;

-- Cambia el orden: intercambia la imagen de una posición con la de al lado (p_delta = -1 sube, +1 baja).
create function public.admin_move_hero_slide(p_position smallint, p_delta smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); a public.hero_slides%rowtype; b public.hero_slides%rowtype;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_delta not in (-1, 1) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  select * into a from public.hero_slides where position = p_position for update;
  select * into b from public.hero_slides where position = p_position + p_delta for update;
  if a.position is null or b.position is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  update public.hero_slides set image_path = b.image_path, alt = b.alt, updated_at = now(), updated_by = v_uid where position = a.position;
  update public.hero_slides set image_path = a.image_path, alt = a.alt, updated_at = now(), updated_by = v_uid where position = b.position;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'portada_orden_cambiado', 'hero_slide', null, jsonb_build_object('de', a.position, 'a', b.position));
end;
$$;
revoke execute on function public.admin_move_hero_slide(smallint, smallint) from public, anon;
grant execute on function public.admin_move_hero_slide(smallint, smallint) to authenticated;

-- Una imagen del carrusel también está «en uso»: no se puede borrar del registro de medios mientras se muestre.
create or replace function public.admin_delete_media(p_id uuid)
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
     or exists (select 1 from public.hero_slides where image_path = m.path)
     or exists (select 1 from public.events where cover_path = m.path) then
    raise exception 'medio_en_uso' using errcode = 'P0001';
  end if;
  delete from public.site_media where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'medio_eliminado', 'site_media', p_id, jsonb_build_object('path', m.path));
  return m.path;
end;
$$;


-- =================================================================== 20261206120000_admin_event_capacity.sql
-- Panel: cupo total y entradas retenidas (pedidos vigentes y confirmados) por evento, en UNA consulta.
-- Evita pedir batch_available tanda por tanda desde el panel (N+1). Solo administración; misma regla de retención que batch_available.
create function public.admin_event_capacity()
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
  group by tt.event_id;
end;
$$;
revoke execute on function public.admin_event_capacity() from public, anon;
grant execute on function public.admin_event_capacity() to authenticated;


-- =================================================================== 20261206130000_batch_sin_limite.sql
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


-- =================================================================== 20261206140000_event_capacity_por_pagina.sql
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


-- =================================================================== 20261207120000_event_code.sql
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


-- =================================================================== 20261207130000_conciliacion_sin_cotejo.sql
-- Decisión del propietario (2026-12-07): el detalle del pedido ya no pide el «cotejo con la cuenta» (ID del movimiento, monto y
-- fecha asentada) ni una justificación. Confirmar, observar o rechazar es una decisión directa de quien revisa el comprobante.
--
-- - El movimiento pasa a ser OPCIONAL. Si una llamada lo trae (integraciones o pruebas), se sigue validando y registrando como antes:
--   importe exacto, fecha, y un movimiento acredita como máximo un pedido. Si no lo trae, se confirma sin movimiento.
-- - El motivo pasa a ser OPCIONAL al observar o rechazar (el aviso al comprador usa un texto genérico si no hay motivo).
-- - Se mantiene todo lo demás: permiso por rol y evento, estados válidos, cupo para los envíos tardíos, reintento seguro
--   (confirmar un pedido ya confirmado devuelve el mismo estado), auditoría y emisión de entradas en la misma transacción.

alter table public.reconciliations drop constraint reconciliations_check;

create or replace function public.reconcile_order(p_order_id uuid, p_decision text, p_external_id text default null, p_amount_cents integer default null, p_settled_at timestamptz default null, p_reason text default null)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  o      public.orders%rowtype;
  v_mov  uuid;
  v_new  public.order_status;
  v_ext  text := nullif(btrim(coalesce(p_external_id, '')), '');
  v_why  text := nullif(btrim(coalesce(p_reason, '')), '');
  r      record;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if p_decision not in ('confirmar', 'observar', 'rechazar') then raise exception 'decision_invalida' using errcode = 'P0001'; end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;

  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  -- Reintento seguro (doble clic, red que reintenta): confirmar un pedido ya confirmado no duplica nada.
  if o.status = 'confirmado' and p_decision = 'confirmar' then
    if v_ext is null or exists (select 1 from public.payment_movements m where m.order_id = o.id and m.external_id = v_ext) then return o.status; end if;
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  if o.status not in ('en_revision', 'observado', 'vencido') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;

  if p_decision = 'confirmar' then
    if o.status = 'vencido' then   -- cupo liberado: solo se confirma si todavía alcanza
      perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
      for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
        if r.quota - private.batch_held(r.batch_id) < r.quantity then raise exception 'sin_cupo' using errcode = 'P0001'; end if;
      end loop;
    end if;

    if v_ext is not null then      -- movimiento informado (opcional): mismas reglas que antes
      if char_length(v_ext) < 4 or p_settled_at is null then raise exception 'movimiento_incompleto' using errcode = 'P0001'; end if;
      if p_amount_cents is distinct from o.total_cents then raise exception 'importe_distinto' using errcode = 'P0001'; end if;
      begin
        insert into public.payment_movements (external_id, order_id, amount_cents, settled_at, created_by)
        values (v_ext, o.id, p_amount_cents, p_settled_at, v_uid) returning id into v_mov;
      exception when unique_violation then
        raise exception 'movimiento_ya_usado' using errcode = 'P0001';   -- el mismo movimiento no acredita dos pedidos
      end;
    end if;
    v_new := 'confirmado';
  else
    v_new := case p_decision when 'observar' then 'observado'::public.order_status else 'rechazado'::public.order_status end;
  end if;

  update public.orders set status = v_new, updated_at = now() where id = o.id;
  insert into public.reconciliations (order_id, movement_id, decision, reason, decided_by) values (o.id, v_mov, p_decision, v_why, v_uid);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'pedido_' || p_decision, 'order', o.id, jsonb_build_object('status', v_new, 'movement', v_ext, 'reason', v_why));
  return v_new;
end;
$$;
revoke execute on function public.reconcile_order(uuid, text, text, integer, timestamptz, text) from public, anon;
grant execute on function public.reconcile_order(uuid, text, text, integer, timestamptz, text) to authenticated;


-- =================================================================== 20261207140000_gallery_items.sql
-- Galería estilo Pinterest: fotos y videos cortos que sube la administración, opcionalmente asociados a una edición.
-- Mismos principios que el resto del panel: lectura pública, sin escritura directa, funciones con search_path fijo,
-- rol admin comprobado DENTRO de cada función y auditoría de cada cambio.
--
-- Los archivos van a un bucket propio («gallery», público de lectura). El navegador los sube directo con una URL firmada que
-- entrega el servidor (los videos no pasan por el servidor de la aplicación) a «pending/…»; el servidor comprueba el contenido
-- real (firma del archivo y tamaño), los mueve a «items/…» y recién ahí los registra acá. Lo que quede en «pending/» lo borra
-- la tarea de mantenimiento.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
on conflict (id) do update set public = true, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;

create table public.gallery_items (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('image', 'video')),
  path        text not null unique check (path ~ '^items/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp4|webm)$'),
  -- Cuadro fijo que se muestra antes de reproducir (solo videos): evita descargar el video para dibujar la grilla.
  poster_path text check (poster_path ~ '^items/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'),
  -- Proporción conocida de antemano: la grilla reserva el lugar y no salta al cargar.
  width       integer not null check (width between 1 and 10000),
  height      integer not null check (height between 1 and 10000),
  alt         text check (alt is null or char_length(btrim(alt)) between 3 and 160),
  event_id    uuid references public.events (id) on delete set null,
  position    integer not null,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  check ((kind = 'video') = (path ~ '\.(mp4|webm)$')),
  check ((kind = 'video') = (poster_path is not null))
);
create index gallery_items_position_idx on public.gallery_items (position);
create index gallery_items_event_idx on public.gallery_items (event_id) where event_id is not null;

alter table public.gallery_items enable row level security;
revoke all on table public.gallery_items from anon, authenticated;
-- Contenido público, sin la columna uploaded_by (id interno de quien subió).
grant select (id, kind, path, poster_path, width, height, alt, event_id, position, created_at) on table public.gallery_items to anon, authenticated;
create policy gallery_items_select_all on public.gallery_items for select to anon, authenticated using (true);

-- Registra un archivo ya comprobado por el servidor. Lo nuevo va primero.
create function public.admin_add_gallery_item(p_kind text, p_path text, p_poster text, p_width integer, p_height integer, p_alt text, p_event uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_id uuid; v_alt text := nullif(btrim(coalesce(p_alt, '')), '');
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_event is not null and not exists (select 1 from public.events where id = p_event) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  perform 1 from public.gallery_items for update;
  insert into public.gallery_items (kind, path, poster_path, width, height, alt, event_id, position, uploaded_by)
  values (p_kind, p_path, p_poster, p_width, p_height, v_alt, p_event, coalesce((select min(position) from public.gallery_items), 1) - 1, v_uid)
  returning id into v_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'galeria_agregado', 'gallery_item', v_id, jsonb_build_object('tipo', p_kind, 'path', p_path));
  return v_id;
end;
$$;
revoke execute on function public.admin_add_gallery_item(text, text, text, integer, integer, text, uuid) from public, anon;
grant execute on function public.admin_add_gallery_item(text, text, text, integer, integer, text, uuid) to authenticated;

-- Corrige la descripción (opcional) y la edición asociada (opcional).
create function public.admin_update_gallery_item(p_id uuid, p_alt text, p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_event is not null and not exists (select 1 from public.events where id = p_event) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  update public.gallery_items set alt = nullif(btrim(coalesce(p_alt, '')), ''), event_id = p_event where id = p_id;
  if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'galeria_editado', 'gallery_item', p_id, '{}'::jsonb);
end;
$$;
revoke execute on function public.admin_update_gallery_item(uuid, text, uuid) from public, anon;
grant execute on function public.admin_update_gallery_item(uuid, text, uuid) to authenticated;

-- Cambia el orden: intercambia el lugar con el vecino (p_delta = -1 antes, +1 después).
create function public.admin_move_gallery_item(p_id uuid, p_delta smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); a public.gallery_items%rowtype; b public.gallery_items%rowtype;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_delta not in (-1, 1) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  perform 1 from public.gallery_items for update;
  select * into a from public.gallery_items where id = p_id;
  if a.id is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  if p_delta < 0 then
    select * into b from public.gallery_items where (position, created_at, id) < (a.position, a.created_at, a.id) order by position desc, created_at desc, id desc limit 1;
  else
    select * into b from public.gallery_items where (position, created_at, id) > (a.position, a.created_at, a.id) order by position, created_at, id limit 1;
  end if;
  if b.id is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  -- Las posiciones no se repiten (cada alta toma «mínimo − 1» con la tabla bloqueada): alcanza con intercambiarlas.
  update public.gallery_items set position = b.position where id = a.id;
  update public.gallery_items set position = a.position where id = b.id;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'galeria_orden_cambiado', 'gallery_item', p_id, jsonb_build_object('delta', p_delta));
end;
$$;
revoke execute on function public.admin_move_gallery_item(uuid, smallint) from public, anon;
grant execute on function public.admin_move_gallery_item(uuid, smallint) to authenticated;

-- Quita una pieza. Devuelve las rutas (archivo y cuadro fijo) para que el servidor las borre del bucket.
create function public.admin_remove_gallery_item(p_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); g public.gallery_items%rowtype;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from public.gallery_items where id = p_id returning * into g;
  if g.id is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'galeria_quitado', 'gallery_item', p_id, jsonb_build_object('path', g.path));
  return array_remove(array[g.path, g.poster_path], null);
end;
$$;
revoke execute on function public.admin_remove_gallery_item(uuid) from public, anon;
grant execute on function public.admin_remove_gallery_item(uuid) to authenticated;


-- =================================================================== 20261208120000_sponsors.sql
-- Sponsors: logos que se muestran en una cinta de la página de inicio y se cargan desde el panel (/admin/sponsors).
-- Cada sponsor tiene una imagen (obligatoria), un nombre (opcional: el logo puede traerlo escrito), si el nombre se muestra
-- debajo del logo y UN enlace opcional (web, red social, etc.). Mismos principios que el resto del panel: lectura pública,
-- sin permisos de escritura directos, funciones con search_path fijo, rol admin comprobado DENTRO de cada función y auditoría.
-- Las imágenes viven en el bucket público `site-media` y se registran en site_media, igual que la portada.

create table public.sponsors (
  id         uuid primary key default gen_random_uuid(),
  position   integer not null check (position between 1 and 40),
  image_path text not null check (image_path ~ '^(/media/[A-Za-z0-9._-]+|[A-Za-z0-9][A-Za-z0-9._/-]{0,198})$' and image_path !~ '\.\.'),
  name       text check (name is null or char_length(btrim(name)) between 1 and 80),
  show_name  boolean not null default true,
  url        text check (url is null or (char_length(url) <= 300 and url ~ '^https?://[^[:space:]<>"]+$')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index sponsors_position_idx on public.sponsors (position);

alter table public.sponsors enable row level security;
revoke all on table public.sponsors from anon, authenticated;
-- Contenido público, sin la columna updated_by (id interno de quien editó).
grant select (id, position, image_path, name, show_name, url, created_at, updated_at) on table public.sponsors to anon, authenticated;
create policy sponsors_select_all on public.sponsors for select to anon, authenticated using (true);

-- Comprobación común: sesión + rol admin.
create function private.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return v_uid;
end;
$$;
revoke all on function private.require_admin() from public, anon, authenticated;

-- Agrega un sponsor al final de la lista. Devuelve su id.
create function public.admin_add_sponsor(p_path text, p_name text, p_show_name boolean, p_url text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := private.require_admin(); v_id uuid; v_pos integer;
begin
  perform 1 from public.sponsors for update;   -- serializa altas simultáneas: la posición no se repite
  select coalesce(max(position), 0) + 1 into v_pos from public.sponsors;
  if v_pos > 40 then raise exception 'sponsors_lleno' using errcode = 'P0001'; end if;
  insert into public.sponsors (position, image_path, name, show_name, url, updated_by)
  values (v_pos, btrim(p_path), nullif(btrim(coalesce(p_name, '')), ''), coalesce(p_show_name, true), nullif(btrim(coalesce(p_url, '')), ''), v_uid)
  returning id into v_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_agregado', 'sponsor', v_id, jsonb_build_object('posicion', v_pos, 'path', btrim(p_path)));
  return v_id;
end;
$$;
revoke execute on function public.admin_add_sponsor(text, text, boolean, text) from public, anon;
grant execute on function public.admin_add_sponsor(text, text, boolean, text) to authenticated;

-- Corrige nombre, visibilidad del nombre y enlace; si llega p_path, además reemplaza la imagen.
-- Devuelve la ruta anterior cuando se reemplazó la imagen (para que el servidor la borre), o null.
create function public.admin_update_sponsor(p_id uuid, p_name text, p_show_name boolean, p_url text, p_path text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := private.require_admin(); v_old text;
begin
  select image_path into v_old from public.sponsors where id = p_id for update;
  if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  update public.sponsors
     set name = nullif(btrim(coalesce(p_name, '')), ''),
         show_name = coalesce(p_show_name, true),
         url = nullif(btrim(coalesce(p_url, '')), ''),
         image_path = coalesce(nullif(btrim(coalesce(p_path, '')), ''), image_path),
         updated_at = now(), updated_by = v_uid
   where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_actualizado', 'sponsor', p_id, jsonb_build_object('imagen_nueva', p_path is not null and btrim(p_path) <> ''));
  return case when p_path is not null and btrim(p_path) <> '' and v_old is distinct from btrim(p_path) then v_old end;
end;
$$;
revoke execute on function public.admin_update_sponsor(uuid, text, boolean, text, text) from public, anon;
grant execute on function public.admin_update_sponsor(uuid, text, boolean, text, text) to authenticated;

-- Cambia el orden: intercambia la posición con la del vecino (p_delta = -1 antes, +1 después).
create function public.admin_move_sponsor(p_id uuid, p_delta integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := private.require_admin(); a public.sponsors%rowtype; b public.sponsors%rowtype;
begin
  if p_delta not in (-1, 1) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  perform 1 from public.sponsors for update;
  select * into a from public.sponsors where id = p_id;
  if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  select * into b from public.sponsors where position = a.position + p_delta;
  if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  update public.sponsors set position = b.position, updated_at = now(), updated_by = v_uid where id = a.id;
  update public.sponsors set position = a.position, updated_at = now(), updated_by = v_uid where id = b.id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_orden_cambiado', 'sponsor', a.id, jsonb_build_object('de', a.position, 'a', b.position));
end;
$$;
revoke execute on function public.admin_move_sponsor(uuid, integer) from public, anon;
grant execute on function public.admin_move_sponsor(uuid, integer) to authenticated;

-- Quita un sponsor y corre los siguientes un lugar (sin huecos). Devuelve la ruta de su imagen para borrarla del bucket.
create function public.admin_remove_sponsor(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := private.require_admin(); v_old text; v_pos integer;
begin
  perform 1 from public.sponsors for update;
  delete from public.sponsors where id = p_id returning image_path, position into v_old, v_pos;
  if v_old is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  update public.sponsors set position = position - 1 where position > v_pos;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_quitado', 'sponsor', p_id, jsonb_build_object('posicion', v_pos, 'path', v_old));
  return v_old;
end;
$$;
revoke execute on function public.admin_remove_sponsor(uuid) from public, anon;
grant execute on function public.admin_remove_sponsor(uuid) to authenticated;

-- El logo de un sponsor también está «en uso»: no se puede borrar del registro de medios mientras se muestre.
create or replace function public.admin_delete_media(p_id uuid)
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
     or exists (select 1 from public.hero_slides where image_path = m.path)
     or exists (select 1 from public.events where cover_path = m.path)
     or exists (select 1 from public.sponsors where image_path = m.path) then
    raise exception 'medio_en_uso' using errcode = 'P0001';
  end if;
  delete from public.site_media where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'medio_eliminado', 'site_media', p_id, jsonb_build_object('path', m.path));
  return m.path;
end;
$$;

-- =================================================================== 20261208130000_sponsors_logo_o_nombre.sql
-- Sponsors: el logo deja de ser obligatorio (pedido del propietario, 2026-12-08). Un sponsor necesita AL MENOS uno de los dos:
-- logo o nombre; nunca los dos vacíos. Sin logo, el sitio muestra el nombre como marca escrita.
-- Al editar se puede quitar el logo (si queda el nombre): admin_update_sponsor suma p_remove_image (cambia la firma).
-- admin_remove_sponsor ya no usa la ruta del logo para saber si encontró la fila (ahora puede ser null).

alter table public.sponsors alter column image_path drop not null;
alter table public.sponsors add constraint sponsors_logo_o_nombre check (image_path is not null or name is not null);

-- Alta: logo y nombre opcionales, pero no ambos vacíos.
create or replace function public.admin_add_sponsor(p_path text, p_name text, p_show_name boolean, p_url text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_admin(); v_id uuid; v_pos integer;
  v_path text := nullif(btrim(coalesce(p_path, '')), '');
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if v_path is null and v_name is null then raise exception 'sponsor_vacio' using errcode = 'P0001'; end if;
  perform 1 from public.sponsors for update;   -- serializa altas simultáneas: la posición no se repite
  select coalesce(max(position), 0) + 1 into v_pos from public.sponsors;
  if v_pos > 40 then raise exception 'sponsors_lleno' using errcode = 'P0001'; end if;
  insert into public.sponsors (position, image_path, name, show_name, url, updated_by)
  values (v_pos, v_path, v_name, coalesce(p_show_name, true), nullif(btrim(coalesce(p_url, '')), ''), v_uid)
  returning id into v_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_agregado', 'sponsor', v_id, jsonb_build_object('posicion', v_pos, 'path', v_path));
  return v_id;
end;
$$;

-- Edición: nombre, visibilidad, enlace; p_path reemplaza el logo; p_remove_image lo quita. Devuelve la ruta anterior
-- cuando el logo se reemplazó o se quitó (para que el servidor la borre del bucket), o null.
drop function public.admin_update_sponsor(uuid, text, boolean, text, text);
create function public.admin_update_sponsor(p_id uuid, p_name text, p_show_name boolean, p_url text, p_path text default null, p_remove_image boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_admin(); v_old text; v_new text;
  v_path text := nullif(btrim(coalesce(p_path, '')), '');
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  select image_path into v_old from public.sponsors where id = p_id for update;
  if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  v_new := case when v_path is not null then v_path when coalesce(p_remove_image, false) then null else v_old end;
  if v_new is null and v_name is null then raise exception 'sponsor_vacio' using errcode = 'P0001'; end if;
  update public.sponsors
     set name = v_name, show_name = coalesce(p_show_name, true), url = nullif(btrim(coalesce(p_url, '')), ''),
         image_path = v_new, updated_at = now(), updated_by = v_uid
   where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_actualizado', 'sponsor', p_id, jsonb_build_object('imagen_nueva', v_path is not null, 'imagen_quitada', v_new is null and v_old is not null));
  return case when v_old is distinct from v_new then v_old end;
end;
$$;
revoke execute on function public.admin_update_sponsor(uuid, text, boolean, text, text, boolean) from public, anon;
grant execute on function public.admin_update_sponsor(uuid, text, boolean, text, text, boolean) to authenticated;

-- Baja: la fila se reconoce por su posición (el logo puede no existir). Devuelve la ruta del logo, o null si no tenía.
create or replace function public.admin_remove_sponsor(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := private.require_admin(); v_old text; v_pos integer;
begin
  perform 1 from public.sponsors for update;
  delete from public.sponsors where id = p_id returning image_path, position into v_old, v_pos;
  if v_pos is null then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  update public.sponsors set position = position - 1 where position > v_pos;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'sponsor_quitado', 'sponsor', p_id, jsonb_build_object('posicion', v_pos, 'path', v_old));
  return v_old;
end;
$$;

-- =================================================================== historial (versiones = nombres de archivo)
delete from supabase_migrations.schema_migrations;
insert into supabase_migrations.schema_migrations (version, name) values
  ('20261121191608', 'profiles_legal_staff'),
  ('20261121191611', 'catalog'),
  ('20261121221113', 'orders_inventory_proofs_reconciliation'),
  ('20261121225744', 'batch_quota_guard'),
  ('20261121235224', 'tickets_door_refunds_outbox'),
  ('20261122184405', 'rate_limits_retention_operation'),
  ('20261125010335', 'site_admin_panel'),
  ('20261125231453', 'disable_regret_requests'),
  ('20261125232013', 'disable_refunds'),
  ('20261126002321', 'staff_orders'),
  ('20261126140000', 'hero_sin_fusiones'),
  ('20261203130000', 'drive_connection'),
  ('20261205120000', 'hero_slides'),
  ('20261206120000', 'admin_event_capacity'),
  ('20261206130000', 'batch_sin_limite'),
  ('20261206140000', 'event_capacity_por_pagina'),
  ('20261207120000', 'event_code'),
  ('20261207130000', 'conciliacion_sin_cotejo'),
  ('20261207140000', 'gallery_items'),
  ('20261208120000', 'sponsors'),
  ('20261208130000', 'sponsors_logo_o_nombre');
commit;
