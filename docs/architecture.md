# NEXUS architecture — foundation

## 1. Product model

NEXUS is a SaaS control plane. It manages organizations (tenants), their application inventory, memberships, authorization policies, integration metadata, operational signals, entitlements, and audit records.

The control plane does not become the system of record for customer business workflows. Each connected application retains its own repository, runtime, database, storage, and business data.

## 2. Core entities

- **Organization**: customer or internal pilot tenant.
- **User**: global identity that may belong to multiple organizations.
- **Membership**: relationship between a user and an organization, with organization-scoped roles.
- **Application**: independently deployable product registered to an organization.
- **Environment**: development, staging, or production context for an application.
- **Integration**: versioned connection between NEXUS and an external application/service.
- **Credential reference**: pointer to a secret stored in a dedicated secret manager; never a plaintext credential in ordinary tables.
- **Audit event**: append-oriented record of security- and administration-relevant actions.
- **Entitlement / usage record**: plan limits and metering metadata, introduced in later phases.

## 3. Logical boundaries

### Control plane
Organization lifecycle, identity, memberships, RBAC, application catalog, integration registry, policy, audit, usage, billing metadata, support and platform operations.

### Customer data plane
Customer application code, business database, files, operational events and domain-specific records. These remain outside the NEXUS control-plane database.

## 4. Isolation strategy

1. Every tenant-owned record carries an organization scope.
2. Authorization is enforced server-side and at the data access boundary; UI visibility is never an authorization control.
3. PostgreSQL row-level security is required for tenant-scoped tables if PostgreSQL/Supabase is selected.
4. Service-role credentials are server-only and never exposed to browser bundles.
5. Cross-tenant access tests are required for every tenant-scoped query and mutation.
6. Integration secrets are stored in a dedicated secret-management facility or encrypted envelope with managed keys.
7. Logs and telemetry must redact tokens, credentials, personal data not needed for operations, and customer payloads.
8. Enterprise isolation tiers (dedicated database/account/region) remain an architectural extension, not an MVP promise.

## 5. Integration contract

Applications connect through a versioned manifest and authenticated API/webhook contract. The integration must declare its identity, supported capabilities, environment, health signal contract, and requested scopes. Least privilege and revocable credentials are mandatory.

No pilot application is connected until its owner-approved integration contract, threat review, and rollback plan are complete.

## 6. Proposed stack

- Next.js App Router, React, TypeScript.
- PostgreSQL for control-plane metadata; Supabase Auth/Database is a candidate, subject to environment and security review.
- Vercel for web hosting after project linkage and environment validation.
- GitHub Actions for lint, typecheck, tests, dependency and security checks.
- Tauri 2 for Windows and Linux desktop packaging, sharing the web product UI.
- OpenAPI for public API contracts; OpenTelemetry-compatible observability.

## 7. Trust boundaries

- Browser clients are untrusted.
- Authorization is checked close to the data and repeated in every sensitive server operation.
- Webhooks are authenticated, replay-protected, timestamp-checked, and idempotent.
- Administrative actions require audit events.
- Production secrets and customer data must never be placed in source control or CI logs.
