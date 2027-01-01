import test from "node:test";
import assert from "node:assert/strict";
import { canPublishPlan, canRetirePlan, samePlanVersion, validatePlanDefinition } from "../src/server/commercial/plan-catalog.mjs";

const plan = {
  productId: "ecclesia",
  code: "bronze",
  name: "Bronze",
  version: 1,
  status: "published",
  billingInterval: "monthly",
  amountMinor: 0,
  currency: "BRL",
  entitlements: { members: true, advancedReports: false },
  limits: { members: 100 },
  trialDays: 14,
};

test("accepts an explicitly configured versioned plan", () => {
  assert.deepEqual(validatePlanDefinition(plan), { valid: true, errors: [] });
  assert.equal(canPublishPlan(plan), true);
});

test("rejects missing prices, invalid currency, and invalid quotas", () => {
  assert.equal(validatePlanDefinition({ ...plan, amountMinor: 12.5 }).valid, false);
  assert.equal(validatePlanDefinition({ ...plan, currency: "R$" }).valid, false);
  assert.equal(validatePlanDefinition({ ...plan, limits: [] }).valid, false);
});

test("plan versions are immutable references and retirement needs no active subscriptions", () => {
  assert.equal(samePlanVersion(plan, { ...plan }), true);
  assert.equal(samePlanVersion(plan, { ...plan, version: 2 }), false);
  assert.equal(canRetirePlan(plan, 0), true);
  assert.equal(canRetirePlan(plan, 1), false);
});

test("rejects non-boolean capabilities and negative or fractional quotas", () => {
  assert.equal(validatePlanDefinition({
    ...plan,
    entitlements: { reports: "yes" },
  }).valid, false);
  assert.equal(validatePlanDefinition({
    ...plan,
    limits: { users: -1 },
  }).valid, false);
  assert.equal(validatePlanDefinition({
    ...plan,
    limits: { users: 1.5 },
  }).valid, false);
});

test("plan identity comparison rejects malformed or missing identities", () => {
  assert.equal(samePlanVersion("invalid", "also-invalid"), false);
  assert.equal(samePlanVersion([], []), false);
  assert.equal(samePlanVersion({ ...plan, productId: "" }, { ...plan, productId: "" }), false);
  assert.equal(samePlanVersion({ ...plan, version: 0 }, { ...plan, version: 0 }), false);
});

test("retirement requires a valid published plan and an exact zero subscription count", () => {
  assert.equal(canRetirePlan({ ...plan, amountMinor: -1 }, 0), false);
  assert.equal(canRetirePlan({ ...plan, status: "draft" }, 0), false);
  assert.equal(canRetirePlan(plan, -1), false);
  assert.equal(canRetirePlan(plan, 0.5), false);
});
