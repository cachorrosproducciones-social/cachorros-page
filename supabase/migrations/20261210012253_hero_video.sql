-- Portada: una pareja de archivos, con URLs inmutables para servir desde Storage.
alter table public.site_settings add column hero_video_id uuid;
grant select (hero_video_id) on public.site_settings to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hero-media', 'hero-media', true, 4000000, array['video/mp4', 'image/jpeg']);

-- Los objetos se suben por el servidor. Publicar los dos es una única operación
-- y devuelve la versión anterior bajo bloqueo para tolerar reemplazos simultáneos.
create function public.admin_set_hero_video(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_previous uuid;
begin
  if not exists (select 1 from public.staff_roles where user_id = v_uid and role = 'admin') then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  select hero_video_id into strict v_previous from public.site_settings where id for update;
  if v_previous = p_id then return v_previous; end if;
  if p_id is null or (
    select count(*) from storage.objects
    where bucket_id = 'hero-media'
      and name in ('uploads/' || p_id::text || '.mp4', 'uploads/' || p_id::text || '.jpg')
  ) <> 2 then
    raise exception 'datos_invalidos' using errcode = '22023';
  end if;

  update public.site_settings set hero_video_id = p_id, updated_at = now(), updated_by = v_uid where id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'ajustes_sitio_actualizados', 'site_settings', null, jsonb_build_object('campos', jsonb_build_array('hero_video_id')));
  return v_previous;
end;
$$;

revoke execute on function public.admin_set_hero_video(uuid) from public, anon;
grant execute on function public.admin_set_hero_video(uuid) to authenticated;

-- La frase de prueba solo reemplaza los textos de la instalación inicial.
alter table public.site_settings alter column hero_title set default 'La unión hace la fiesta',
  alter column hero_subtitle set default '';
update public.site_settings set hero_title = 'La unión hace la fiesta', hero_subtitle = ''
where hero_title = 'Salsa y bachata para encontrarnos en la pista'
  and hero_subtitle = 'Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.';
