# Application registry — first domain slice

Status: implemented as pure validation and policy helpers with native Node.js tests. This is not a database-backed registry or an exposed API.

## Initial application record

An application is a product registration owned by exactly one organization. Its internal ID is platform-generated and immutable. The initial registration payload accepts:

- `organizationId`: required tenant context, resolved and authorized by the server.
- `name`: required display name, up to 100 characters.
- `slug`: required lowercase URL-safe identifier using letters, numbers, and single hyphens.
- `description`: optional text, up to 500 characters.

The domain helper validates payload shape only. The service layer must still authenticate the actor, load trusted membership, authorize `applications:manage`, verify that the organization is active, enforce slug uniqueness within the correct scope, persist transactionally, and write an audit event.

## Ownership invariants

1. An application belongs to exactly one organization.
2. An environment belongs to exactly one application.
3. Resource ownership is checked from trusted persisted records before authorization or data access.
4. A request cannot change an application's organization by submitting a different tenant ID.
5. Operators require both explicit application and environment assignments.
6. Archived applications cannot be reactivated through the initial lifecycle policy.

## Initial application lifecycle

`draft` → `active` → `suspended` → `active`

A draft or active/suspended application may be archived according to the policy helper. Archived is terminal in this initial model. Future restoration must be a separately reviewed workflow, not an implicit state change.

## Explicit non-goals

- No database schema or migration is created here.
- No application data from pilot repositories is imported.
- No provisioning, deployment, secrets, or external integration is performed.
- No endpoint is exposed until authentication, authorization, persistence, audit, and cross-tenant integration tests exist.

## Authorization composition

The server-side application policy composes three checks before allowing an action:

1. The application record belongs to the requested organization.
2. If an environment is supplied, it belongs to that application; application operations require an environment.
3. The organization role policy grants the requested permission, including explicit application and environment assignments for operators.

Application and environment records must be loaded from trusted storage before this helper is called. This composition is still a policy primitive: it does not authenticate sessions, query a database, enforce RLS, or write audit events.
