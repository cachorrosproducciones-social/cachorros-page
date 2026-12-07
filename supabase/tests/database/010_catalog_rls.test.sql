-- T01/T07 (nivel base de datos): visibilidad del catálogo y escritura restringida a administradores.
begin;
select plan(21);

-- Personas: un comprador común y un administrador asignado por el canal administrativo (SQL como postgres).
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'comprador@example.test', 'authenticated', 'authenticated', '{"full_name":"Comprador Prueba"}'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'admin@example.test', 'authenticated', 'authenticated', '{"full_name":"Admin Prueba"}');
insert into public.staff_roles (user_id, role) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'admin');

-- ===== Anónimo =====
set local role anon;
select is((select count(*)::int from public.events), 5, 'anónimo: ve 3 publicados + 2 finalizados');
select is((select count(*)::int from public.events where slug = 'borrador-no-publico'), 0, 'anónimo: el borrador no existe');
select is((select count(*)::int from public.agenda where slug = 'borrador-no-publico'), 0, 'anónimo: el borrador no aparece en la agenda');
select is((select count(*)::int from public.ticket_types tt join public.events e on e.id = tt.event_id where e.slug = 'borrador-no-publico'), 0, 'anónimo: no ve tipos de un borrador');
select is((select count(*)::int from public.ticket_batches), 3, 'anónimo: solo tandas de eventos públicos');
select is((select count(*)::int from public.venues), 2, 'anónimo: ve los salones de eventos públicos');
select results_eq($$ select slug, sale_status from public.agenda where slug in ('noche-de-salsa-y-bachata','fusion-de-fin-de-ano','bachata-sensual','siete-anos') order by slug $$,
  $$ values ('bachata-sensual','agotado'), ('fusion-de-fin-de-ano','proximamente'), ('noche-de-salsa-y-bachata','a_la_venta'), ('siete-anos','finalizado') $$,
  'estados derivados: agotado, próximamente, a la venta, finalizado');
select is((select price_cents from public.agenda where slug = 'noche-de-salsa-y-bachata'), 1200000, 'precio en centavos enteros');
select throws_ok($$ insert into public.events (slug, title, starts_at, venue_id) values ('x-x', 'Intruso', now(), '00000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'anónimo no puede insertar eventos');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anónimo no tiene acceso a perfiles');
select is((select count(*)::int from public.staff_roles), 0, 'anónimo no ve roles de personal (RLS, sin política)');
reset role;

-- ===== Comprador autenticado (no admin) =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.events), 5, 'comprador: mismo catálogo público, sin borradores');
select throws_ok($$ insert into public.events (slug, title, starts_at, venue_id) values ('x-x', 'Intruso', now(), '00000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'comprador no puede crear eventos (RLS)');
update public.events set title = 'Hackeado' where slug = 'noche-de-salsa-y-bachata';
select is((select title from public.events where slug = 'noche-de-salsa-y-bachata'), 'Noche de Salsa y Bachata', 'comprador: el UPDATE no cambia nada');
select throws_ok($$ insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'admin') $$,
  '42501', null, 'nadie puede autoasignarse un rol (sin privilegio de INSERT)');
select throws_ok($$ update public.staff_roles set role = 'admin' $$, '42501', null, 'tampoco modificarlo');
select is((select count(*)::int from public.staff_roles), 0, 'comprador: no ve roles ajenos');
reset role;

-- ===== Administrador =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.events), 6, 'admin: ve también el borrador');
update public.events set status = 'published', title = 'Borrador publicado' where slug = 'borrador-no-publico';
select is((select status::text from public.events where slug = 'borrador-no-publico'), 'published', 'admin: publica un borrador');
select is((select updated_at > created_at from public.events where slug = 'borrador-no-publico'), true, 'updated_at se actualiza solo');
reset role;

-- Tras publicar, el anónimo lo ve (T01: publicar un borrador → URL directa).
set local role anon;
select is((select count(*)::int from public.agenda where slug = 'borrador-no-publico'), 1, 'anónimo: ahora ve el evento publicado');
reset role;

select * from finish();
rollback;
