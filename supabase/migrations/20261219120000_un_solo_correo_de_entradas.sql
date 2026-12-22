-- Un solo correo para el comprador (decisión del propietario, 2026-12-19): le llega únicamente el aviso de que su pago se
-- confirmó y las entradas con su QR están listas. Ya no se envía «Recibimos tu comprobante»: la pantalla del pedido muestra
-- ese estado y un segundo correo, minutos antes del definitivo, solo confunde.
-- Se mantienen los avisos que piden una acción de la persona (pedido observado, pedido rechazado).

drop trigger if exists payment_proofs_after_insert on public.payment_proofs;
drop function if exists private.on_payment_proof();

-- Lo que ya estaba en cola y todavía no salió se descarta; lo ya enviado queda como historial.
delete from public.email_outbox where template = 'comprobante_recibido' and status in ('pendiente', 'enviando');
