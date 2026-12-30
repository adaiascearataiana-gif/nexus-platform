# Initial permission matrix

This matrix is a product/security proposal. It is not yet enforced by a production identity provider or database.

| Capability | Platform owner | Org owner | Org admin | App operator | Auditor | Billing manager |
|---|---:|---:|---:|---:|---:|---:|
| View organization profile | Yes | Yes | Yes | Scoped | Read | Billing view |
| Change organization lifecycle | Restricted | Request | No | No | No | No |
| Invite/remove members | Yes | Yes | Yes | No | No | No |
| Assign organization owner | Restricted | Yes | No | No | No | No |
| Manage application registry | Yes | Yes | Yes | Assigned apps | Read | No |
| Manage integration scopes | Restricted | Yes | Limited | No | Read | No |
| View audit trail | Platform scope | Org scope | Org scope | Assigned scope | Org scope | Billing scope |
| Manage billing metadata | Platform scope | Yes | Limited | No | Read | Yes |
| Grant platform-wide privileges | Break-glass only | No | No | No | No | No |

## Enforcement rules

- Every permission is evaluated with actor, organization, resource, action, and environment context.
- Organization roles never imply platform-wide privileges.
- Application operators are scoped to explicitly assigned applications and environments.
- Auditors are read-only; export actions are separately permissioned and audited.
- Support access is time-bound, approved, and visible in audit history.
- Role changes invalidate or refresh relevant authorization caches and sessions.
- The matrix must be translated into explicit permission identifiers and negative tests before implementation.
