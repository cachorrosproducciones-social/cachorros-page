-- Portada en carrusel: hasta 3 imágenes, lectura pública, escritura solo admin con funciones auditadas.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000110a1', 'adm@f110.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Carrusel"}'),
  ('cccccccc-0000-4000-8000-0000000110c1', 'buyer@f110.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora Carrusel","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-0000000110a1', 'admin');

-- Punto de partida conocido
delete from public.hero_slides;
insert into public.hero_slides (position, image_path, alt) values (1, '/media/pista-02.jpg', 'Foto uno de prueba'), (2, '/media/pista-01.jpg', 'Foto dos de prueba');

-- ===== lectura pública, sin escritura directa
set local role anon;
select is((select count(*)::int from public.hero_slides), 2, 'cualquiera lee las imágenes del carrusel');
select throws_ok($$ select updated_by from public.hero_slides $$, '42501', null, 'la columna de quién editó no es pública');
select throws_ok($$ update public.hero_slides set alt = 'x x x' $$, '42501', null, 'anónimo no escribe directamente');
select throws_ok($$ select public.admin_set_hero_slide(3::smallint, '/media/pista-01.jpg', 'Tercera foto') $$, '42501', null, 'anónimo no usa las funciones');
reset role;

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000110c1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_set_hero_slide(3::smallint, '/media/pista-01.jpg', 'Tercera foto') $$, '42501', 'sin_permiso', 'un comprador no agrega imágenes');
select throws_ok($$ select public.admin_remove_hero_slide(1::smallint) $$, '42501', 'sin_permiso', 'un comprador no quita imágenes');
select throws_ok($$ select public.admin_move_hero_slide(1::smallint, 1::smallint) $$, '42501', 'sin_permiso', 'un comprador no reordena');
reset role;

-- ===== admin
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000110a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_set_hero_slide(4::smallint, '/media/pista-01.jpg', 'Cuarta foto') $$, 'P0001', 'datos_invalidos', 'no hay cuarta posición');
select throws_ok($$ select public.admin_set_hero_slide(3::smallint, '../secreto.jpg', 'Ruta mala') $$, '23514', null, 'la ruta se valida (sin ..)');
select is(public.admin_set_hero_slide(3::smallint, 'uploads/abc.png', 'Tercera foto'), null, 'agrega la tercera a continuación (no había anterior)');
select is(public.admin_set_hero_slide(1::smallint, 'uploads/nueva.png', 'Primera nueva'), '/media/pista-02.jpg', 'reemplazar devuelve la ruta anterior para borrarla');
select lives_ok($$ select public.admin_move_hero_slide(3::smallint, -1::smallint) $$, 'mueve la tercera antes');
select results_eq($$ select image_path from public.hero_slides order by position $$, $$ values ('uploads/nueva.png'), ('uploads/abc.png'), ('/media/pista-01.jpg') $$, 'el orden cambió');
select throws_ok($$ select public.admin_move_hero_slide(1::smallint, -1::smallint) $$, 'P0001', 'datos_invalidos', 'la primera no sube más');
select is(public.admin_remove_hero_slide(2::smallint), 'uploads/abc.png', 'quitar devuelve la ruta quitada');
select results_eq($$ select position::int, image_path from public.hero_slides order by position $$, $$ values (1, 'uploads/nueva.png'), (2, '/media/pista-01.jpg') $$, 'las siguientes se corren: sin huecos');
select lives_ok($$ select public.admin_remove_hero_slide(2::smallint) $$, 'quita la segunda');
select throws_ok($$ select public.admin_remove_hero_slide(1::smallint) $$, 'P0001', 'portada_sin_imagen', 'la portada nunca queda sin imagen');
select lives_ok($$ select public.admin_set_hero_slide_alt(1::smallint, 'Descripción corregida') $$, 'corrige la descripción');
select is((select alt from public.hero_slides where position = 1), 'Descripción corregida', 'descripción guardada');
reset role;

-- Una imagen del carrusel está «en uso»: no se borra del registro de medios
insert into public.site_media (id, path, alt, mime_type, size_bytes) values ('eeeeeeee-0000-4000-8000-0000000110e1', 'uploads/nueva.png', 'Primera nueva', 'image/png', 100);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000110a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_delete_media('eeeeeeee-0000-4000-8000-0000000110e1') $$, 'P0001', 'medio_en_uso', 'no se borra una imagen que muestra el carrusel');
reset role;

select ok((select count(*) from public.audit_log where entity = 'hero_slide' and actor = 'aaaaaaaa-0000-4000-8000-0000000110a1') >= 6, 'cada cambio quedó auditado');

select * from finish();
rollback;
