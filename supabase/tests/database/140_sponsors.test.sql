-- Sponsors: lectura pública, escritura solo admin con funciones auditadas; nombre y enlace opcionales; orden sin huecos.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000140a1', 'adm@f140.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Sponsors"}'),
  ('cccccccc-0000-4000-8000-0000000140c1', 'buyer@f140.test', 'authenticated', 'authenticated', now(), '{"full_name":"Comprador Sponsors","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-0000000140a1', 'admin');

delete from public.sponsors;
insert into public.sponsors (id, position, image_path, name, url) values
  ('bbbbbbbb-0000-4000-8000-0000000140b1', 1, 'uploads/uno.png', 'Uno', 'https://uno.example.com'),
  ('bbbbbbbb-0000-4000-8000-0000000140b2', 2, 'uploads/dos.png', null, null);

-- ===== lectura pública, sin escritura directa
set local role anon;
select is((select count(*)::int from public.sponsors), 2, 'cualquiera lee los sponsors');
select throws_ok($$ select updated_by from public.sponsors $$, '42501', null, 'la columna de quién editó no es pública');
select throws_ok($$ update public.sponsors set name = 'x' $$, '42501', null, 'anónimo no escribe directamente');
select throws_ok($$ select public.admin_add_sponsor('uploads/tres.png', 'Tres', true, null) $$, '42501', null, 'anónimo no usa las funciones');
reset role;

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000140c1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_add_sponsor('uploads/tres.png', 'Tres', true, null) $$, '42501', 'sin_permiso', 'un comprador no agrega sponsors');
select throws_ok($$ select public.admin_remove_sponsor('bbbbbbbb-0000-4000-8000-0000000140b1') $$, '42501', 'sin_permiso', 'un comprador no quita sponsors');
select throws_ok($$ select public.admin_move_sponsor('bbbbbbbb-0000-4000-8000-0000000140b1', 1) $$, '42501', 'sin_permiso', 'un comprador no reordena');
select throws_ok($$ select public.admin_update_sponsor('bbbbbbbb-0000-4000-8000-0000000140b1', 'X', true, null) $$, '42501', 'sin_permiso', 'un comprador no edita');
reset role;

-- ===== admin
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000140a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_add_sponsor('../secreto.png', null, true, null) $$, '23514', null, 'la ruta se valida (sin ..)');
select throws_ok($$ select public.admin_add_sponsor('uploads/x.png', null, true, 'javascript:alert(1)') $$, '23514', null, 'el enlace solo admite http(s)');
select isnt(public.admin_add_sponsor('uploads/tres.png', '   ', false, '  '), null, 'agrega con nombre y enlace vacíos');
select results_eq($$ select position, name, show_name, url from public.sponsors where image_path = 'uploads/tres.png' $$,
  $$ values (3, null::text, false, null::text) $$, 'va al final; nombre y enlace vacíos quedan en null');
select is(public.admin_update_sponsor('bbbbbbbb-0000-4000-8000-0000000140b2', ' Dos ', true, 'https://instagram.com/dos'), null, 'editar sin imagen nueva no devuelve ruta');
select results_eq($$ select name, url from public.sponsors where id = 'bbbbbbbb-0000-4000-8000-0000000140b2' $$,
  $$ values ('Dos'::text, 'https://instagram.com/dos'::text) $$, 'nombre y enlace guardados');
select is(public.admin_update_sponsor('bbbbbbbb-0000-4000-8000-0000000140b2', 'Dos', true, null, 'uploads/dos-b.png'), 'uploads/dos.png', 'reemplazar la imagen devuelve la anterior');
select lives_ok($$ select public.admin_move_sponsor('bbbbbbbb-0000-4000-8000-0000000140b2', -1) $$, 'mueve el segundo antes');
select results_eq($$ select image_path from public.sponsors order by position $$, $$ values ('uploads/dos-b.png'), ('uploads/uno.png'), ('uploads/tres.png') $$, 'el orden cambió');
select throws_ok($$ select public.admin_move_sponsor('bbbbbbbb-0000-4000-8000-0000000140b2', -1) $$, 'P0001', 'datos_invalidos', 'el primero no sube más');
select is(public.admin_remove_sponsor('bbbbbbbb-0000-4000-8000-0000000140b2'), 'uploads/dos-b.png', 'quitar devuelve la ruta para borrarla');
select results_eq($$ select position, image_path from public.sponsors order by position $$, $$ values (1, 'uploads/uno.png'), (2, 'uploads/tres.png') $$, 'los siguientes se corren: sin huecos');
select throws_ok($$ select public.admin_remove_sponsor('bbbbbbbb-0000-4000-8000-0000000140b2') $$, 'P0001', 'datos_invalidos', 'quitar uno inexistente falla');

-- Logo o nombre (migración 20261208130000): uno de los dos es obligatorio, nunca ambos vacíos
select throws_ok($$ select public.admin_add_sponsor(null, '  ', true, null) $$, 'P0001', 'sponsor_vacio', 'sin logo ni nombre no se agrega');
select throws_ok($$ select public.admin_add_sponsor('', null, true, null) $$, 'P0001', 'sponsor_vacio', 'ruta vacía y sin nombre tampoco');
select isnt(public.admin_add_sponsor(null, 'Solo Nombre', true, 'https://solonombre.com/'), null, 'se agrega solo con el nombre');
select results_eq($$ select position, image_path, name from public.sponsors where name = 'Solo Nombre' $$,
  $$ values (3, null::text, 'Solo Nombre'::text) $$, 'sin logo: image_path queda en null');
select throws_ok($$ select public.admin_update_sponsor((select id from public.sponsors where name = 'Solo Nombre'), '', true, null) $$, 'P0001', 'sponsor_vacio', 'no se le puede borrar el nombre si no tiene logo');
select throws_ok($$ select public.admin_update_sponsor((select id from public.sponsors where image_path = 'uploads/tres.png'), null, true, null, null, true) $$, 'P0001', 'sponsor_vacio', 'no se le puede quitar el logo si no tiene nombre');
select is(public.admin_update_sponsor((select id from public.sponsors where image_path = 'uploads/uno.png'), 'Uno', true, null, null, true), 'uploads/uno.png', 'quitar el logo (con nombre) devuelve la ruta anterior');
select results_eq($$ select image_path from public.sponsors where name = 'Uno' $$, $$ values (null::text) $$, 'quedó sin logo');
select is(public.admin_update_sponsor((select id from public.sponsors where name = 'Uno'), 'Uno', true, null, 'uploads/uno.png'), null, 'volver a ponerle logo no devuelve ruta (no tenía)');
select is(public.admin_remove_sponsor((select id from public.sponsors where name = 'Solo Nombre')), null, 'quitar uno sin logo funciona y no devuelve ruta');
select throws_ok($$ insert into public.sponsors (position, image_path, name) values (39, null, null) $$, '42501', null, 'tampoco por escritura directa');
reset role;
select throws_ok($$ insert into public.sponsors (position, image_path, name) values (39, null, null) $$, '23514', null, 'la tabla exige logo o nombre');

-- El tope de 40 sponsors
insert into public.sponsors (position, image_path) select g, 'uploads/relleno-' || g || '.png' from generate_series(3, 40) g;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000140a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_add_sponsor('uploads/de-mas.png', null, true, null) $$, 'P0001', 'sponsors_lleno', 'no pasa de 40');
reset role;

-- El logo de un sponsor está «en uso»: no se borra del registro de medios
insert into public.site_media (id, path, alt, mime_type, size_bytes) values ('eeeeeeee-0000-4000-8000-0000000140e1', 'uploads/uno.png', 'Uno', 'image/png', 100);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000140a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_delete_media('eeeeeeee-0000-4000-8000-0000000140e1') $$, 'P0001', 'medio_en_uso', 'no se borra un logo que se muestra');
reset role;

select ok((select count(*) from public.audit_log where entity = 'sponsor' and actor = 'aaaaaaaa-0000-4000-8000-0000000140a1') >= 5, 'cada cambio quedó auditado');

select * from finish();
rollback;
