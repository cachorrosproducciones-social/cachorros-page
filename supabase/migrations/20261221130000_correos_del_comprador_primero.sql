-- La bandeja de correo se vaciaba por orden de llegada. Con muchos avisos para la dueña acumulados («nueva reserva»,
-- «validar a mano»), el correo al comprador («tu pago se confirmó, tus entradas ya están en tu cuenta») quedaba detrás de
-- todos y no salía: cada intento toma solo unos pocos correos, los más viejos primero.
-- Ahora los correos a compradores salen primero; dentro de cada grupo se mantiene el orden de llegada.
create or replace function public.claim_emails(p_limit integer default 10)
returns setof public.email_outbox
language sql
security definer
set search_path = ''
as $$
  update public.email_outbox e
     set status = 'enviando', attempts = e.attempts + 1, next_attempt_at = now()
   where e.id in (
     select x.id from public.email_outbox x
      where (x.status = 'pendiente' and x.next_attempt_at <= now())
         or (x.status = 'enviando' and x.next_attempt_at < now() - interval '5 minutes')   -- proceso caído a mitad de envío
      order by (x.template like 'owner\_%'), x.created_at   -- false (comprador) antes que true (dueña)
      limit greatest(p_limit, 1)
      for update skip locked
   )
  returning e.*
$$;
