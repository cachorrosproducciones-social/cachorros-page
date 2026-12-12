begin;
select plan(7);

select ok((select public from storage.buckets where id = 'hero-media'), 'el video se sirve por una URL pública');
select is((select file_size_limit from storage.buckets where id = 'hero-media'), 4000000::bigint, 'el almacenamiento limita el archivo a 4 MB');
select ok(has_column_privilege('anon', 'public.site_settings', 'hero_video_id', 'select'), 'la portada pública puede leer el video configurado');
select ok(not has_function_privilege('anon', 'public.admin_set_hero_video(uuid)', 'execute'), 'solo usuarios autenticados pueden invocar el cambio');
select ok(not has_column_privilege('authenticated', 'public.site_settings', 'hero_video_id', 'update'), 'el puntero no admite escritura directa');

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_set_hero_video('cccccccc-0000-4000-8000-0000000000c1') $$, '42501', 'sin_permiso', 'una sesión sin rol admin no puede publicar');
reset role;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data)
values ('aaaaaaaa-0000-4000-8000-000000001501', 'adm@hero-video.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin video"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000001501', 'admin');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000001501","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.admin_set_hero_video('aaaaaaaa-0000-4000-8000-000000001502') $$, '22023', 'datos_invalidos', 'la publicación exige el video y su fotograma en Storage');
reset role;

select * from finish();
rollback;
