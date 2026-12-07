-- F08b · Sin devoluciones ni solicitudes de arrepentimiento (decisión del propietario).
-- Se apaga la función pública que recibía solicitudes (nadie las atendería: la pantalla de gestión se quitó) y la de gestión.
-- NO se borran la tabla ni sus datos (cambio no destructivo y reversible: volver a otorgar EXECUTE/SELECT lo reactiva).
revoke execute on function public.submit_regret(text, text) from public, anon, authenticated;
revoke execute on function public.update_regret(uuid, text, text) from public, anon, authenticated;
revoke select on table public.regret_requests from authenticated;
