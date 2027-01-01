import test from "node:test";
import assert from "node:assert/strict";
import { InMemoryControlPlaneRepository } from "./support/in-memory-control-plane-repository.mjs";

function fixture() {
  const repository = new InMemoryControlPlaneRepository();
  repository.createTenant({ id: "tenant-a", slug: "tenant-a" });
  repository.createTenant({ id: "tenant-b", slug: "tenant-b" });
  repository.createProduct({ id: "fast-log", code: "fast-log" });
  repository.createProduct({ id: "nexus-radio", code: "nexus-radio" });
  repository.enableProduct({ tenantId: "tenant-a", productId: "fast-log" });
  repository.enableProduct({ tenantId: "tenant-b", productId: "fast-log" });
  repository.enableProduct({ tenantId: "tenant-a", productId: "nexus-radio" });
  repository.createPlan({ id: "plan-fast-v1", productId: "fast-log", code: "bronze", version: 1, status: "published" });
  repository.createPlan({ id: "plan-radio-v1", productId: "nexus-radio", code: "bronze", version: 1, status: "published" });
  repository.addMembership({ tenantId: "tenant-a", userId: "user-a", role: "owner" });
  return repository;
}

test("enforces unique tenant membership, tenant product and plan version", () => {
  const repository = fixture();
  assert.throws(
    () => repository.addMembership({ tenantId: "tenant-a", userId: "user-a", role: "viewer" }),
    (error) => error.code === "MEMBERSHIP_DUPLICATE",
  );
  assert.throws(
    () => repository.enableProduct({ tenantId: "tenant-a", productId: "fast-log" }),
    (error) => error.code === "TENANT_PRODUCT_DUPLICATE",
  );
  assert.throws(
    () => repository.createPlan({ id: "plan-fast-v1-copy", productId: "fast-log", code: "bronze", version: 1 }),
    (error) => error.code === "PLAN_VERSION_DUPLICATE",
  );
});

test("rejects subscriptions that combine a tenant product with another product's plan", () => {
  const repository = fixture();
  assert.throws(
    () => repository.createSubscription({ id: "sub-cross-product", tenantId: "tenant-a", productId: "fast-log", planId: "plan-radio-v1" }),
    (error) => error.code === "SUBSCRIPTION_SCOPE_MISMATCH",
  );
  assert.throws(
    () => repository.createSubscription({ id: "sub-cross-tenant", tenantId: "tenant-c", productId: "fast-log", planId: "plan-fast-v1" }),
    (error) => error.code === "SUBSCRIPTION_SCOPE_MISMATCH",
  );
});

test("license and contract references must match the exact tenant and product subscription", () => {
  const repository = fixture();
  repository.createSubscription({ id: "sub-a-fast", tenantId: "tenant-a", productId: "fast-log", planId: "plan-fast-v1" });
  repository.createSubscription({ id: "sub-b-fast", tenantId: "tenant-b", productId: "fast-log", planId: "plan-fast-v1" });

  assert.throws(
    () => repository.createLicense({ id: "lic-cross", tenantId: "tenant-a", productId: "fast-log", subscriptionId: "sub-b-fast" }),
    (error) => error.code === "LICENSE_SCOPE_MISMATCH",
  );
  assert.throws(
    () => repository.createContract({ id: "contract-cross", tenantId: "tenant-a", productId: "fast-log", subscriptionId: "sub-b-fast", planId: "plan-fast-v1" }),
    (error) => error.code === "CONTRACT_SCOPE_MISMATCH",
  );
  assert.doesNotThrow(
    () => repository.createLicense({ id: "lic-a-fast", tenantId: "tenant-a", productId: "fast-log", subscriptionId: "sub-a-fast" }),
  );
});

test("usage idempotency is scoped by tenant, product, metric and source", () => {
  const repository = fixture();
  const event = {
    tenantId: "tenant-a", productId: "fast-log", metricCode: "deliveries",
    source: "fast-api", idempotencyKey: "evt-001", quantity: 1,
    occurredAt: "2027-01-01T12:00:00Z",
  };
  repository.recordUsage(event);
  assert.throws(
    () => repository.recordUsage(event),
    (error) => error.code === "USAGE_IDEMPOTENCY_DUPLICATE",
  );
  assert.doesNotThrow(() => repository.recordUsage({
    ...event, tenantId: "tenant-b",
  }));
  assert.doesNotThrow(() => repository.recordUsage({
    ...event, source: "replay-import",
  }));
});

test("audit entries are append-only and require an existing tenant", () => {
  const repository = fixture();
  const event = repository.appendAudit({
    tenantId: "tenant-a", actorUserId: "user-a", action: "plan.published",
    targetType: "plan", targetId: "plan-fast-v1", occurredAt: "2027-01-01T12:00:00Z",
  });
  assert.equal(Object.isFrozen(event), true);
  assert.equal(repository.auditEvents.length, 1);
  assert.throws(
    () => repository.appendAudit({
      tenantId: "tenant-unknown", actorUserId: "user-a", action: "plan.published",
      targetType: "plan", targetId: "plan-fast-v1", occurredAt: "2027-01-01T12:00:00Z",
    }),
    (error) => error.code === "AUDIT_EVENT_INVALID",
  );
});
