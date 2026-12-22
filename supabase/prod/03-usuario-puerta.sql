-- supabase/prod/03-usuario-puerta.sql · cuenta ÚNICA de la puerta (manual, una vez por ambiente)
-- ----------------------------------------------------------------------------------------------------------
-- QUÉ ES:  una cuenta con rol «Puerta» global: ingresa por /puerta, ve la lista de entradas y escanea los QR de CUALQUIER evento
--          activo. No entra al panel, ni a «Mi cuenta» de comprador, ni recibe correos: el correo es ficticio.
-- ANTES:   crear la cuenta en Supabase → Authentication → Users → «Add user» → «Create new user»:
--            · correo ficticio, p. ej. puerta@cachorrosproducciones.com (no hace falta que exista la casilla)
--            · una contraseña larga a elección (12 o más caracteres)
--            · tildar «Auto Confirm User» (así Supabase NO manda ningún correo de confirmación)
--          Este script NO crea usuarios ni contraseñas: solo le da el rol.
-- CÓMO:    editá v_email y ejecutá. DOS PASADAS: tal como está termina en `rollback` (ensayo). Si el resultado es el
--          correcto, cambiá la ÚLTIMA línea por `commit;` y ejecutá de nuevo. Es idempotente.
-- DESPUÉS: para cambiar la contraseña: Authentication → Users → la cuenta → «Send password recovery» NO sirve (el correo es
--          ficticio): usá «Reset password»/editar la contraseña desde el panel de Supabase. Para dar de baja la puerta:
--          borrar la cuenta (o `delete from public.staff_roles where user_id = ...`).
-- ----------------------------------------------------------------------------------------------------------
begin;

do $$
declare
  -- ===== EDITAR =====
  v_email text := 'EDITAR';   -- correo (ficticio) de la cuenta de la puerta
  -- ==================
  v_user uuid;
begin
  if v_email = 'EDITAR' then
    raise exception 'Editá v_email al principio del script antes de ejecutarlo.';
  end if;

  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(v_email)) and u.email_confirmed_at is not null;
  if v_user is null then
    raise exception 'No hay una cuenta con ese correo y CONFIRMADA. Creala en Authentication → Users → Add user con «Auto Confirm User» (este script no crea usuarios).';
  end if;
  if exists (select 1 from public.orders o where o.user_id = v_user) then
    raise exception 'Esa cuenta tiene compras: la puerta tiene que ser una cuenta aparte, sin pedidos.';
  end if;
  if exists (select 1 from public.staff_roles r where r.user_id = v_user and r.role in ('admin', 'payments')) then
    raise exception 'Esa cuenta ya es de administración o pagos: la puerta tiene que ser una cuenta aparte.';
  end if;

  insert into public.staff_roles (user_id, role, event_id) values (v_user, 'door', null)
  on conflict (user_id, role, event_id) do nothing;

  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (null, 'rol_otorgado', 'staff_role', v_user, jsonb_build_object('role', 'door', 'event_id', null, 'origen', 'prod/03-usuario-puerta.sql'));
end $$;

-- Quién tiene el rol Puerta ahora (solo el correo y desde cuándo):
select u.email, r.role::text as rol, case when r.event_id is null then 'todos los eventos activos' else 'un evento' end as alcance, r.created_at
from public.staff_roles r join auth.users u on u.id = r.user_id
where r.role = 'door' order by r.created_at;

rollback; -- ENSAYO. Para confirmar, cambiá esta línea por: commit;
