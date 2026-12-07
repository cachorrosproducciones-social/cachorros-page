-- F04 · Pedidos, inventario sin sobreventa, comprobantes privados y conciliación manual.
-- REQ-03 (reserva, precio congelado, idempotencia, liberación única), REQ-04 (comprobante), REQ-05 (conciliación, auditoría).
--
-- Diseño del inventario: no hay contador mutable. El cupo retenido de una tanda se DERIVA de los pedidos que lo
-- retienen (reservado vigente, en revisión, observado, confirmado). Toda reserva bloquea las filas de las tandas
-- involucradas en orden estable (`order by id for update`), por lo que dos reservas concurrentes por el último cupo
-- se serializan y solo una gana. Las reservas vencidas dejan de retener cupo por su fecha; marcarlas «vencido» es
-- idempotente (una sola transición).
--
-- Las funciones de escritura son SECURITY DEFINER con search_path fijo y comprueban auth.uid() y el rol dentro del cuerpo:
-- los clientes no tienen privilegios de escritura sobre estas tablas.

create type public.order_status as enum ('reservado', 'en_revision', 'confirmado', 'vencido', 'observado', 'rechazado', 'cancelado', 'devuelto');

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  user_id         uuid not null references auth.users (id) on delete restrict,   -- los pedidos son historial: no se borran con la cuenta
  event_id        uuid not null references public.events (id) on delete restrict,
  status          public.order_status not null default 'reservado',
  total_cents     integer not null check (total_cents >= 0),
  currency        char(3) not null default 'ARS' check (currency = 'ARS'),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 80),
  expires_at      timestamptz not null,
  late            boolean not null default false,        -- comprobante enviado después del vencimiento
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_event_status_idx on public.orders (event_id, status);
create index orders_reserved_expiry_idx on public.orders (expires_at) where status = 'reservado';

create table public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  batch_id         uuid not null references public.ticket_batches (id) on delete restrict,
  quantity         integer not null check (quantity between 1 and 20),
  unit_price_cents integer not null check (unit_price_cents >= 0),   -- precio histórico congelado
  unique (order_id, batch_id)
);
create index order_items_batch_idx on public.order_items (batch_id);

create table public.payment_proofs (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  storage_path  text not null unique,
  mime_type     text not null check (mime_type in ('image/jpeg', 'image/png', 'application/pdf')),
  size_bytes    integer not null check (size_bytes between 1 and 5242880),
  declared_at   timestamptz,                -- hora que declara el cliente (no es la hora asentada por la cuenta)
  created_at    timestamptz not null default now()
);
create index payment_proofs_order_idx on public.payment_proofs (order_id, created_at desc);

-- Movimiento real de la cuenta receptora. Un movimiento acredita como máximo un pedido y un pedido tiene un movimiento.
create table public.payment_movements (
  id           uuid primary key default gen_random_uuid(),
  provider     text not null default 'mercadopago',
  external_id  text not null check (char_length(btrim(external_id)) >= 4),
  order_id     uuid not null unique references public.orders (id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  currency     char(3) not null default 'ARS' check (currency = 'ARS'),
  settled_at   timestamptz not null,        -- fecha asentada por la cuenta receptora
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  unique (provider, external_id)
);

create table public.reconciliations (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete restrict,
  movement_id uuid references public.payment_movements (id),
  decision    text not null check (decision in ('confirmar', 'observar', 'rechazar')),
  reason      text,
  decided_by  uuid not null references auth.users (id),
  decided_at  timestamptz not null default now(),
  check (decision = 'confirmar' or char_length(btrim(coalesce(reason, ''))) >= 5)
);
create index reconciliations_order_idx on public.reconciliations (order_id, decided_at desc);

create table public.audit_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  actor     uuid,
  action    text not null,
  entity    text not null,
  entity_id uuid,
  detail    jsonb not null default '{}'::jsonb
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id, at desc);

-- ------------------------------------------------------------------ permisos y RLS
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.payment_movements enable row level security;
alter table public.reconciliations enable row level security;
alter table public.audit_log enable row level security;

revoke all on table public.orders, public.order_items, public.payment_proofs, public.payment_movements, public.reconciliations, public.audit_log from anon, authenticated;
grant select on table public.orders, public.order_items, public.payment_proofs, public.reconciliations to authenticated;
grant select on table public.payment_movements, public.audit_log to authenticated;
-- Ninguna escritura directa: todo pasa por las funciones de abajo.

-- Una sola política de lectura por tabla (propio OR personal de pagos/administración con alcance al evento):
-- varias políticas permisivas sobre la misma acción se evalúan todas en cada fila.
create policy orders_select on public.orders for select to authenticated using (
  user_id = (select auth.uid())
  or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = orders.event_id))
);

create policy order_items_select on public.order_items for select to authenticated using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and (o.user_id = (select auth.uid()) or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)))
  )
);

create policy payment_proofs_select on public.payment_proofs for select to authenticated using (
  exists (
    select 1 from public.orders o
    where o.id = payment_proofs.order_id
      and (o.user_id = (select auth.uid()) or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)))
  )
);

-- El comprador ve la decisión y el motivo de su pedido (para corregir); el personal, todas.
create policy reconciliations_select on public.reconciliations for select to authenticated using (
  exists (
    select 1 from public.orders o
    where o.id = reconciliations.order_id
      and (o.user_id = (select auth.uid()) or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)))
  )
);
create policy payment_movements_select_staff on public.payment_movements for select to authenticated using (
  exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin'))
);
create policy audit_log_select_admin on public.audit_log for select to authenticated using (
  exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
);

-- ------------------------------------------------------------------ inventario derivado
create schema if not exists private;

-- Cupo retenido de una tanda: pedidos que lo ocupan en este instante.
create function private.batch_held(p_batch uuid)
returns integer
language sql stable
security definer
set search_path = ''
as $$
  select coalesce(sum(oi.quantity), 0)::integer
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where oi.batch_id = p_batch
    and (o.status in ('en_revision', 'observado', 'confirmado') or (o.status = 'reservado' and o.expires_at > now()))
$$;
revoke all on function private.batch_held(uuid) from public, anon, authenticated;

-- Cupo disponible (solo un número: no expone pedidos ni personas). Lo usan la agenda y el checkout.
create function public.batch_available(p_batch uuid)
returns integer
language sql stable
security definer
set search_path = ''
as $$
  select greatest(b.quota - private.batch_held(b.id), 0)
  from public.ticket_batches b where b.id = p_batch
$$;
revoke execute on function public.batch_available(uuid) from public;
grant execute on function public.batch_available(uuid) to anon, authenticated;

-- «agotado» ahora es real: cupo disponible, no cupo total.
create or replace view public.agenda with (security_invoker = true) as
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
    when b.with_stock = 0 then 'agotado'
    else 'cerrada'
  end as sale_status
from public.events e
join public.venues v on v.id = e.venue_id
left join lateral (
  select
    count(*) as total,
    count(*) filter (where public.batch_available(tb.id) > 0) as with_stock,
    count(*) filter (where public.batch_available(tb.id) > 0 and (tb.sales_start is null or tb.sales_start <= now()) and (tb.sales_end is null or tb.sales_end > now())) as open_now,
    count(*) filter (where public.batch_available(tb.id) > 0 and tb.sales_start > now()) as upcoming,
    min(tb.sales_start) filter (where public.batch_available(tb.id) > 0 and tb.sales_start > now()) as sales_opens_at
  from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id
  where tt.event_id = e.id
) b on true
left join lateral (
  select min(tb.price_cents) as price_cents
  from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id
  where tt.event_id = e.id
) p on true;

-- ------------------------------------------------------------------ vencimiento (una sola transición)
create function private.expire_stale_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  with gone as (
    update public.orders set status = 'vencido', updated_at = now()
    where status = 'reservado' and expires_at <= now()
    returning id
  )
  select count(*) into n from gone;
  return n;
end;
$$;
revoke all on function private.expire_stale_orders() from public, anon, authenticated;

-- Marcar vencidas es idempotente y no revela nada: cualquier persona autenticada puede disparar el barrido.
create function public.expire_stale_orders()
returns integer
language sql
security definer
set search_path = ''
as $$ select private.expire_stale_orders() $$;
revoke execute on function public.expire_stale_orders() from public, anon;
grant execute on function public.expire_stale_orders() to authenticated;

-- ------------------------------------------------------------------ reservar
-- p_items: [{"batch_id": "...", "quantity": 2}, ...]. Devuelve el id del pedido (el mismo si se repite la clave).
create function public.reserve_tickets(p_event_id uuid, p_items jsonb, p_idempotency_key text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_order   uuid;
  v_total   integer := 0;
  v_qty     integer;
  r         record;
  c_hold    constant interval := interval '30 minutes';   -- reserva inicial configurable (PRODUCT.md)
  c_max     constant integer := 6;                        -- máximo por pedido
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 80 then raise exception 'clave_invalida' using errcode = 'P0001'; end if;

  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'cuenta_no_verificada' using errcode = 'P0001';
  end if;
  if not public.has_current_acceptance() then raise exception 'sin_aceptacion' using errcode = 'P0001'; end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 5 then raise exception 'items_invalidos' using errcode = 'P0001'; end if;
  select coalesce(sum(i.quantity), 0) into v_qty from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer);
  if exists (select 1 from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer) where i.batch_id is null or i.quantity is null or i.quantity < 1) or v_qty not between 1 and c_max
     or (select count(distinct i.batch_id) from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer)) <> (select count(*) from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer)) then
    raise exception 'items_invalidos' using errcode = 'P0001';
  end if;

  -- Bloqueo en orden estable: evita interbloqueos entre reservas que abarcan varias tandas.
  perform 1 from public.ticket_batches b where b.id in (select i.batch_id from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer)) order by b.id for update;

  -- Reintento con la misma clave: devuelve el mismo pedido, sin volver a evaluar cupo.
  select o.id into v_order from public.orders o where o.user_id = v_uid and o.idempotency_key = p_idempotency_key;
  if found then return v_order; end if;

  if not exists (select 1 from public.events e where e.id = p_event_id and e.status = 'published' and not e.sales_paused) then
    raise exception 'venta_no_disponible' using errcode = 'P0001';
  end if;

  for r in
    select i.batch_id, i.quantity, b.price_cents, b.quota, b.sales_start, b.sales_end, tt.event_id
    from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer)
    left join public.ticket_batches b on b.id = i.batch_id
    left join public.ticket_types tt on tt.id = b.ticket_type_id
    order by i.batch_id
  loop
    if r.event_id is distinct from p_event_id
       or (r.sales_start is not null and r.sales_start > now())
       or (r.sales_end is not null and r.sales_end <= now()) then
      raise exception 'tanda_no_disponible' using errcode = 'P0001';
    end if;
    if r.quota - private.batch_held(r.batch_id) < r.quantity then
      raise exception 'sin_cupo' using errcode = 'P0001';
    end if;
    v_total := v_total + r.quantity * r.price_cents;
  end loop;

  insert into public.orders (user_id, event_id, status, total_cents, idempotency_key, expires_at)
  values (v_uid, p_event_id, 'reservado', v_total, p_idempotency_key, now() + c_hold)
  returning id into v_order;

  insert into public.order_items (order_id, batch_id, quantity, unit_price_cents)
  select v_order, i.batch_id, i.quantity, b.price_cents
  from jsonb_to_recordset(p_items) as i(batch_id uuid, quantity integer) join public.ticket_batches b on b.id = i.batch_id;

  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'pedido_reservado', 'order', v_order, jsonb_build_object('total_cents', v_total, 'items', p_items));
  return v_order;
end;
$$;
revoke execute on function public.reserve_tickets(uuid, jsonb, text) from public, anon;
grant execute on function public.reserve_tickets(uuid, jsonb, text) to authenticated;

-- ------------------------------------------------------------------ comprobante recibido
-- La carga del archivo ocurre en el servidor (valida tipo real y tamaño) y luego registra acá el resultado.
create function public.attach_payment_proof(p_order_id uuid, p_storage_path text, p_mime_type text, p_size_bytes integer, p_declared_at timestamptz default null)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  o       public.orders%rowtype;
  v_late  boolean;
  v_new   public.order_status;
  r       record;
  v_fits  boolean := true;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;

  select * into o from public.orders where id = p_order_id and user_id = v_uid for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if o.status not in ('reservado', 'vencido', 'observado') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;

  v_late := o.status = 'vencido' or (o.status = 'reservado' and o.expires_at <= now());

  if v_late then
    -- Envío tardío: se abre una excepción. Si el cupo todavía alcanza se re-retiene y pasa a revisión; si no, queda para resolución de pago.
    perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
    for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
      if r.quota - private.batch_held(r.batch_id) < r.quantity then v_fits := false; end if;
    end loop;
    v_new := case when v_fits then 'en_revision'::public.order_status else 'vencido'::public.order_status end;
  else
    v_new := 'en_revision';
  end if;

  insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes, declared_at)
  values (o.id, p_storage_path, p_mime_type, p_size_bytes, p_declared_at);

  update public.orders set status = v_new, late = o.late or v_late, updated_at = now() where id = o.id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'comprobante_recibido', 'order', o.id, jsonb_build_object('late', v_late, 'status', v_new, 'mime', p_mime_type, 'size', p_size_bytes));
  return v_new;
end;
$$;
revoke execute on function public.attach_payment_proof(uuid, text, text, integer, timestamptz) from public, anon;
grant execute on function public.attach_payment_proof(uuid, text, text, integer, timestamptz) to authenticated;

-- ------------------------------------------------------------------ conciliación manual
create function public.reconcile_order(p_order_id uuid, p_decision text, p_external_id text default null, p_amount_cents integer default null, p_settled_at timestamptz default null, p_reason text default null)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  o      public.orders%rowtype;
  v_mov  uuid;
  v_new  public.order_status;
  r      record;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if p_decision not in ('confirmar', 'observar', 'rechazar') then raise exception 'decision_invalida' using errcode = 'P0001'; end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;

  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  -- Reintento seguro: confirmar de nuevo con el mismo movimiento no duplica nada.
  if o.status = 'confirmado' and p_decision = 'confirmar' then
    if exists (select 1 from public.payment_movements m where m.order_id = o.id and m.external_id = btrim(p_external_id)) then return o.status; end if;
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  if o.status not in ('en_revision', 'observado', 'vencido') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;

  if p_decision = 'confirmar' then
    if p_external_id is null or char_length(btrim(p_external_id)) < 4 or p_settled_at is null then raise exception 'movimiento_incompleto' using errcode = 'P0001'; end if;
    if p_amount_cents is distinct from o.total_cents then raise exception 'importe_distinto' using errcode = 'P0001'; end if;

    if o.status = 'vencido' then   -- cupo liberado: solo se confirma si todavía alcanza
      perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
      for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
        if r.quota - private.batch_held(r.batch_id) < r.quantity then raise exception 'sin_cupo' using errcode = 'P0001'; end if;
      end loop;
    end if;

    begin
      insert into public.payment_movements (external_id, order_id, amount_cents, settled_at, created_by)
      values (btrim(p_external_id), o.id, p_amount_cents, p_settled_at, v_uid) returning id into v_mov;
    exception when unique_violation then
      raise exception 'movimiento_ya_usado' using errcode = 'P0001';   -- el mismo movimiento no acredita dos pedidos
    end;
    v_new := 'confirmado';
  else
    if p_reason is null or char_length(btrim(p_reason)) < 5 then raise exception 'motivo_requerido' using errcode = 'P0001'; end if;
    v_new := case p_decision when 'observar' then 'observado'::public.order_status else 'rechazado'::public.order_status end;
  end if;

  update public.orders set status = v_new, updated_at = now() where id = o.id;
  insert into public.reconciliations (order_id, movement_id, decision, reason, decided_by) values (o.id, v_mov, p_decision, nullif(btrim(p_reason), ''), v_uid);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'pedido_' || p_decision, 'order', o.id, jsonb_build_object('status', v_new, 'movement', btrim(p_external_id), 'reason', p_reason));
  -- La emisión de tickets (REQ-06) se agrega en F05 dentro de esta misma transacción.
  return v_new;
end;
$$;
revoke execute on function public.reconcile_order(uuid, text, text, integer, timestamptz, text) from public, anon;
grant execute on function public.reconcile_order(uuid, text, text, integer, timestamptz, text) to authenticated;

-- Cola de conciliación para el personal (incluye el nombre del comprador sin abrir los perfiles).
create function public.conciliation_queue()
returns table (order_id uuid, code text, buyer_name text, event_title text, quantity integer, total_cents integer, status public.order_status, late boolean, created_at timestamptz, declared_at timestamptz, has_proof boolean, last_reason text)
language plpgsql stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin')) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
    select o.id, o.code, p.full_name, e.title,
           (select coalesce(sum(oi.quantity), 0)::integer from public.order_items oi where oi.order_id = o.id),
           o.total_cents, o.status, o.late, o.created_at,
           (select max(pp.declared_at) from public.payment_proofs pp where pp.order_id = o.id),
           exists (select 1 from public.payment_proofs pp where pp.order_id = o.id),
           (select rc.reason from public.reconciliations rc where rc.order_id = o.id order by rc.decided_at desc limit 1)
    from public.orders o
    join public.events e on e.id = o.event_id
    join public.profiles p on p.id = o.user_id
    where (o.status in ('en_revision', 'observado') or (o.status = 'vencido' and o.late))
      and exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id))
    order by o.created_at;
end;
$$;
revoke execute on function public.conciliation_queue() from public, anon;
grant execute on function public.conciliation_queue() to authenticated;

-- ------------------------------------------------------------------ Storage: bucket privado de comprobantes
-- Sin políticas para anon/authenticated: solo el servidor (clave de servicio) sube y firma URLs de vigencia corta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

create trigger orders_touch_updated_at before update on public.orders
  for each row execute function private.touch_updated_at();
