# Product roadmap

Progress is tracked by verified deliverables, not by estimates alone.

## Phase 0 — repository foundation
- [x] Create private repository.
- [x] Establish product charter and control-plane/data-plane boundary.
- [x] Create dedicated foundation branch.
- [ ] Review the first implementation pull request.
- [ ] Run CI and resolve all failures.

## Phase 1 — secure platform skeleton
- [ ] Complete responsive dashboard shell and design tokens.
- [ ] Establish unit, component, and end-to-end test conventions.
- [ ] Add CI quality gates and dependency/security automation.
- [ ] Select and provision the control-plane identity/database environment.
- [ ] Implement tenant, user, membership, and role schema with reviewed migrations and RLS.
- [ ] Prove cross-tenant isolation with automated tests.

## Phase 2 — organization and application management
- [ ] Organization onboarding and lifecycle.
- [ ] Member invitations and organization-scoped RBAC.
- [ ] Application catalog, environments, ownership, and status.
- [ ] Versioned integration manifest and API credentials lifecycle.
- [ ] Audit trail and administrative activity.

## Phase 3 — operational platform
- [ ] Health signals, event ingestion, notifications, and dashboards.
- [ ] Usage metering, entitlements, and quotas.
- [ ] Support workflows and exportable audit records.
- [ ] Backup, restore, incident response, and status communications.

## Phase 4 — commercial readiness
- [ ] Billing provider and subscription lifecycle.
- [ ] Customer onboarding/offboarding and data export/deletion.
- [ ] Terms, privacy, retention, and compliance review.
- [ ] Load, security, accessibility, and disaster-recovery testing.
- [ ] Controlled pilot and staged general availability.

## Desktop distribution
- [ ] Tauri 2 packaging plan for Windows and Linux.
- [ ] Native build pipelines on Windows and Linux runners.
- [ ] Signing, update channels, and release verification.
