import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionSubscription, subscriptionGrantsProductAccess } from "../src/server/commercial/subscription-lifecycle.mjs";

test("subscription lifecycle permits controlled billing transitions", () => {
  assert.equal(canTransitionSubscription("draft", "trialing"), true);
  assert.equal(canTransitionSubscription("trialing", "active"), true);
  assert.equal(canTransitionSubscription("active", "past_due"), true);
  assert.equal(canTransitionSubscription("past_due", "suspended"), true);
  assert.equal(canTransitionSubscription("canceled", "active"), false);
  assert.equal(canTransitionSubscription("expired", "active"), false);
});

test("only active or valid trial subscriptions grant product access", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(subscriptionGrantsProductAccess({ status: "active" }, now), true);
  assert.equal(subscriptionGrantsProductAccess({ status: "past_due" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "trialing", trialEndsAt: "2026-12-31T00:00:00Z" }, now), true);
  assert.equal(subscriptionGrantsProductAccess({ status: "trialing", trialEndsAt: "2026-12-30T11:00:00Z" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "active", endsAt: "2026-12-30T11:00:00Z" }, now), false);
});

test("trial subscriptions require a valid future expiration date", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(subscriptionGrantsProductAccess({ status: "trialing" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "trialing", trialEndsAt: "" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "trialing", trialEndsAt: "not-a-date" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "trialing", trialEndsAt: "2026-12-30T12:00:00Z" }, now), false);
});

test("malformed start and end dates fail closed", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(subscriptionGrantsProductAccess({ status: "active", startsAt: "not-a-date" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "active", endsAt: "not-a-date" }, now), false);
  assert.equal(subscriptionGrantsProductAccess({ status: "active", endsAt: "" }, now), false);
});

test("an active subscription is not limited by its historical trial expiration", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(subscriptionGrantsProductAccess({
    status: "active",
    trialEndsAt: "2026-12-01T00:00:00Z",
  }, now), true);
});
