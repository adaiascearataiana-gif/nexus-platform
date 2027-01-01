import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionContract, validateContract } from "../src/server/commercial/contract-policy.mjs";

const contract = {
  id: "contract-1", organizationId: "org-a", productId: "ecclesia",
  subscriptionId: "sub-1", planCode: "bronze", planVersion: 1,
  status: "active", startsAt: "2026-12-01T00:00:00Z",
  endsAt: "2027-12-01T00:00:00Z", acceptedAt: "2026-11-30T00:00:00Z",
};

test("validates a contract with immutable commercial terms snapshot", () => {
  assert.equal(validateContract(contract).valid, true);
  assert.equal(validateContract({ ...contract, planVersion: 0 }).valid, false);
  assert.equal(validateContract({ ...contract, acceptedAt: undefined }).valid, false);
  assert.equal(validateContract({ ...contract, endsAt: "2026-11-01T00:00:00Z" }).valid, false);
});

test("allows controlled contract amendment and termination transitions", () => {
  assert.equal(canTransitionContract("draft", "pending_signature"), true);
  assert.equal(canTransitionContract("pending_signature", "active"), true);
  assert.equal(canTransitionContract("active", "amending"), true);
  assert.equal(canTransitionContract("suspended", "active"), true);
  assert.equal(canTransitionContract("terminated", "active"), false);
});

test("provided contract dates must be non-empty valid calendar date strings", () => {
  for (const field of ["startsAt", "endsAt", "acceptedAt"]) {
    for (const value of ["", "not-a-date", "2026-02-31T00:00:00Z", 0, false]) {
      assert.equal(validateContract({ ...contract, [field]: value }).valid, false);
    }
  }
  assert.equal(validateContract({ ...contract, startsAt: null }).valid, true);
  assert.equal(validateContract({ ...contract, endsAt: null }).valid, true);
});
