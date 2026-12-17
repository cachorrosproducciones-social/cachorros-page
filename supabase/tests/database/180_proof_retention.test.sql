-- Retención de comprobantes por evento: solo los de eventos finalizados hace más de N días.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('b8b8b8b8-0000-4000-8000-00000000000a', 'rt-a@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"Compradora R","accepted_privacy_version":"2026-11-borrador","accepted_terms_version":"2026-11-borrador"}');

-- Un evento terminado hace 31 días, otro hace 29, uno en curso y uno próximo; un pedido con comprobante en cada uno.
insert into public.events (id, slug, title, starts_at, venue_id, status)
select ('b8b8b8b8-1111-4000-8000-00000000000' || n)::uuid, 'test-retencion-' || n, 'Retención ' || n, now() + d, '00000000-0000-4000-8000-000000000001', 'published'
from (values (1, interval '-31 days'), (2, interval '-29 days'), (3, interval '-2 hours'), (4, interval '10 days')) as v(n, d);
insert into public.orders (id, code, user_id, event_id, status, total_cents, expires_at, idempotency_key)
select ('b8b8b8b8-2222-4000-8000-00000000000' || n)::uuid, 'RTZQ000' || n, 'b8b8b8b8-0000-4000-8000-00000000000a', ('b8b8b8b8-1111-4000-8000-00000000000' || n)::uuid,
       'confirmado', 1000000, now(), 'rt-clave-000' || n
from generate_series(1, 4) n;
insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes)
select ('b8b8b8b8-2222-4000-8000-00000000000' || n)::uuid, 'test-retencion/' || n || '.jpg', 'image/jpeg', 100 from generate_series(1, 4) n;

set local role service_role;
select is(
  (select array_agg(storage_path order by storage_path) from public.claim_stale_proofs(30, 1000) where storage_path like 'test-retencion/%'),
  array['test-retencion/1.jpg'], 'a 30 días solo sale el del evento terminado hace más de 30');
select is(
  (select array_agg(storage_path order by storage_path) from public.claim_stale_proofs(0, 1000) where storage_path like 'test-retencion/%'),
  array['test-retencion/1.jpg', 'test-retencion/2.jpg'], 'ni con 0 días entra un evento en curso o próximo');
reset role;

select * from finish();
rollback;
