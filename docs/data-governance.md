# Data governance and lifecycle

Status: initial product policy proposal. This document is not legal advice and does not replace a jurisdiction-specific privacy assessment.

## Governing boundary

NEXUS is the control plane. It stores only the information required to identify organizations, users, applications, environments, integrations, entitlements, usage, billing references, support actions, and audit events. Customer business records remain in each customer's application and data plane unless a separately reviewed integration contract explicitly requires a narrowly scoped copy.

## Data classes

| Class | Examples | Handling |
|---|---|---|
| Identity | User ID, verified email, session metadata | Minimize, protect, support account lifecycle |
| Tenant metadata | Organization name, status, memberships | Tenant-scoped access and audit |
| Application inventory | App ID, version, environment, health summary | Metadata only; no business payloads |
| Integration secrets | API tokens, signing keys | Secret manager/envelope encryption; never return after write |
| Usage and billing | Metered counters, plan references, invoices references | Purpose-limited, deduplicated, exportable |
| Security audit | Actor, action, tenant, target, timestamp, outcome | Append-only controls and restricted access |
| Support records | Ticket references, approved support session | Least privilege, time-boxed access |

## Collection and purpose limitation

- Collect the minimum fields required for a documented feature.
- Every new field must have an owner, purpose, sensitivity classification, retention rule, and access policy.
- Do not ingest customer application payloads, files, contacts, or operational records by default.
- Do not place credentials, access tokens, passwords, or sensitive payloads in logs, analytics, URLs, or error messages.
- Usage events should contain stable identifiers and measured quantities, not customer business content.

## Tenant ownership and access

- Every tenant-owned record must have an immutable tenant/organization identifier.
- Tenant context must be resolved from a verified identity and server-side membership, never trusted from a browser-supplied organization or role.
- Cross-tenant access is denied by default and tested negatively.
- Platform support access is separate from tenant membership, requires an explicit purpose and approval, is time-limited, and produces an audit event.
- Global operators must not receive implicit unrestricted access to customer data-plane systems.

## Lifecycle

1. **Provisioning:** create tenant metadata and initial owner membership; record who initiated it.
2. **Operation:** enforce membership, role, plan, and application scope on every protected action.
3. **Suspension:** block new privileged actions while preserving records needed for support, billing, and legal obligations.
4. **Export:** provide a documented export of tenant-owned NEXUS metadata and audit records, subject to authorization.
5. **Offboarding:** revoke sessions, tokens, webhooks, and integration credentials; disable connectors; preserve required billing/audit records.
6. **Deletion:** use a staged, approved workflow with dependency checks, backup/restore validation, and a defined retention/legal-hold policy. No hard deletion by a routine UI action.

## Retention and deletion

Exact retention periods must be decided before production based on applicable law, contracts, and business needs. Until approved, do not claim that a record is automatically deleted after a fixed period. Implement retention as explicit policy/configuration, with auditable execution and legal-hold support.

## Data subject and customer requests

Design for authenticated access, correction, export, restriction, and deletion workflows where applicable. Verify the requester and tenant authority before execution. Record request status and completion evidence without copying unnecessary sensitive content into audit logs.

## Backups and recovery

- Backups must be encrypted and access-controlled.
- Define recovery point and recovery time objectives before launch.
- Test restoration in an isolated environment on a schedule.
- Deletion policies must account for backup expiry and documented restoration procedures.
- A successful backup job alone is not proof of recoverability.

## Release gates

Before production, approve: data inventory, privacy notice and contractual roles, retention schedule, export/deletion process, backup/restore rehearsal, incident response, data residency decisions, and security review.
