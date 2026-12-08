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
