-- Datos de prueba LOCALES (material de demostración). Se ejecutan solo con `supabase db reset` local.
-- NUNCA se promueven a remoto: fechas, salones, precios y textos son ficticios.

insert into public.legal_documents (kind, version, published_at) values
  ('privacy', '2026-11-borrador', now() - interval '1 day'),
  ('terms',   '2026-11-borrador', now() - interval '1 day');

insert into public.venues (id, name, city, address) values
  ('00000000-0000-4000-8000-000000000001', 'Salón de ejemplo', 'Alta Gracia', 'Dirección de ejemplo 123'),
  ('00000000-0000-4000-8000-000000000002', 'Salón de ejemplo', 'Valle de Paravachasca', 'Dirección de ejemplo 456');

insert into public.events (id, slug, title, summary, starts_at, venue_id, status, capacity, cover_path, cover_alt) values
  ('10000000-0000-4000-8000-000000000001', 'noche-de-salsa-y-bachata', 'Noche de Salsa y Bachata',
   'Una noche para bailar y encontrarnos. Hay pista para quien recién arranca y para quien no se sienta.',
   '2026-12-13T01:00:00Z', '00000000-0000-4000-8000-000000000001', 'published', 300,
   '/media/pista-02.jpg', 'Una pareja baila en una pista iluminada (foto ilustrativa)'),
  ('10000000-0000-4000-8000-000000000002', 'fusion-de-fin-de-ano', 'Fusión de fin de año',
   'Salsa, bachata y fusiones para despedir el año.',
   '2026-12-27T02:00:00Z', '00000000-0000-4000-8000-000000000002', 'published', 250,
   '/media/pista-01.jpg', 'Pareja bailando y sonriendo (foto ilustrativa)'),
  ('10000000-0000-4000-8000-000000000003', 'bachata-sensual', 'Bachata sensual',
   'Una noche de bachata para bailar de cerca.',
   '2027-01-10T01:30:00Z', '00000000-0000-4000-8000-000000000001', 'published', 200,
   '/media/pista-02.jpg', 'Pareja bailando (foto ilustrativa)'),
  ('10000000-0000-4000-8000-000000000004', 'siete-anos', 'Siete años de Cachorros',
   'Resumen de ejemplo de la celebración de los siete años.',
   '2026-08-23T01:00:00Z', '00000000-0000-4000-8000-000000000001', 'finished', null,
   '/media/pista-02.jpg', 'Galería: noche de ejemplo (foto ilustrativa)'),
  ('10000000-0000-4000-8000-000000000005', 'encuentro-de-invierno', 'Encuentro de invierno',
   'Resumen de ejemplo de un encuentro anterior.',
   '2026-07-12T01:00:00Z', '00000000-0000-4000-8000-000000000002', 'finished', null,
   '/media/pista-01.jpg', 'Galería: noche de ejemplo (foto ilustrativa)'),
  -- Borrador: no debe verse en agenda, ficha, sitemap ni metadatos (T01).
  ('10000000-0000-4000-8000-000000000006', 'borrador-no-publico', 'Borrador sin publicar',
   'Este evento todavía no se publicó.',
   '2027-02-20T01:00:00Z', '00000000-0000-4000-8000-000000000001', 'draft', 100, null, null);

insert into public.ticket_types (id, event_id, name, description, position) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'General', 'Pista y barra', 0),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'General', 'Pista y barra', 0),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'General', 'Pista y barra', 0),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006', 'General', 'Pista y barra', 0);

insert into public.ticket_batches (ticket_type_id, name, price_cents, quota, sales_start, sales_end) values
  ('20000000-0000-4000-8000-000000000001', 'Tanda 1', 1200000, 120, null, null),                          -- a la venta
  ('20000000-0000-4000-8000-000000000002', 'Tanda 1', 1500000, 100, now() + interval '10 days', null),    -- próximamente
  ('20000000-0000-4000-8000-000000000003', 'Tanda 1', 1200000, 0, null, null),                            -- agotado
  ('20000000-0000-4000-8000-000000000006', 'Tanda 1', 1000000, 50, null, null);
