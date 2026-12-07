-- REQ-08: el aforo no baja por debajo de las reservas activas; sí puede subir.
begin;
select plan(4);

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora A","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'adm@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin"}');
insert into public.staff_roles (user_id, role) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'admin');
insert into public.events (id, slug, title, starts_at, venue_id, status) values ('99999999-0000-4000-8000-000000000001', 'q-test', 'Cupo', now() + interval '9 days', '00000000-0000-4000-8000-000000000001', 'published');
insert into public.ticket_types (id, event_id, name) values ('99999999-1111-4000-8000-000000000001', '99999999-0000-4000-8000-000000000001', 'General');
insert into public.ticket_batches (id, ticket_type_id, name, price_cents, quota) values ('99999999-2222-4000-8000-000000000001', '99999999-1111-4000-8000-000000000001', 'T1', 1000000, 10);

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.reserve_tickets('99999999-0000-4000-8000-000000000001', '[{"batch_id":"99999999-2222-4000-8000-000000000001","quantity":4}]', 'clave-cupo-0001') $$, 'hay 4 entradas retenidas');
reset role;

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ update public.ticket_batches set quota = 3 where id = '99999999-2222-4000-8000-000000000001' $$, 'P0001', 'cupo_menor_a_reservas', 'el administrador no puede bajar el cupo por debajo de lo retenido');
select lives_ok($$ update public.ticket_batches set quota = 4 where id = '99999999-2222-4000-8000-000000000001' $$, 'puede dejarlo igual a lo retenido');
select lives_ok($$ update public.ticket_batches set quota = 50 where id = '99999999-2222-4000-8000-000000000001' $$, 'y puede subirlo');
reset role;

select * from finish();
rollback;
