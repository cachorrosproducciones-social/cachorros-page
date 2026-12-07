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
