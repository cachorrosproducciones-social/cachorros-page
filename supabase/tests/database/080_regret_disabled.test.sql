-- F08b/F08c · Sin arrepentimiento ni devoluciones: esas funciones ya no se pueden ejecutar y la tabla no se lee desde la API.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000a8', 'adm8@f08.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Ocho"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-0000000000a8', 'admin');

set local role anon;
select throws_ok($$ select public.submit_regret('Pedido de prueba', 'Detalle') $$, '42501', null, 'el público ya no puede enviar solicitudes');
reset role;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a8","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.submit_regret('Pedido de prueba', 'Detalle') $$, '42501', null, 'ni siquiera con sesión');
select throws_ok($$ select public.update_regret('00000000-0000-4000-8000-000000000000', 'en_curso', null) $$, '42501', null, 'ni el admin gestiona solicitudes');
select throws_ok($$ select * from public.regret_requests $$, '42501', null, 'la tabla no se lee desde la API');
select throws_ok($$ select public.refund_order('00000000-0000-4000-8000-000000000000', 'Motivo de prueba') $$, '42501', null, 'ni el admin devuelve pedidos: la función está apagada');
select throws_ok($$ select public.cancel_my_order('00000000-0000-4000-8000-000000000000') $$, 'P0001', 'pedido_inexistente', 'cancelar la propia reserva sigue disponible: falla por regla de negocio (pedido inexistente), no por permiso');
reset role;

select * from finish();
rollback;
