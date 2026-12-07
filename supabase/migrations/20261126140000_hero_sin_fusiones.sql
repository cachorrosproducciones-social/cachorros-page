-- Cachorros organiza salsa y bachata (no hay «fusiones»): se corrige el texto por defecto de la portada.
-- Solo se reemplaza el valor si todavía es el original; un texto editado por el administrador no se toca.
alter table public.site_settings
  alter column hero_subtitle set default 'Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.';

update public.site_settings
set hero_subtitle = 'Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.'
where hero_subtitle = 'Noches, encuentros y fusiones en el Valle de Paravachasca. Siete años bailando.';
