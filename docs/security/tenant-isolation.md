# Tenant isolation

`auth.uid()` is mapped to active tenant and site memberships in security-definer
helpers with an empty search path. RLS derives access from those memberships,
not from a submitted tenant ID.

- Tenant admins can access all tenant sites.
- Site members can access assigned sites only.
- Write roles exclude viewers.
- Site-owned foreign keys include both `tenant_id` and `site_id`.
- Resources reference composite tenant/resource keys where cross-tenant
  substitution would otherwise be possible.
- The service role is reserved for trusted workers.
- Audit reads follow the same tenant/site boundary; authenticated users cannot
  mutate the audit table.

The pgTAP suite creates a member and an outsider, switches JWT claims and
asserts that the outsider sees zero sites, vehicles and audit rows.
