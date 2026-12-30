# Initial threat model

Scope: NEXUS control plane and future connectors. This is an initial working document, not a completed security assessment.

## Assets

- User identities and sessions.
- Organization membership and authorization state.
- Application inventory and environment metadata.
- Integration credentials and webhook signing material.
- Audit records, usage events, and billing metadata.
- Platform administration and deployment pipeline.

## Trust boundaries

1. Browser to NEXUS server.
2. NEXUS server to control-plane database.
3. NEXUS to customer application connectors.
4. Webhook sender to NEXUS event ingestion.
5. CI/CD runner to source repository and deployment environment.
6. Platform support operator to customer organization context.

## Principal threats and required mitigations

| Threat | Required mitigation |
|---|---|
| Cross-tenant data exposure | Server-derived tenant context, scoped queries, database RLS, negative tests |
| Forged organization or role in browser request | Never trust client-supplied membership or role; resolve from verified session and database |
| Credential theft | Secret manager, short-lived credentials, rotation, least privilege, redaction |
| Webhook replay or forgery | Signature verification, timestamp window, idempotency key, replay protection |
| Privilege escalation | Explicit permission matrix, deny-by-default checks, audit, session invalidation |
| Malicious dependency or workflow | Lockfile, pinned actions, dependency review, least-privilege CI permissions |
| Supply-chain secret leakage | Secret scanning, protected environments, no secrets in logs or artifacts |
| Abuse of support access | Time-limited approval, scoped impersonation, visible audit trail |
| Data loss during offboarding | Export/retention policy, backup verification, staged deletion and approval |
| Desktop deep-link / IPC abuse | Tauri capability allowlist, strict URL validation, minimal IPC surface |

## Release blockers

Before production: completed threat review, independent tenant isolation tests, secret scanning, dependency scanning, backup/restore rehearsal, incident response plan, privacy/retention review, and staged rollback exercise.
