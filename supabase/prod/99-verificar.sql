-- supabase/prod/99-verificar.sql · controles de SOLO LECTURA (no modifica nada)
-- ----------------------------------------------------------------------------------------------------------
-- CUÁNDO: después de aplicar las migraciones y los scripts 01/02 en producción, tras cada pase de migraciones y de
--         vez en cuando como control. También corre en local (ahí «seed filtrado» da FALLA a propósito: el seed es de prueba).
-- CÓMO:   pegá y ejecutá. Cada fila dice OK, FALLA o INFO. Cualquier FALLA bloquea el pase a producción.
-- MANTENIMIENTO: si agregás una función `admin_*` o una tabla pública nueva, sumala a las listas de abajo.
-- ----------------------------------------------------------------------------------------------------------
with
esperadas(fn) as (values
  ('reserve_tickets'), ('expire_stale_orders'), ('batch_available'), ('conciliation_queue'), ('door_stats'),
  ('current_legal_version'), ('has_current_acceptance'), ('rate_limit_hit'),
  ('update_site_settings'), ('admin_register_media'), ('admin_delete_media'),
  ('admin_overview'), ('admin_list_users'), ('admin_set_staff_role'), ('admin_sold_tickets'), ('admin_event_capacity'),
  ('admin_set_hero_slide'), ('admin_set_hero_slide_alt'), ('admin_remove_hero_slide'), ('admin_move_hero_slide')
),
faltan as (select string_agg(e.fn, ', ' order by e.fn) as lista from esperadas e
           where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = e.fn)),
sin_rls as (select string_agg(c.relname, ', ' order by c.relname) as lista from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
anon_lee as (select string_agg(c.relname, ', ' order by c.relname) as lista from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relkind in ('r', 'v') and has_table_privilege('anon', c.oid, 'select')
               and c.relname not in ('agenda', 'events', 'legal_documents', 'staff_roles', 'ticket_batches', 'ticket_types', 'venues')),
anon_escribe as (select string_agg(c.relname, ', ' order by c.relname) as lista from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'public' and c.relkind = 'r'
                   and (has_table_privilege('anon', c.oid, 'insert') or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))),
hero as (select count(*) as n, coalesce(max(position), 0) as maxpos, count(*) filter (where image_path like '/media/%') as de_ejemplo from public.hero_slides)
select '01 · RLS activada en todas las tablas públicas' as control,
       case when (select lista from sin_rls) is null then 'OK' else 'FALLA' end as estado,
       coalesce('sin RLS: ' || (select lista from sin_rls), '') as detalle
union all select '02 · anónimo no escribe en ninguna tabla', case when (select lista from anon_escribe) is null then 'OK' else 'FALLA' end, coalesce((select lista from anon_escribe), '')
union all select '03 · anónimo solo lee lo público (agenda, catálogo, legal)', case when (select lista from anon_lee) is null then 'OK' else 'FALLA' end,
       coalesce('lee de más: ' || (select lista from anon_lee), '(columnas de site_settings y hero_slides se limitan por privilegio de columna)')
union all select '04 · buckets: comprobantes (privado) y site-media (público)',
       case when (select count(*) from storage.buckets where (id = 'comprobantes' and not public) or (id = 'site-media' and public)) = 2 then 'OK' else 'FALLA' end,
       (select string_agg(id || '(público=' || public || ')', ', ' order by id) from storage.buckets)
union all select '05 · funciones esperadas presentes', case when (select lista from faltan) is null then 'OK' else 'FALLA' end, coalesce('faltan: ' || (select lista from faltan), '')
union all select '06 · versión legal vigente (privacidad y condiciones)',
       case when public.current_legal_version('privacy') is not null and public.current_legal_version('terms') is not null then 'OK' else 'FALLA' end,
       'privacidad=' || coalesce(public.current_legal_version('privacy'), '—') || ' · condiciones=' || coalesce(public.current_legal_version('terms'), '—')
union all select '07 · no hay versión legal «borrador» vigente',
       case when coalesce(public.current_legal_version('privacy'), '') !~* 'borrador' and coalesce(public.current_legal_version('terms'), '') !~* 'borrador' then 'OK' else 'FALLA' end,
       'la versión vigente no puede ser un borrador al publicar'
union all select '08 · hay al menos un salón', case when (select count(*) from public.venues) >= 1 then 'OK' else 'FALLA' end, (select count(*) from public.venues) || ' salón(es)'
union all select '09 · hay al menos un administrador', case when (select count(distinct user_id) from public.staff_roles where role = 'admin') >= 1 then 'OK' else 'FALLA' end,
       (select count(distinct user_id) from public.staff_roles where role = 'admin') || ' admin(s)'
union all select '10 · ajustes del sitio: exactamente una fila', case when (select count(*) from public.site_settings) = 1 then 'OK' else 'FALLA' end, ''
union all select '11 · carrusel de portada: 1 a 3 imágenes, sin huecos',
       case when (select n from hero) between 1 and 3 and (select maxpos from hero) = (select n from hero) then 'OK' else 'FALLA' end,
       (select n from hero) || ' imagen(es)'
union all select '12 · seed filtrado: salones o eventos de ejemplo',
       case when exists (select 1 from public.venues where name ilike '%ejemplo%') or exists (select 1 from public.events where venue_id in (select id from public.venues where name ilike '%ejemplo%')) then 'FALLA' else 'OK' end,
       'el seed.sql es solo local: si aparece «Salón de ejemplo» en producción, se cargó por error'
union all select '13 · portada con fotos de ejemplo del sitio (/media/…)',
       case when (select de_ejemplo from hero) > 0 or (select hero_image from public.site_settings) like '/media/%' then 'INFO' else 'OK' end,
       'las fotos incluidas en el sitio son de terceros (CC BY): reemplazarlas por las propias desde Panel → Portada'
union all select '14 · última migración registrada', 'INFO',
       coalesce((select max(version) from supabase_migrations.schema_migrations), '—') || ' (' || (select count(*) from supabase_migrations.schema_migrations) || ' en total). Comparar con la última de supabase/migrations/'
order by 1;
