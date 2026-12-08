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
