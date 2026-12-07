-- F08c · Sin devoluciones de pedidos (decisión del propietario): se apaga la función que anulaba los tickets de un pedido ya pagado.
-- Cambio no destructivo y reversible: la función, los tickets anulados existentes y el estado «devuelto» se conservan;
-- volver a otorgar EXECUTE la reactiva. Cancelar la PROPIA reserva antes de pagar (cancel_my_order) no cambia.
revoke execute on function public.refund_order(uuid, text) from public, anon, authenticated;
