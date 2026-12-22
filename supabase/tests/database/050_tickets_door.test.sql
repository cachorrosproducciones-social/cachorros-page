-- F05 · REQ-06/07/09/11 a nivel de base: emisión, ingreso único, ticket anulado en la puerta, cancelación y bandeja de correo (el arrepentimiento se desactivó: ver 080).
begin;
select * from no_plan();

create temp table k (name text primary key, id uuid, txt text);
grant select, insert, update on k to authenticated, anon, service_role;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora A","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'b@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Comprador B","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('eeeeeeee-0000-4000-8000-00000000000e', 'pay@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos"}'),
  ('ffffffff-0000-4000-8000-00000000000f', 'door@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Puerta"}'),
  ('99999999-0000-4000-8000-00000000009d', 'door2@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Puerta de otro evento"}');
insert into public.staff_roles (user_id, role, event_id) values
  ('eeeeeeee-0000-4000-8000-00000000000e', 'payments', null),
  ('ffffffff-0000-4000-8000-00000000000f', 'door', '10000000-0000-4000-8000-000000000001'),
  ('99999999-0000-4000-8000-00000000009d', 'door', '10000000-0000-4000-8000-000000000002');

-- Batch de la semilla (evento noche-de-salsa-y-bachata).
insert into k select 'batch', tb.id from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id where tt.event_id = '10000000-0000-4000-8000-000000000001';

-- ================================================================ pedido de A: reservar, comprobante, confirmar
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'oa', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 2)), 'clave-a-f05-01');
select public.attach_payment_proof((select id from k where name = 'oa'), 'f05/a1.png', 'image/png', 1000, now());
select is((select count(*)::int from public.tickets), 0, 'sin confirmar no hay tickets (ni QR)');
reset role;

select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
set local role authenticated;
select is((select public.reconcile_order((select id from k where name = 'oa'), 'confirmar', 'MOV-F05-0001', 2400000, now())::text), 'confirmado', 'conciliación confirma el pedido');
reset role;

select is((select count(*)::int from public.tickets where order_id = (select id from k where name = 'oa')), 2, 'se emite exactamente un ticket por unidad');
select is((select array_agg(seq order by seq) from public.tickets where order_id = (select id from k where name = 'oa')), array[1, 2], 'numerados 1 y 2');
select is((select count(distinct code)::int from public.tickets where order_id = (select id from k where name = 'oa')), 2, 'códigos distintos');
select ok((select bool_and(code ~ '^T[0-9a-f]{32}$') from public.tickets), 'código opaco de 128 bits, sin datos personales');
select is((select private.issue_tickets((select id from k where name = 'oa'))), 0, 'la emisión es idempotente: reintentar no duplica');

-- Visibilidad de tickets.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.tickets), 2, 'A ve sus 2 tickets');
reset role;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.tickets), 0, 'B no ve tickets ajenos');
select throws_ok($$ update public.tickets set status = 'anulado' $$, '42501', null, 'nadie anula tickets directamente');
reset role;
set local role anon;
select throws_ok($$ select * from public.tickets $$, '42501', null, 'anónimo no ve tickets');
reset role;

-- ================================================================ puerta
-- La puerta no puede leer tickets: los códigos se obtienen como superusuario para simular lo que muestra el QR.
insert into k select 'c1', null, code from public.tickets where order_id = (select id from k where name = 'oa') and seq = 1;
insert into k select 'c2', null, code from public.tickets where order_id = (select id from k where name = 'oa') and seq = 2;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.validate_ticket('10000000-0000-4000-8000-000000000001', 'x') $$, '42501', 'sin_permiso', 'un comprador no valida entradas');
reset role;
select set_config('request.jwt.claims', '{"sub":"99999999-0000-4000-8000-00000000009d","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.validate_ticket('10000000-0000-4000-8000-000000000001', 'x') $$, '42501', 'sin_permiso', 'puerta de OTRO evento no valida este');
reset role;

select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-00000000000f","role":"authenticated"}', true);
set local role authenticated;
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000001', (select txt from k where name = 'c1'))), 'aceptado', 'primer escaneo: aceptado');
select is((select ticket_total from public.validate_ticket('10000000-0000-4000-8000-000000000001', (select txt from k where name = 'c2'))), 2, 'datos mínimos: entrada n de m (sin nombres)');
reset role;
select is((select count(*)::int from public.scans where result = 'aceptado' and ticket_id in (select id from public.tickets where order_id = (select id from k where name = 'oa'))), 2, 'dos tickets distintos, dos ingresos aceptados');
insert into k select 'exp_in', null, (select count(distinct ticket_id) from public.scans where event_id = '10000000-0000-4000-8000-000000000001' and result = 'aceptado')::text;
insert into k select 'exp_tot', null, (select count(*) from public.tickets where event_id = '10000000-0000-4000-8000-000000000001' and status = 'activo')::text;

select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-00000000000f","role":"authenticated"}', true);
set local role authenticated;
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000001', (select txt from k where name = 'c1'))), 'ya_usado', 'segundo escaneo del mismo QR: ya usado');
select ok((select first_scanned_at is not null from public.validate_ticket('10000000-0000-4000-8000-000000000001', (select txt from k where name = 'c1'))), 'y se informa cuándo ingresó');
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000001', 'T00000000000000000000000000000000')), 'invalido', 'código desconocido: inválido');
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000001', '')), 'invalido', 'código vacío: inválido');
select is((select entered_n::text from public.door_stats('10000000-0000-4000-8000-000000000001')), (select txt from k where name = 'exp_in'), 'contador de ingresos = escaneos aceptados del evento');
select is((select total_n::text from public.door_stats('10000000-0000-4000-8000-000000000001')), (select txt from k where name = 'exp_tot'), 'contador de entradas activas = tickets activos del evento');
reset role;

select is((select count(*)::int from public.scans where result = 'aceptado' and ticket_id = (select id from public.tickets where code = (select txt from k where name = 'c1'))), 1, 'sigue habiendo un solo ingreso aceptado por ticket');
select throws_ok($$ insert into public.scans (ticket_id, event_id, operator_id, result) select id, event_id, 'ffffffff-0000-4000-8000-00000000000f', 'aceptado' from public.tickets where code = (select txt from k where name = 'c1') $$, '23505', null, 'la base impide un segundo ingreso aceptado (índice único parcial)');

-- QR de otra fecha en la puerta del otro evento: evento incorrecto.
select set_config('request.jwt.claims', '{"sub":"99999999-0000-4000-8000-00000000009d","role":"authenticated"}', true);
set local role authenticated;
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000002', (select txt from k where name = 'c1'))), 'evento_incorrecto', 'QR de otra fecha: evento incorrecto, no ingresa');
reset role;

-- ================================================================ correo: bandeja persistente
select is((select count(*)::int from public.email_outbox where to_email = 'a@example.test'), 1, 'se encola un solo aviso para A: el de pago confirmado (ya no hay correo de «comprobante recibido»)');
select is((select string_agg(template, ',' order by template) from public.email_outbox where to_email = 'a@example.test'), 'pago_confirmado', 'plantilla correcta');
select is((select (payload ->> 'code') = (select code from public.orders where id = (select id from k where name = 'oa')) from public.email_outbox where template = 'pago_confirmado' and to_email = 'a@example.test'), true, 'el aviso enlaza al pedido por su código');
select private.enqueue_email('rec:reintento', 'aaaaaaaa-0000-4000-8000-00000000000a', 'comprobante_recibido', '{}'); -- plantilla ya sin uso: solo ejercita los reintentos
select private.enqueue_email('rec:duplicado', 'aaaaaaaa-0000-4000-8000-00000000000a', 'x', '{}');
select private.enqueue_email('rec:duplicado', 'aaaaaaaa-0000-4000-8000-00000000000a', 'x', '{}');
select is((select count(*)::int from public.email_outbox where dedupe_key = 'rec:duplicado'), 1, 'la misma clave nunca genera dos correos');

set local role anon;
select throws_ok($$ select public.claim_emails(5) $$, '42501', null, 'anónimo no toma correos');
reset role;
set local role authenticated;
select throws_ok($$ select public.claim_emails(5) $$, '42501', null, 'un usuario tampoco');
reset role;
update public.email_outbox set status = 'enviado' where not (to_email = 'a@example.test' or dedupe_key = 'rec:duplicado');
set local role service_role;
select is((select count(*)::int from public.claim_emails(10)), 3, 'el servidor toma los 3 pendientes');
select is((select count(*)::int from public.claim_emails(10)), 0, 'y no vuelve a tomarlos (skip locked / estado enviando)');
select public.finish_email((select id from public.email_outbox where template = 'pago_confirmado' and to_email = 'a@example.test'), true, null);
select public.finish_email((select id from public.email_outbox where template = 'comprobante_recibido' and to_email = 'a@example.test'), false, 'SMTP caído');
reset role;
select is((select status from public.email_outbox where template = 'pago_confirmado' and to_email = 'a@example.test'), 'enviado', 'envío exitoso: enviado');
select is((select status from public.email_outbox where template = 'comprobante_recibido' and to_email = 'a@example.test'), 'pendiente', 'fallo: vuelve a pendiente con espera');
select ok((select next_attempt_at > now() from public.email_outbox where template = 'comprobante_recibido' and to_email = 'a@example.test'), 'con reintento diferido');
update public.email_outbox set attempts = 5, status = 'enviando' where template = 'comprobante_recibido' and to_email = 'a@example.test';
select public.finish_email((select id from public.email_outbox where template = 'comprobante_recibido' and to_email = 'a@example.test'), false, 'SMTP caído');
select is((select status from public.email_outbox where template = 'comprobante_recibido' and to_email = 'a@example.test'), 'fallido', 'tras 5 intentos queda fallido (visible para operación)');

-- ================================================================ ticket anulado (sin devoluciones: se anula por el canal administrativo)
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'ob', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-b-f05-0002');
select public.attach_payment_proof((select id from k where name = 'ob'), 'f05/b1.png', 'image/png', 1000, now());
reset role;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
set local role authenticated;
select public.reconcile_order((select id from k where name = 'ob'), 'confirmar', 'MOV-F05-0002', 1200000, now());
reset role;
update public.tickets set status = 'anulado', voided_at = now(), void_reason = 'Anulado por la administración' where order_id = (select id from k where name = 'ob');
insert into k select 'cb', null, code from public.tickets where order_id = (select id from k where name = 'ob');
select is((select status::text from public.tickets where order_id = (select id from k where name = 'ob')), 'anulado', 'un ticket anulado conserva el historial');
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-00000000000f","role":"authenticated"}', true);
set local role authenticated;
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000001', (select txt from k where name = 'cb'))), 'anulado', 'escanear un ticket devuelto: anulado');
reset role;

-- ================================================================ cancelar la propia reserva
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'oc', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-a-f05-02');
select is((select public.cancel_my_order((select id from k where name = 'oc'))::text), 'cancelado', 'cancela su reserva');
select throws_ok($$ select public.cancel_my_order((select id from k where name = 'oa')) $$, 'P0001', 'estado_invalido', 'no cancela un pedido ya confirmado');
reset role;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.cancel_my_order((select id from k where name = 'oc')) $$, 'P0001', 'pedido_inexistente', 'B no cancela el pedido de A');
reset role;

select * from finish();
rollback;
