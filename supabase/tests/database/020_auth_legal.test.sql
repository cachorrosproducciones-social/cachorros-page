-- REQ-02 / T07: alta con aceptación versionada del lado servidor, aislamiento entre personas.
begin;
select plan(17);

-- Versión vieja ya reemplazada por la vigente (para probar el rechazo de textos desactualizados).
insert into public.legal_documents (kind, version, published_at) values ('privacy', 'vieja', now() - interval '30 days');

-- A: se registra aceptando las versiones vigentes → perfil + 2 aceptaciones atómicas.
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a@example.test', 'authenticated', 'authenticated',
   '{"full_name":"Persona A","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'Persona A', 'el alta crea el perfil');
select is((select count(*)::int from public.acceptances where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 2, 'el alta registra ambas aceptaciones');
select ok((select bool_and(accepted_at > now() - interval '1 minute') from public.acceptances where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'la fecha de aceptación la pone el servidor');

-- B: declara una versión desactualizada → el alta entera falla (no queda perfil huérfano).
select throws_ok($$ insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'b@example.test', 'authenticated', 'authenticated',
   '{"full_name":"Persona B","accepted_privacy_version":"vieja","accepted_terms_version":"2026-11-borrador"}') $$,
  '23514', 'Las versiones aceptadas no son las vigentes', 'versión desactualizada: se rechaza el alta');
select is((select count(*)::int from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0, 'sin perfil huérfano tras el rechazo');

-- C: alta sin declarar aceptación (p. ej. cuenta creada por canal administrativo) → sin aceptaciones; reintentable.
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('cccccccc-0000-4000-8000-00000000000c', 'c@example.test', 'authenticated', 'authenticated', '{}');
select is((select full_name from public.profiles where id = 'cccccccc-0000-4000-8000-00000000000c'), 'Persona', 'nombre genérico si ni el correo alcanza el mínimo');
select is((select count(*)::int from public.acceptances where user_id = 'cccccccc-0000-4000-8000-00000000000c'), 0, 'sin declaración no se registra aceptación');

-- ===== Persona A =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.profiles), 1, 'A ve solo su propio perfil');
select is((select count(*)::int from public.acceptances), 2, 'A ve solo sus aceptaciones');
select is((select public.has_current_acceptance()), true, 'A tiene las versiones vigentes aceptadas');
select throws_ok($$ insert into public.acceptances (user_id, kind, version) values ('cccccccc-0000-4000-8000-00000000000c', 'privacy', '2026-11-borrador') $$,
  '42501', null, 'A no puede registrar aceptaciones a nombre de C');
select throws_ok($$ insert into public.acceptances (user_id, kind, version, accepted_at) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'privacy', 'vieja', now() - interval '1 year') $$,
  '42501', null, 'el cliente no puede fijar accepted_at');
select throws_ok($$ insert into public.acceptances (user_id, kind, version) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'privacy', 'vieja') $$,
  '42501', null, 'no se acepta una versión que ya no es la vigente');
update public.profiles set full_name = 'Hackeada' where id = 'cccccccc-0000-4000-8000-00000000000c';
reset role;
select is((select full_name from public.profiles where id = 'cccccccc-0000-4000-8000-00000000000c'), 'Persona', 'A no puede editar el perfil de C');

-- ===== Persona C: finalización reintentable e idempotente =====
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select is((select public.has_current_acceptance()), false, 'C todavía no puede comprar');
select public.accept_current_legal();
select public.accept_current_legal();
select is((select count(*)::int from public.acceptances), 2, 'aceptar dos veces no duplica (idempotente)');
select is((select public.has_current_acceptance()), true, 'tras aceptar, C queda habilitada');
reset role;

select * from finish();
rollback;
