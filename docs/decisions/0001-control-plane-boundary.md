# ADR 0001: Separate control plane from customer data planes

- Status: Accepted
- Date: 2026-12-30

## Context

NEXUS will manage multiple organizations, each of which may own multiple independent applications. Initial pilot applications already have their own repositories, data stores, and delivery roadmaps.

## Decision

NEXUS is a control plane, not a shared business-data platform. It stores only the metadata, identity, access, integration, operational, entitlement, and audit information needed to manage connected applications. Customer business data remains in the application's existing data plane.

## Consequences

- Customer applications remain independent and are not merged into this repository.
- Integrations are explicit, versioned, least-privilege, and revocable.
- Tenant isolation is enforced in server-side code and the database.
- NEXUS can manage many applications per organization without owning their domain data.
- Each integration requires a contract, security review, and rollback plan.
