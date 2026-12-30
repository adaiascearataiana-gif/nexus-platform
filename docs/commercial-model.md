# Commercial model — first policy implementation

Status: policy primitives and unit tests implemented on a feature branch. No database schema, billing integration, customer provisioning, pricing publication, or production entitlement enforcement has been deployed.

## Product and tenant boundary

NEXUS is the control plane. A customer organization may contract one or more independently registered products. Each connected product keeps its own repository, runtime, database, storage, and business data. NEXUS stores commercial metadata and the authoritative contract/entitlement decision, not the product's business records.

## Domain concepts

- **Product**: independently versioned SaaS offering in the product registry.
- **Plan**: a versioned commercial offer belonging to one product. A published plan version is referenced immutably by subscriptions and licenses.
- **Subscription**: commercial relationship between one organization and one product, including billing interval, lifecycle, and dates.
- **License**: explicit grant to use one product for one organization, bound to a subscription and an immutable plan version.
- **Entitlement**: explicit product capability. Missing or false capabilities deny access.
- **Quota**: configured usage ceiling. Usage counters must be supplied by trusted metering, not accepted from browser payloads.
- **Contract**: accepted commercial terms snapshot, tied to organization, product, subscription, and immutable plan version.
- **Usage event**: append-only, idempotent event used to calculate quota consumption and billing.

## Lifecycle policy

Subscription states: `draft → trialing → active → past_due → suspended → active`, with cancellation and expiry as terminal states in the initial policy. The policy helper rejects invalid transitions. Product access is granted only while the subscription is active or within its valid trial window.

License states: `draft`, `active`, `suspended`, `revoked`, `expired`. Product access requires an active, unexpired license; matching organization, product, subscription, and exact plan version; and a subscription that currently grants access.

## Plan configuration

The catalog validates product ID, unique code (uniqueness belongs to persistence), version, status, billing interval, amount in integer minor currency units, ISO currency code, entitlements, quotas, and optional trial days. Prices and feature limits are configuration data; no commercial price is hard-coded in policy.

The previously discussed Bronze/Prata/Ouro/Platinum tiers, 14-day trial, annual discount, and religious vertical price suggestions are draft commercial parameters only. They must be approved and entered as product-specific plan records before publication.

## Contract and metering policy

Contract state transitions are explicit; an active contract requires an acceptance timestamp and a valid plan-version reference. Amendments create a controlled transition rather than silently rewriting the commercial terms. Usage events require an idempotency key, organization/product scope, metric, positive quantity, source, and occurrence time. The aggregation helper filters strictly by tenant, product, metric, and half-open time window. Authentication of the source, deduplication persistence, and audit recording remain service-layer responsibilities.

## Authorization boundary

A plan does not grant a user role. A license does not grant a user permission. Organization membership and resource-scoped RBAC remain separate. Billing management permissions are distinct from product operations. All future writes must be authenticated, authorized, transactionally persisted, and audited server-side.

## Next implementation steps

1. Persist products, plan versions, subscriptions, licenses, entitlements, and usage events in a dedicated control-plane database.
2. Add tenant-scoped RLS and service-layer transactions plus immutable audit events.
3. Add invitation/contract workflow and subscription administration UI.
4. Add billing provider adapter only after provider and legal/commercial requirements are selected.
5. Add idempotent metering, quota enforcement at server APIs, customer export, suspension and cancellation flows.
6. Prove tenant isolation, plan-version immutability, webhook replay protection, and billing lifecycle with disposable test infrastructure.

No pilot product repository or production database is modified by this policy slice.
