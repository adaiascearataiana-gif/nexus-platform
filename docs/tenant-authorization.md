# Tenant authorization primitive

The initial code includes a small, framework-agnostic tenant-scope policy primitive and native Node.js tests.

## What it proves

- An active membership must match both the authenticated actor and requested organization.
- A user authenticated in one tenant is not thereby authorized in another.
- Suspended memberships are denied.
- Missing authorization context is denied by default.

## Critical limitation

This helper is not a complete authentication or authorization implementation and must not be treated as a security boundary by itself. The future server-side application must:

1. Resolve the actor from a verified server-side session.
2. Load membership from a trusted database query.
3. Derive the organization scope from a validated route/resource context.
4. Call authorization before every tenant-scoped read or mutation.
5. Enforce PostgreSQL row-level security as defense in depth.
6. Test actual database policies and API handlers for cross-tenant reads and writes.

Never pass a browser-supplied membership object directly to this helper and trust it. The membership must be fetched and validated by trusted server-side code.

## Application operator boundary

The application-operator policy requires both an explicitly assigned application ID and an explicitly assigned environment ID for every `applications:operate` decision. Omitting the environment is denied; callers must not treat an application-level assignment as implicit access to every environment (especially production). Future platform and organization roles may use different permission paths, but must still authorize the requested resource and environment at the server boundary.
