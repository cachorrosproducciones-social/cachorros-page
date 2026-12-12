begin;
select plan(7);

select ok(has_column_privilege('anon', 'public.site_settings', 'footer_tagline', 'select'), 'el sitio público puede leer la frase');
select ok(not has_column_privilege('authenticated', 'public.site_settings', 'footer_tagline', 'update'), 'la frase no se modifica directamente');

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data)
values ('aaaaaaaa-0000-4000-8000-000000001601', 'adm@footer-tagline.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin pie"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000001601', 'admin');

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-000000001601","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.update_site_settings('{"footer_tagline":"Prueba"}') $$, '42501', 'sin_permiso', 'una sesión pública no puede editar la frase');
reset role;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000001601","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.update_site_settings('{"footer_tagline":"  Nos encontramos en la pista.  "}') $$, 'administración puede editar la frase');
select is((select footer_tagline from public.site_settings), 'Nos encontramos en la pista.', 'se guarda el texto sin espacios al borde');
select throws_ok($$ select public.update_site_settings(jsonb_build_object('footer_tagline', repeat('x', 161))) $$, '23514', null, 'la frase admite hasta 160 caracteres');
reset role;
select ok(exists (
  select 1 from public.audit_log
  where actor = 'aaaaaaaa-0000-4000-8000-000000001601' and action = 'ajustes_sitio_actualizados'
    and detail->'campos' ? 'footer_tagline'
), 'la escritura usa la auditoría de ajustes');

select * from finish();
rollback;
