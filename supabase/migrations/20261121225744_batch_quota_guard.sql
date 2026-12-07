-- F04 · REQ-08: la edición del cupo de una tanda no puede dejarlo por debajo de lo ya retenido por pedidos activos.
-- El UPDATE toma el bloqueo de fila de la tanda, el mismo que usa la reserva (`for update`): quedan serializados.

create function private.guard_batch_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.quota < private.batch_held(new.id) then
    raise exception 'cupo_menor_a_reservas' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_batch_quota() from public, anon, authenticated;

create trigger ticket_batches_guard_quota
  before update of quota on public.ticket_batches
  for each row execute function private.guard_batch_quota();
