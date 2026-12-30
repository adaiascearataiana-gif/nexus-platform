# Application integration contract

Status: proposal for review. No application is connected by this document.

## Goals

A connector lets NEXUS discover and manage an application without absorbing its business data or taking ownership of its runtime. Each connector is versioned, revocable, least-privilege, and environment-scoped.

## Registration metadata

A registration should declare:

- Stable application identifier and display name.
- Owning organization identifier.
- Connector contract version.
- Product version and supported capabilities.
- Environment identifier and environment type.
- Health-check endpoint or signed health-event capability.
- Requested scopes and the reason each scope is needed.
- Webhook event types, signature method, and retry/idempotency behavior.
- Support and documentation contact.

## Security requirements

- Credentials are unique per application environment and revocable independently.
- Prefer short-lived credentials and asymmetric signing where feasible.
- Secret material is held by a secret manager, not returned to browser clients.
- Requests authenticate the connector and validate organization/application/environment scope.
- Webhooks verify signatures, timestamps, replay windows, and idempotency keys.
- Payloads are minimized; business records and customer documents are not copied into NEXUS.
- Every install, scope change, rotation, revocation, and health-state transition is audited.

## Example manifest (illustrative only)

```json
{
  "contractVersion": "1",
  "application": {
    "key": "example-app",
    "name": "Example Application",
    "version": "1.0.0"
  },
  "environment": {
    "key": "production",
    "type": "production"
  },
  "capabilities": ["health.read", "deployment.read"],
  "requestedScopes": ["application.health:read"],
  "health": {
    "mode": "signed-webhook",
    "event": "application.health.changed"
  }
}
```

The example is not a live credential, endpoint, or enabled integration.

## Compatibility

- Contract versions use explicit major versions.
- Additive optional fields may be introduced within a major version.
- Breaking changes require a new major version and a migration window.
- NEXUS must reject unknown mandatory capabilities and unsupported contract versions safely.

## Pilot connection gate

A pilot application is not connected until its owner approves the exact scopes, endpoint, credential lifecycle, data flow, threat review, and rollback procedure.
