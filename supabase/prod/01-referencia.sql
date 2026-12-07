-- supabase/prod/01-referencia.sql · datos de referencia de PRODUCCIÓN (manual, una sola vez por ambiente)
-- ----------------------------------------------------------------------------------------------------------
-- CUÁNDO: después de `supabase db push` y ANTES de abrir el registro al público.
-- CÓMO:   editá los valores marcados EDITAR y ejecutá. Si queda alguno sin editar, aborta sin cambiar nada.
-- QUÉ HACE: registra qué versión de la política de privacidad y de las condiciones rige (sin esto, nadie puede
--           registrarse) y crea el/los salón(es) (sin esto, no se pueden crear eventos).
-- NO HACE:  no escribe el TEXTO legal. Ese texto vive en src/app/(site)/privacidad y condiciones: tiene que estar
--           definido por Cachorros y publicado en la web ANTES de poner esta versión.
-- ES IDEMPOTENTE: se puede volver a correr; no duplica filas.
-- DOS PASADAS: tal como está, termina en `rollback` (ensayo: muestra qué cargaría y no guarda nada). Si el resultado es
--   el correcto, cambiá la ÚLTIMA línea por `commit;` y ejecutá de nuevo. Ojo: una versión legal ya aceptada por alguien
--   no se puede borrar (hay una clave foránea), así que verificá bien los valores antes de confirmar.
-- ----------------------------------------------------------------------------------------------------------
begin;

do $$
declare
  -- ===== EDITAR =====
  v_legal_version   text := 'EDITAR';   -- p. ej. '2026-12' (solo letras, números, . _ - y hasta 32 caracteres)
  v_legal_desde     timestamptz := null; -- cuándo rige. null = desde ahora. Ej.: timestamptz '2026-12-20 00:00-03'
  v_salon_nombre    text := 'EDITAR';   -- nombre real del salón
  v_salon_ciudad    text := 'EDITAR';   -- ciudad real
  v_salon_direccion text := null;       -- opcional
  -- ==================
begin
  if v_legal_version = 'EDITAR' or v_salon_nombre = 'EDITAR' or v_salon_ciudad = 'EDITAR' then
    raise exception 'Editá los valores marcados EDITAR al principio del script antes de ejecutarlo.';
  end if;
  if v_legal_version ~* 'borrador' then
    raise exception 'La versión legal no puede llamarse «borrador»: publicá primero el texto legal definitivo.';
  end if;

  -- Versión vigente de privacidad y de condiciones: misma versión para ambas, a partir de la misma fecha.
  insert into public.legal_documents (kind, version, published_at)
  values ('privacy', v_legal_version, coalesce(v_legal_desde, now())),
         ('terms',   v_legal_version, coalesce(v_legal_desde, now()))
  on conflict (kind, version) do nothing;

  -- Salón: no se duplica si ya existe uno igual (mismo nombre y ciudad).
  insert into public.venues (name, city, address)
  select btrim(v_salon_nombre), btrim(v_salon_ciudad), nullif(btrim(coalesce(v_salon_direccion, '')), '')
  where not exists (select 1 from public.venues v where lower(v.name) = lower(btrim(v_salon_nombre)) and lower(v.city) = lower(btrim(v_salon_ciudad)));
end $$;

-- Lo que quedaría cargado:
select 'legal' as tabla, kind::text as dato, version as valor, published_at::text as desde from public.legal_documents order by published_at desc, kind;
select 'salón' as tabla, name as dato, city as valor, coalesce(address, '—') as desde from public.venues order by created_at;
select 'vigentes' as tabla, 'privacidad' as dato, public.current_legal_version('privacy') as valor, '' as desde
union all select 'vigentes', 'condiciones', public.current_legal_version('terms'), '';

rollback; -- ENSAYO. Para confirmar, cambiá esta línea por: commit;
