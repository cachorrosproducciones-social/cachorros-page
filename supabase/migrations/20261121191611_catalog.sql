-- F03 · Catálogo: salones, eventos, tipos y tandas. REQ-01 (agenda, ficha, estados) y REQ-08 (publicación).
-- Los borradores NO son legibles para anónimos ni compradores. Disponibilidad derivada de fechas, cupo y pausa.
-- El inventario real (reservas, sobreventa) llega en F04: acá `quota = 0` equivale a «agotado».

create type public.event_status as enum ('draft', 'published', 'cancelled', 'finished');

create table public.venues (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 2 and 120),
  city       text not null check (char_length(btrim(city)) between 2 and 80),
  address    text,
  created_at timestamptz not null default now()
);

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title       text not null check (char_length(btrim(title)) between 2 and 140),
  summary     text not null default '',
  starts_at   timestamptz not null,                -- fecha absoluta; se muestra en America/Argentina/Cordoba
  venue_id    uuid not null references public.venues (id) on delete restrict,
  status      public.event_status not null default 'draft',
  sales_paused boolean not null default false,     -- pausar venta no bloquea tickets ya emitidos (F05)
  capacity    integer check (capacity > 0),
  cover_path  text,
  cover_alt   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index events_status_starts_at_idx on public.events (status, starts_at);
create index events_venue_id_idx on public.events (venue_id);

create table public.ticket_types (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null default '',
  position    integer not null default 0,
  unique (event_id, name)
);

create table public.ticket_batches (
  id             uuid primary key default gen_random_uuid(),
  ticket_type_id uuid not null references public.ticket_types (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 80),
  price_cents    integer not null check (price_cents >= 0),   -- centavos enteros
  currency       char(3) not null default 'ARS' check (currency = 'ARS'),
  quota          integer not null check (quota >= 0),
  sales_start    timestamptz,
  sales_end      timestamptz,
  check (sales_end is null or sales_start is null or sales_end > sales_start)
);
create index ticket_batches_ticket_type_id_idx on public.ticket_batches (ticket_type_id);

alter table public.staff_roles
  add constraint staff_roles_event_id_fkey foreign key (event_id) references public.events (id) on delete cascade;
create index staff_roles_event_id_idx on public.staff_roles (event_id) where event_id is not null;

create function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger events_touch_updated_at before update on public.events
  for each row execute function private.touch_updated_at();

-- ------------------------------------------------------------------- RLS
alter table public.venues enable row level security;
alter table public.events enable row level security;
alter table public.ticket_types enable row level security;
alter table public.ticket_batches enable row level security;

revoke all on table public.venues, public.events, public.ticket_types, public.ticket_batches from anon, authenticated;
grant select on table public.venues, public.events, public.ticket_types, public.ticket_batches to anon, authenticated;
-- La escritura queda habilitada a nivel de privilegio solo para `authenticated`; las políticas la limitan al rol admin.
grant insert, update, delete on table public.venues, public.events, public.ticket_types, public.ticket_batches to authenticated;

-- Eventos: lo no-borrador es público; el borrador solo lo ve un administrador.
create policy events_read on public.events for select to anon, authenticated
  using (
    status in ('published', 'cancelled', 'finished')
    or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
  );
create policy events_admin_insert on public.events for insert to authenticated with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy events_admin_update on public.events for update to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')) with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy events_admin_delete on public.events for delete to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));

-- Salones: visibles si algún evento público los usa (o si sos admin).
create policy venues_read on public.venues for select to anon, authenticated
  using (
    exists (select 1 from public.events e where e.venue_id = venues.id and e.status in ('published', 'cancelled', 'finished'))
    or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
  );
create policy venues_admin_insert on public.venues for insert to authenticated with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy venues_admin_update on public.venues for update to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')) with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy venues_admin_delete on public.venues for delete to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));

-- Tipos y tandas: visibles si su evento es público (o admin).
create policy ticket_types_read on public.ticket_types for select to anon, authenticated
  using (
    exists (select 1 from public.events e where e.id = ticket_types.event_id and e.status in ('published', 'cancelled', 'finished'))
    or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
  );
create policy ticket_types_admin_insert on public.ticket_types for insert to authenticated with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy ticket_types_admin_update on public.ticket_types for update to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')) with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy ticket_types_admin_delete on public.ticket_types for delete to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));

create policy ticket_batches_read on public.ticket_batches for select to anon, authenticated
  using (
    exists (
      select 1 from public.ticket_types t join public.events e on e.id = t.event_id
      where t.id = ticket_batches.ticket_type_id and e.status in ('published', 'cancelled', 'finished')
    )
    or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
  );
create policy ticket_batches_admin_insert on public.ticket_batches for insert to authenticated with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy ticket_batches_admin_update on public.ticket_batches for update to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')) with check (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));
create policy ticket_batches_admin_delete on public.ticket_batches for delete to authenticated using (exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin'));

-- ------------------------------------------------ vista pública de la agenda
-- security_invoker: respeta la RLS de las tablas base (un borrador jamás aparece para el público).
create view public.agenda with (security_invoker = true) as
select
  e.id, e.slug, e.title, e.summary, e.starts_at, e.status, e.sales_paused,
  e.cover_path, e.cover_alt,
  v.name as venue_name, v.city as venue_city,
  p.price_cents, b.sales_opens_at,
  case
    when e.status = 'cancelled' then 'cancelado'
    when e.status = 'finished' then 'finalizado'
    when e.sales_paused then 'pausada'
    when b.open_now > 0 then 'a_la_venta'
    when b.upcoming > 0 then 'proximamente'
    when b.total = 0 then 'proximamente'
    when b.with_quota = 0 then 'agotado'
    else 'cerrada'
  end as sale_status
from public.events e
join public.venues v on v.id = e.venue_id
left join lateral (
  select
    count(*) as total,
    count(*) filter (where tb.quota > 0) as with_quota,
    count(*) filter (where tb.quota > 0 and (tb.sales_start is null or tb.sales_start <= now()) and (tb.sales_end is null or tb.sales_end > now())) as open_now,
    count(*) filter (where tb.quota > 0 and tb.sales_start > now()) as upcoming,
    min(tb.sales_start) filter (where tb.quota > 0 and tb.sales_start > now()) as sales_opens_at
  from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id
  where tt.event_id = e.id
) b on true
left join lateral (
  select min(tb.price_cents) as price_cents
  from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id
  where tt.event_id = e.id
) p on true;

revoke all on table public.agenda from anon, authenticated;
grant select on table public.agenda to anon, authenticated;
