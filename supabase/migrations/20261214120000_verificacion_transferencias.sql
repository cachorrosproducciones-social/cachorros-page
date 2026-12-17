-- Verificación de transferencias con Mercado Pago (decisiones del propietario, 2026-12-14).
--
-- El comprobante se lee en el navegador y NO se guarda: llegan solo sus números de operación, importe y fecha. El servidor
-- busca el pago en Mercado Pago. El archivo se pide únicamente en las excepciones y se borra 30 días después de resolverlas.
--
-- Estados de la verificación: buscando → (sugerido | excepcion) → resuelto.
--   sugerido : se encontró el pago pero la confirmación automática está apagada (modo sombra): confirma una persona.
--   excepcion: no se pudo resolver sola. Se pide el archivo con un plazo; vencido ese plazo sin archivo, se libera el cupo.

-- Una decisión automática no tiene persona: queda registrada con decided_by / created_by vacíos (y actor vacío en auditoría).
alter table public.reconciliations alter column decided_by drop not null;
alter table public.payment_movements alter column created_by drop not null;

create table public.payment_checks (
  order_id             uuid primary key references public.orders (id) on delete cascade,
  operation_ids        text[] not null default '{}',
  receipt_amount_cents integer check (receipt_amount_cents is null or receipt_amount_cents > 0),
  receipt_date         text check (receipt_date is null or receipt_date ~ '^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$'),
  source               text not null default 'manual' check (source in ('lectura', 'manual')),
  state                text not null check (state in ('buscando', 'sugerido', 'excepcion', 'resuelto')),
  reason               text check (reason is null or reason in ('sin_numero', 'sin_coincidencia', 'importe_distinto', 'varias_coincidencias', 'operacion_usada', 'sin_cupo')),
  candidates           jsonb not null default '[]'::jsonb,
  would_confirm        text,                       -- modo sombra: qué pago habría confirmado (para medir falsos positivos)
  attempts             integer not null default 0,
  deadline_at          timestamptz not null,       -- hasta cuándo se busca antes de pasar a excepción
  proof_deadline_at    timestamptz,                -- hasta cuándo se espera el archivo
  last_checked_at      timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index payment_checks_state_idx on public.payment_checks (state, created_at) where state <> 'resuelto';

alter table public.payment_checks enable row level security;
revoke all on table public.payment_checks from anon, authenticated;
grant select on table public.payment_checks to authenticated;
grant select, update on table public.payment_checks to service_role;
create policy payment_checks_select on public.payment_checks for select to authenticated using (
  exists (
    select 1 from public.orders o
    where o.id = payment_checks.order_id
      and (o.user_id = (select auth.uid()) or exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)))
  )
);
create trigger payment_checks_touch_updated_at before update on public.payment_checks
  for each row execute function private.touch_updated_at();

-- ------------------------------------------------------------------ el comprador envía los datos leídos
create function public.submit_payment_check(p_order_id uuid, p_operation_ids text[], p_amount_cents integer default null, p_receipt_date text default null, p_source text default 'manual')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  o        public.orders%rowtype;
  c        public.payment_checks%rowtype;
  v_ids    text[];
  v_late   boolean;
  v_fits   boolean := true;
  v_state  text := 'buscando';
  v_reason text;
  r        record;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;

  select * into o from public.orders where id = p_order_id and user_id = v_uid for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if o.status not in ('reservado', 'vencido', 'observado', 'en_revision')
     or (o.status = 'en_revision' and exists (select 1 from public.payment_proofs p where p.order_id = o.id)) then
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;

  select * into c from public.payment_checks where order_id = o.id;
  if c.attempts >= 5 then raise exception 'demasiados_intentos' using errcode = 'P0001'; end if;

  select coalesce(array_agg(x.id), '{}') into v_ids
  from (
    select distinct upper(regexp_replace(i, '[^0-9A-Za-z]', '', 'g')) as id
    from unnest(coalesce(p_operation_ids, '{}')) as i
    limit 6
  ) x
  where x.id ~ '^[0-9A-Z]{4,40}$';

  v_late := o.status = 'vencido' or (o.status = 'reservado' and o.expires_at <= now());
  if v_late then
    perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
    for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
      if r.quota - private.batch_held(r.batch_id) < r.quantity then v_fits := false; end if;
    end loop;
  end if;

  if not v_fits then v_state := 'excepcion'; v_reason := 'sin_cupo';
  elsif cardinality(v_ids) = 0 then v_state := 'excepcion'; v_reason := 'sin_numero';
  end if;

  update public.orders
     set status = case when v_fits then 'en_revision'::public.order_status else 'vencido'::public.order_status end,
         late = o.late or v_late, updated_at = now()
   where id = o.id;

  insert into public.payment_checks (order_id, operation_ids, receipt_amount_cents, receipt_date, source, state, reason, attempts, deadline_at, proof_deadline_at)
  values (o.id, v_ids, p_amount_cents, p_receipt_date, p_source, v_state, v_reason, 1, now() + interval '30 minutes',
          case when v_state = 'excepcion' then now() + interval '24 hours' end)
  on conflict (order_id) do update
     set operation_ids = excluded.operation_ids, receipt_amount_cents = excluded.receipt_amount_cents, receipt_date = excluded.receipt_date,
         source = excluded.source, state = excluded.state, reason = excluded.reason, candidates = '[]'::jsonb, would_confirm = null,
         attempts = public.payment_checks.attempts + 1, deadline_at = excluded.deadline_at, proof_deadline_at = excluded.proof_deadline_at;

  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'comprobante_leido', 'order', o.id, jsonb_build_object('late', v_late, 'state', v_state, 'numbers', cardinality(v_ids), 'source', p_source));
  return v_state;
end;
$$;
revoke execute on function public.submit_payment_check(uuid, text[], integer, text, text) from public, anon;
grant execute on function public.submit_payment_check(uuid, text[], integer, text, text) to authenticated;

-- ------------------------------------------------------------------ confirmación automática (solo el servidor)
-- El servidor ya comprobó contra Mercado Pago que el pago existe; acá se vuelven a exigir importe, fecha, un solo uso y cupo.
-- Las entradas y el aviso salen del disparador de «reconciliations», igual que en la confirmación manual.
create function public.auto_confirm_order(p_order_id uuid, p_external_id text, p_amount_cents integer, p_settled_at timestamptz)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  o     public.orders%rowtype;
  v_mov uuid;
  r     record;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;
  if o.status = 'confirmado' then return o.status; end if;
  if o.status not in ('en_revision', 'vencido') or not exists (select 1 from public.payment_checks c where c.order_id = o.id) then
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  if p_external_id is null or char_length(btrim(p_external_id)) < 4 or p_settled_at is null or p_settled_at < o.created_at - interval '5 minutes' then
    raise exception 'movimiento_incompleto' using errcode = 'P0001';
  end if;
  if p_amount_cents is distinct from o.total_cents then raise exception 'importe_distinto' using errcode = 'P0001'; end if;

  if o.status = 'vencido' then
    perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
    for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
      if r.quota - private.batch_held(r.batch_id) < r.quantity then raise exception 'sin_cupo' using errcode = 'P0001'; end if;
    end loop;
  end if;

  begin
    insert into public.payment_movements (external_id, order_id, amount_cents, settled_at, created_by)
    values (btrim(p_external_id), o.id, p_amount_cents, p_settled_at, null) returning id into v_mov;
  exception when unique_violation then
    raise exception 'movimiento_ya_usado' using errcode = 'P0001';
  end;

  update public.orders set status = 'confirmado', updated_at = now() where id = o.id;
  insert into public.reconciliations (order_id, movement_id, decision, reason, decided_by) values (o.id, v_mov, 'confirmar', null, null);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (null, 'pedido_confirmar_automatico', 'order', o.id, jsonb_build_object('movement', btrim(p_external_id)));
  return 'confirmado';
end;
$$;
revoke execute on function public.auto_confirm_order(uuid, text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.auto_confirm_order(uuid, text, integer, timestamptz) to service_role;

-- Cualquier decisión (manual o automática) cierra la verificación.
create function private.close_payment_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payment_checks set state = 'resuelto' where order_id = new.order_id;
  return new;
end;
$$;
revoke all on function private.close_payment_check() from public, anon, authenticated;
create trigger reconciliations_close_check after insert on public.reconciliations
  for each row execute function private.close_payment_check();

-- ------------------------------------------------------------------ plazos (se aplican al leer pedidos, sin depender de un programador)
create or replace function private.expire_stale_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer; m integer;
begin
  with gone as (
    update public.orders set status = 'vencido', updated_at = now()
    where status = 'reservado' and expires_at <= now()
    returning id
  )
  select count(*) into n from gone;

  -- Pasó el tiempo de búsqueda: se pide el archivo.
  update public.payment_checks
     set state = 'excepcion', reason = 'sin_coincidencia', proof_deadline_at = now() + interval '24 hours'
   where state = 'buscando' and deadline_at <= now();

  -- No llegó el archivo en plazo: se libera el cupo (la persona todavía puede enviarlo como envío tardío).
  with released as (
    update public.orders o set status = 'vencido', updated_at = now()
     where o.status = 'en_revision'
       and exists (select 1 from public.payment_checks c where c.order_id = o.id and c.state = 'excepcion' and c.proof_deadline_at <= now())
       and not exists (select 1 from public.payment_proofs p where p.order_id = o.id)
    returning o.id
  )
  select count(*) into m from released;
  return n + m;
end;
$$;
grant execute on function public.expire_stale_orders() to service_role;

-- ------------------------------------------------------------------ el archivo, solo en las excepciones
-- Igual que antes, y además admite un pedido «en revisión» que se está verificando y todavía no tiene archivo.
create or replace function public.attach_payment_proof(p_order_id uuid, p_storage_path text, p_mime_type text, p_size_bytes integer, p_declared_at timestamptz default null, p_operation_id text default null)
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
  if o.status not in ('reservado', 'vencido', 'observado') and not (
       o.status = 'en_revision'
       and exists (select 1 from public.payment_checks c where c.order_id = o.id and c.state <> 'resuelto')
       and not exists (select 1 from public.payment_proofs p where p.order_id = o.id)
     ) then
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;

  v_late := o.status = 'vencido' or (o.status = 'reservado' and o.expires_at <= now());

  if v_late then
    perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
    for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
      if r.quota - private.batch_held(r.batch_id) < r.quantity then v_fits := false; end if;
    end loop;
    v_new := case when v_fits then 'en_revision'::public.order_status else 'vencido'::public.order_status end;
  else
    v_new := 'en_revision';
  end if;

  insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes, declared_at, operation_id)
  values (o.id, p_storage_path, p_mime_type, p_size_bytes, p_declared_at, nullif(btrim(coalesce(p_operation_id, '')), ''));

  update public.orders set status = v_new, late = o.late or v_late, updated_at = now() where id = o.id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'comprobante_recibido', 'order', o.id, jsonb_build_object('late', v_late, 'status', v_new, 'mime', p_mime_type, 'size', p_size_bytes));
  return v_new;
end;
$$;

-- ------------------------------------------------------------------ retención
-- Solo cambia para los pedidos que pasaron por la verificación (`payment_checks`): resueltos, el archivo se borra 30 días
-- después de la decisión. El resto sigue igual que antes (los de compras confirmadas se conservan).
create or replace function public.claim_stale_proofs(p_days integer, p_limit integer default 50)
returns table (proof_id uuid, storage_path text)
language sql
security definer
set search_path = ''
as $$
  select pp.id, pp.storage_path
  from public.payment_proofs pp join public.orders o on o.id = pp.order_id
  where (o.status in ('confirmado', 'rechazado', 'devuelto')
         and exists (select 1 from public.payment_checks c where c.order_id = o.id)
         and (select max(r.decided_at) from public.reconciliations r where r.order_id = o.id) < now() - interval '30 days')
     or (pp.created_at < now() - make_interval(days => p_days)
         and (o.status in ('rechazado', 'cancelado') or (o.status = 'vencido' and not o.late))
         and not exists (select 1 from public.payment_movements m where m.order_id = o.id))
  order by pp.created_at
  limit greatest(p_limit, 1)
$$;
