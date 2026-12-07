begin;
select * from no_plan();

select is((select relrowsecurity from pg_class where oid = 'public.drive_connection'::regclass), true, 'RLS activo en la conexión de Drive');
select is(has_table_privilege('anon', 'public.drive_connection', 'select'), false, 'anónimo no lee el token');
select is(has_table_privilege('authenticated', 'public.drive_connection', 'select'), false, 'una sesión (tampoco admin) no lee el token');
select is(has_table_privilege('authenticated', 'public.drive_connection', 'insert'), false, 'una sesión no puede escribirlo');
select is(has_table_privilege('service_role', 'public.drive_connection', 'insert'), true, 'el servidor sí');
select is(has_function_privilege('anon', 'public.drive_log(uuid, text, jsonb)', 'execute'), false, 'anónimo no audita');
select is(has_function_privilege('authenticated', 'public.drive_log(uuid, text, jsonb)', 'execute'), false, 'una sesión no audita');
select throws_ok($$ select public.drive_log(null, 'otra_cosa') $$, 'P0001', 'datos_invalidos', 'solo acciones conocidas');

select * from finish();
rollback;
