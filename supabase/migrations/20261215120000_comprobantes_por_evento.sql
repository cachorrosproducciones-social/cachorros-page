-- Comprobantes guardados y su retención (decisiones del propietario, 2026-12-15).
--
-- 1. El archivo se guarda cuando el pago no se confirma al momento y también cuando se confirmó solo por importe.
-- 2. Se borra 30 días después del evento, solo de eventos ya finalizados: nunca de uno próximo o en curso. Reemplaza las
--    reglas anteriores (30 días después de resolver / 90 días para pedidos nunca confirmados).

-- Igual que antes, y además admite adjuntar a un pedido ya confirmado POR IMPORTE, sin cambiar su estado.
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

  if o.status = 'confirmado'
     and exists (select 1 from public.payment_checks c where c.order_id = o.id and c.would_confirm like 'importe:%')
     and not exists (select 1 from public.payment_proofs p where p.order_id = o.id) then
    insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes, declared_at, operation_id)
    values (o.id, p_storage_path, p_mime_type, p_size_bytes, p_declared_at, nullif(btrim(coalesce(p_operation_id, '')), ''));
    insert into public.audit_log (actor, action, entity, entity_id, detail)
    values (v_uid, 'comprobante_recibido', 'order', o.id, jsonb_build_object('status', o.status, 'mime', p_mime_type, 'size', p_size_bytes, 'confirmed_by_amount', true));
    return o.status;
  end if;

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

-- Sin el aviso «comprobante recibido» cuando el pedido ya está confirmado (ya salió el de pago confirmado).
create or replace function private.on_payment_proof()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare o public.orders%rowtype; v_title text;
begin
  select * into o from public.orders where id = new.order_id;
  if o.status = 'confirmado' then return new; end if;
  select e.title into v_title from public.events e where e.id = o.event_id;
  perform private.enqueue_email('proof:' || new.id, o.user_id, 'comprobante_recibido',
    jsonb_build_object('code', o.code, 'event', v_title, 'total_cents', o.total_cents));
  return new;
end;
$$;

-- p_days = días DESPUÉS DEL EVENTO. Con el mínimo de 1 día, un evento que todavía está pasando nunca entra.
create or replace function public.claim_stale_proofs(p_days integer, p_limit integer default 50)
returns table (proof_id uuid, storage_path text)
language sql
security definer
set search_path = ''
as $$
  select pp.id, pp.storage_path
  from public.payment_proofs pp
  join public.orders o on o.id = pp.order_id
  join public.events e on e.id = o.event_id
  where e.starts_at < now() - make_interval(days => greatest(p_days, 1))
  order by e.starts_at, pp.created_at
  limit greatest(p_limit, 1)
$$;
