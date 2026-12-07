-- F04 · REQ-03/04/05 a nivel de base: reserva sin sobreventa, idempotencia, liberación única, comprobante, conciliación, permisos.
begin;
select * from no_plan();
-- Barre antes las reservas ya vencidas de la base local (se revierte al final) para que los conteos sean solo de esta prueba.
do $$ begin perform public.expire_stale_orders(); end $$;

-- ---------------------------------------------------------------- escenario
create temp table k (name text primary key, id uuid);
grant select, insert on k to authenticated;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora A","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'b@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Comprador B","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('cccccccc-0000-4000-8000-00000000000c', 'c@example.test', 'authenticated', 'authenticated', null,  '{"full_name":"Sin Verificar","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('dddddddd-0000-4000-8000-00000000000d', 'd@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Sin Aceptar"}'),
  ('eeeeeeee-0000-4000-8000-00000000000e', 'e@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Operadora de Pagos"}'),
  ('ffffffff-0000-4000-8000-00000000000f', 'f@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Operador de Puerta"}');
insert into public.staff_roles (user_id, role) values
  ('eeeeeeee-0000-4000-8000-00000000000e', 'payments'),
  ('ffffffff-0000-4000-8000-00000000000f', 'door');

-- Evento de prueba con 2 cupos y otro pausado.
insert into public.events (id, slug, title, starts_at, venue_id, status) values
  ('99999999-0000-4000-8000-000000000001', 'test-cupo', 'Evento de cupo', now() + interval '10 days', '00000000-0000-4000-8000-000000000001', 'published'),
  ('99999999-0000-4000-8000-000000000002', 'test-pausa', 'Evento pausado', now() + interval '10 days', '00000000-0000-4000-8000-000000000001', 'published');
update public.events set sales_paused = true where slug = 'test-pausa';
insert into public.ticket_types (id, event_id, name) values
  ('99999999-1111-4000-8000-000000000001', '99999999-0000-4000-8000-000000000001', 'General'),
  ('99999999-1111-4000-8000-000000000002', '99999999-0000-4000-8000-000000000002', 'General');
insert into public.ticket_batches (id, ticket_type_id, name, price_cents, quota) values
  ('99999999-2222-4000-8000-000000000001', '99999999-1111-4000-8000-000000000001', 'T1', 1000000, 2),
  ('99999999-2222-4000-8000-000000000002', '99999999-1111-4000-8000-000000000002', 'T1', 1000000, 50);

-- ================================================================ Anónimo
set local role anon;
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-anonima-1') $$,
  '42501', null, 'anónimo no puede reservar (sin EXECUTE)');
select is(public.batch_available('99999999-2222-4000-8000-000000000001'), 2, 'anónimo ve el cupo disponible (solo un número)');
select throws_ok($$ select * from public.orders $$, '42501', null, 'anónimo no ve pedidos');
reset role;

-- ================================================================ Compradora A: reservar
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

insert into k select 'a1', public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-a-0001');
select is((select total_cents from public.orders where id = (select id from k where name = 'a1')), 1000000, 'A reserva 1 entrada: total en centavos');
select is((select status::text from public.orders where id = (select id from k where name = 'a1')), 'reservado', 'estado inicial: reservado');
select ok((select expires_at between now() + interval '29 minutes' and now() + interval '31 minutes' from public.orders where id = (select id from k where name = 'a1')), 'vence a los 30 minutos');

-- Idempotencia: repetir el envío devuelve el mismo pedido.
insert into k select 'a1b', public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-a-0001');
select is((select id from k where name = 'a1b'), (select id from k where name = 'a1'), 'misma clave → mismo pedido');
select is((select count(*)::int from public.orders), 1, 'sin pedidos duplicados');
select is((select count(*)::int from public.order_items), 1, 'sin ítems duplicados');

-- Escritura directa denegada.
select throws_ok($$ insert into public.orders (user_id, event_id, total_cents, idempotency_key, expires_at) values ('aaaaaaaa-0000-4000-8000-00000000000a', '99999999-0000-4000-8000-000000000001', 1, 'clave-directa-1', now()) $$, '42501', null, 'no se insertan pedidos directamente');
select throws_ok($$ update public.orders set status = 'confirmado' $$, '42501', null, 'el comprador no puede cambiar el estado de un pedido');
reset role;

-- Precio congelado: un cambio de precio posterior no toca pedidos existentes.
update public.ticket_batches set price_cents = 2000000 where id = '99999999-2222-4000-8000-000000000001';
select is((select total_cents from public.orders where id = (select id from k where name = 'a1')), 1000000, 'cambio de precio no altera el pedido ya reservado');
update public.ticket_batches set price_cents = 1000000 where id = '99999999-2222-4000-8000-000000000001';

-- ================================================================ Comprador B: último cupo
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.orders), 0, 'B no ve el pedido de A');
insert into k select 'b1', public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-b-0001');
select is(public.batch_available('99999999-2222-4000-8000-000000000001'), 0, 'con dos reservas el cupo disponible es 0');
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-b-0002') $$,
  'P0001', 'sin_cupo', 'no hay sobreventa: sin cupo');
reset role;
select is((select sale_status from public.agenda where slug = 'test-cupo'), 'agotado', 'la agenda marca «agotado» con el cupo real');

-- ================================================================ Liberación única
update public.orders set expires_at = now() - interval '1 minute' where id = (select id from k where name = 'a1');
select is(public.batch_available('99999999-2222-4000-8000-000000000001'), 1, 'una reserva vencida deja de retener cupo por su fecha');
select is(public.expire_stale_orders(), 1, 'el barrido marca 1 pedido como vencido');
select is(public.expire_stale_orders(), 0, 'y no vuelve a liberar: una sola vez');
select is((select status::text from public.orders where id = (select id from k where name = 'a1')), 'vencido', 'estado vencido');

-- ================================================================ Validaciones de reserva
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000002', '[{"batch_id":"99999999-2222-4000-8000-000000000002","quantity":1}]', 'clave-pausa-01') $$, 'P0001', 'venta_no_disponible', 'evento con venta pausada: no se reserva');
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000002","quantity":1}]', 'clave-cruzada1') $$, 'P0001', 'tanda_no_disponible', 'una tanda de otro evento no se acepta');
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":7}]', 'clave-siete-01') $$, 'P0001', 'items_invalidos', 'más de 6 entradas por pedido: rechazado');
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[]', 'clave-vacia-01') $$, 'P0001', 'items_invalidos', 'sin ítems: rechazado');
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'corta') $$, 'P0001', 'clave_invalida', 'clave de idempotencia inválida');
reset role;

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000002', '[{"batch_id":"99999999-2222-4000-8000-000000000002","quantity":1}]', 'clave-sinver-01') $$, 'P0001', 'cuenta_no_verificada', 'cuenta sin verificar: no reserva');
reset role;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-00000000000d","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-sinacep-1') $$, 'P0001', 'sin_aceptacion', 'sin aceptación vigente: no reserva');
reset role;

-- ================================================================ Comprobante (A, nuevo pedido con cupo liberado)
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'a2', public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":1}]', 'clave-a-0002');
select is((select public.attach_payment_proof((select id from k where name = 'a2'), 'p/a2/uno.png', 'image/png', 2048, now())::text), 'en_revision', 'comprobante a tiempo → en revisión');
select is((select count(*)::int from public.payment_proofs), 1, 'A ve su comprobante');
select throws_ok($$ select public.attach_payment_proof((select id from k where name = 'a2'), 'p/a2/dos.png', 'image/png', 10, now()) $$, 'P0001', 'estado_invalido', 'no se adjunta sobre un pedido ya en revisión');
reset role;
select is(public.batch_available('99999999-2222-4000-8000-000000000001'), 0, 'en revisión conserva el cupo');

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.attach_payment_proof((select id from k where name = 'a2'), 'p/x/robo.png', 'image/png', 10, now()) $$, 'P0001', 'pedido_inexistente', 'B no adjunta sobre el pedido de A');
select is((select count(*)::int from public.payment_proofs), 0, 'B no ve comprobantes ajenos');
reset role;

-- Tipo y tamaño: restricciones de la base como última defensa.
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.attach_payment_proof((select id from k where name = 'b1'), 'p/b1/mal.exe', 'application/x-msdownload', 10, now()) $$, '23514', null, 'tipo no permitido: rechazado por la base');
select throws_ok($$ select public.attach_payment_proof((select id from k where name = 'b1'), 'p/b1/grande.pdf', 'application/pdf', 5242881, now()) $$, '23514', null, 'más de 5 MiB: rechazado por la base');
reset role;

-- Envío tardío de B (su reserva vence): sin cupo disponible queda «vencido» + tardío (excepción de pago).
update public.orders set expires_at = now() - interval '5 minutes' where id = (select id from k where name = 'b1');
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select public.attach_payment_proof((select id from k where name = 'b1'), 'p/b1/tarde.png', 'image/png', 4096, now())::text), 'en_revision', 'envío tardío con cupo disponible: re-retiene y pasa a revisión');
reset role;
select is((select late from public.orders where id = (select id from k where name = 'b1')), true, 'queda marcado como tardío');

-- ================================================================ Conciliación
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.conciliation_queue() $$, '42501', 'sin_permiso', 'un comprador no ve la cola de conciliación');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'a2'), 'confirmar', 'MOV-0001', 1000000, now()) $$, '42501', 'sin_permiso', 'un comprador no concilia');
reset role;

select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-00000000000f","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.reconcile_order((select id from k where name = 'a2'), 'confirmar', 'MOV-0001', 1000000, now()) $$, '42501', 'sin_permiso', 'puerta no concilia pagos');
reset role;

select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.conciliation_queue() where buyer_name in ('Compradora A', 'Comprador B')), 2, 'pagos ve los 2 pedidos en revisión (acotado a los de la prueba)');
select is((select buyer_name from public.conciliation_queue() where code = (select code from public.orders where id = (select id from k where name = 'a2'))), 'Compradora A', 'la cola muestra el nombre del comprador');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'a2'), 'confirmar', 'MOV-0001', 999999, now()) $$, 'P0001', 'importe_distinto', 'el importe debe coincidir exacto');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'a2'), 'confirmar', 'MO', 1000000, now()) $$, 'P0001', 'movimiento_incompleto', 'el movimiento debe estar identificado');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'a2'), 'rechazar', null, null, null, 'no') $$, 'P0001', 'motivo_requerido', 'rechazar exige motivo');
select is((select public.reconcile_order((select id from k where name = 'a2'), 'confirmar', 'MOV-0001', 1000000, now())::text), 'confirmado', 'conciliación exacta → confirmado');
select is((select public.reconcile_order((select id from k where name = 'a2'), 'confirmar', 'MOV-0001', 1000000, now())::text), 'confirmado', 'reintento seguro: mismo resultado, sin duplicar');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'b1'), 'confirmar', 'MOV-0001', 1000000, now()) $$, 'P0001', 'movimiento_ya_usado', 'un movimiento acredita como máximo un pedido');
select is((select public.reconcile_order((select id from k where name = 'b1'), 'observar', null, null, null, 'Falta el comprobante completo')::text), 'observado', 'observar con motivo');
reset role;

select is((select count(*)::int from public.payment_movements where order_id in (select id from k where name in ('a1', 'a2', 'b1'))), 1, 'un solo movimiento registrado');
select is((select count(*)::int from public.reconciliations where order_id in (select id from k where name in ('a1', 'a2', 'b1'))), 2, 'cada decisión queda registrada');
select ok((select count(*) >= 5 from public.audit_log where entity = 'order'), 'auditoría con actor y referencia');
select is((select count(*)::int from public.audit_log where action = 'pedido_confirmar' and entity_id in (select id from k where name in ('a1', 'a2', 'b1'))), 1, 'el reintento no duplica la auditoría');

-- B ve el motivo de la observación de SU pedido y nada de A.
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select reason from public.reconciliations), 'Falta el comprobante completo', 'B ve la observación de su pedido');
select is((select count(*)::int from public.payment_movements), 0, 'B no ve movimientos de la cuenta');
select is((select count(*)::int from public.audit_log), 0, 'B no ve la auditoría');
reset role;

select * from finish();
rollback;
