-- F08d · Pedidos unificado: staff_orders / staff_orders_counts (secciones, búsqueda, filtros, orden, paginación, alcance por rol y evento).
begin;
select * from no_plan();

create temp table k (name text primary key, id uuid, txt text);
grant select, insert on k to authenticated, anon, service_role;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000b1', 'ana@f09.test',  'authenticated', 'authenticated', now(), '{"full_name":"Ana Pedidos","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b2', 'beto@f09.test', 'authenticated', 'authenticated', now(), '{"full_name":"Beto Pedidos","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b3', 'pay@f09.test',  'authenticated', 'authenticated', now(), '{"full_name":"Pagos F09"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b4', 'adm@f09.test',  'authenticated', 'authenticated', now(), '{"full_name":"Admin F09"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b5', 'esc1@f09.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos del evento 1"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b6', 'esc4@f09.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos del evento 4"}');
insert into public.staff_roles (user_id, role, event_id) values
  ('aaaaaaaa-0000-4000-8000-0000000000b3', 'payments', null),
  ('aaaaaaaa-0000-4000-8000-0000000000b4', 'admin', null),
  ('aaaaaaaa-0000-4000-8000-0000000000b5', 'payments', '10000000-0000-4000-8000-000000000001'),
  ('aaaaaaaa-0000-4000-8000-0000000000b6', 'payments', '10000000-0000-4000-8000-000000000004');
insert into k select 'batch', tb.id from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id where tt.event_id = '10000000-0000-4000-8000-000000000001';

-- o1: confirmado (Ana) · o2: en revisión con n.º de operación (Beto) · o3: reservado (Ana)
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o1', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-f09-0001');
select public.attach_payment_proof((select id from k where name = 'o1'), 'f09/o1.png', 'image/png', 500, now());
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o2', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-f09-0002');
select public.attach_payment_proof((select id from k where name = 'o2'), 'f09/o2.png', 'image/png', 500, now(), 'OP-F09-0002');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o3', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-f09-0003');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b3","role":"authenticated"}', true);
set local role authenticated;
select public.reconcile_order((select id from k where name = 'o1'), 'confirmar', 'MOV-F09-0001', (select total_cents from public.orders where id = (select id from k where name = 'o1')), now());
reset role;
update k set txt = (select code from public.orders where id = k.id) where name in ('o1', 'o2', 'o3');
-- o2 creado antes que o3 (el orden «antiguos» lo pone primero)
update public.orders set created_at = now() - interval '5 minutes' where id = (select id from k where name = 'o2');

-- ===== permisos =====
set local role anon;
select throws_ok($$ select * from public.staff_orders('pendientes') $$, '42501', null, 'anónimo no ve pedidos');
select throws_ok($$ select * from public.staff_orders_counts() $$, '42501', null, 'anónimo no ve contadores');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.staff_orders('pendientes') $$, '42501', 'sin_permiso', 'un comprador no ve los pedidos de todos');
select throws_ok($$ select * from public.staff_orders_counts() $$, '42501', 'sin_permiso', 'un comprador no ve contadores');
reset role;

-- ===== pagos (alcance global) =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b3","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test')), 2, 'pendientes: el en revisión y el reservado');
select is((select count(*)::int from public.staff_orders('confirmados', '@f09.test')), 1, 'confirmados: el confirmado');
select is((select code from public.staff_orders('confirmados', '@f09.test')), (select txt from k where name = 'o1'), 'es el pedido de Ana');
select is((select movement_id from public.staff_orders('confirmados', '@f09.test')), 'MOV-F09-0001', 'se ve el movimiento acreditado');
select ok((select confirmed_at is not null from public.staff_orders('confirmados', '@f09.test')), 'se ve cuándo se confirmó');
select is((select buyer_email from public.staff_orders('confirmados', '@f09.test')), 'ana@f09.test', 'se ve quién compró (correo)');
select is((select buyer_name from public.staff_orders('confirmados', '@f09.test')), 'Ana Pedidos', 'se ve quién compró (nombre)');

select is((select pendientes::int from public.staff_orders_counts('@f09.test')), 2, 'contador de pendientes');
select is((select para_revisar::int from public.staff_orders_counts('@f09.test')), 1, 'contador para revisar (con comprobante)');
select is((select reservados::int from public.staff_orders_counts('@f09.test')), 1, 'contador esperando pago');
select is((select confirmados::int from public.staff_orders_counts('@f09.test')), 1, 'contador de confirmados');

-- búsqueda
select is((select count(*)::int from public.staff_orders('pendientes', 'ana pedidos')), 1, 'por nombre (sin distinguir mayúsculas): su reservado');
select is((select count(*)::int from public.staff_orders('pendientes', 'beto@f09')), 1, 'por correo');
select is((select code from public.staff_orders('pendientes', 'OP-F09-0002')), (select txt from k where name = 'o2'), 'por número de operación declarado');
select is((select count(*)::int from public.staff_orders('confirmados', 'mov-f09-0001')), 1, 'por ID de movimiento');
select is((select count(*)::int from public.staff_orders('pendientes', (select lower(txt) from k where name = 'o3'))), 1, 'por número de pedido');
select ok((select count(*) >= 2 from public.staff_orders('pendientes', 'noche de salsa')), 'por título del evento');
select is((select count(*)::int from public.staff_orders('pendientes', '12000') where buyer_email like '%@f09.test'), 2, 'por importe exacto (12000)');
select is((select count(*)::int from public.staff_orders('pendientes', '$ 12.000') where buyer_email like '%@f09.test'), 2, 'por importe con formato ($ 12.000)');
select is((select count(*)::int from public.staff_orders('pendientes', '12001') where buyer_email like '%@f09.test'), 0, 'otro importe no coincide');
select is((select count(*)::int from public.staff_orders('pendientes', '%')), 0, 'el comodín % se trata como texto');
select is((select count(*)::int from public.staff_orders('pendientes', 'zzz-no-existe')), 0, 'sin resultados');

-- estado, evento, fechas
select is((select code from public.staff_orders('pendientes', '@f09.test', null, 'en_revision')), (select txt from k where name = 'o2'), 'estado: para revisar');
select is((select code from public.staff_orders('pendientes', '@f09.test', null, 'reservado')), (select txt from k where name = 'o3'), 'estado: esperando pago');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', null, 'tardio')), 0, 'estado: tardío (ninguno)');
select throws_ok($$ select * from public.staff_orders('pendientes', null, null, 'inventado') $$, 'P0001', 'datos_invalidos', 'estado inválido rechazado');
select throws_ok($$ select * from public.staff_orders('todos') $$, 'P0001', 'datos_invalidos', 'sección inválida rechazada');
select throws_ok($$ select * from public.staff_orders('pendientes', null, null, null, null, null, 'raro') $$, 'P0001', 'datos_invalidos', 'orden inválido rechazado');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', '10000000-0000-4000-8000-000000000001')), 2, 'evento: el de las pruebas');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', '10000000-0000-4000-8000-000000000004')), 0, 'evento: otro evento, ninguno');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', null, null, (now() at time zone 'America/Argentina/Cordoba')::date, (now() at time zone 'America/Argentina/Cordoba')::date)), 2, 'fecha: hoy');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', null, null, (now() at time zone 'America/Argentina/Cordoba')::date + 1)), 0, 'fecha: desde mañana, ninguno');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', null, null, null, (now() at time zone 'America/Argentina/Cordoba')::date - 1)), 0, 'fecha: hasta ayer, ninguno');
select is((select count(*)::int from public.staff_orders('confirmados', '@f09.test', null, null, (now() at time zone 'America/Argentina/Cordoba')::date, (now() at time zone 'America/Argentina/Cordoba')::date)), 1, 'fecha de un confirmado = la de su confirmación');

-- orden y paginación
select is((select code from public.staff_orders('pendientes', '@f09.test') limit 1), (select txt from k where name = 'o2'), 'pendientes: los más antiguos primero por defecto');
select is((select code from public.staff_orders('pendientes', '@f09.test', null, null, null, null, 'recientes') limit 1), (select txt from k where name = 'o3'), 'orden: más recientes primero');
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test', null, null, null, null, null, 1, 0)), 1, 'paginación: una por página');
select is((select total_count::int from public.staff_orders('pendientes', '@f09.test', null, null, null, null, null, 1, 0)), 2, 'paginación: el total no depende de la página');
select is((select code from public.staff_orders('pendientes', '@f09.test', null, null, null, null, null, 1, 1)), (select txt from k where name = 'o3'), 'paginación: la segunda página');

-- alcance por evento: pagos asignado al evento 4 no ve los del 1; asignado al 1, sí
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b6","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test')), 0, 'pagos de otro evento: no ve estos pedidos');
select is((select pendientes::int + confirmados::int from public.staff_orders_counts('@f09.test')), 0, 'ni en los contadores');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b5","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test')) + (select count(*)::int from public.staff_orders('confirmados', '@f09.test')), 3, 'pagos de ese evento: ve los 3');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000b4","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.staff_orders('pendientes', '@f09.test')) + (select count(*)::int from public.staff_orders('confirmados', '@f09.test')), 3, 'administración: ve los 3');
reset role;

select * from finish();
rollback;
