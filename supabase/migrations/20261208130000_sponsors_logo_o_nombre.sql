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
