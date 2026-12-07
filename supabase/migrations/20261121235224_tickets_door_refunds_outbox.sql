-- F05 · Tickets con QR de ingreso único, puerta, devoluciones, solicitudes de arrepentimiento y bandeja de correo.
-- REQ-06 (un ticket activo por unidad, atómico, reintento seguro), REQ-07 (un solo ingreso aceptado aunque dos escáneres
-- lean a la vez), REQ-09 (avisos con deduplicación y reintentos), REQ-11 (arrepentimiento sin sesión, devoluciones).
--
-- El ingreso único lo garantiza un índice único parcial (ticket_id) donde resultado = 'aceptado': la base serializa dos
-- inserciones simultáneas, no el código de la aplicación.

-- ------------------------------------------------------------------ tickets
create type public.ticket_status as enum ('activo', 'anulado');

create table public.tickets (
  id         uuid primary key default gen_random_uuid(),
  -- Código opaco del QR: 122 bits aleatorios, sin datos personales ni orden predecible.
  code       text not null unique default ('T' || replace(gen_random_uuid()::text, '-', '')),
  order_id   uuid not null references public.orders (id) on delete restrict,
  event_id   uuid not null references public.events (id) on delete restrict,
  batch_id   uuid not null references public.ticket_batches (id) on delete restrict,
  holder_id  uuid not null references auth.users (id) on delete restrict,
  seq        integer not null check (seq >= 1),            -- «entrada n de m» dentro del pedido
  status     public.ticket_status not null default 'activo',
  issued_at  timestamptz not null default now(),
  voided_at  timestamptz,
  void_reason text,
  unique (order_id, seq)                                   -- exactamente un ticket por unidad
);
create index tickets_holder_idx on public.tickets (holder_id, issued_at desc);
create index tickets_event_idx on public.tickets (event_id) where status = 'activo';
create index tickets_batch_idx on public.tickets (batch_id);

alter table public.tickets enable row level security;
revoke all on table public.tickets from anon, authenticated;
grant select on table public.tickets to authenticated;
create policy tickets_select on public.tickets for select to authenticated using (
  holder_id = (select auth.uid())
  or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
);

-- Emisión idempotente: reintentar no duplica (unique order_id, seq).
create function private.issue_tickets(p_order uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  with ins as (
    insert into public.tickets (order_id, event_id, batch_id, holder_id, seq)
    select o.id, o.event_id, oi.batch_id, o.user_id,
           (row_number() over (order by oi.batch_id, g))::integer
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    cross join lateral generate_series(1, oi.quantity) g
    where o.id = p_order
    on conflict (order_id, seq) do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end;
$$;
revoke all on function private.issue_tickets(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ correo: bandeja persistente
create table public.email_outbox (
  id              uuid primary key default gen_random_uuid(),
  dedupe_key      text not null unique,                    -- el mismo hecho nunca genera dos correos
  to_email        text not null,
  template        text not null,
  payload         jsonb not null default '{}'::jsonb,
  status          text not null default 'pendiente' check (status in ('pendiente', 'enviando', 'enviado', 'fallido')),
  attempts        integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error      text,
  created_at      timestamptz not null default now(),
  sent_at         timestamptz
);
create index email_outbox_pending_idx on public.email_outbox (next_attempt_at) where status in ('pendiente', 'enviando');
alter table public.email_outbox enable row level security;
revoke all on table public.email_outbox from anon, authenticated;
grant select on table public.email_outbox to authenticated;
create policy email_outbox_admin_select on public.email_outbox for select to authenticated using (
  exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
);

create function private.enqueue_email(p_key text, p_user uuid, p_template text, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_email text;
begin
  select u.email into v_email from auth.users u where u.id = p_user;
  if v_email is null then return; end if;
  insert into public.email_outbox (dedupe_key, to_email, template, payload)
  values (p_key, v_email, p_template, p_payload)
  on conflict (dedupe_key) do nothing;
end;
$$;
revoke all on function private.enqueue_email(text, uuid, text, jsonb) from public, anon, authenticated;

-- Solo el servidor (clave de servicio) toma y cierra envíos. `skip locked`: dos procesos no toman el mismo correo.
create function public.claim_emails(p_limit integer default 10)
returns setof public.email_outbox
language sql
security definer
set search_path = ''
as $$
  update public.email_outbox e
     set status = 'enviando', attempts = e.attempts + 1, next_attempt_at = now()
   where e.id in (
     select x.id from public.email_outbox x
      where (x.status = 'pendiente' and x.next_attempt_at <= now())
         or (x.status = 'enviando' and x.next_attempt_at < now() - interval '5 minutes')   -- proceso caído a mitad de envío
      order by x.created_at
      limit greatest(p_limit, 1)
      for update skip locked
   )
  returning e.*
$$;
create function public.finish_email(p_id uuid, p_ok boolean, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_outbox
     set status = case when p_ok then 'enviado' when attempts >= 5 then 'fallido' else 'pendiente' end,
         sent_at = case when p_ok then now() else sent_at end,
         last_error = case when p_ok then null else left(p_error, 300) end,
         next_attempt_at = now() + (attempts * attempts) * interval '1 minute'      -- espera creciente: 1, 4, 9, 16 min
   where id = p_id and status = 'enviando'
$$;
revoke execute on function public.claim_emails(integer) from public, anon, authenticated;
revoke execute on function public.finish_email(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.claim_emails(integer) to service_role;
grant execute on function public.finish_email(uuid, boolean, text) to service_role;

-- ------------------------------------------------------------------ decisiones → tickets y avisos (misma transacción)
alter table public.reconciliations drop constraint reconciliations_decision_check;
alter table public.reconciliations add constraint reconciliations_decision_check check (decision in ('confirmar', 'observar', 'rechazar', 'devolver'));

create function private.on_reconciliation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare o public.orders%rowtype; v_title text; v_qty integer;
begin
  select * into o from public.orders where id = new.order_id;
  select e.title into v_title from public.events e where e.id = o.event_id;
  select coalesce(sum(oi.quantity), 0) into v_qty from public.order_items oi where oi.order_id = o.id;

  if new.decision = 'confirmar' then
    perform private.issue_tickets(o.id);          -- confirmación + consumo de reserva + emisión: una sola transacción
  end if;
  perform private.enqueue_email(
    'rec:' || new.id, o.user_id,
    case new.decision when 'confirmar' then 'pago_confirmado' when 'observar' then 'pedido_observado' when 'rechazar' then 'pedido_rechazado' else 'pedido_devuelto' end,
    jsonb_build_object('code', o.code, 'event', v_title, 'quantity', v_qty, 'total_cents', o.total_cents, 'reason', new.reason)
  );
  return new;
end;
$$;
revoke all on function private.on_reconciliation() from public, anon, authenticated;
create trigger reconciliations_after_insert after insert on public.reconciliations
  for each row execute function private.on_reconciliation();

create function private.on_payment_proof()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare o public.orders%rowtype; v_title text;
begin
  select * into o from public.orders where id = new.order_id;
  select e.title into v_title from public.events e where e.id = o.event_id;
  perform private.enqueue_email('proof:' || new.id, o.user_id, 'comprobante_recibido',
    jsonb_build_object('code', o.code, 'event', v_title, 'total_cents', o.total_cents));
  return new;
end;
$$;
revoke all on function private.on_payment_proof() from public, anon, authenticated;
create trigger payment_proofs_after_insert after insert on public.payment_proofs
  for each row execute function private.on_payment_proof();

-- Pedidos ya confirmados antes de F05 (si los hubiera) reciben sus tickets.
select private.issue_tickets(id) from public.orders where status = 'confirmado';

-- ------------------------------------------------------------------ devolución y cancelación
create function public.refund_order(p_order_id uuid, p_reason text)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  o     public.orders%rowtype;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then raise exception 'motivo_requerido' using errcode = 'P0001'; end if;
  if o.status = 'devuelto' then return o.status; end if;                                  -- reintento seguro
  if o.status not in ('confirmado', 'en_revision', 'observado') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if exists (select 1 from public.scans sc join public.tickets t on t.id = sc.ticket_id where t.order_id = o.id and sc.result = 'aceptado') then
    raise exception 'tickets_usados' using errcode = 'P0001';                              -- ya ingresaron: no se anula en silencio
  end if;

  -- Los tickets se invalidan y se conserva el historial (no se borran).
  update public.tickets set status = 'anulado', voided_at = now(), void_reason = btrim(p_reason) where order_id = o.id and status = 'activo';
  update public.orders set status = 'devuelto', updated_at = now() where id = o.id;
  insert into public.reconciliations (order_id, decision, reason, decided_by) values (o.id, 'devolver', btrim(p_reason), v_uid);
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'pedido_devuelto', 'order', o.id, jsonb_build_object('reason', p_reason));
  return 'devuelto';
end;
$$;
revoke execute on function public.refund_order(uuid, text) from public, anon;
grant execute on function public.refund_order(uuid, text) to authenticated;

-- El comprador puede cancelar su reserva mientras no haya mandado comprobante: libera el cupo.
create function public.cancel_my_order(p_order_id uuid)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); o public.orders%rowtype;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id and user_id = v_uid for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if o.status = 'cancelado' then return o.status; end if;
  if o.status not in ('reservado', 'vencido') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.orders set status = 'cancelado', updated_at = now() where id = o.id;
  insert into public.audit_log (actor, action, entity, entity_id) values (v_uid, 'pedido_cancelado', 'order', o.id);
  return 'cancelado';
end;
$$;
revoke execute on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated;

-- ------------------------------------------------------------------ puerta
create type public.scan_result as enum ('aceptado', 'ya_usado', 'invalido', 'anulado', 'evento_incorrecto');

create table public.scans (
  id          bigint generated always as identity primary key,
  ticket_id   uuid references public.tickets (id),
  event_id    uuid not null references public.events (id),
  operator_id uuid not null references auth.users (id),
  result      public.scan_result not null,
  scanned_at  timestamptz not null default now()
);
-- LA garantía de ingreso único: a lo sumo un escaneo aceptado por ticket, decidido por la base.
create unique index scans_one_accepted_per_ticket on public.scans (ticket_id) where result = 'aceptado';
create index scans_event_idx on public.scans (event_id, scanned_at desc);
create index scans_ticket_idx on public.scans (ticket_id);

alter table public.scans enable row level security;
revoke all on table public.scans from anon, authenticated;
grant select on table public.scans to authenticated;
create policy scans_select_admin on public.scans for select to authenticated using (
  exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'admin')
);

-- Valida un código en la puerta. Devuelve solo lo mínimo para admitir: sin nombres ni correos.
create function public.validate_ticket(p_event_id uuid, p_code text)
returns table (outcome public.scan_result, first_scanned_at timestamptz, ticket_seq integer, ticket_total integer, type_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  t      public.tickets%rowtype;
  v_scan bigint;
  v_res  public.scan_result;
  v_first timestamptz;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('door', 'admin') and (s.event_id is null or s.event_id = p_event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  p_code := btrim(coalesce(p_code, ''));
  if p_code = '' or char_length(p_code) > 80 then v_res := 'invalido'; end if;

  if v_res is null then select * into t from public.tickets where code = p_code; end if;
  if v_res is null and t.id is null then v_res := 'invalido'; end if;

  if v_res = 'invalido' then
    insert into public.scans (ticket_id, event_id, operator_id, result) values (null, p_event_id, v_uid, 'invalido');
    return query select 'invalido'::public.scan_result, null::timestamptz, null::integer, null::integer, null::text;
    return;
  end if;

  if t.event_id <> p_event_id then v_res := 'evento_incorrecto';
  elsif t.status = 'anulado' then v_res := 'anulado';
  end if;

  if v_res is null then
    insert into public.scans (ticket_id, event_id, operator_id, result) values (t.id, p_event_id, v_uid, 'aceptado')
    on conflict (ticket_id) where result = 'aceptado' do nothing
    returning id into v_scan;
    if v_scan is not null then
      v_res := 'aceptado';
    else
      v_res := 'ya_usado';
      select min(sc.scanned_at) into v_first from public.scans sc where sc.ticket_id = t.id and sc.result = 'aceptado';
      insert into public.scans (ticket_id, event_id, operator_id, result) values (t.id, p_event_id, v_uid, 'ya_usado');
    end if;
  else
    insert into public.scans (ticket_id, event_id, operator_id, result) values (t.id, p_event_id, v_uid, v_res);
  end if;

  return query
    select v_res, v_first, t.seq,
           (select count(*)::integer from public.tickets x where x.order_id = t.order_id),
           (select tt.name from public.ticket_batches b join public.ticket_types tt on tt.id = b.ticket_type_id where b.id = t.batch_id);
end;
$$;
revoke execute on function public.validate_ticket(uuid, text) from public, anon;
grant execute on function public.validate_ticket(uuid, text) to authenticated;

create function public.door_stats(p_event_id uuid)
returns table (entered_n integer, total_n integer)
language plpgsql stable
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('door', 'admin') and (s.event_id is null or s.event_id = p_event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query select
    (select count(*)::integer from public.scans sc where sc.event_id = p_event_id and sc.result = 'aceptado'),
    (select count(*)::integer from public.tickets t where t.event_id = p_event_id and t.status = 'activo');
end;
$$;
revoke execute on function public.door_stats(uuid) from public, anon;
grant execute on function public.door_stats(uuid) to authenticated;

-- ------------------------------------------------------------------ arrepentimiento (REQ-11): público y sin registro
create table public.regret_requests (
  id          uuid primary key default gen_random_uuid(),
  reference   text not null check (char_length(btrim(reference)) between 3 and 120),
  detail      text check (detail is null or char_length(detail) <= 1000),
  status      text not null default 'nueva' check (status in ('nueva', 'en_curso', 'resuelta')),
  resolution  text,
  handled_by  uuid references auth.users (id),
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index regret_requests_status_idx on public.regret_requests (status, created_at desc);
alter table public.regret_requests enable row level security;
revoke all on table public.regret_requests from anon, authenticated;
grant select on table public.regret_requests to authenticated;
create policy regret_requests_staff_select on public.regret_requests for select to authenticated using (
  exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin'))
);

-- Cualquiera puede enviar una solicitud; la limitación de frecuencia por origen la aplica el servidor.
create function public.submit_regret(p_reference text, p_detail text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if p_reference is null or char_length(btrim(p_reference)) < 3 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.regret_requests (reference, detail) values (left(btrim(p_reference), 120), nullif(left(btrim(coalesce(p_detail, '')), 1000), ''))
  returning id into v_id;
  insert into public.audit_log (actor, action, entity, entity_id) values (null, 'arrepentimiento_recibido', 'regret_request', v_id);
  return v_id;
end;
$$;
revoke execute on function public.submit_regret(text, text) from public;
grant execute on function public.submit_regret(text, text) to anon, authenticated;

create function public.update_regret(p_id uuid, p_status text, p_resolution text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin')) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_status not in ('nueva', 'en_curso', 'resuelta') then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  if p_status = 'resuelta' and char_length(btrim(coalesce(p_resolution, ''))) < 5 then raise exception 'motivo_requerido' using errcode = 'P0001'; end if;
  update public.regret_requests set status = p_status, resolution = nullif(btrim(coalesce(p_resolution, '')), ''), handled_by = v_uid, handled_at = now() where id = p_id;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail) values (v_uid, 'arrepentimiento_' || p_status, 'regret_request', p_id, jsonb_build_object('resolution', p_resolution));
end;
$$;
revoke execute on function public.update_regret(uuid, text, text) from public, anon;
grant execute on function public.update_regret(uuid, text, text) to authenticated;
