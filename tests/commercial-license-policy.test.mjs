import test from "node:test";
import assert from "node:assert/strict";
import { licenseGrantsProductAccess, validateLicense } from "../src/server/commercial/license-policy.mjs";

const plan = { productId: "ecclesia", code: "bronze", version: 1 };
const license = {
  id: "lic-1", organizationId: "org-a", productId: "ecclesia",
  subscriptionId: "sub-1", status: "active", plan,
  expiresAt: "2027-12-30T00:00:00Z",
};
const subscription = {
  id: "sub-1", organizationId: "org-a", productId: "ecclesia",
  status: "active",
};

test("validates a license bound to a product and plan version", () => {
  assert.equal(validateLicense(license).valid, true);
});

test("license access requires matching organization, product, plan and subscription", () => {
  const context = { license, plan, subscription, organizationId: "org-a", productId: "ecclesia", now: Date.parse("2026-12-30T12:00:00Z") };
  assert.equal(licenseGrantsProductAccess(context), true);
  assert.equal(licenseGrantsProductAccess({ ...context, organizationId: "org-b" }), false);
  assert.equal(licenseGrantsProductAccess({ ...context, productId: "worship" }), false);
  assert.equal(licenseGrantsProductAccess({ ...context, plan: { ...plan, version: 2 } }), false);
  assert.equal(licenseGrantsProductAccess({ ...context, subscription: { ...subscription, status: "suspended" } }), false);
  assert.equal(licenseGrantsProductAccess({ ...context, license: { ...license, status: "revoked" } }), false);
});

test("rejects malformed licenses and expired licenses", () => {
  assert.equal(validateLicense({ ...license, plan: null }).valid, false);
  assert.equal(licenseGrantsProductAccess({
    license: { ...license, expiresAt: "2026-12-30T11:00:00Z" },
    plan, subscription, organizationId: "org-a", productId: "ecclesia",
    now: Date.parse("2026-12-30T12:00:00Z"),
  }), false);
});

test("a provided license expiration must be a non-empty valid calendar date string", () => {
  for (const expiresAt of ["", "not-a-date", "2026-02-31T00:00:00Z", 0, false]) {
    assert.equal(validateLicense({ ...license, expiresAt }).valid, false);
    assert.equal(licenseGrantsProductAccess({
      license: { ...license, expiresAt }, plan, subscription,
      organizationId: "org-a", productId: "ecclesia",
      now: Date.parse("2026-12-30T12:00:00Z"),
    }), false);
  }
  assert.equal(validateLicense({ ...license, expiresAt: null }).valid, true);
});
