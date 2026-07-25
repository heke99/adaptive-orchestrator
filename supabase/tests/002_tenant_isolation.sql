begin;
select plan(5);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password)
values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'operator-a@example.test', ''),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outsider@example.test', '')
on conflict (id) do nothing;

insert into public.tenant_memberships (tenant_id, user_id, role)
values (
  '00000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'tenant_admin'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select is(
  (select count(*)::integer from public.sites),
  1,
  'member can read its site'
);
select is(
  (select count(*)::integer from public.vehicles),
  20,
  'member can read its vehicles'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select is(
  (select count(*)::integer from public.sites),
  0,
  'outsider cannot read sites'
);
select is(
  (select count(*)::integer from public.vehicles),
  0,
  'outsider cannot read vehicles'
);
select is(
  (select count(*)::integer from public.audit_log),
  0,
  'outsider cannot read audit'
);

select * from finish();
rollback;
