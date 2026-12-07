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
