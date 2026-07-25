# Authentication and RBAC

Production authentication is Supabase Auth. Roles are tenant admin, site admin,
site operator, energy manager, viewer and service account. Membership must be
active. Tenant admins span tenant sites; other users require a site membership.
The local API bearer token is demo-only and not a production identity design.
