-- F08 · Panel de administración: ajustes del sitio, medios, usuarios/roles y entradas vendidas.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'adm1@f08.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Uno"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000a2', 'adm2@f08.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Dos"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'pay@f08.test',  'authenticated', 'authenticated', now(), '{"full_name":"Pagos Uno"}'),
  ('cccccccc-0000-4000-8000-0000000000c1', 'buyer@f08.test','authenticated', 'authenticated', now(), '{"full_name":"Compradora F08","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('dddddddd-0000-4000-8000-0000000000d1', 'nuevo@f08.test','authenticated', 'authenticated', null, '{"full_name":"Sin Confirmar"}');
insert into public.staff_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'admin'),
  ('aaaaaaaa-0000-4000-8000-0000000000a2', 'admin'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'payments');

-- ===== ajustes del sitio: lectura pública, escritura solo admin =====
set local role anon;
select is((select count(*)::int from public.site_settings), 1, 'cualquiera puede leer los ajustes públicos (una sola fila)');
select ok((select column_default like '''brasa''%' from information_schema.columns where table_schema = 'public' and table_name = 'site_settings' and column_name = 'theme'), 'tema por defecto: brasa'); -- el tema elegido en la base local puede ser otro
select throws_ok($$ update public.site_settings set theme = 'dorado' $$, '42501', null, 'anónimo no escribe ajustes directamente');
select throws_ok($$ select public.update_site_settings('{"theme":"dorado"}'::jsonb) $$, '42501', null, 'anónimo no usa la función de edición');
reset role;

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ update public.site_settings set theme = 'dorado' $$, '42501', null, 'un comprador no escribe ajustes directamente');
select throws_ok($$ select public.update_site_settings('{"theme":"dorado"}'::jsonb) $$, '42501', 'sin_permiso', 'un comprador no edita ajustes');
select throws_ok($$ select * from public.admin_list_users() $$, '42501', 'sin_permiso', 'un comprador no lista usuarios');
select throws_ok($$ select * from public.admin_sold_tickets() $$, '42501', 'sin_permiso', 'un comprador no ve las entradas de todos');
select throws_ok($$ select * from public.admin_overview() $$, '42501', 'sin_permiso', 'un comprador no ve el resumen');
select throws_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'admin', null, true) $$, '42501', 'sin_permiso', 'nadie se autoasigna admin');
select is((select count(*)::int from public.site_media), 0, 'un comprador no ve el registro de medios');
reset role;

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.update_site_settings('{"theme":"dorado"}'::jsonb) $$, '42501', 'sin_permiso', 'pagos tampoco edita ajustes (solo admin)');
select throws_ok($$ select * from public.admin_list_users() $$, '42501', 'sin_permiso', 'pagos no lista usuarios');
reset role;

-- ===== admin: ediciones válidas e inválidas =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.update_site_settings('{"theme":"bachata","whatsapp_number":"+54 9 3547 56-4055","contact_email":"hola@cachorros.example","instagram_url":"https://www.instagram.com/cachorros.producciones/","hero_title":"Una noche para bailar"}'::jsonb) $$, 'el admin edita ajustes válidos');
select is((select theme from public.site_settings), 'bachata', 'el tema cambió');
select is((select whatsapp_number from public.site_settings), '5493547564055', 'el número se normaliza a solo dígitos');
select is((select hero_title from public.site_settings), 'Una noche para bailar', 'el título de portada cambió');
select throws_ok($$ select updated_by from public.site_settings $$, '42501', null, 'el id interno de quien editó no es legible desde la API pública (privilegio por columna)');
reset role;
select is((select updated_by from public.site_settings), 'aaaaaaaa-0000-4000-8000-0000000000a1'::uuid, 'queda registrado quién lo cambió');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.audit_log where action = 'ajustes_sitio_actualizados' and actor = 'aaaaaaaa-0000-4000-8000-0000000000a1'), 1, 'el cambio queda auditado');
select throws_ok($$ select public.update_site_settings('{"theme":"rosa-furioso"}'::jsonb) $$, '23514', null, 'un tema inexistente se rechaza');
select lives_ok($$ select public.update_site_settings('{"accent_color":"#00bcd4","accent_opacity":"80"}'::jsonb) $$, 'el admin elige un color de acento con transparencia');
select is((select accent_color || '/' || accent_opacity from public.site_settings), '#00bcd4/80', 'el color y la transparencia quedaron guardados');
select throws_ok($$ select public.update_site_settings('{"accent_color":"rojo"}'::jsonb) $$, '23514', null, 'un color que no es #rrggbb se rechaza');
select throws_ok($$ select public.update_site_settings('{"accent_color":"url(x);}"}'::jsonb) $$, '23514', null, 'un color con código CSS se rechaza');
select throws_ok($$ select public.update_site_settings('{"accent_opacity":"10"}'::jsonb) $$, '23514', null, 'una transparencia fuera de 40–100 se rechaza');
select lives_ok($$ select public.update_site_settings('{"accent_color":"","accent_opacity":"100"}'::jsonb) $$, 'color vacío = vuelve al acento base');
select is((select accent_color from public.site_settings), null, 'el acento base se guarda como sin color');
select throws_ok($$ select public.update_site_settings('{"instagram_url":"javascript:alert(1)"}'::jsonb) $$, '23514', null, 'una red social con javascript: se rechaza');
select throws_ok($$ select public.update_site_settings('{"instagram_url":"https://evil.example/instagram.com/x"}'::jsonb) $$, '23514', null, 'una red social con otro dominio se rechaza');
select throws_ok($$ select public.update_site_settings('{"instagram_url":"http://instagram.com/x"}'::jsonb) $$, '23514', null, 'solo https');
select throws_ok($$ select public.update_site_settings('{"whatsapp_number":"12345"}'::jsonb) $$, '23514', null, 'un WhatsApp demasiado corto se rechaza');
select throws_ok($$ select public.update_site_settings('{"contact_email":"no-es-un-correo"}'::jsonb) $$, '23514', null, 'un correo inválido se rechaza');
select throws_ok($$ select public.update_site_settings('{"hero_image":"../../etc/passwd"}'::jsonb) $$, '23514', null, 'una ruta con .. se rechaza');
select throws_ok($$ select public.update_site_settings('{"hero_title":""}'::jsonb) $$, '23514', null, 'el título de portada no puede quedar vacío');
select throws_ok($$ select public.update_site_settings('{"campo_inventado":"x"}'::jsonb) $$, 'P0001', 'datos_invalidos', 'campos desconocidos se rechazan');
select throws_ok($$ select public.update_site_settings('[1,2]'::jsonb) $$, 'P0001', 'datos_invalidos', 'el cuerpo debe ser un objeto');
select lives_ok($$ select public.update_site_settings('{"instagram_url":""}'::jsonb) $$, 'vaciar una red social la quita');
select is((select instagram_url from public.site_settings), null, 'la red vaciada queda sin dato');

-- ===== medios =====
select lives_ok($$ select public.admin_register_media('uploads/portada-1.jpg', 'Pista de baile', 'image/jpeg', 120000) $$, 'el admin registra una imagen');
select throws_ok($$ select public.admin_register_media('../x.jpg', 'Pista de baile', 'image/jpeg', 1) $$, '23514', null, 'una ruta insegura se rechaza');
select throws_ok($$ select public.admin_register_media('uploads/malo.exe', 'Pista de baile', 'image/jpeg', 1) $$, '23514', null, 'solo extensiones de imagen');
select throws_ok($$ select public.admin_register_media('uploads/x.jpg', 'Pista de baile', 'application/pdf', 1) $$, '23514', null, 'solo tipos de imagen');
select is((select count(*)::int from public.site_media where path = 'uploads/portada-1.jpg'), 1, 'el admin ve lo que subió (acotado a lo propio de la prueba)');
select lives_ok($$ select public.update_site_settings('{"hero_image":"uploads/portada-1.jpg"}'::jsonb) $$, 'la portada puede usar una imagen subida');
select throws_ok($$ select public.admin_delete_media((select id from public.site_media where path = 'uploads/portada-1.jpg')) $$, 'P0001', 'medio_en_uso', 'no se borra una imagen que es la portada');
select lives_ok($$ select public.update_site_settings('{"hero_image":"/media/pista-02.jpg"}'::jsonb) $$, 'se vuelve a la portada incluida en el sitio');
select is((select public.admin_delete_media((select id from public.site_media where path = 'uploads/portada-1.jpg'))), 'uploads/portada-1.jpg', 'ya sin uso, se borra y devuelve la ruta del objeto');
select is((select count(*)::int from public.audit_log where action in ('medio_subido', 'medio_eliminado') and actor = 'aaaaaaaa-0000-4000-8000-0000000000a1'), 2, 'subir y borrar quedan auditados');

-- ===== usuarios y roles =====
select is((select count(*)::int from public.admin_list_users('@f08.test')), 2, 'el admin lista solo las cuentas sin rol (búsqueda por correo)');
select is((select count(*)::int from public.admin_list_users('compradora f08')), 1, 'búsqueda por nombre');
select is((select count(*)::int from public.admin_list_users('%')), 0, 'el comodín % se trata como texto, no como patrón');
select is((select count(*)::int from public.admin_list_users('pay@')), 0, 'las cuentas del equipo no aparecen en la lista');
select lives_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'payments', null, true) $$, 'el admin otorga un rol');
select is((select count(*)::int from public.admin_list_users('buyer@f08')), 0, 'al recibir un rol deja de listarse como compradora');
select lives_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'payments', null, true) $$, 'otorgar dos veces no duplica ni falla');
select is((select count(*)::int from public.admin_list_users('buyer@f08')), 0, 'sigue fuera de la lista');
select lives_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'payments', null, false) $$, 'el admin quita un rol');
select throws_ok($$ select public.admin_set_staff_role('dddddddd-0000-4000-8000-0000000000d1', 'door', null, true) $$, 'P0001', 'usuario_inexistente', 'no se da rol a una cuenta sin correo confirmado');
select throws_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'admin', '10000000-0000-4000-8000-000000000001', true) $$, 'P0001', 'datos_invalidos', 'admin no puede ser de un solo evento');
select throws_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'door', '00000000-0000-4000-8000-0000000000ff', true) $$, 'P0001', 'datos_invalidos', 'el evento debe existir');
select lives_ok($$ select public.admin_set_staff_role('cccccccc-0000-4000-8000-0000000000c1', 'door', '10000000-0000-4000-8000-000000000001', true) $$, 'puerta por evento');
select throws_ok($$ select public.admin_set_staff_role('aaaaaaaa-0000-4000-8000-0000000000a1', 'admin', null, false) $$, 'P0001', 'no_te_quites_admin', 'no podés quitarte tu propio rol de admin');
select lives_ok($$ select public.admin_set_staff_role('aaaaaaaa-0000-4000-8000-0000000000a2', 'admin', null, false) $$, 'se puede quitar a otro admin si queda alguien');
select is((select count(*)::int from public.audit_log where action in ('rol_otorgado', 'rol_quitado') and actor = 'aaaaaaaa-0000-4000-8000-0000000000a1'), 5, 'cada cambio de rol queda auditado');
reset role;

-- ===== entradas vendidas y resumen =====
create temp table k (name text primary key, id uuid, txt text);
grant select, insert on k to authenticated, anon, service_role;
insert into k select 'batch', tb.id from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id where tt.event_id = '10000000-0000-4000-8000-000000000001';

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o1', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 2)), 'clave-f08-0001');
select public.attach_payment_proof((select id from k where name = 'o1'), 'f08/o1.png', 'image/png', 500, now());
reset role;

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;
select public.reconcile_order((select id from k where name = 'o1'), 'confirmar', 'MOV-F08-0001', (select total_cents from public.orders where id = (select id from k where name = 'o1')), now());
reset role;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.admin_sold_tickets('10000000-0000-4000-8000-000000000001') where order_id = (select id from k where name = 'o1')), 2, 'el admin ve las 2 entradas vendidas de la compra');
select is((select count(distinct holder_email)::int from public.admin_sold_tickets() where order_id = (select id from k where name = 'o1')), 1, 'se ve quién las compró (correo)');
select is((select holder_name from public.admin_sold_tickets() where order_id = (select id from k where name = 'o1') limit 1), 'Compradora F08', 'se ve quién las compró (nombre)');
select is((select max(char_length(code_tail))::int from public.admin_sold_tickets() where order_id = (select id from k where name = 'o1')), 6, 'el código del QR nunca sale completo: solo los últimos 6 caracteres');
select is((select count(*)::int from public.admin_sold_tickets(null, 'activo', 'buyer@f08') where order_id = (select id from k where name = 'o1')), 2, 'filtro por estado y búsqueda por correo');
select is((select count(*)::int from public.admin_sold_tickets(null, 'ingreso', null) where order_id = (select id from k where name = 'o1')), 0, 'ninguna ingresó todavía');
select is((select count(*)::int from public.admin_sold_tickets(null, 'anulado', null) where order_id = (select id from k where name = 'o1')), 0, 'ninguna anulada');
select throws_ok($$ select * from public.admin_sold_tickets(null, 'inventado') $$, 'P0001', 'datos_invalidos', 'estado inválido rechazado');
select is((select tickets_active from public.admin_overview()) >= 2, true, 'el resumen cuenta las entradas activas');
select is((select revenue_cents from public.admin_overview()) >= (select total_cents from public.orders where id = (select id from k where name = 'o1')), true, 'el resumen suma lo recaudado');
select is((select users_count from public.admin_overview()) >= 5, true, 'el resumen cuenta usuarios');
reset role;

select * from finish();
rollback;
