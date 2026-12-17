-- F06 · límite de frecuencia en base, retención de comprobantes abandonados y número de operación declarado.
begin;
select * from no_plan();

create temp table k (name text primary key, id uuid, txt text);
grant select, insert on k to authenticated, anon, service_role;

-- ===== límite de frecuencia: solo el servidor, ventana fija, claves independientes =====
set local role anon;
select throws_ok($$ select public.rate_limit_hit('x', 1, 60) $$, '42501', null, 'anónimo no consume límites');
reset role;
set local role authenticated;
select throws_ok($$ select public.rate_limit_hit('x', 1, 60) $$, '42501', null, 'un usuario tampoco');
select throws_ok($$ select * from public.rate_limits $$, '42501', null, 'la tabla no es legible desde el cliente');
reset role;

set local role service_role;
select is((select public.rate_limit_hit('k:a', 3, 60)), true, 'primer golpe: permitido');
select is((select public.rate_limit_hit('k:a', 3, 60)), true, 'segundo: permitido');
select is((select public.rate_limit_hit('k:a', 3, 60)), true, 'tercero: permitido (límite 3)');
select is((select public.rate_limit_hit('k:a', 3, 60)), false, 'cuarto: bloqueado');
select is((select public.rate_limit_hit('k:b', 3, 60)), true, 'otra clave no se ve afectada');
select throws_ok($$ select public.rate_limit_hit('k:c', 0, 60) $$, 'P0001', 'datos_invalidos', 'parámetros inválidos rechazados');
reset role;

update public.rate_limits set window_start = now() - interval '2 minutes' where key = 'k:a';
set local role service_role;
select is((select public.rate_limit_hit('k:a', 3, 60)), true, 'pasada la ventana, el contador vuelve a empezar');
reset role;
update public.rate_limits set window_start = now() - interval '2 days' where key = 'k:b';
set local role service_role;
select cmp_ok((select public.purge_rate_limits(86400)), '>=', 1, 'la limpieza borra claves vencidas (puede haber otras de uso previo)');
select is((select count(*)::int from public.rate_limits where key = 'k:b'), 0, 'la clave vencida desapareció');
select is((select count(*)::int from public.rate_limits where key = 'k:a'), 1, 'la clave vigente se conserva');
reset role;

-- ===== escenario de pedidos =====
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora A","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}'),
  ('eeeeeeee-0000-4000-8000-00000000000e', 'pay@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Pagos"}');
insert into public.staff_roles (user_id, role) values ('eeeeeeee-0000-4000-8000-00000000000e', 'payments');
insert into k select 'batch', tb.id from public.ticket_batches tb join public.ticket_types tt on tt.id = tb.ticket_type_id where tt.event_id = '10000000-0000-4000-8000-000000000001';

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into k select 'o1', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-f06-0001');
select public.attach_payment_proof((select id from k where name = 'o1'), 'f06/o1.png', 'image/png', 500, now(), '1234567890');
insert into k select 'o2', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-f06-0002');
select public.attach_payment_proof((select id from k where name = 'o2'), 'f06/o2.png', 'image/png', 500, now());
insert into k select 'o3', public.reserve_tickets('10000000-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('batch_id', (select id from k where name = 'batch'), 'quantity', 1)), 'clave-f06-0003');
select public.attach_payment_proof((select id from k where name = 'o3'), 'f06/o3.png', 'image/png', 500, now(), 'OP-3333-AAAA');
reset role;

select is((select operation_id from public.payment_proofs where storage_path = 'f06/o1.png'), '1234567890', 'se guarda el número de operación declarado');
select is((select operation_id from public.payment_proofs where storage_path = 'f06/o2.png'), null, 'es opcional');
select throws_ok($$ insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes, operation_id) values ((select id from k where name = 'o1'), 'f06/malo.png', 'image/png', 1, 'tiene espacios') $$, '23514', null, 'formato del número de operación validado por la base');

-- La cola de conciliación trae el número de operación (clave de una eventual coincidencia inequívoca).
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
set local role authenticated;
select is((select operation_id from public.conciliation_queue() where order_id = (select id from k where name = 'o1')), '1234567890', 'la cola expone el número de operación a pagos');
select is((select public.reconcile_order((select id from k where name = 'o1'), 'rechazar', null, null, null, 'No coincide con ningún movimiento')::text), 'rechazado', 'o1 rechazado');
select is((select public.reconcile_order((select id from k where name = 'o3'), 'confirmar', 'OP-3333-AAAA', 1200000, now())::text), 'confirmado', 'o3 confirmado');
reset role;

-- ===== retención: por evento ya finalizado, sin importar cómo terminó el pedido =====
insert into k select 'p1', id from public.payment_proofs where storage_path = 'f06/o1.png';
update public.payment_proofs set created_at = now() - interval '120 days' where storage_path like 'f06/%';
set local role authenticated;
select throws_ok($$ select * from public.claim_stale_proofs(30) $$, '42501', null, 'un usuario no ve ni reclama comprobantes para borrar');
reset role;
set local role service_role;
select is((select count(*)::int from public.claim_stale_proofs(30) where storage_path like 'f06/%'), 0, 'evento próximo: no se borra nada, aunque el archivo sea viejo');
reset role;
update public.events set starts_at = now() - interval '120 days' where id = '10000000-0000-4000-8000-000000000001';
set local role service_role;
select is((select count(*)::int from public.claim_stale_proofs(30) where storage_path like 'f06/%'), 3, 'evento finalizado: entran rechazado, en revisión y confirmado');
select is((select count(*)::int from public.claim_stale_proofs(200) where storage_path like 'f06/%'), 0, 'con plazo de 200 días no hay nada que borrar');
select public.delete_stale_proof((select proof_id from public.claim_stale_proofs(30) where storage_path = 'f06/o1.png'));
reset role;
select is((select count(*)::int from public.payment_proofs where storage_path = 'f06/o1.png'), 0, 'se elimina el registro');
select is((select count(*)::int from public.payment_proofs where storage_path in ('f06/o2.png', 'f06/o3.png')), 2, 'los demás se conservan');
select is((select count(*)::int from public.audit_log where action = 'comprobante_eliminado_por_retencion' and entity_id = (select id from k where name = 'p1')), 1, 'la eliminación queda auditada');

select * from finish();
rollback;
