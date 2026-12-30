# Trusted identity and membership repository boundary

This module is the server-side composition boundary between authentication and the existing organization authorization policy.

## Contract

- `verifySession(request)` must verify the server-managed session and return a trusted principal containing `userId`; it must not decode an unverified browser token.
- `membershipRepository.findByUserAndOrganization({ userId, organizationId })` must query trusted persistence with both identifiers and return the persisted membership.
- The organization identifier is supplied by a validated route/resource context, never inferred from a request body alone.
- The module fails closed for missing dependencies, invalid principals, missing/inactive memberships, and actor/organization mismatches.
- The returned context and membership snapshot are frozen to reduce accidental mutation.

## Deliberate non-decisions

No authentication provider, SQL schema, database vendor, cookie format, or deployment environment is selected here. A concrete adapter must be added only after the identity provider and control-plane database are selected and configured. The adapter must enforce tenant predicates in the database query and must never accept a browser-provided membership object.

## Limits

This contract does not itself authenticate a user, persist memberships, implement RLS, or protect routes unless every server handler uses it before data access. It is an injectable seam with unit tests, not a production-ready identity provider.
