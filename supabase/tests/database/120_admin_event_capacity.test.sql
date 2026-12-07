-- Panel: cupo y retenidas por evento en una sola consulta, solo para administración.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000120a1', 'adm@f120.test', 'authenticated', 'authenticated', now(), '{"full_name":"Admin Cupos"}'),
  ('bbbbbbbb-0000-4000-8000-0000000120b1', 'pay@f120.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos Cupos"}');
insert into public.staff_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-0000000120a1', 'admin'), ('bbbbbbbb-0000-4000-8000-0000000120b1', 'payments');

set local role anon;
select throws_ok($$ select * from public.admin_event_capacity() $$, '42501', null, 'anónimo no ve cupos');
reset role;

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000120b1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.admin_event_capacity() $$, '42501', 'sin_permiso', 'pagos no ve el resumen de cupos');
reset role;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000120a1","role":"authenticated"}', true);
set local role authenticated;
select ok((select count(*) from public.admin_event_capacity()) > 0, 'admin ve los cupos de los eventos con tandas');
select ok((select bool_and(held between 0 and quota) from public.admin_event_capacity()), 'las retenidas nunca superan el cupo');
reset role;

-- coincide con la suma de batch_available tanda por tanda
select results_eq(
  $$ select c.event_id, c.quota - c.held from public.admin_event_capacity() c order by 1 $$,
  $$ select tt.event_id, sum(public.batch_available(tb.id))::bigint from public.ticket_types tt join public.ticket_batches tb on tb.ticket_type_id = tt.id group by 1 order by 1 $$,
  'disponible = cupo - retenidas, igual que batch_available'
);

select * from finish();
rollback;
