# Security model — initial requirements

This document defines requirements, not a claim that controls are already implemented.

## Identity and access

- Global identity with organization-scoped memberships.
- Roles are scoped to an organization; no implicit cross-tenant administrator access.
- Enforce authorization in server-side data access and mutation paths.
- Plan for MFA/passkeys, session revocation, secure recovery, and later enterprise SSO.
- Privileged support access must be time-bound, justified, approved, and audited.

## Tenant isolation

- Resolve the active organization from a validated server-side session/context.
- Never trust an organization ID supplied only by the browser.
- Scope every tenant query and mutation.
- Use database row-level security as defense in depth when PostgreSQL is provisioned.
- Add negative tests proving Tenant A cannot read or mutate Tenant B data.
- Background jobs and webhooks must carry an explicit tenant scope and validate it.

## Secrets and integrations

- No secrets in Git, browser code, local storage, analytics, or ordinary application logs.
- Store secret references and metadata separately from secret material.
- Encrypt credentials at rest with managed keys and support rotation/revocation.
- Use narrow scopes, short-lived tokens where possible, and per-environment credentials.
- Verify webhook signatures, timestamps, replay windows, and idempotency keys.

## Audit and operations

- Audit organization, membership, role, credential, integration, and policy changes.
- Keep audit events append-oriented and restrict access.
- Redact secrets and minimize customer payload collection.
- Define retention, export, incident response, backup, restore, and deletion workflows before production.

## Release gates

No production use until threat modeling, tenant isolation tests, dependency/security scanning, backup/restore rehearsal, operational monitoring, and rollback are verified.
