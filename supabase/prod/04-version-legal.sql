-- supabase/prod/04-version-legal.sql · publica una versión nueva de los textos legales (privacidad y condiciones) en PRODUCCIÓN
-- ----------------------------------------------------------------------------------------------------------
-- CUÁNDO: el mismo día en que sale a producción el código con el texto nuevo de src/app/(site)/{privacidad,condiciones}.
--         Antes de eso, la versión vigente sigue siendo la anterior.
-- QUÉ HACE: registra la versión `2026-12-16` de privacy y terms (misma versión para ambas), rigiendo desde el momento en que
--           se ejecuta (no se puede poner una fecha anterior a la de la versión vigente: no tomaría efecto). Quien se registre desde ahora acepta esta versión; las aceptaciones de la
--           versión anterior se conservan (clave foránea: no se borra nada).
-- NO HACE:  no cambia el texto (vive en el código) ni borra versiones anteriores. Es idempotente: no duplica filas.
-- DOS PASADAS: tal como está, termina en `rollback` (ensayo: muestra qué quedaría y no guarda nada). Si el resultado es el
--   correcto, cambiá la ÚLTIMA línea por `commit;` y ejecutá de nuevo.
-- Ojo: el texto cambia según exista MERCADOPAGO_ACCESS_TOKEN (misma versión). Si se cambia ese modo después, subí la versión.
-- ----------------------------------------------------------------------------------------------------------
begin;

do $$
declare
  v_version text := '2026-12-16';
  v_desde   timestamptz := now();   -- rige desde ahora: tiene que ser POSTERIOR a la versión vigente (current_legal_version toma la más reciente por fecha)
begin
  if v_version ~* 'borrador' or v_version !~ '^[A-Za-z0-9._-]{1,32}$' then
    raise exception 'Versión legal inválida.';
  end if;
  insert into public.legal_documents (kind, version, published_at)
  values ('privacy', v_version, v_desde), ('terms', v_version, v_desde)
  on conflict (kind, version) do nothing;
end $$;

-- Lo que quedaría cargado:
select 'legal' as tabla, kind::text as dato, version as valor, published_at::text as desde from public.legal_documents order by published_at desc, kind;
select 'vigentes' as tabla, 'privacidad' as dato, public.current_legal_version('privacy') as valor, '' as desde
union all select 'vigentes', 'condiciones', public.current_legal_version('terms'), '';

rollback; -- ENSAYO. Para confirmar, cambiá esta línea por: commit;
