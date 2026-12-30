# Control-plane API conventions

Status: proposed baseline. No production API or external contract is exposed by this document.

## Design principles

- APIs manage NEXUS control-plane metadata; they do not proxy arbitrary customer business data.
- All protected operations require a verified authenticated principal.
- Organization membership and permissions are resolved server-side.
- Deny by default. A client-provided tenant ID is a selector only, never proof of authorization.
- Prefer explicit resource operations over generic database-shaped endpoints.
- Keep browser, desktop, connector, and future automation clients on the same authorization contract.

## Versioning and routes

Use a stable prefix such as `/api/v1`. Breaking changes require a new major API version or a documented migration window. Additive optional response fields may be introduced compatibly. Do not expose internal database table names as the public API.

Initial resource families:

| Resource | Example route | Scope |
|---|---|---|
| Current identity | `GET /api/v1/me` | User |
| Organizations | `GET /api/v1/organizations` | Membership-filtered |
| Organization | `GET /api/v1/organizations/{organizationId}` | Tenant |
| Members | `GET /api/v1/organizations/{organizationId}/members` | Tenant + permission |
| Applications | `GET /api/v1/organizations/{organizationId}/applications` | Tenant |
| Environments | `GET /api/v1/organizations/{organizationId}/applications/{applicationId}/environments` | Tenant + app |
| Audit events | `GET /api/v1/organizations/{organizationId}/audit-events` | Restricted tenant permission |
| Integrations | `GET /api/v1/organizations/{organizationId}/integrations` | Tenant + secret-safe projection |

These routes are a design inventory, not implemented endpoints.

## Authorization sequence

For each request:

1. Validate session/token signature, issuer, audience, expiry, and revocation state.
2. Resolve the user from the verified principal.
3. Resolve active organization membership from trusted storage.
4. Resolve the requested resource and verify it belongs to that organization.
5. Evaluate the specific permission and any plan/feature entitlement.
6. Apply database row-level security as defense in depth.
7. Execute the operation and emit an audit event for security-relevant changes.

Never authorize using a role, organization ID, or permission list supplied only by the client.

## Request safety

- Validate path parameters, query parameters, and JSON bodies against explicit schemas.
- Set request body and pagination limits.
- Use cursor pagination for potentially large collections; cap page size.
- Use idempotency keys for retried create/provision/billing operations.
- Verify webhook signatures, timestamps, and replay/idempotency state.
- Apply rate limits to authentication, invitations, recovery, webhooks, and expensive operations.
- Use CSRF protection for cookie-authenticated state-changing browser requests.
- Apply secure CORS allowlists; do not use wildcard origins with credentials.
- Never put secrets in query strings.

## Response and error conventions

Return a consistent envelope with a request/correlation ID. Use standard HTTP status codes. Avoid revealing whether another tenant's resource exists: unauthorized and nonexistent cross-tenant resources should have indistinguishable external behavior where appropriate. Error details must not contain secrets, stack traces, SQL, or other tenant data.

## Audit requirements

Record actor, organization, action, target type and ID, timestamp, outcome, and correlation ID for privileged changes. Do not log credentials, session tokens, full request bodies, or customer payloads. Audit storage must be access-restricted and tamper-resistant.

## Desktop and connector clients

Desktop clients use the same server-side authorization and API contract as the web client. Do not embed privileged service credentials in desktop binaries. Connector credentials must be scoped, revocable, rotatable, and associated with an organization and integration record.

## Contract testing

Before exposing an endpoint, require schema validation tests, authentication tests, permission matrix tests, cross-tenant negative tests, pagination/limit tests, idempotency tests where applicable, and OpenAPI generation/review. Add consumer compatibility tests before changing a published contract.
