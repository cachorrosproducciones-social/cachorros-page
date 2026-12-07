-- F06 · Límite de frecuencia compartido, retención de comprobantes abandonados y número de operación declarado.
--
-- Límite de frecuencia: la contabilidad vive en Postgres, no en la memoria de un proceso. Funciona igual con una instancia
-- (Docker), varias, o funciones sin estado (Netlify). Ventana fija por clave, un UPSERT atómico por pedido.
-- Retención: solo comprobantes de pedidos que NUNCA se confirmaron (rechazados, cancelados, vencidos sin envío tardío).
-- Los de pedidos confirmados o devueltos se conservan hasta que el propietario defina el plazo legal.

-- ------------------------------------------------------------------ límite de frecuencia
create table public.rate_limits (
  key          text primary key check (char_length(key) <= 200),
  window_start timestamptz not null default now(),
  hits         integer not null default 0
);
alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from anon, authenticated;   -- sin acceso desde el cliente

-- Devuelve true si la solicitud entra dentro del cupo de la ventana. Solo el servidor (clave de servicio) la llama.
create function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_hits integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;
revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- Limpieza de claves vencidas (la llama el programador).
create function public.purge_rate_limits(p_older_than_seconds integer default 86400)
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (delete from public.rate_limits where window_start < now() - make_interval(secs => p_older_than_seconds) returning 1)
  select count(*)::integer from gone
$$;
revoke execute on function public.purge_rate_limits(integer) from public, anon, authenticated;
grant execute on function public.purge_rate_limits(integer) to service_role;

-- ------------------------------------------------------------------ retención de comprobantes abandonados
create function public.claim_stale_proofs(p_days integer, p_limit integer default 50)
returns table (proof_id uuid, storage_path text)
language sql
security definer
set search_path = ''
as $$
  select pp.id, pp.storage_path
  from public.payment_proofs pp join public.orders o on o.id = pp.order_id
  where pp.created_at < now() - make_interval(days => p_days)
    and (o.status in ('rechazado', 'cancelado') or (o.status = 'vencido' and not o.late))
    and not exists (select 1 from public.payment_movements m where m.order_id = o.id)
  order by pp.created_at
  limit greatest(p_limit, 1)
$$;
create function public.delete_stale_proof(p_proof_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.payment_proofs where id = p_proof_id;
  insert into public.audit_log (actor, action, entity, entity_id) values (null, 'comprobante_eliminado_por_retencion', 'payment_proof', p_proof_id);
end;
$$;
revoke execute on function public.claim_stale_proofs(integer, integer) from public, anon, authenticated;
revoke execute on function public.delete_stale_proof(uuid) from public, anon, authenticated;
grant execute on function public.claim_stale_proofs(integer, integer) to service_role;
grant execute on function public.delete_stale_proof(uuid) to service_role;

-- ------------------------------------------------------------------ número de operación declarado (REQ-05/REQ-10)
-- Identificador que el comprador copia de su comprobante. Es la clave de una eventual coincidencia inequívoca con el
-- movimiento real; NO prueba nada por sí solo: la decisión sigue siendo de una persona (o de una regla explícita y auditable).
alter table public.payment_proofs add column operation_id text check (operation_id is null or operation_id ~ '^[0-9A-Za-z._-]{4,40}$');

drop function public.attach_payment_proof(uuid, text, text, integer, timestamptz);
create function public.attach_payment_proof(p_order_id uuid, p_storage_path text, p_mime_type text, p_size_bytes integer, p_declared_at timestamptz default null, p_operation_id text default null)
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
revoke execute on function public.attach_payment_proof(uuid, text, text, integer, timestamptz, text) from public, anon;
grant execute on function public.attach_payment_proof(uuid, text, text, integer, timestamptz, text) to authenticated;

-- La cola de conciliación ahora trae el número de operación declarado y la fecha de reserva (para cotejar con el reporte).
drop function public.conciliation_queue();
create function public.conciliation_queue()
returns table (order_id uuid, code text, buyer_name text, event_title text, quantity integer, total_cents integer, status public.order_status, late boolean, created_at timestamptz, declared_at timestamptz, has_proof boolean, last_reason text, operation_id text)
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
           (select rc.reason from public.reconciliations rc where rc.order_id = o.id order by rc.decided_at desc limit 1),
           (select pp.operation_id from public.payment_proofs pp where pp.order_id = o.id order by pp.created_at desc limit 1)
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
