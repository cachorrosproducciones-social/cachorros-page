-- La cuenta del comprador debe poder avisar que una entrada ya se usó en la puerta.
-- `scans` solo la lee el admin, así que se expone lo mínimo (ticket y hora de ingreso) y solo de las entradas propias.
create function public.my_ticket_entries()
returns table (ticket_id uuid, entered_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, min(sc.scanned_at)
  from public.tickets t
  join public.scans sc on sc.ticket_id = t.id and sc.result = 'aceptado'
  where t.holder_id = (select auth.uid())
  group by t.id;
$$;
revoke execute on function public.my_ticket_entries() from public, anon;
grant execute on function public.my_ticket_entries() to authenticated;
