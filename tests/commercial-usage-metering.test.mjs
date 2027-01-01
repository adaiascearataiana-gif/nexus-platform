import test from "node:test";
import assert from "node:assert/strict";
import { sumUsage, validateUsageEvent } from "../src/server/commercial/usage-metering.mjs";

const event = {
  idempotencyKey: "evt-001", organizationId: "org-a", productId: "ecclesia",
  metric: "active_users", source: "trusted-meter", quantity: 2,
  occurredAt: "2026-12-15T12:00:00Z",
};

test("validates usage events and requires idempotency and tenant scope", () => {
  assert.equal(validateUsageEvent(event).valid, true);
  assert.equal(validateUsageEvent({ ...event, quantity: 0 }).valid, false);
  assert.equal(validateUsageEvent({ ...event, idempotencyKey: "" }).valid, false);
});

test("sums only events for the exact organization, product, metric and period", () => {
  const events = [
    event,
    { ...event, idempotencyKey: "evt-002", quantity: 3, organizationId: "org-b" },
    { ...event, idempotencyKey: "evt-003", quantity: 4, productId: "worship" },
    { ...event, idempotencyKey: "evt-004", quantity: 5, occurredAt: "2027-01-01T00:00:00Z" },
  ];
  assert.deepEqual(sumUsage({
    events, organizationId: "org-a", productId: "ecclesia", metric: "active_users",
    from: "2026-12-01T00:00:00Z", to: "2027-01-01T00:00:00Z",
  }), { valid: true, total: 2 });
});

test("usage timestamps and period boundaries must be valid calendar date strings", () => {
  for (const occurredAt of ["", "not-a-date", "2026-02-31T00:00:00Z", 0, false]) {
    assert.equal(validateUsageEvent({ ...event, occurredAt }).valid, false);
  }
  const args = {
    events: [event], organizationId: "org-a", productId: "ecclesia",
    metric: "active_users", from: "2026-12-01T00:00:00Z",
    to: "2027-01-01T00:00:00Z",
  };
  for (const from of ["", "not-a-date", "2026-02-31T00:00:00Z", 0]) {
    assert.deepEqual(sumUsage({ ...args, from }), { valid: false, total: 0 });
  }
  for (const to of ["", "not-a-date", "2026-02-31T00:00:00Z", 0]) {
    assert.deepEqual(sumUsage({ ...args, to }), { valid: false, total: 0 });
  }
});
