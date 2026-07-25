begin;
select plan(19);

select has_table('public', 'tenants', 'tenants exists');
select has_table('public', 'sites', 'sites exists');
select has_table('public', 'vehicles', 'vehicles exists');
select has_table('public', 'chargers', 'chargers exists');
select has_table('public', 'tasks', 'tasks exists');
select has_table('public', 'telemetry_events', 'telemetry exists');
select has_table('public', 'optimization_plans', 'plans exist');
select has_table('public', 'commands', 'commands exist');
select has_table('public', 'audit_log', 'audit exists');
select has_table('public', 'savings_calculations', 'ROI ledger exists');

select col_is_pk('public', 'vehicles', 'id', 'vehicles id is primary key');
select col_not_null('public', 'vehicles', 'tenant_id', 'vehicle tenant is required');
select col_not_null('public', 'vehicles', 'site_id', 'vehicle site is required');
select col_not_null('public', 'commands', 'idempotency_key', 'command idempotency required');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.vehicles'::regclass),
  'vehicles RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.optimization_plans'::regclass),
  'plans RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.commands'::regclass),
  'commands RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.audit_log'::regclass),
  'audit RLS enabled'
);
select throws_ok(
  $$update public.audit_log set action = 'tamper'
    where id = (select id from public.audit_log limit 1)$$,
  null,
  null,
  'audit update path is protected'
);

select * from finish();
rollback;
