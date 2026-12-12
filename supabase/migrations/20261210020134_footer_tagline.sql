-- Se conserva el contrato anterior de los ajustes y su auditoría.
alter table public.site_settings add column footer_tagline text not null
  default 'Salsa y bachata para encontrarnos en la pista. Córdoba, Argentina.'
  constraint site_settings_footer_tagline_check check (char_length(footer_tagline) <= 160);

grant select (footer_tagline) on public.site_settings to anon, authenticated;

create or replace function public.update_site_settings(p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_keys text[] := array['whatsapp_number','whatsapp_message','contact_email','contact_phone','contact_address','instagram_url','facebook_url','tiktok_url','youtube_url','footer_tagline','hero_image','hero_alt','hero_title','hero_subtitle','theme'];
  k      text;
  v_changed text[] := '{}';
begin
  if v_uid is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_roles s where s.user_id = v_uid and s.role = 'admin') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (v_keys)) then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
    v_changed := v_changed || k;
  end loop;

  -- Cadena vacía = «sin dato» en los campos opcionales; los obligatorios fallan por restricción (23514/23502).
  update public.site_settings set
    whatsapp_number  = case when p_patch ? 'whatsapp_number'  then regexp_replace(coalesce(p_patch->>'whatsapp_number', ''), '[^0-9]', '', 'g') else whatsapp_number end,
    whatsapp_message = case when p_patch ? 'whatsapp_message' then btrim(p_patch->>'whatsapp_message') else whatsapp_message end,
    contact_email    = case when p_patch ? 'contact_email'    then nullif(btrim(coalesce(p_patch->>'contact_email', '')), '') else contact_email end,
    contact_phone    = case when p_patch ? 'contact_phone'    then nullif(btrim(coalesce(p_patch->>'contact_phone', '')), '') else contact_phone end,
    contact_address  = case when p_patch ? 'contact_address'  then nullif(btrim(coalesce(p_patch->>'contact_address', '')), '') else contact_address end,
    instagram_url    = case when p_patch ? 'instagram_url'    then nullif(btrim(coalesce(p_patch->>'instagram_url', '')), '') else instagram_url end,
    facebook_url     = case when p_patch ? 'facebook_url'     then nullif(btrim(coalesce(p_patch->>'facebook_url', '')), '') else facebook_url end,
    tiktok_url       = case when p_patch ? 'tiktok_url'       then nullif(btrim(coalesce(p_patch->>'tiktok_url', '')), '') else tiktok_url end,
    youtube_url      = case when p_patch ? 'youtube_url'      then nullif(btrim(coalesce(p_patch->>'youtube_url', '')), '') else youtube_url end,
    footer_tagline   = case when p_patch ? 'footer_tagline' then btrim(coalesce(p_patch->>'footer_tagline', '')) else footer_tagline end,
    hero_image       = case when p_patch ? 'hero_image'       then btrim(p_patch->>'hero_image') else hero_image end,
    hero_alt         = case when p_patch ? 'hero_alt'         then btrim(p_patch->>'hero_alt') else hero_alt end,
    hero_title       = case when p_patch ? 'hero_title'       then btrim(p_patch->>'hero_title') else hero_title end,
    hero_subtitle    = case when p_patch ? 'hero_subtitle'    then btrim(coalesce(p_patch->>'hero_subtitle', '')) else hero_subtitle end,
    theme            = case when p_patch ? 'theme'            then p_patch->>'theme' else theme end,
    updated_at = now(), updated_by = v_uid
  where id;

  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (v_uid, 'ajustes_sitio_actualizados', 'site_settings', null, jsonb_build_object('campos', to_jsonb(v_changed)));
end;
$$;
