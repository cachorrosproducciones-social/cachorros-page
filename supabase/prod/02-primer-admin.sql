-- supabase/prod/02-primer-admin.sql · primera cuenta ADMINISTRADORA de producción (manual, una sola vez por ambiente)
-- ----------------------------------------------------------------------------------------------------------
-- POR QUÉ: la función public.admin_set_staff_role exige que quien da el rol YA sea admin, y hoy NINGUNA pantalla del panel la
--          llama (/admin/usuarios es de solo lectura y lista solo compradores). Por eso los roles del equipo —la primera cuenta
--          y las siguientes— se otorgan desde afuera, con este script (también sirve en la base local).
-- ANTES:   la persona tiene que tener una cuenta CREADA Y CON EL CORREO CONFIRMADO (se registra en el sitio y confirma
--          el correo, o se crea en Supabase → Authentication). Este script NO crea usuarios ni contraseñas.
-- CÓMO:    editá v_email y ejecutá. DOS PASADAS: tal como está termina en `rollback` (ensayo). Si el resultado es el
--          correcto, cambiá la ÚLTIMA línea por `commit;` y ejecutá de nuevo. Es idempotente.
-- DESPUÉS: para sumar a otra persona del equipo, repetí este script con su correo (cambiando `role` si no es admin). Activar MFA para administración
--          (ver docs/SEGURIDAD-CHECKLIST.md): es un bloqueo para publicar.
-- ----------------------------------------------------------------------------------------------------------
begin;

do $$
declare
  -- ===== EDITAR =====
  v_email text := 'EDITAR';   -- correo de la cuenta que va a administrar
  -- ==================
  v_user uuid;
begin
  if v_email = 'EDITAR' then
    raise exception 'Editá v_email al principio del script antes de ejecutarlo.';
  end if;

  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(v_email)) and u.email_confirmed_at is not null;
  if v_user is null then
    raise exception 'No hay una cuenta con ese correo y el correo CONFIRMADO. Creala/confirmala primero (este script no crea usuarios).';
  end if;

  insert into public.staff_roles (user_id, role, event_id) values (v_user, 'admin', null)
  on conflict (user_id, role, event_id) do nothing;

  -- Auditoría: queda registrado que el rol se dio por arranque manual (actor nulo = fuera de la aplicación).
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (null, 'rol_otorgado', 'staff_role', v_user, jsonb_build_object('role', 'admin', 'event_id', null, 'origen', 'prod/02-primer-admin.sql'));
end $$;

-- Quién es admin ahora (sin mostrar nada más que el correo y desde cuándo):
select u.email, r.role::text as rol, r.created_at
from public.staff_roles r join auth.users u on u.id = r.user_id
where r.role = 'admin' order by r.created_at;

rollback; -- ENSAYO. Para confirmar, cambiá esta línea por: commit;
