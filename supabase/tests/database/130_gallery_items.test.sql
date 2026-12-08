-- Galería (fotos y videos): lectura pública, escritura solo admin con funciones auditadas.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000130a1', 'adm@f130.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Galeria"}'),
  ('cccccccc-0000-4000-8000-0000000130c1', 'buyer@f130.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora Galeria","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-0000000130a1', 'admin');

delete from public.gallery_items;
select ok(exists (select 1 from storage.buckets where id = 'gallery' and public and file_size_limit = 52428800), 'bucket público con tope de 50 MB');

-- ===== sin permiso
set local role anon;
select throws_ok($$ select public.admin_add_gallery_item('image', 'items/11111111-1111-4111-8111-111111111111.jpg', null, 800, 600, null, null) $$, '42501', null, 'anónimo no agrega');
select throws_ok($$ insert into public.gallery_items (kind, path, width, height, position) values ('image', 'items/11111111-1111-4111-8111-111111111111.jpg', 1, 1, 0) $$, '42501', null, 'anónimo no escribe directamente');
reset role;

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000130c1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_add_gallery_item('image', 'items/11111111-1111-4111-8111-111111111111.jpg', null, 800, 600, null, null) $$, '42501', 'sin_permiso', 'un comprador no agrega');
reset role;

-- ===== admin
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000130a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_add_gallery_item('image', '../fuera.jpg', null, 800, 600, null, null) $$, '23514', null, 'la ruta se valida');
select throws_ok($$ select public.admin_add_gallery_item('video', 'items/22222222-2222-4222-8222-222222222222.mp4', null, 720, 1280, null, null) $$, '23514', null, 'un video necesita cuadro fijo');
select throws_ok($$ select public.admin_add_gallery_item('image', 'items/22222222-2222-4222-8222-222222222222.mp4', null, 720, 1280, null, null) $$, '23514', null, 'el tipo coincide con la extensión');
select throws_ok($$ select public.admin_add_gallery_item('image', 'items/33333333-3333-4333-8333-333333333333.jpg', null, 800, 600, null, '99999999-9999-4999-8999-999999999999') $$, 'P0001', 'datos_invalidos', 'la edición tiene que existir');
select lives_ok($$ select public.admin_add_gallery_item('image', 'items/11111111-1111-4111-8111-111111111111.jpg', null, 800, 600, '   ', null) $$, 'agrega una foto sin descripción');
select lives_ok($$ select public.admin_add_gallery_item('video', 'items/22222222-2222-4222-8222-222222222222.webm', 'items/44444444-4444-4444-8444-444444444444.jpg', 720, 1280, 'Ronda de bachata', null) $$, 'agrega un video con cuadro fijo');
select results_eq($$ select path from public.gallery_items order by position $$,
  $$ values ('items/22222222-2222-4222-8222-222222222222.webm'), ('items/11111111-1111-4111-8111-111111111111.jpg') $$, 'lo nuevo va primero');
select is((select alt from public.gallery_items where kind = 'image'), null, 'descripción vacía queda nula');
select lives_ok($$ select public.admin_move_gallery_item((select id from public.gallery_items where kind = 'image'), -1::smallint) $$, 'mueve la foto antes');
select results_eq($$ select kind from public.gallery_items order by position $$, $$ values ('image'), ('video') $$, 'el orden cambió');
select throws_ok($$ select public.admin_move_gallery_item((select id from public.gallery_items where kind = 'image'), -1::smallint) $$, 'P0001', 'datos_invalidos', 'la primera no sube más');
select lives_ok($$ select public.admin_update_gallery_item((select id from public.gallery_items where kind = 'image'), 'Pista llena', null) $$, 'corrige la descripción');
select is((select alt from public.gallery_items where kind = 'image'), 'Pista llena', 'descripción guardada');
select is(public.admin_remove_gallery_item((select id from public.gallery_items where kind = 'video')),
  array['items/22222222-2222-4222-8222-222222222222.webm', 'items/44444444-4444-4444-8444-444444444444.jpg'], 'quitar devuelve archivo y cuadro fijo');
reset role;

-- ===== lectura pública
set local role anon;
select is((select count(*)::int from public.gallery_items), 1, 'cualquiera lee la galería');
select throws_ok($$ select uploaded_by from public.gallery_items $$, '42501', null, 'quién subió no es público');
reset role;

select ok((select count(*) from public.audit_log where entity = 'gallery_item' and actor = 'aaaaaaaa-0000-4000-8000-0000000130a1') >= 5, 'cada cambio quedó auditado');

select * from finish();
rollback;
