# Tenancy and RLS

RLS helpers use `auth.uid()` under security definer with an empty search path.
Tenant/site scope comes from memberships. Site tables call
`can_access_site`/`can_write_site`; tenant tables call tenant helpers. Composite
foreign keys prevent cross-tenant resource substitution. Authenticated users
have read-only audit access within their authorized scope.
