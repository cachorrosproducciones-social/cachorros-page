-- Verificación de transferencias: envío de datos leídos, confirmación automática, plazos, archivo en excepción y permisos.
begin;
select * from no_plan();
do $$ begin perform public.expire_stale_orders(); end $$;

create temp table k (name text primary key, id uuid);
grant select, insert on k to authenticated;
grant select on k to service_role;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('a7a7a7a7-0000-4000-8000-00000000000a', 'vt-a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora A","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('a7a7a7a7-0000-4000-8000-00000000000b', 'vt-b@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Comprador B","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');
insert into public.events (id, slug, title, starts_at, venue_id, status) values
  ('a7a7a7a7-1111-4000-8000-000000000001', 'test-verificacion', 'Evento de verificación', now() + interval '10 days', '00000000-0000-4000-8000-000000000001', 'published');
insert into public.ticket_types (id, event_id, name) values ('a7a7a7a7-2222-4000-8000-000000000001', 'a7a7a7a7-1111-4000-8000-000000000001', 'General');
insert into public.ticket_batches (id, ticket_type_id, name, price_cents, quota) values ('a7a7a7a7-3333-4000-8000-000000000001', 'a7a7a7a7-2222-4000-8000-000000000001', 'T1', 1000000, 10);

select set_config('request.jwt.claims', '{"sub":"a7a7a7a7-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o1', public.reserve_tickets('a7a7a7a7-1111-4000-8000-000000000001', '[{"batch_id":"a7a7a7a7-3333-4000-8000-000000000001","quantity":1}]', 'vt-clave-0001');
select is(public.submit_payment_check((select id from k where name = 'o1'), array['1000-0000 0001', '12', '100000000001'], 1000000, '2026-12-14T15:00', 'lectura'), 'buscando', 'con número queda buscando');
select is((select status::text from public.orders where id = (select id from k where name = 'o1')), 'en_revision', 'el cupo queda reservado');
select is((select operation_ids from public.payment_checks where order_id = (select id from k where name = 'o1')), array['100000000001'], 'los números se normalizan, sin repetidos ni basura');
select throws_ok($$ update public.payment_checks set state = 'resuelto' $$, '42501', null, 'el comprador no modifica la verificación');
select throws_ok($$ select public.auto_confirm_order((select id from k where name = 'o1'), '100000000001', 1000000, now()) $$, '42501', null, 'el comprador no puede confirmarse');

select set_config('request.jwt.claims', '{"sub":"a7a7a7a7-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.payment_checks), 0, 'otro comprador no ve la verificación ajena');
select throws_ok($$ select public.submit_payment_check((select id from k where name = 'o1'), array['100000000009']) $$, 'P0001', 'pedido_inexistente', 'ni puede enviar datos sobre ella');
reset role;

set local role service_role;
select throws_ok($$ select public.auto_confirm_order((select id from k where name = 'o1'), '100000000001', 999900, now()) $$, 'P0001', 'importe_distinto', 'importe exacto obligatorio');
select throws_ok($$ select public.auto_confirm_order((select id from k where name = 'o1'), '100000000001', 1000000, now() - interval '1 day') $$, 'P0001', 'movimiento_incompleto', 'un pago anterior a la reserva no sirve');
select is(public.auto_confirm_order((select id from k where name = 'o1'), '100000000001', 1000000, now())::text, 'confirmado', 'confirma');
select is(public.auto_confirm_order((select id from k where name = 'o1'), '100000000001', 1000000, now())::text, 'confirmado', 'repetirlo no duplica nada');
reset role;
select is((select state from public.payment_checks where order_id = (select id from k where name = 'o1')), 'resuelto', 'la decisión cierra la verificación');
select is((select count(*)::int from public.tickets t where t.order_id = (select id from k where name = 'o1')), 1, 'emite la entrada');

-- ------------------------------------------------ un pago no sirve dos veces; sin número va directo a excepción
select set_config('request.jwt.claims', '{"sub":"a7a7a7a7-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o2', public.reserve_tickets('a7a7a7a7-1111-4000-8000-000000000001', '[{"batch_id":"a7a7a7a7-3333-4000-8000-000000000001","quantity":1}]', 'vt-clave-0002');
select is(public.submit_payment_check((select id from k where name = 'o2'), '{}'), 'excepcion', 'sin número pide el archivo');
select is(public.submit_payment_check((select id from k where name = 'o2'), array['100000000001']), 'buscando', 'puede corregir y reintentar');
reset role;
set local role service_role;
select throws_ok($$ select public.auto_confirm_order((select id from k where name = 'o2'), '100000000001', 1000000, now()) $$, 'P0001', 'movimiento_ya_usado', 'el mismo pago no confirma dos pedidos');
reset role;

-- ------------------------------------------------ plazos
update public.payment_checks set deadline_at = now() - interval '1 minute' where order_id = (select id from k where name = 'o2');
do $$ begin perform public.expire_stale_orders(); end $$;
select is((select state || '/' || reason from public.payment_checks where order_id = (select id from k where name = 'o2')), 'excepcion/sin_coincidencia', 'agotada la búsqueda, excepción');
select is((select status::text from public.orders where id = (select id from k where name = 'o2')), 'en_revision', 'todavía conserva el cupo mientras se espera el archivo');
update public.payment_checks set proof_deadline_at = now() - interval '1 minute' where order_id = (select id from k where name = 'o2');
do $$ begin perform public.expire_stale_orders(); end $$;
select is((select status::text from public.orders where id = (select id from k where name = 'o2')), 'vencido', 'sin archivo en plazo se libera el cupo');

-- ------------------------------------------------ el archivo en la excepción y el tope de intentos
set local role authenticated;
insert into k select 'o3', public.reserve_tickets('a7a7a7a7-1111-4000-8000-000000000001', '[{"batch_id":"a7a7a7a7-3333-4000-8000-000000000001","quantity":1}]', 'vt-clave-0003');
do $$ begin for i in 1..5 loop perform public.submit_payment_check((select id from k where name = 'o3'), array['10000000000' || i]); end loop; end $$;
select throws_ok($$ select public.submit_payment_check((select id from k where name = 'o3'), array['100000000006']) $$, 'P0001', 'demasiados_intentos', 'máximo 5 intentos');
select is(public.attach_payment_proof((select id from k where name = 'o3'), 'a7/o3.png', 'image/png', 100)::text, 'en_revision', 'en revisión sin archivo se puede adjuntar');
select throws_ok($$ select public.attach_payment_proof((select id from k where name = 'o3'), 'a7/o3b.png', 'image/png', 100) $$, 'P0001', 'estado_invalido', 'pero una sola vez');
reset role;

-- ------------------------------------------------ retención: 30 días solo para lo que pasó por la verificación
set local role authenticated;
insert into k select 'o4', public.reserve_tickets('a7a7a7a7-1111-4000-8000-000000000001', '[{"batch_id":"a7a7a7a7-3333-4000-8000-000000000001","quantity":1}]', 'vt-clave-0004');
do $$ begin
  perform public.attach_payment_proof((select id from k where name = 'o4'), 'a7/o4.png', 'image/png', 100);
end $$;
reset role;
set local role service_role;
do $$ begin perform public.auto_confirm_order((select id from k where name = 'o3'), '100000000033', 1000000, now()); end $$;
reset role;
-- o4 es el flujo clásico (sin verificación): confirmado a mano.
update public.orders set status = 'confirmado' where id = (select id from k where name = 'o4');
insert into public.reconciliations (order_id, decision, decided_by) values ((select id from k where name = 'o4'), 'confirmar', null);
select is((select count(*)::int from public.claim_stale_proofs(30) where storage_path like 'a7/%'), 0, 'el evento todavía no pasó: no se borra ningún comprobante');
update public.reconciliations set decided_at = now() - interval '31 days' where order_id in (select id from k where name in ('o3', 'o4'));
update public.payment_proofs set created_at = now() - interval '120 days' where storage_path like 'a7/%';
select is((select count(*)::int from public.claim_stale_proofs(30) where storage_path like 'a7/%'), 0, 'ni por antiguos ni por resueltos: manda la fecha del evento (ver 180)');

select * from finish();
rollback;
