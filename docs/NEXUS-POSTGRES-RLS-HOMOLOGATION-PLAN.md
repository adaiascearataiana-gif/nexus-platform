# NEXUS control-plane PostgreSQL/RLS homologation plan

Status: preparation artifact only. No database has been contacted or modified.

## Current verified baseline

- Candidate schema: `infra/postgres/nexus-control-plane-schema.candidate.sql`.
- Static validator: `scripts/validate-nexus-schema-candidate.mjs`.
- The schema is not a migration and has not been executed by PostgreSQL.
- The existing in-memory contract tests are not evidence of database persistence or row-level security.

## Decisions required before writing policies

1. **Identity mapping:** define the trusted mapping from the authenticated provider subject (for Supabase, the verified JWT `sub`) to `nexus_control.user_identity.id`. Do not trust a client-supplied user UUID or email.
2. **Tenant context:** derive tenant access from active rows in `tenant_membership`; reject invited, suspended and revoked memberships for normal tenant operations.
3. **Service boundary:** specify which operations are server-only (tenant creation, identity linking, membership changes, plan publication, license issuance, audit append) and ensure no service-role credential reaches a browser.
4. **Product scope:** every subscription, license, contract and usage operation must be constrained to the same tenant and product through the existing composite foreign keys.
5. **Audit and metering:** decide whether application roles can only INSERT and SELECT audit/usage events, with UPDATE/DELETE prohibited; define retention and correction strategy before enforcing append-only behavior.
6. **Plan immutability:** define whether a published plan is immutable and whether a new version is mandatory for changes. The current schema alone does not enforce this rule.
7. **Tenant lifecycle:** define the approved behavior for closed tenants and terminated tenant-product relationships, including historical read access.

## Disposable PostgreSQL test sequence

Use a fresh local/disposable PostgreSQL instance with no connection string, credentials, or network route to production or pilot projects.

1. Record PostgreSQL version and enabled extensions; verify `gen_random_uuid()` is available.
2. Apply the candidate schema inside a transaction that can be rolled back.
3. Run catalog checks for tables, constraints, indexes, ownership, grants and default privileges.
4. Seed synthetic identities, tenants, memberships, products and plans with deterministic labels; no real names or emails.
5. Test valid same-tenant relationships and reject cross-tenant/product subscription, license, contract and usage references.
6. Test duplicate memberships, tenant-product pairs, plan versions and idempotency keys.
7. After the identity contract is approved, apply candidate RLS policies and execute a role/JWT matrix for tenant A, tenant B, suspended membership, revoked membership, anonymous and server-only operations.
8. Verify that audit and usage rows cannot be updated or deleted by application roles, and that published plans cannot be modified.
9. Roll back or destroy the disposable database and retain only logs and test reports.

## Required acceptance evidence

- PostgreSQL parser/application success on the disposable instance.
- Automated SQL tests for all constraints and negative cross-tenant cases.
- RLS tests using separate synthetic JWT subjects and roles.
- Grant/privilege report proving server-only operations are not exposed to browser roles.
- Append-only and published-plan immutability tests.
- Reproducible CI run linked to the exact schema commit.

## Explicit non-goals

- No production or pilot database access.
- No migration execution against customer data.
- No broad `USING (true)` policies or guessed identity helper functions.
- No assumption that the current in-memory repository proves PostgreSQL behavior.

## Executed disposable PostgreSQL evidence (2027-01-01)

- Workflow: `NEXUS disposable PostgreSQL schema validation`, run `53215253483`.
- PostgreSQL service: ephemeral PostgreSQL 16 in GitHub Actions.
- Candidate DDL application: passed; all 11 candidate tables created.
- Synthetic test script: `scripts/test-nexus-postgres-candidate.sql`; passed.
- Verified negative cases: duplicate tenant membership, cross-tenant subscription composite-FK mismatch, duplicate usage idempotency key, and negative usage quantity.
- The SQL test transaction ends with `ROLLBACK`; the service container is stopped after the job.
- No production or pilot database was contacted.

This run validates PostgreSQL parsing and the listed constraints only. It does **not** validate RLS, identity mapping, role grants, append-only behavior, or published-plan immutability. Those remain gated by the decisions above.
