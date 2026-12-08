-- Decisión del propietario (2026-12-07): el detalle del pedido ya no pide el «cotejo con la cuenta» (ID del movimiento, monto y
-- fecha asentada) ni una justificación. Confirmar, observar o rechazar es una decisión directa de quien revisa el comprobante.
--
-- - El movimiento pasa a ser OPCIONAL. Si una llamada lo trae (integraciones o pruebas), se sigue validando y registrando como antes:
--   importe exacto, fecha, y un movimiento acredita como máximo un pedido. Si no lo trae, se confirma sin movimiento.
-- - El motivo pasa a ser OPCIONAL al observar o rechazar (el aviso al comprador usa un texto genérico si no hay motivo).
-- - Se mantiene todo lo demás: permiso por rol y evento, estados válidos, cupo para los envíos tardíos, reintento seguro
--   (confirmar un pedido ya confirmado devuelve el mismo estado), auditoría y emisión de entradas en la misma transacción.

alter table public.reconciliations drop constraint reconciliations_check;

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

  if p_decision = 'confirmar' then
    if o.status = 'vencido' then   -- cupo liberado: solo se confirma si todavía alcanza
      perform 1 from public.ticket_batches b where b.id in (select batch_id from public.order_items where order_id = o.id) order by b.id for update;
      for r in select oi.batch_id, oi.quantity, b.quota from public.order_items oi join public.ticket_batches b on b.id = oi.batch_id where oi.order_id = o.id loop
        if r.quota - private.batch_held(r.batch_id) < r.quantity then raise exception 'sin_cupo' using errcode = 'P0001'; end if;
      end loop;
    end if;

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
revoke execute on function public.reconcile_order(uuid, text, text, integer, timestamptz, text) from public, anon;
grant execute on function public.reconcile_order(uuid, text, text, integer, timestamptz, text) to authenticated;
