insert into public.tenants (id, name, slug)
values (
  '00000000-0000-4000-8000-000000000001',
  'Gridex Industrial',
  'gridex-industrial'
)
on conflict (id) do nothing;

insert into public.sites (id, tenant_id, code, name, timezone, grid_limit_kw)
values (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000001',
  'LKP-01',
  'Linköping Pilot Site',
  'Europe/Stockholm',
  450
)
on conflict (id) do nothing;

insert into public.site_energy_policies (
  id, tenant_id, site_id, version, grid_limit_kw, reserve_kw, objective_weights, active
)
values (
  '00000000-0000-4000-8000-000000000111',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000101',
  1,
  450,
  20,
  '{"critical_task":10000,"deadline":1000,"battery_health":100,"peak":50,"energy_cost":10}',
  true
)
on conflict (site_id, version) do nothing;

insert into public.site_safety_policies (
  id, tenant_id, site_id, version, minimum_soc, maximum_temperature_c,
  telemetry_max_age_seconds, command_max_age_seconds, shadow_mode, active
)
values (
  '00000000-0000-4000-8000-000000000112',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000101',
  1,
  0.15,
  50,
  120,
  30,
  true,
  true
)
on conflict (site_id, version) do nothing;

insert into public.vehicles (
  id, tenant_id, site_id, external_id, name, vehicle_type, status, controllable,
  capabilities, battery_capacity_kwh, max_charging_power_kw
)
select
  ('00000000-0000-4000-8000-' || lpad((200 + series)::text, 12, '0'))::uuid,
  '00000000-0000-4000-8000-000000000001'::uuid,
  '00000000-0000-4000-8000-000000000101'::uuid,
  'AGV-' || lpad(series::text, 2, '0'),
  'AGV ' || lpad(series::text, 2, '0'),
  'agv',
  case when series = 17 then 'faulted'::public.asset_status
       when series % 4 = 0 then 'charging'::public.asset_status
       else 'available'::public.asset_status end,
  series <> 17,
  case when series % 4 = 0 then array['pallet','heavy'] else array['pallet'] end,
  40,
  22
from generate_series(1, 20) series
on conflict (site_id, external_id) do nothing;

insert into public.chargers (
  id, tenant_id, site_id, external_id, name, status, connector_count,
  max_power_kw, controllable
)
select
  ('00000000-0000-4000-8000-' || lpad((300 + series)::text, 12, '0'))::uuid,
  '00000000-0000-4000-8000-000000000001'::uuid,
  '00000000-0000-4000-8000-000000000101'::uuid,
  'CH-' || lpad(series::text, 2, '0'),
  'Charger ' || lpad(series::text, 2, '0'),
  case when series = 8 then 'faulted'::public.asset_status
       when series <= 5 then 'charging'::public.asset_status
       else 'available'::public.asset_status end,
  1,
  22,
  series <> 8
from generate_series(1, 10) series
on conflict (site_id, external_id) do nothing;

insert into public.tasks (
  id, tenant_id, site_id, external_id, source_system, title, production_line,
  status, priority, deadline, duration_minutes, estimated_energy_kwh,
  required_capabilities, risk_score
)
select
  ('00000000-0000-4000-8000-' || lpad((1000 + series)::text, 12, '0'))::uuid,
  '00000000-0000-4000-8000-000000000001'::uuid,
  '00000000-0000-4000-8000-000000000101'::uuid,
  'WO-' || lpad(series::text, 4, '0'),
  'simulator',
  'Material transfer ' || series,
  case when series % 2 = 0 then 'Line A' else 'Line B' end,
  case when series <= 6 then 'at_risk'::public.task_status else 'queued'::public.task_status end,
  case when series <= 6 then 5 when series % 4 = 0 then 4 else 3 end,
  '2026-07-25 12:00:00+00'::timestamptz + ((20 + series * 4) || ' minutes')::interval,
  10 + (series % 4) * 5,
  0.7 + (series % 5) * 0.2,
  case when series % 11 = 0 then array['pallet','heavy'] else array['pallet'] end,
  case when series <= 6 then 0.82 else greatest(0.05, 0.4 - series / 500.0) end
from generate_series(1, 120) series
on conflict (site_id, source_system, external_id) do nothing;
