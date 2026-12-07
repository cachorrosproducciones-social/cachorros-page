-- F02/F03: la base local arranca con lo esperado y nada queda expuesto sin RLS.
begin;
select plan(4);

select has_schema('auth', 'existe el esquema auth');
select has_schema('storage', 'existe el esquema storage');
select ok(current_setting('server_version_num')::int >= 170000, 'Postgres 17 o superior');
select is((select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
          'todas las tablas de public tienen RLS habilitada');

select * from finish();
rollback;
