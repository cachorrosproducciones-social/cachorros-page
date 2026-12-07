-- F03 · Perfiles, documentos legales versionados, aceptaciones y roles de personal.
-- REQ-02 (registro con aceptación versionada del lado servidor), REQ-08 (roles asignados por canal administrativo).
-- Principios: RLS en todo lo expuesto, permisos mínimos por columna, (select auth.uid()) en políticas,
-- funciones privilegiadas fuera de `public` y con search_path fijo.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.legal_kind as enum ('privacy', 'terms');
create type public.staff_role as enum ('admin', 'payments', 'door');

-- ---------------------------------------------------------------- perfiles
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null check (char_length(btrim(full_name)) between 2 and 120),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name) on table public.profiles to authenticated;

create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ------------------------------------------------- roles de personal (admin)
-- No hay permisos de escritura para anon/authenticated: se asignan por canal administrativo (SQL/servicio),
-- de modo que nadie puede autoasignarse un rol.
create table public.staff_roles (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  role     public.staff_role not null,
  event_id uuid,                                   -- alcance por evento (FK en la migración del catálogo)
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, role, event_id)
);
alter table public.staff_roles enable row level security;
revoke all on table public.staff_roles from anon, authenticated;
-- anon necesita el privilegio solo para que las políticas públicas (que consultan esta tabla para detectar admins)
-- puedan evaluarse; sin política para anon, nunca devuelve filas.
grant select on table public.staff_roles to anon, authenticated;
create policy staff_roles_select_own on public.staff_roles for select to authenticated
  using (user_id = (select auth.uid()));

-- ------------------------------------------------ documentos legales y aceptación
create table public.legal_documents (
  kind         public.legal_kind not null,
  version      text not null check (version ~ '^[0-9A-Za-z._-]{1,32}$'),
  published_at timestamptz not null default now(),
  primary key (kind, version)
);
alter table public.legal_documents enable row level security;
revoke all on table public.legal_documents from anon, authenticated;
grant select on table public.legal_documents to anon, authenticated;
grant insert, update, delete on table public.legal_documents to authenticated; -- solo admin (política)

create policy legal_documents_read on public.legal_documents for select to anon, authenticated using (true);
create policy legal_documents_admin_insert on public.legal_documents for insert to authenticated with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy legal_documents_admin_update on public.legal_documents for update to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')) with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy legal_documents_admin_delete on public.legal_documents for delete to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));

-- Versión vigente = la publicada más reciente que ya rige.
create function public.current_legal_version(p_kind public.legal_kind)
returns text
language sql stable
set search_path = ''
as $$
  select d.version from public.legal_documents d
  where d.kind = p_kind and d.published_at <= now()
  order by d.published_at desc, d.version desc
  limit 1
$$;
revoke execute on function public.current_legal_version(public.legal_kind) from public;
grant execute on function public.current_legal_version(public.legal_kind) to anon, authenticated;

create table public.acceptances (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        public.legal_kind not null,
  version     text not null,
  accepted_at timestamptz not null default now(),
  foreign key (kind, version) references public.legal_documents (kind, version),
  unique (user_id, kind, version)
);
alter table public.acceptances enable row level security;
revoke all on table public.acceptances from anon, authenticated;
grant select on table public.acceptances to authenticated;
-- La fecha la pone el servidor: el cliente no puede enviar accepted_at.
grant insert (user_id, kind, version) on table public.acceptances to authenticated;

create policy acceptances_select_own on public.acceptances for select to authenticated
  using (user_id = (select auth.uid()));
-- Solo se acepta la versión vigente y solo para uno mismo.
create policy acceptances_insert_own_current on public.acceptances for insert to authenticated
  with check (user_id = (select auth.uid()) and version = public.current_legal_version(kind));

-- Finalización reintentable e idempotente: acepta las versiones vigentes para quien llama.
create function public.accept_current_legal()
returns void
language sql
set search_path = ''
as $$
  insert into public.acceptances (user_id, kind, version)
  select (select auth.uid()), k, public.current_legal_version(k)
  from unnest(enum_range(null::public.legal_kind)) as k
  where public.current_legal_version(k) is not null and (select auth.uid()) is not null
  on conflict (user_id, kind, version) do nothing
$$;
revoke execute on function public.accept_current_legal() from public, anon;
grant execute on function public.accept_current_legal() to authenticated;

-- ¿Tiene aceptadas las versiones vigentes de ambos documentos?
create function public.has_current_acceptance()
returns boolean
language sql stable
set search_path = ''
as $$
  select not exists (
    select 1 from unnest(enum_range(null::public.legal_kind)) as k
    where public.current_legal_version(k) is not null
      and not exists (
        select 1 from public.acceptances a
        where a.user_id = (select auth.uid()) and a.kind = k and a.version = public.current_legal_version(k)
      )
  )
$$;
revoke execute on function public.has_current_acceptance() from public, anon;
grant execute on function public.has_current_acceptance() to authenticated;

-- --------------------------------- alta de usuario: perfil + aceptación atómicos
-- Corre como disparador en auth.users (misma transacción que el alta). Si el cliente declara versiones que ya
-- no son las vigentes, el alta falla: no se registra una aceptación sobre un texto desactualizado.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_privacy text := new.raw_user_meta_data ->> 'accepted_privacy_version';
  v_terms   text := new.raw_user_meta_data ->> 'accepted_terms_version';
  v_name    text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
begin
  -- Un nombre ausente o demasiado corto nunca debe impedir el alta: se usa la parte local del correo o un genérico.
  if char_length(v_name) < 2 then v_name := split_part(coalesce(new.email, ''), '@', 1); end if;
  if char_length(v_name) < 2 then v_name := 'Persona'; end if;
  insert into public.profiles (id, full_name) values (new.id, left(v_name, 120));

  if v_privacy is not null or v_terms is not null then
    if v_privacy is distinct from public.current_legal_version('privacy')
       or v_terms is distinct from public.current_legal_version('terms') then
      raise exception 'Las versiones aceptadas no son las vigentes' using errcode = 'check_violation';
    end if;
    insert into public.acceptances (user_id, kind, version) values
      (new.id, 'privacy', v_privacy),
      (new.id, 'terms', v_terms);
  end if;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.handle_new_user() to supabase_auth_admin;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
