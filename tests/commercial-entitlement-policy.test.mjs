import test from "node:test";
import assert from "node:assert/strict";
import { evaluateQuota, hasEntitlement, resolvePlanEntitlements } from "../src/server/commercial/entitlement-policy.mjs";

const plan = { entitlements: { reports: true, payroll: false }, limits: { users: 5 } };
const subscription = { status: "active", organizationId: "org-a", productId: "ecclesia" };

test("entitlements require an active subscription and explicit true capability", () => {
  assert.equal(hasEntitlement({ plan, subscription, entitlement: "reports" }), true);
  assert.equal(hasEntitlement({ plan, subscription, entitlement: "payroll" }), false);
  assert.equal(hasEntitlement({ plan, subscription: { ...subscription, status: "suspended" }, entitlement: "reports" }), false);
  assert.equal(hasEntitlement({ plan, subscription, entitlement: "unknown" }), false);
});

test("quota evaluation denies overage and malformed counters", () => {
  assert.deepEqual(evaluateQuota({ plan, quota: "users", currentUsage: 4, requested: 1 }), {
    allowed: true, reason: "within_quota", limit: 5, remaining: 0,
  });
  assert.equal(evaluateQuota({ plan, quota: "users", currentUsage: 5 }).reason, "quota_exceeded");
  assert.equal(evaluateQuota({ plan, quota: "missing", currentUsage: 0 }).allowed, false);
  assert.equal(evaluateQuota({ plan, quota: "users", currentUsage: -1 }).allowed, false);
});

test("effective entitlements disappear when the subscription is inactive", () => {
  assert.deepEqual(resolvePlanEntitlements({
    plan, subscription: { ...subscription, status: "canceled" },
  }), { active: false, entitlements: {}, limits: {} });
});

test("array-shaped entitlement and quota maps fail closed", () => {
  const arrayPlan = { entitlements: [true], limits: [5] };
  assert.equal(hasEntitlement({ plan: arrayPlan, subscription, entitlement: "0" }), false);
  assert.deepEqual(evaluateQuota({ plan: arrayPlan, quota: "0", currentUsage: 0 }), {
    allowed: false, reason: "quota_not_configured",
  });
  assert.deepEqual(resolvePlanEntitlements({ plan: arrayPlan, subscription }), {
    active: true, entitlements: {}, limits: {},
  });
});

test("malformed usage containers do not crash entitlement resolution", () => {
  assert.deepEqual(resolvePlanEntitlements({ plan, subscription, usage: null }), {
    active: true,
    entitlements: { reports: true, payroll: false },
    limits: { users: { limit: 5, currentUsage: 0, remaining: 5 } },
  });
});
