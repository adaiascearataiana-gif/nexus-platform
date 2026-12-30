# NEXUS Platform

NEXUS is a multi-tenant SaaS control plane for managing organizations, applications, integrations, access, operational health, and governance.

## Product boundary

NEXUS manages the control plane. Customer applications and their business data remain independently owned and operated in their own repositories, databases, and services. The three initial pilot products (MM IBNM, Igreja IBNM, and FAST Log) are not imported, merged, or modified by this repository.

## Development principles

- Tenant isolation is a security requirement, not a UI feature.
- Preserve customer data and application autonomy.
- No production deployment, external integration, schema migration, or destructive operation without an explicit reviewed plan.
- Prefer small, testable, reversible changes through pull requests.
- Never commit credentials, tokens, private keys, or customer data.

## Initial delivery direction

- Web-first product built with Next.js, React, and TypeScript.
- Desktop distribution for Windows and Linux planned with Tauri 2, sharing the web product experience.
- Central metadata and identity only; customer business data remains in each customer application.
- PostgreSQL/Supabase is a candidate for the control-plane data layer; provisioning is intentionally deferred until security and environment setup are reviewed.

## Status

Repository initialized. Product foundation and implementation are developed on dedicated branches and reviewed through pull requests.

See the project documentation as it is added under `docs/`.
