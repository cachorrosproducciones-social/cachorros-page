-- Revisión manual: el pedido liberado sigue en el panel, observar no vende de más y se puede guardar el comprobante corregido.
begin;
select * from no_plan();
do $$ begin perform public.expire_stale_orders(); end $$;

create temp table k (name text primary key, id uuid);
grant select, insert on k to authenticated;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('b9b9b9b9-0000-4000-8000-00000000000a', 'rm-a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('b9b9b9b9-0000-4000-8000-00000000000b', 'rm-b@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');
insert into public.staff_roles (user_id, role) values ('b9b9b9b9-0000-4000-8000-00000000000b', 'payments');
insert into public.events (id, slug, title, starts_at, venue_id, status) values
  ('b9b9b9b9-1111-4000-8000-000000000001', 'test-revision', 'Evento de revisión', now() + interval '10 days', '00000000-0000-4000-8000-000000000001', 'published');
insert into public.ticket_types (id, event_id, name) values ('b9b9b9b9-2222-4000-8000-000000000001', 'b9b9b9b9-1111-4000-8000-000000000001', 'General');
insert into public.ticket_batches (id, ticket_type_id, name, price_cents, quota) values ('b9b9b9b9-3333-4000-8000-000000000001', 'b9b9b9b9-2222-4000-8000-000000000001', 'T1', 1000000, 2);

create function pg_temp.as_user(p text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true) $$;
create function pg_temp.listed(p_order uuid) returns boolean language sql as
  $$ select exists (select 1 from public.staff_orders('pendientes', p_event => 'b9b9b9b9-1111-4000-8000-000000000001') s where s.order_id = p_order) $$;

-- ------------------------------------------------ cupo liberado por falta de archivo
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000a');
set local role authenticated;
insert into k select 'o1', public.reserve_tickets('b9b9b9b9-1111-4000-8000-000000000001', '[{"batch_id":"b9b9b9b9-3333-4000-8000-000000000001","quantity":2}]', 'rm-clave-0001');
select is(public.submit_payment_check((select id from k where name = 'o1'), '{}'), 'excepcion', 'sin número queda en excepción');
reset role;
update public.payment_checks set proof_deadline_at = now() - interval '1 minute' where order_id = (select id from k where name = 'o1');
do $$ begin perform public.expire_stale_orders(); end $$;

select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000b');
set local role authenticated;
select ok(pg_temp.listed((select id from k where name = 'o1')), 'liberado sin archivo: sigue en Pendientes');
reset role;

-- ------------------------------------------------ otra persona se lleva el cupo: ni confirmar ni observar
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000a');
set local role authenticated;
insert into k select 'o2', public.reserve_tickets('b9b9b9b9-1111-4000-8000-000000000001', '[{"batch_id":"b9b9b9b9-3333-4000-8000-000000000001","quantity":2}]', 'rm-clave-0002');
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000b');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'o1'), 'observar') $$, 'P0001', 'sin_cupo', 'observar no vuelve a ocupar un cupo que ya no está');
select throws_ok($$ select public.reconcile_order((select id from k where name = 'o1'), 'confirmar') $$, 'P0001', 'sin_cupo', 'confirmar tampoco');
select is(public.reconcile_order((select id from k where name = 'o1'), 'rechazar')::text, 'rechazado', 'rechazar sí');
select ok(not pg_temp.listed((select id from k where name = 'o1')), 'resuelto, sale de Pendientes');

-- ------------------------------------------------ comprobante corregido después de una observación
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000a');
select is(public.submit_payment_check((select id from k where name = 'o2'), array['100000000775']), 'buscando', 'primera verificación');
select is(public.attach_payment_proof((select id from k where name = 'o2'), 'rm/o2/1.png', 'image/png', 1000)::text, 'en_revision', 'primer archivo');
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000b');
reset role;
update public.payment_checks set attempts = 5 where order_id = (select id from k where name = 'o2');
set local role authenticated;
select is(public.reconcile_order((select id from k where name = 'o2'), 'observar')::text, 'observado', 'se observa');
reset role;
select is((select attempts::int from public.payment_checks where order_id = (select id from k where name = 'o2')), 0, 'la observación devuelve los intentos');
update public.payment_proofs set created_at = now() - interval '1 hour' where order_id = (select id from k where name = 'o2');
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000a');
set local role authenticated;
select is(public.submit_payment_check((select id from k where name = 'o2'), array['100000000776']), 'buscando', 'reintenta por la verificación');
select is(public.submit_payment_check((select id from k where name = 'o2'), array['100000000777']), 'buscando', 'sin archivo nuevo puede volver a corregir el número');
select is(public.attach_payment_proof((select id from k where name = 'o2'), 'rm/o2/2.png', 'image/png', 1000)::text, 'en_revision', 'el archivo corregido se guarda');
reset role;
update public.reconciliations set decided_at = now() - interval '30 minutes' where order_id = (select id from k where name = 'o2');
set local role authenticated;
select throws_ok($$ select public.attach_payment_proof((select id from k where name = 'o2'), 'rm/o2/3.png', 'image/png', 1000) $$, 'P0001', 'estado_invalido', 'pero no uno más mientras se revisa');
reset role;

-- ------------------------------------------------ observado, reintenta sin archivo y no lo envía: el cupo se libera
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000b');
set local role authenticated;
select is(public.reconcile_order((select id from k where name = 'o2'), 'observar')::text, 'observado', 'segunda observación');
reset role;
update public.payment_proofs set created_at = now() - interval '1 hour' where order_id = (select id from k where name = 'o2');
select pg_temp.as_user('b9b9b9b9-0000-4000-8000-00000000000a');
set local role authenticated;
select is(public.submit_payment_check((select id from k where name = 'o2'), '{}'), 'excepcion', 'sin número');
reset role;
update public.payment_checks set proof_deadline_at = now() - interval '1 minute' where order_id = (select id from k where name = 'o2');
do $$ begin perform public.expire_stale_orders(); end $$;
select is((select status::text from public.orders where id = (select id from k where name = 'o2')), 'vencido', 'el archivo anterior no retiene el cupo');

select * from finish();
rollback;
