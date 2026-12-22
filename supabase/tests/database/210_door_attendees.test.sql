-- Lista de entradas de la puerta: quién compró, si ingresó, sin datos de contacto y con el alcance de la puerta.
begin;
select * from no_plan();

create temp table k (name text primary key, id uuid, txt text);
grant select, insert, update on k to authenticated, anon, service_role;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora Álvarez","phone":"3515551234","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('eeeeeeee-0000-4000-8000-00000000000e', 'pay@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos"}'),
  ('ffffffff-0000-4000-8000-00000000000f', 'door@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Puerta del evento 1"}'),
  ('99999999-0000-4000-8000-00000000009d', 'door2@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Puerta del evento 2"}'),
  ('77777777-0000-4000-8000-000000000077', 'puerta@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Puerta"}');
insert into public.staff_roles (user_id, role, event_id) values
  ('eeeeeeee-0000-4000-8000-00000000000e', 'payments', null),
  ('ffffffff-0000-4000-8000-00000000000f', 'door', '10000000-0000-4000-8000-000000000001'),
  ('99999999-0000-4000-8000-00000000009d', 'door', '10000000-0000-4000-8000-000000000002'),
  ('77777777-0000-4000-8000-000000000077', 'door', null);

insert into k select 'batch', tb.id from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id where tt.event_id = '10000000-0000-4000-8000-000000000001';

-- Un pedido confirmado de 2 entradas.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'oa', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 2)), 'clave-a-210-01');
select public.attach_payment_proof((select id from k where name = 'oa'), 'p210/a1.png', 'image/png', 1000, now());
reset role;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
set local role authenticated;
select public.reconcile_order((select id from k where name = 'oa'), 'confirmar', 'MOV-210-0001', 2400000, now());
reset role;
insert into k select 'code', null, o.code from public.orders o where o.id = (select id from k where name = 'oa');
insert into k select 'c1', null, code from public.tickets where order_id = (select id from k where name = 'oa') and seq = 1;

-- ================================================================ la puerta del evento ve la lista
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-00000000000f","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001')), 2, 'la puerta ve las 2 entradas del evento');
select is((select string_agg(holder_name || ' ' || seq || '/' || total, ', ' order by seq) from public.door_attendees('10000000-0000-4000-8000-000000000001')), 'Compradora Álvarez 1/2, Compradora Álvarez 2/2', 'nombre y entrada N de M');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001') where entered_at is not null), 0, 'todavía nadie ingresó');
select is((select total_count::int from public.door_attendees('10000000-0000-4000-8000-000000000001', null, null, 1, 0)), 2, 'total_count informa el total aunque se pida una página de 1');

-- Búsqueda por nombre (sin distinguir mayúsculas ni acentos exactos) y por código de pedido.
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001', 'álvarez')), 2, 'busca por nombre');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001', (select substr(txt, 1, 5) from k where name = 'code'))), 2, 'busca por el comienzo del código de pedido');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001', 'nadie')), 0, 'sin coincidencias');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001', '%')), 0, 'el comodín % se trata como texto, no como «todo»');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001', '_')), 0, 'el comodín _ también');

-- Escanear una entrada la marca como ingresada en la lista.
select is((select outcome::text from public.validate_ticket('10000000-0000-4000-8000-000000000001', (select txt from k where name = 'c1'))), 'aceptado', 'se acepta la entrada 1');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001') where entered_at is not null and seq = 1), 1, 'la lista marca la entrada 1 como ingresada, con hora');
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001', null, 'ingresaron')), 1, 'filtro «ingresaron»');
select is((select seq from public.door_attendees('10000000-0000-4000-8000-000000000001', null, 'faltan')), 2, 'filtro «faltan»: queda la 2');
select throws_ok($$ select * from public.door_attendees('10000000-0000-4000-8000-000000000001', null, 'otra') $$, '22023', null, 'un filtro desconocido se rechaza');
reset role;

-- ================================================================ alcance
select set_config('request.jwt.claims', '{"sub":"99999999-0000-4000-8000-00000000009d","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.door_attendees('10000000-0000-4000-8000-000000000001') $$, '42501', null, 'la puerta de OTRO evento no ve esta lista');
reset role;
select set_config('request.jwt.claims', '{"sub":"77777777-0000-4000-8000-000000000077","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.door_attendees('10000000-0000-4000-8000-000000000001')), 2, 'la puerta global ve la lista de cualquier evento');
reset role;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.door_attendees('10000000-0000-4000-8000-000000000001') $$, '42501', null, 'el rol Pagos no entra a la puerta');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.door_attendees('10000000-0000-4000-8000-000000000001') $$, '42501', null, 'un comprador no ve la lista');
reset role;
set local role anon;
select throws_ok($$ select * from public.door_attendees('10000000-0000-4000-8000-000000000001') $$, '42501', null, 'anónimo no ve la lista');
reset role;

-- ================================================================ privacidad
select is((select pg_get_function_result('public.door_attendees(uuid,text,text,integer,integer)'::regprocedure)),
  'TABLE(seq integer, total integer, holder_name text, order_code text, type_name text, ticket_status text, entered_at timestamp with time zone, total_count bigint)',
  'la lista no devuelve correo, celular ni el código del QR');

select * from finish();
rollback;
