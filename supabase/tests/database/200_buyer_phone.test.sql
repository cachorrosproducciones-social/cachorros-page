-- Celular del comprador: se guarda al crear la cuenta, nunca bloquea el alta y solo lo ve el personal de pagos.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('c0c0c0c0-0000-4000-8000-00000000000a', 'tel-a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Con Número","phone":"+54 9 351 1234567","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('c0c0c0c0-0000-4000-8000-00000000000b', 'tel-b@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Mal Número","phone":"123","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('c0c0c0c0-0000-4000-8000-00000000000c', 'tel-c@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos"}');
insert into public.staff_roles (user_id, role) values ('c0c0c0c0-0000-4000-8000-00000000000c', 'payments');
insert into public.events (id, slug, title, starts_at, venue_id, status) values
  ('c0c0c0c0-1111-4000-8000-000000000001', 'test-telefono', 'Evento de teléfono', now() + interval '10 days', '00000000-0000-4000-8000-000000000001', 'published');
insert into public.ticket_types (id, event_id, name) values ('c0c0c0c0-2222-4000-8000-000000000001', 'c0c0c0c0-1111-4000-8000-000000000001', 'General');
insert into public.ticket_batches (id, ticket_type_id, name, price_cents, quota) values ('c0c0c0c0-3333-4000-8000-000000000001', 'c0c0c0c0-2222-4000-8000-000000000001', 'T1', 1000000, 5);

select is((select phone from public.profiles where id = 'c0c0c0c0-0000-4000-8000-00000000000a'), '5493511234567', 'se guarda solo con dígitos');
select is((select count(*)::int from public.profiles where id = 'c0c0c0c0-0000-4000-8000-00000000000b' and phone is null), 1, 'uno inválido no impide el alta');
select is((select phone from public.profiles where id = 'c0c0c0c0-0000-4000-8000-00000000000c'), null, 'sin número también se crea');

select set_config('request.jwt.claims', '{"sub":"c0c0c0c0-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select public.reserve_tickets('c0c0c0c0-1111-4000-8000-000000000001', '[{"batch_id":"c0c0c0c0-3333-4000-8000-000000000001","quantity":1}]', 'tel-clave-0001');
select lives_ok($$ update public.profiles set phone = '5493547564055' where id = 'c0c0c0c0-0000-4000-8000-00000000000a' $$, 'puede corregir el suyo');
select throws_ok($$ update public.profiles set phone = 'abc' where id = 'c0c0c0c0-0000-4000-8000-00000000000a' $$, '23514', null, 'la base valida el formato');
select throws_ok($$ select * from public.staff_orders('pendientes') $$, '42501', 'sin_permiso', 'el comprador no lee pedidos del panel');

select set_config('request.jwt.claims', '{"sub":"c0c0c0c0-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.profiles where id = 'c0c0c0c0-0000-4000-8000-00000000000a'), 0, 'otro comprador no ve el número');

select set_config('request.jwt.claims', '{"sub":"c0c0c0c0-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select is((select buyer_phone from public.staff_orders('pendientes', p_event => 'c0c0c0c0-1111-4000-8000-000000000001')), '5493547564055', 'pagos lo ve en el pedido');
reset role;

select * from finish();
rollback;
