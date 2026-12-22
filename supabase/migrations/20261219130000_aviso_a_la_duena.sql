-- Avisos por correo a la dueña de Cachorros Producciones (pedido del propietario, 2026-12-19):
--   1. cuando alguien reserva o compra (se crea un pedido);
--   2. cuando hay que validar algo a mano: la verificación con Mercado Pago no pudo decidir sola (excepción), encontró un
--      pago y espera que una persona lo confirme (sugerido), o se subió un comprobante y la verificación automática no está
--      activa (no hay búsqueda en curso).
-- La dirección NO se guarda en la base ni en el repositorio: la fila queda para el destinatario `owner` y el envío la toma de
-- la variable MAIL_OWNER_TO (src/lib/mail.ts). Usan la misma bandeja con reintentos que el resto de los avisos.

create or replace function private.enqueue_owner_email(p_key text, p_template text, p_payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.email_outbox (dedupe_key, to_email, template, payload)
  values (p_key, 'owner', p_template, p_payload)
  on conflict (dedupe_key) do nothing
$$;
revoke all on function private.enqueue_owner_email(text, text, jsonb) from public, anon, authenticated;

-- 1. Nueva reserva o compra.
create or replace function private.on_order_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_title text; v_buyer text;
begin
  select e.title into v_title from public.events e where e.id = new.event_id;
  select p.full_name into v_buyer from public.profiles p where p.id = new.user_id;
  perform private.enqueue_owner_email('owner-order:' || new.id, 'owner_nueva_reserva',
    jsonb_build_object('code', new.code, 'event', v_title, 'buyer', v_buyer, 'total_cents', new.total_cents));
  return new;
end;
$$;
revoke all on function private.on_order_created() from public, anon, authenticated;
create trigger orders_notify_owner after insert on public.orders
  for each row execute function private.on_order_created();

-- 2a. La verificación pasó a necesitar a una persona (solo en el cambio de estado, no en cada reintento).
create or replace function private.on_check_needs_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare o public.orders%rowtype; v_title text; v_buyer text;
begin
  if new.state not in ('excepcion', 'sugerido') then return new; end if;
  if tg_op = 'UPDATE' and old.state = new.state then return new; end if;
  select * into o from public.orders where id = new.order_id;
  if o.status = 'confirmado' then return new; end if;
  select e.title into v_title from public.events e where e.id = o.event_id;
  select p.full_name into v_buyer from public.profiles p where p.id = o.user_id;
  perform private.enqueue_owner_email('owner-check:' || new.order_id || ':' || gen_random_uuid(), 'owner_revisar_a_mano',
    jsonb_build_object('code', o.code, 'event', v_title, 'buyer', v_buyer, 'total_cents', o.total_cents, 'mode', new.state, 'reason', new.reason));
  return new;
end;
$$;
revoke all on function private.on_check_needs_review() from public, anon, authenticated;
create trigger payment_checks_notify_owner after insert or update of state on public.payment_checks
  for each row execute function private.on_check_needs_review();

-- 2b. Comprobante subido sin verificación automática en curso: lo valida una persona. Si hay una búsqueda (payment_checks),
-- el aviso sale recién cuando esa búsqueda no puede decidir sola (2a).
create or replace function private.on_proof_needs_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare o public.orders%rowtype; v_title text; v_buyer text;
begin
  select * into o from public.orders where id = new.order_id;
  if o.status = 'confirmado' then return new; end if;
  if exists (select 1 from public.payment_checks c where c.order_id = new.order_id) then return new; end if;
  select e.title into v_title from public.events e where e.id = o.event_id;
  select p.full_name into v_buyer from public.profiles p where p.id = o.user_id;
  perform private.enqueue_owner_email('owner-proof:' || new.id, 'owner_revisar_a_mano',
    jsonb_build_object('code', o.code, 'event', v_title, 'buyer', v_buyer, 'total_cents', o.total_cents, 'mode', 'comprobante'));
  return new;
end;
$$;
revoke all on function private.on_proof_needs_review() from public, anon, authenticated;
create trigger payment_proofs_notify_owner after insert on public.payment_proofs
  for each row execute function private.on_proof_needs_review();
