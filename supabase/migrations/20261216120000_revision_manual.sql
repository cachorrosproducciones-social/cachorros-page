-- Revisión manual en el panel (2026-12-15). Corrige tres casos que la verificación con Mercado Pago dejó a la vista.
--
-- 1. Un pedido cuyo cupo se liberó porque nunca llegó el archivo desaparecía del panel, aunque la persona hubiera transferido.
--    Ahora sigue en «Pendientes» hasta que alguien lo confirme o lo rechace.
-- 2. «Observar» un pedido vencido volvía a ocupar el cupo sin comprobar que quedara lugar (se podía vender de más).
-- 3. Después de una observación, el comprobante corregido no se podía guardar si se enviaba por la verificación. La
--    observación abre una vuelta nueva: el archivo anterior ya no cuenta (ni para reintentar ni para el plazo) y los
--    intentos de verificación vuelven a cero.

create or replace function private.staff_orders_base(p_uid uuid, p_search text, p_event uuid, p_from date, p_to date)
returns table (order_id uuid, code text, buyer_name text, buyer_email text, event_id uuid, event_title text, quantity integer, total_cents integer,
               status text, late boolean, created_at timestamptz, expires_at timestamptz, declared_at timestamptz, has_proof boolean, last_reason text,
               operation_id text, movement_id text, confirmed_at timestamptz, tickets integer, entered integer, section text, section_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select x.order_id, x.code, x.buyer_name, x.buyer_email, x.event_id, x.event_title, x.quantity, x.total_cents, x.status, x.late, x.created_at, x.expires_at,
         x.declared_at, x.has_proof, x.last_reason, x.operation_id, x.movement_id, x.confirmed_at, x.tickets, x.entered, x.section, x.section_at
  from (
    select b.*,
           case when b.status in ('reservado', 'en_revision', 'observado')
                  -- vencido: con comprobante tardío, o liberado porque nunca llegó el archivo de una verificación sin resolver
                  or (b.status = 'vencido' and (b.late or exists (select 1 from public.payment_checks c where c.order_id = b.order_id and c.state <> 'resuelto'))) then 'pendientes'
                when b.status = 'confirmado' then 'confirmados' end as section,
           case when b.status = 'confirmado' then coalesce(b.confirmed_at, b.created_at) else b.created_at end as section_at
    from (
      select o.id as order_id, o.code, p.full_name as buyer_name, u.email::text as buyer_email, o.event_id, e.title as event_title,
             (select coalesce(sum(oi.quantity), 0)::integer from public.order_items oi where oi.order_id = o.id) as quantity,
             o.total_cents, o.status::text as status, o.late, o.created_at, o.expires_at,
             (select max(pp.declared_at) from public.payment_proofs pp where pp.order_id = o.id) as declared_at,
             exists (select 1 from public.payment_proofs pp where pp.order_id = o.id) as has_proof,
             (select rc.reason from public.reconciliations rc where rc.order_id = o.id order by rc.decided_at desc limit 1) as last_reason,
             (select pp.operation_id from public.payment_proofs pp where pp.order_id = o.id order by pp.created_at desc limit 1) as operation_id,
             (select pm.external_id from public.payment_movements pm where pm.order_id = o.id) as movement_id,
             (select rc.decided_at from public.reconciliations rc where rc.order_id = o.id and rc.decision = 'confirmar' order by rc.decided_at desc limit 1) as confirmed_at,
             (select count(*)::integer from public.tickets t where t.order_id = o.id and t.status = 'activo') as tickets,
             (select count(distinct sc.ticket_id)::integer from public.scans sc join public.tickets t on t.id = sc.ticket_id where t.order_id = o.id and sc.result = 'aceptado') as entered
      from public.orders o
      join public.events e on e.id = o.event_id
      left join public.profiles p on p.id = o.user_id
      left join auth.users u on u.id = o.user_id
      where exists (select 1 from public.staff_roles s where s.user_id = p_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id))
        and (p_event is null or o.event_id = p_event)
    ) b
  ) x
  where x.section is not null
    and (p_from is null or (x.section_at at time zone 'America/Argentina/Cordoba')::date >= p_from)
    and (p_to is null or (x.section_at at time zone 'America/Argentina/Cordoba')::date <= p_to)
    and (btrim(coalesce(p_search, '')) = ''
         or position(lower(btrim(p_search)) in lower(x.code)) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.buyer_name, ''))) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.buyer_email, ''))) > 0
         or position(lower(btrim(p_search)) in lower(x.event_title)) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.operation_id, ''))) > 0
         or position(lower(btrim(p_search)) in lower(coalesce(x.movement_id, ''))) > 0
         -- un importe: «12000», «12.000» o «$ 12.000»
         or (btrim(p_search) ~ '^[$[:space:]0-9.]+$' and length(regexp_replace(p_search, '[^0-9]', '', 'g')) between 1 and 9
             and x.total_cents = regexp_replace(p_search, '[^0-9]', '', 'g')::bigint * 100));
$$;

create or replace function public.reconcile_order(p_order_id uuid, p_decision text, p_external_id text default null, p_amount_cents integer default null, p_settled_at timestamptz default null, p_reason text default null)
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
  v_ext  text := nullif(btrim(coalesce(p_external_id, '')), '');
  v_why  text := nullif(btrim(coalesce(p_reason, '')), '');
  r      record;
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if p_decision not in ('confirmar', 'observar', 'rechazar') then raise exception 'decision_invalida' using errcode = 'P0001'; end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'pedido_inexistente' using errcode = 'P0001'; end if;

  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role in ('payments', 'admin') and (s.event_id is null or s.event_id = o.event_id)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  -- Reintento seguro (doble clic, red que reintenta): confirmar un pedido ya confirmado no duplica nada.
  if o.status = 'confirmado' and p_decision = 'confirmar' then
    if v_ext is null or exists (select 1 from public.payment_movements m where m.order_id = o.id and m.external_id = v_ext) then return o.status; end if;
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  if o.status not in ('en_revision', 'observado', 'vencido') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;

  -- Cupo liberado: confirmar u observar lo vuelve a ocupar, así que solo se puede si todavía alcanza.
  if o.status = 'vencido' and p_decision in ('confirmar', 'observar') then
    perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
    for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
      if r.quota - private.batch_held(r.batch_id) < r.quantity then raise exception 'sin_cupo' using errcode = 'P0001'; end if;
    end loop;
  end if;

  if p_decision = 'confirmar' then

    if v_ext is not null then      -- movimiento informado (opcional): mismas reglas que antes
      if char_length(v_ext) < 4 or p_settled_at is null then raise exception 'movimiento_incompleto' using errcode = 'P0001'; end if;
      if p_amount_cents is distinct from o.total_cents then raise exception 'importe_distinto' using errcode = 'P0001'; end if;
      begin
        insert into public.payment_movements (external_id, order_id, amount_cents, settled_at, created_by)
        values (v_ext, o.id, p_amount_cents, p_settled_at, v_uid) returning id into v_mov;
      exception when unique_violation then
        raise exception 'movimiento_ya_usado' using errcode = 'P0001';   -- el mismo movimiento no acredita dos pedidos
      end;
    end if;
    v_new := 'confirmado';
  else
    v_new := case p_decision when 'observar' then 'observado'::public.order_status else 'rechazado'::public.order_status end;
  end if;

  update public.orders set status = v_new, updated_at = now() where id = o.id;
  insert into public.reconciliations (order_id, movement_id, decision, reason, decided_by) values (o.id, v_mov, p_decision, v_why, v_uid);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'pedido_' || p_decision, 'order', o.id, jsonb_build_object('status', v_new, 'movement', v_ext, 'reason', v_why));
  return v_new;
end;
$$;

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
       -- sin archivo DESDE LA ÚLTIMA DECISIÓN: después de una observación hay que poder guardar el corregido
       and not exists (select 1 from public.payment_proofs p where p.order_id = o.id
                        and p.created_at > coalesce((select max(rc.decided_at) from public.reconciliations rc where rc.order_id = o.id), '-infinity'::timestamptz))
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

create or replace function public.submit_payment_check(p_order_id uuid, p_operation_ids text[], p_amount_cents integer default null, p_receipt_date text default null, p_source text default 'manual')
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
     or (o.status = 'en_revision' and exists (select 1 from public.payment_proofs p where p.order_id = o.id
                                              and p.created_at > coalesce((select max(rc.decided_at) from public.reconciliations rc where rc.order_id = o.id), '-infinity'::timestamptz))) then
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

create or replace function private.close_payment_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payment_checks set state = 'resuelto', attempts = case when new.decision = 'observar' then 0 else attempts end where order_id = new.order_id;
  return new;
end;
$$;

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
       and not exists (select 1 from public.payment_proofs p where p.order_id = o.id
                        and p.created_at > coalesce((select max(rc.decided_at) from public.reconciliations rc where rc.order_id = o.id), '-infinity'::timestamptz))
    returning o.id
  )
  select count(*) into m from released;
  return n + m;
end;
$$;
