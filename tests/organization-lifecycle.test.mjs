import test from "node:test";
import assert from "node:assert/strict";
import {
  assertOrganizationTransition,
  canTransitionOrganization,
} from "../src/server/security/organization-lifecycle.mjs";

test("allows expected onboarding and operational transitions", () => {
  assert.equal(canTransitionOrganization("pending", "active"), true);
  assert.equal(canTransitionOrganization("active", "suspended"), true);
  assert.equal(canTransitionOrganization("suspended", "active"), true);
  assert.equal(canTransitionOrganization("active", "offboarding"), true);
  assert.equal(canTransitionOrganization("offboarding", "closed"), true);
});

test("blocks skipping required lifecycle steps", () => {
  assert.equal(canTransitionOrganization("pending", "offboarding"), false);
  assert.equal(canTransitionOrganization("active", "closed"), false);
  assert.equal(canTransitionOrganization("suspended", "closed"), false);
});

test("closed organizations cannot be reactivated", () => {
  assert.equal(canTransitionOrganization("closed", "active"), false);
});

test("rejects unknown states and throws a typed error", () => {
  assert.equal(canTransitionOrganization("unknown", "active"), false);
  assert.throws(
    () => assertOrganizationTransition("active", "closed"),
    (error) => error.code === "INVALID_ORGANIZATION_TRANSITION",
  );
});
