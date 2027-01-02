import test from "node:test";
import assert from "node:assert/strict";
import { resolveTrustedOrganizationContext } from "../src/server/identity/trusted-organization-context.mjs";
import { validatePlanDefinition, samePlanVersion } from "../src/server/commercial/plan-catalog.mjs";
import { validateContract, canTransitionContract } from "../src/server/commercial/contract-policy.mjs";
import { subscriptionGrantsProductAccess, canTransitionSubscription } from "../src/server/commercial/subscription-lifecycle.mjs";
import { licenseGrantsProductAccess } from "../src/server/commercial/license-policy.mjs";
import { sumUsage, validateUsageEvent } from "../src/server/commercial/usage-metering.mjs";

const now = Date.parse("2027-01-01T12:00:00Z");
const plan = {
  productId: "fast-log",
  code: "bronze",
  name: "Bronze",
  version: 1,
  status: "published",
  billingInterval: "monthly",
  amountMinor: 0,
  currency: "BRL",
  entitlements: { routes: true },
  limits: { deliveries: 50 },
};
const subscription = {
  id: "sub-org-a-fast",
  organizationId: "org-a",
  productId: "fast-log",
  status: "active",
};
const license = {
  id: "lic-org-a-fast",
  organizationId: "org-a",
  productId: "fast-log",
  subscriptionId: subscription.id,
  status: "active",
  plan: { productId: plan.productId, code: plan.code, version: plan.version },
  expiresAt: "2027-12-31T00:00:00Z",
};

test("composes verified identity, active membership and commercial product scope", async () => {
  let membershipLookup;
  const context = await resolveTrustedOrganizationContext({
    request: { headers: new Map(), userId: "user-spoofed-by-client" },
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async (input) => {
        membershipLookup = input;
        return {
          userId: "user-a",
          organizationId: "org-a",
          status: "active",
          role: "org-admin",
        };
      },
    },
  });

  assert.deepEqual(membershipLookup, { userId: "user-a", organizationId: "org-a" });
  assert.equal(context?.actorId, "user-a");
  assert.equal(context?.organizationId, "org-a");
  assert.equal(validatePlanDefinition(plan).valid, true);
  assert.equal(
    licenseGrantsProductAccess({
      license, plan, subscription,
      organizationId: context.organizationId,
      productId: "fast-log",
      now,
    }),
    true,
  );
  assert.equal(
    licenseGrantsProductAccess({
      license, plan, subscription,
      organizationId: "org-b",
      productId: "fast-log",
      now,
    }),
    false,
  );
  assert.equal(
    licenseGrantsProductAccess({
      license, plan, subscription,
      organizationId: "org-a",
      productId: "nexus-radio",
      now,
    }),
    false,
  );
});

test("commercial contract snapshot must point to the exact product plan version", () => {
  const contract = {
    id: "contract-org-a-fast",
    organizationId: "org-a",
    productId: "fast-log",
    subscriptionId: subscription.id,
    planCode: "bronze",
    planVersion: 1,
    status: "active",
    startsAt: "2027-01-01T00:00:00Z",
    endsAt: "2027-12-31T00:00:00Z",
    acceptedAt: "2026-12-31T12:00:00Z",
  };

  assert.equal(validateContract(contract).valid, true);
  assert.equal(
    samePlanVersion({
      productId: contract.productId,
      code: contract.planCode,
      version: contract.planVersion,
    }, plan),
    true,
  );
  assert.equal(
    samePlanVersion({
      productId: "nexus-radio",
      code: contract.planCode,
      version: contract.planVersion,
    }, plan),
    false,
  );
  assert.equal(
    samePlanVersion({
      productId: contract.productId,
      code: contract.planCode,
      version: 2,
    }, plan),
    false,
  );
});

test("usage totals remain isolated by organization, product, metric and period", () => {
  const events = [
    {
      idempotencyKey: "evt-a-fast-1",
      organizationId: "org-a",
      productId: "fast-log",
      metric: "deliveries",
      source: "synthetic-test",
      quantity: 7,
      occurredAt: "2027-01-01T10:00:00Z",
    },
    {
      idempotencyKey: "evt-b-fast-1",
      organizationId: "org-b",
      productId: "fast-log",
      metric: "deliveries",
      source: "synthetic-test",
      quantity: 99,
      occurredAt: "2027-01-01T10:00:00Z",
    },
    {
      idempotencyKey: "evt-a-radio-1",
      organizationId: "org-a",
      productId: "nexus-radio",
      metric: "deliveries",
      source: "synthetic-test",
      quantity: 50,
      occurredAt: "2027-01-01T10:00:00Z",
    },
  ];

  assert.equal(validateUsageEvent(events[0]).valid, true);
  assert.deepEqual(
    sumUsage({
      events,
      organizationId: "org-a",
      productId: "fast-log",
      metric: "deliveries",
      from: "2027-01-01T00:00:00Z",
      to: "2027-01-02T00:00:00Z",
    }),
    { valid: true, total: 7 },
  );
});

test("membership revocation, suspension and cross-organization links deny context", async () => {
  const statuses = ["invited", "suspended", "revoked"];
  for (const status of statuses) {
    const context = await resolveTrustedOrganizationContext({
      request: {},
      organizationId: "org-a",
      verifySession: async () => ({ userId: "user-a" }),
      membershipRepository: {
        findByUserAndOrganization: async () => ({
          userId: "user-a",
          organizationId: "org-a",
          role: "org-admin",
          status,
        }),
      },
    });
    assert.equal(context, null, `membership status ${status} must deny access`);
  }

  const wrongUser = await resolveTrustedOrganizationContext({
    request: {},
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async () => ({
        userId: "user-b",
        organizationId: "org-a",
        role: "org-admin",
        status: "active",
      }),
    },
  });
  assert.equal(wrongUser, null);

  const wrongOrganization = await resolveTrustedOrganizationContext({
    request: {},
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async () => ({
        userId: "user-a",
        organizationId: "org-b",
        role: "org-admin",
        status: "active",
      }),
    },
  });
  assert.equal(wrongOrganization, null);
});

test("usage aggregation counts one event per idempotency key in a scoped period", () => {
  const duplicateEvents = [
    {
      idempotencyKey: "same-event-key",
      organizationId: "org-a",
      productId: "fast-log",
      metric: "deliveries",
      source: "synthetic-test",
      quantity: 7,
      occurredAt: "2027-01-01T10:00:00Z",
    },
    {
      idempotencyKey: "same-event-key",
      organizationId: "org-a",
      productId: "fast-log",
      metric: "deliveries",
      source: "synthetic-test",
      quantity: 7,
      occurredAt: "2027-01-01T10:01:00Z",
    },
    {
      idempotencyKey: "same-event-key",
      organizationId: "org-a",
      productId: "fast-log",
      metric: "deliveries",
      source: "synthetic-other-source",
      quantity: 5,
      occurredAt: "2027-01-01T10:02:00Z",
    },
  ];

  assert.deepEqual(
    sumUsage({
      events: duplicateEvents,
      organizationId: "org-a",
      productId: "fast-log",
      metric: "deliveries",
      from: "2027-01-01T00:00:00Z",
      to: "2027-01-02T00:00:00Z",
    }),
    { valid: true, total: 12 },
  );
});

test("subscription and contract lifecycle reject invalid state transitions", () => {
  assert.equal(canTransitionSubscription("draft", "trialing"), true);
  assert.equal(canTransitionSubscription("active", "suspended"), true);
  assert.equal(canTransitionSubscription("canceled", "active"), false);
  assert.equal(canTransitionSubscription("expired", "active"), false);
  assert.equal(canTransitionContract("pending_signature", "active"), true);
  assert.equal(canTransitionContract("terminated", "active"), false);

  assert.equal(subscriptionGrantsProductAccess({
    id: "sub-active",
    status: "active",
    startsAt: "2027-01-01T00:00:00Z",
    endsAt: "2027-02-01T00:00:00Z",
  }, now), true);
  assert.equal(subscriptionGrantsProductAccess({
    id: "sub-suspended",
    status: "suspended",
  }, now), false);
  assert.equal(subscriptionGrantsProductAccess({
    id: "sub-trial-ended",
    status: "trialing",
    trialEndsAt: "2027-01-01T11:59:59Z",
  }, now), false);
  assert.equal(subscriptionGrantsProductAccess({
    id: "sub-expired",
    status: "active",
    endsAt: "2027-01-01T11:59:59Z",
  }, now), false);
});


test("membership revocation is re-evaluated on every request", async () => {
  let membershipStatus = "active";
  let lookups = 0;
  const dependencies = {
    request: {},
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async ({ userId, organizationId }) => {
        lookups += 1;
        assert.equal(userId, "user-a");
        assert.equal(organizationId, "org-a");
        return {
          userId,
          organizationId,
          role: "org-admin",
          status: membershipStatus,
        };
      },
    },
  };

  const firstRequest = await resolveTrustedOrganizationContext(dependencies);
  assert.equal(firstRequest?.actorId, "user-a");
  assert.equal(lookups, 1);

  membershipStatus = "revoked";
  const nextRequest = await resolveTrustedOrganizationContext(dependencies);
  assert.equal(nextRequest, null);
  assert.equal(lookups, 2);
});
