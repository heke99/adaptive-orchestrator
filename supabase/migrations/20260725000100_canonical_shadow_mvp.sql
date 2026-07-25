begin;

create extension if not exists pgcrypto with schema extensions;

create type public.membership_role as enum (
  'tenant_admin',
  'site_admin',
  'site_operator',
  'energy_manager',
  'viewer',
  'service_account'
);
create type public.asset_status as enum ('available', 'busy', 'charging', 'faulted', 'offline');
create type public.task_status as enum (
  'queued', 'assigned', 'executing', 'completed', 'cancelled', 'at_risk'
);
create type public.plan_status as enum (
  'draft', 'generated', 'review_required', 'approved', 'published',
  'superseded', 'expired', 'rejected', 'infeasible'
);
create type public.command_status as enum (
  'draft', 'validated', 'authorized', 'queued', 'dispatched', 'acknowledged',
  'executing', 'succeeded', 'rejected', 'expired', 'cancelled', 'failed',
  'rolled_back', 'shadow_dispatched'
);
create type public.telemetry_quality as enum ('good', 'uncertain', 'bad', 'stale');
create type public.evidence_kind as enum ('measured', 'calculated', 'estimated', 'assumed');

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid generated always as (id) stored,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id)
);

create table public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  job_title text,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, user_id)
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code public.membership_role not null,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, code)
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  description text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, code)
);

create table public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (role_id, permission_id)
);

create table public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.membership_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, user_id)
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  name text not null,
  timezone text not null default 'UTC',
  status text not null default 'active' check (status in ('active', 'paused', 'decommissioned')),
  grid_limit_kw numeric(12,3) not null check (grid_limit_kw > 0),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, code),
  unique (tenant_id, id)
);

create table public.site_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.membership_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, user_id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.site_zones (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  code text not null,
  name text not null,
  geometry jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, code),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.site_operating_calendars (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  name text not null,
  timezone text not null,
  schedule jsonb not null check (jsonb_typeof(schedule) = 'object'),
  version integer not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.site_energy_policies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  version integer not null check (version > 0),
  grid_limit_kw numeric(12,3) not null check (grid_limit_kw > 0),
  reserve_kw numeric(12,3) not null default 0 check (reserve_kw >= 0),
  objective_weights jsonb not null default '{}'::jsonb,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, version),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);
create unique index site_energy_policy_one_active
  on public.site_energy_policies(site_id) where active;

create table public.site_safety_policies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  version integer not null check (version > 0),
  minimum_soc numeric(5,4) not null check (minimum_soc between 0 and 1),
  maximum_temperature_c numeric(6,2) not null,
  telemetry_max_age_seconds integer not null check (telemetry_max_age_seconds > 0),
  command_max_age_seconds integer not null check (command_max_age_seconds > 0),
  shadow_mode boolean not null default true,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, version),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);
create unique index site_safety_policy_one_active
  on public.site_safety_policies(site_id) where active;

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  external_id text not null,
  name text not null,
  vehicle_type text not null check (vehicle_type in ('agv','amr','forklift','manual_forklift')),
  status public.asset_status not null default 'offline',
  controllable boolean not null default false,
  capabilities text[] not null default '{}',
  battery_capacity_kwh numeric(10,3) not null check (battery_capacity_kwh > 0),
  max_charging_power_kw numeric(10,3) not null check (max_charging_power_kw > 0),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, external_id),
  unique (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.vehicle_states (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  vehicle_id uuid not null,
  status public.asset_status not null,
  soc numeric(5,4) not null check (soc between 0 and 1),
  soh numeric(5,4) not null check (soh between 0 and 1),
  temperature_c numeric(6,2),
  position jsonb,
  current_task_id uuid,
  quality public.telemetry_quality not null,
  source_timestamp timestamptz not null,
  received_timestamp timestamptz not null,
  sequence_number bigint not null check (sequence_number >= 0),
  is_stale boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (vehicle_id, sequence_number),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, vehicle_id) references public.vehicles(tenant_id, id) on delete cascade
);

create table public.vehicle_faults (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  vehicle_id uuid not null,
  code text not null,
  severity text not null check (severity in ('info','warning','error','critical')),
  detail text,
  active boolean not null default true,
  occurred_at timestamptz not null,
  cleared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, vehicle_id) references public.vehicles(tenant_id, id) on delete cascade
);

create table public.batteries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  vehicle_id uuid,
  external_id text not null,
  chemistry text not null,
  nominal_capacity_kwh numeric(10,3) not null check (nominal_capacity_kwh > 0),
  cycle_count integer not null default 0 check (cycle_count >= 0),
  degradation_model jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, external_id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, vehicle_id) references public.vehicles(tenant_id, id) on delete set null
);

create table public.chargers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  external_id text not null,
  name text not null,
  status public.asset_status not null default 'offline',
  connector_count integer not null check (connector_count > 0),
  max_power_kw numeric(10,3) not null check (max_power_kw > 0),
  controllable boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, external_id),
  unique (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.charging_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  charger_id uuid not null,
  vehicle_id uuid not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  energy_kwh numeric(12,3) not null default 0 check (energy_kwh >= 0),
  peak_power_kw numeric(10,3) not null default 0 check (peak_power_kw >= 0),
  status text not null check (status in ('planned','active','completed','failed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (ended_at is null or ended_at >= started_at),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, charger_id) references public.chargers(tenant_id, id),
  foreign key (tenant_id, vehicle_id) references public.vehicles(tenant_id, id)
);

create table public.charging_reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  charger_id uuid not null,
  vehicle_id uuid not null,
  plan_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reserved_power_kw numeric(10,3) not null check (reserved_power_kw > 0),
  status text not null check (status in ('reserved','active','fulfilled','cancelled','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (ends_at > starts_at),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, charger_id) references public.chargers(tenant_id, id),
  foreign key (tenant_id, vehicle_id) references public.vehicles(tenant_id, id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  external_id text not null,
  source_system text not null,
  title text not null,
  production_line text,
  status public.task_status not null default 'queued',
  priority smallint not null check (priority between 1 and 5),
  deadline timestamptz not null,
  duration_minutes integer not null check (duration_minutes > 0),
  estimated_energy_kwh numeric(10,3) not null check (estimated_energy_kwh >= 0),
  required_capabilities text[] not null default '{}',
  assigned_vehicle_id uuid,
  risk_score numeric(5,4) not null default 0 check (risk_score between 0 and 1),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, source_system, external_id),
  unique (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, assigned_vehicle_id) references public.vehicles(tenant_id, id)
);

create table public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  task_id uuid not null,
  depends_on_task_id uuid not null,
  dependency_type text not null check (dependency_type in ('finish_to_start','same_vehicle','same_zone')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (task_id <> depends_on_task_id),
  unique (task_id, depends_on_task_id, dependency_type),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, task_id) references public.tasks(tenant_id, id) on delete cascade,
  foreign key (tenant_id, depends_on_task_id) references public.tasks(tenant_id, id) on delete cascade
);

create table public.energy_meters (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  external_id text not null,
  meter_type text not null check (meter_type in ('grid','site','charger','solar','battery')),
  unit text not null check (unit in ('kW','kWh')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, external_id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.energy_readings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  meter_id uuid not null,
  measured_at timestamptz not null,
  power_kw numeric(12,3),
  energy_kwh numeric(16,4),
  quality public.telemetry_quality not null,
  sequence_number bigint not null,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, idempotency_key),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (meter_id) references public.energy_meters(id) on delete cascade
);

create table public.tariff_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  name text not null,
  version integer not null check (version > 0),
  currency char(3) not null,
  valid_from timestamptz not null,
  valid_until timestamptz,
  rules jsonb not null check (jsonb_typeof(rules) = 'object'),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, name, version),
  check (valid_until is null or valid_until > valid_from),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.energy_prices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  tariff_version_id uuid not null references public.tariff_versions(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price_minor_per_kwh integer not null check (price_minor_per_kwh >= 0),
  source text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (ends_at > starts_at),
  unique (tariff_version_id, starts_at),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.energy_forecasts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  forecast_type text not null check (
    forecast_type in ('site_load','solar','price','task_energy','asset_availability')
  ),
  model_version text not null,
  generated_at timestamptz not null,
  horizon_start timestamptz not null,
  horizon_end timestamptz not null,
  points jsonb not null check (jsonb_typeof(points) = 'array'),
  confidence numeric(5,4) not null check (confidence between 0 and 1),
  input_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (horizon_end > horizon_start),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.telemetry_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  asset_id uuid not null,
  asset_type text not null,
  source_id text not null,
  source_timestamp timestamptz not null,
  received_timestamp timestamptz not null,
  sequence_number bigint not null check (sequence_number >= 0),
  quality public.telemetry_quality not null,
  idempotency_key text not null,
  schema_version integer not null check (schema_version > 0),
  payload jsonb not null,
  is_stale boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, idempotency_key),
  unique (source_id, asset_id, sequence_number),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.current_asset_states (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  asset_id uuid not null,
  asset_type text not null,
  source_timestamp timestamptz not null,
  received_timestamp timestamptz not null,
  quality public.telemetry_quality not null,
  is_stale boolean not null,
  state jsonb not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, site_id, asset_id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.optimization_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  status text not null check (status in ('requested','running','completed','infeasible','failed')),
  trigger_type text not null,
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  optimizer_version text,
  solver_version text,
  diagnostic jsonb,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, idempotency_key),
  unique (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.optimization_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  optimization_run_id uuid not null,
  input_hash text not null,
  schema_version integer not null,
  input_payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (optimization_run_id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, optimization_run_id)
    references public.optimization_runs(tenant_id, id) on delete cascade
);

create table public.optimization_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  optimization_run_id uuid not null,
  input_snapshot_id uuid not null references public.optimization_snapshots(id),
  version integer not null check (version > 0),
  optimizer_version text not null,
  solver_version text not null,
  valid_from timestamptz not null,
  valid_until timestamptz not null,
  status public.plan_status not null,
  supersedes_plan_id uuid references public.optimization_plans(id),
  objective_value numeric,
  input_hash text not null,
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  operator_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, version),
  unique (tenant_id, id),
  check (valid_until > valid_from),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, optimization_run_id)
    references public.optimization_runs(tenant_id, id) on delete cascade
);
create unique index optimization_plans_one_published_per_site
  on public.optimization_plans(site_id) where status = 'published';

create table public.plan_actions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  plan_id uuid not null,
  sequence integer not null check (sequence > 0),
  action_type text not null check (
    action_type in ('assign_task','charge','defer_charge','hold','manual_review')
  ),
  asset_id uuid,
  task_id uuid,
  charger_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  power_kw numeric(10,3),
  reason_code text not null,
  explanation jsonb not null,
  confidence numeric(5,4) not null check (confidence between 0 and 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (plan_id, sequence),
  check (ends_at > starts_at),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, plan_id) references public.optimization_plans(tenant_id, id) on delete cascade
);

create table public.plan_risks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  plan_id uuid not null,
  risk_type text not null,
  severity text not null check (severity in ('info','warning','error','critical')),
  probability numeric(5,4) not null check (probability between 0 and 1),
  impact jsonb not null,
  mitigations jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, plan_id) references public.optimization_plans(tenant_id, id) on delete cascade
);

create table public.commands (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  asset_id uuid not null,
  plan_id uuid not null,
  plan_version integer not null check (plan_version > 0),
  command_type text not null,
  payload jsonb not null,
  status public.command_status not null default 'draft',
  valid_from timestamptz not null,
  valid_until timestamptz not null,
  idempotency_key text not null,
  shadow_mode boolean not null default true check (shadow_mode),
  rejection_reasons text[] not null default '{}',
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, idempotency_key),
  unique (tenant_id, id),
  check (valid_until > valid_from),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, plan_id) references public.optimization_plans(tenant_id, id)
);

create table public.command_executions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  command_id uuid not null,
  edge_id text not null,
  adapter_kind text not null,
  status public.command_status not null,
  started_at timestamptz,
  completed_at timestamptz,
  acknowledgement jsonb,
  failure_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade,
  foreign key (tenant_id, command_id) references public.commands(tenant_id, id) on delete cascade
);

create table public.manual_overrides (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  asset_id uuid,
  reason text not null,
  active boolean not null default true,
  activated_at timestamptz not null default now(),
  expires_at timestamptz,
  released_at timestamptz,
  released_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (expires_at is null or expires_at > activated_at),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);
create unique index one_active_site_override
  on public.manual_overrides(site_id) where active and asset_id is null;

create table public.connectors (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  kind text not null check (
    kind in ('rmf','vda5050','openems','modbus','opcua','ocpp',
      'toyota-tone','toyota-isite','wms-rest','mes-rest')
  ),
  name text not null,
  endpoint text not null,
  credentials_ref text,
  mapping_version text not null,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'configured' check (
    status in ('configured','tested','active','error','disabled')
  ),
  health text not null default 'unknown' check (
    health in ('unknown','healthy','degraded','unhealthy','offline')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, name),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  asset_id uuid,
  code text not null,
  severity text not null check (severity in ('info','warning','error','critical')),
  detail text not null,
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  occurred_at timestamptz not null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.baselines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  name text not null,
  version integer not null check (version > 0),
  period_start timestamptz not null,
  period_end timestamptz not null,
  method text not null,
  input_data jsonb not null,
  assumptions text[] not null default '{}',
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (site_id, name, version),
  check (period_end > period_start),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);
create unique index baselines_one_active on public.baselines(site_id) where active;

create table public.savings_calculations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid not null,
  baseline_id uuid not null references public.baselines(id),
  tariff_version_id uuid not null references public.tariff_versions(id),
  period_start timestamptz not null,
  period_end timestamptz not null,
  calculation_method text not null,
  input_data jsonb not null,
  actual_cost_minor bigint not null,
  shadow_cost_minor bigint not null,
  energy_saving_minor bigint not null,
  peak_avoidance_minor bigint not null,
  downtime_avoidance_minor bigint not null,
  battery_degradation_saving_minor bigint not null,
  total_saving_minor bigint not null,
  peak_reduction_kw numeric(12,3) not null,
  confidence numeric(5,4) not null check (confidence between 0 and 1),
  evidence public.evidence_kind not null,
  currency char(3) not null,
  assumptions text[] not null default '{}',
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  check (period_end > period_start),
  foreign key (tenant_id, site_id) references public.sites(tenant_id, id) on delete cascade
);

create table public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid,
  scope text not null,
  key text not null,
  request_hash text not null,
  response_code integer,
  response_body jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  unique (tenant_id, scope, key)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  site_id uuid,
  actor_user_id uuid,
  actor_role text,
  action text not null,
  resource_type text not null,
  resource_id uuid not null,
  old_data jsonb,
  new_data jsonb,
  correlation_id uuid,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id)
);

create index tenant_memberships_user_idx on public.tenant_memberships(user_id, tenant_id)
  where active;
create index site_memberships_user_idx on public.site_memberships(user_id, site_id)
  where active;
create index vehicles_site_status_idx on public.vehicles(site_id, status);
create index vehicle_states_latest_idx on public.vehicle_states(vehicle_id, source_timestamp desc);
create index tasks_site_queue_idx on public.tasks(site_id, status, priority desc, deadline);
create index charging_sessions_site_time_idx on public.charging_sessions(site_id, started_at desc);
create index energy_readings_meter_time_idx on public.energy_readings(meter_id, measured_at desc);
create index telemetry_events_asset_time_idx
  on public.telemetry_events(tenant_id, site_id, asset_id, source_timestamp desc);
create index plans_site_status_idx on public.optimization_plans(site_id, status, version desc);
create index commands_site_status_idx on public.commands(site_id, status, created_at desc);
create index incidents_open_idx on public.incidents(site_id, severity, occurred_at desc)
  where status <> 'resolved';
create index audit_log_resource_idx on public.audit_log(tenant_id, resource_type, resource_id);
create index audit_log_time_idx on public.audit_log(tenant_id, occurred_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  if to_jsonb(new) ? 'updated_by' and new.updated_by is null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'tenants','user_profiles','roles','permissions','role_permissions','tenant_memberships',
    'sites','site_memberships','site_zones','site_operating_calendars','site_energy_policies',
    'site_safety_policies','vehicles','vehicle_states','vehicle_faults','batteries','chargers',
    'charging_sessions','charging_reservations','tasks','task_dependencies','energy_meters',
    'energy_readings','tariff_versions','energy_prices','energy_forecasts','telemetry_events',
    'current_asset_states','optimization_runs','optimization_snapshots','optimization_plans',
    'plan_actions','plan_risks','commands','command_executions','manual_overrides','connectors',
    'incidents','baselines','savings_calculations','idempotency_keys'
  ]
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()',
      table_name, table_name
    );
  end loop;
end;
$$;

create or replace function public.can_access_tenant(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.role() = 'service_role'
    or exists (
      select 1
      from public.tenant_memberships membership
      where membership.tenant_id = target_tenant_id
        and membership.user_id = auth.uid()
        and membership.active
    );
$$;

create or replace function public.can_write_tenant(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.role() = 'service_role'
    or exists (
      select 1
      from public.tenant_memberships membership
      where membership.tenant_id = target_tenant_id
        and membership.user_id = auth.uid()
        and membership.active
        and membership.role in (
          'tenant_admin'::public.membership_role,
          'site_admin'::public.membership_role,
          'site_operator'::public.membership_role,
          'energy_manager'::public.membership_role,
          'service_account'::public.membership_role
        )
    );
$$;

create or replace function public.can_access_site(target_tenant_id uuid, target_site_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.role() = 'service_role'
    or exists (
      select 1
      from public.tenant_memberships membership
      where membership.tenant_id = target_tenant_id
        and membership.user_id = auth.uid()
        and membership.active
        and membership.role = 'tenant_admin'::public.membership_role
    )
    or exists (
      select 1
      from public.site_memberships membership
      where membership.tenant_id = target_tenant_id
        and membership.site_id = target_site_id
        and membership.user_id = auth.uid()
        and membership.active
    );
$$;

create or replace function public.can_write_site(target_tenant_id uuid, target_site_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.role() = 'service_role'
    or exists (
      select 1
      from public.tenant_memberships membership
      where membership.tenant_id = target_tenant_id
        and membership.user_id = auth.uid()
        and membership.active
        and membership.role = 'tenant_admin'::public.membership_role
    )
    or exists (
      select 1
      from public.site_memberships membership
      where membership.tenant_id = target_tenant_id
        and membership.site_id = target_site_id
        and membership.user_id = auth.uid()
        and membership.active
        and membership.role in (
          'site_admin'::public.membership_role,
          'site_operator'::public.membership_role,
          'energy_manager'::public.membership_role,
          'service_account'::public.membership_role
        )
    );
$$;

revoke all on function public.can_access_tenant(uuid) from public;
revoke all on function public.can_write_tenant(uuid) from public;
revoke all on function public.can_access_site(uuid, uuid) from public;
revoke all on function public.can_write_site(uuid, uuid) from public;
grant execute on function public.can_access_tenant(uuid) to authenticated, service_role;
grant execute on function public.can_write_tenant(uuid) to authenticated, service_role;
grant execute on function public.can_access_site(uuid, uuid) to authenticated, service_role;
grant execute on function public.can_write_site(uuid, uuid) to authenticated, service_role;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'tenants','user_profiles','roles','permissions','role_permissions','tenant_memberships',
    'site_memberships','idempotency_keys'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy tenant_select on public.%I for select to authenticated
       using (public.can_access_tenant(tenant_id))', table_name
    );
    execute format(
      'create policy tenant_insert on public.%I for insert to authenticated
       with check (public.can_write_tenant(tenant_id))', table_name
    );
    execute format(
      'create policy tenant_update on public.%I for update to authenticated
       using (public.can_write_tenant(tenant_id))
       with check (public.can_write_tenant(tenant_id))', table_name
    );
    execute format(
      'create policy tenant_delete on public.%I for delete to authenticated
       using (public.can_write_tenant(tenant_id))', table_name
    );
  end loop;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'sites','site_zones','site_operating_calendars','site_energy_policies',
    'site_safety_policies','vehicles','vehicle_states','vehicle_faults','batteries','chargers',
    'charging_sessions','charging_reservations','tasks','task_dependencies','energy_meters',
    'energy_readings','tariff_versions','energy_prices','energy_forecasts','telemetry_events',
    'current_asset_states','optimization_runs','optimization_snapshots','optimization_plans',
    'plan_actions','plan_risks','commands','command_executions','manual_overrides','connectors',
    'incidents','baselines','savings_calculations'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy site_select on public.%I for select to authenticated
       using (public.can_access_site(tenant_id, site_id))', table_name
    );
    execute format(
      'create policy site_insert on public.%I for insert to authenticated
       with check (public.can_write_site(tenant_id, site_id))', table_name
    );
    execute format(
      'create policy site_update on public.%I for update to authenticated
       using (public.can_write_site(tenant_id, site_id))
       with check (public.can_write_site(tenant_id, site_id))', table_name
    );
    execute format(
      'create policy site_delete on public.%I for delete to authenticated
       using (public.can_write_site(tenant_id, site_id))', table_name
    );
  end loop;
end;
$$;

alter table public.audit_log enable row level security;
create policy audit_select on public.audit_log for select to authenticated
  using (
    case when site_id is null
      then public.can_access_tenant(tenant_id)
      else public.can_access_site(tenant_id, site_id)
    end
  );

create or replace function public.write_audit_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  target_tenant uuid;
  target_site uuid;
  target_id uuid;
begin
  row_data := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  target_tenant := (row_data ->> 'tenant_id')::uuid;
  target_site := nullif(row_data ->> 'site_id', '')::uuid;
  target_id := (row_data ->> 'id')::uuid;
  insert into public.audit_log (
    tenant_id, site_id, actor_user_id, actor_role, action, resource_type,
    resource_id, old_data, new_data, correlation_id, created_by
  )
  values (
    target_tenant,
    target_site,
    auth.uid(),
    auth.role(),
    lower(tg_table_name || '.' || tg_op),
    tg_table_name,
    target_id,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
    nullif(current_setting('request.headers', true)::jsonb ->> 'x-correlation-id', '')::uuid,
    auth.uid()
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'sites','site_energy_policies','site_safety_policies','vehicles','chargers','tasks',
    'optimization_plans','commands','manual_overrides','connectors','baselines',
    'savings_calculations'
  ]
  loop
    execute format(
      'create trigger %I_audit after insert or update or delete on public.%I
       for each row execute function public.write_audit_entry()',
      table_name, table_name
    );
  end loop;
end;
$$;

create or replace function public.protect_audit_log()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception 'audit_log is immutable' using errcode = '55000';
end;
$$;
create trigger audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function public.protect_audit_log();

create or replace function public.publish_plan(
  target_plan_id uuid,
  operator_reason text
)
returns public.optimization_plans
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.optimization_plans;
  published public.optimization_plans;
begin
  select * into target
  from public.optimization_plans
  where id = target_plan_id
  for update;

  if target.id is null then
    raise exception 'plan_not_found' using errcode = 'P0002';
  end if;
  if not public.can_write_site(target.tenant_id, target.site_id) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if target.status <> 'approved'::public.plan_status then
    raise exception 'plan_not_approved' using errcode = '23514';
  end if;
  if target.valid_until <= now() then
    raise exception 'plan_expired' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target.site_id::text, 0));

  update public.optimization_plans
  set status = 'superseded'::public.plan_status,
      updated_by = auth.uid()
  where site_id = target.site_id
    and status = 'published'::public.plan_status
    and id <> target.id;

  update public.optimization_plans
  set status = 'published'::public.plan_status,
      operator_reason = publish_plan.operator_reason,
      updated_by = auth.uid()
  where id = target.id
  returning * into published;

  return published;
end;
$$;
revoke all on function public.publish_plan(uuid, text) from public;
grant execute on function public.publish_plan(uuid, text) to authenticated, service_role;

create or replace function public.transition_command(
  target_command_id uuid,
  expected_version integer,
  next_status public.command_status,
  reasons text[] default '{}'
)
returns public.commands
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.commands;
  result public.commands;
  allowed boolean;
begin
  select * into target from public.commands where id = target_command_id for update;
  if target.id is null then
    raise exception 'command_not_found' using errcode = 'P0002';
  end if;
  if not public.can_write_site(target.tenant_id, target.site_id) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if target.version <> expected_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  allowed := case target.status
    when 'draft' then next_status in ('validated','rejected','cancelled')
    when 'validated' then next_status in ('authorized','rejected','expired','cancelled')
    when 'authorized' then next_status in ('queued','shadow_dispatched','expired','cancelled')
    when 'queued' then next_status in ('dispatched','shadow_dispatched','cancelled','failed')
    when 'dispatched' then next_status in ('acknowledged','failed','expired')
    when 'acknowledged' then next_status in ('executing','succeeded','failed')
    when 'executing' then next_status in ('succeeded','failed','rolled_back')
    else false
  end;
  if not allowed then
    raise exception 'invalid_command_transition' using errcode = '23514';
  end if;
  update public.commands
  set status = next_status,
      rejection_reasons = reasons,
      version = version + 1,
      updated_by = auth.uid()
  where id = target.id
  returning * into result;
  return result;
end;
$$;
revoke all on function public.transition_command(uuid, integer, public.command_status, text[])
  from public;
grant execute on function public.transition_command(
  uuid, integer, public.command_status, text[]
) to authenticated, service_role;

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
revoke insert, update, delete on public.audit_log from authenticated;

commit;
