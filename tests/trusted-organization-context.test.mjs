import test from "node:test";
import assert from "node:assert/strict";
import { resolveTrustedOrganizationContext } from "../src/server/identity/trusted-organization-context.mjs";

const activeMembership = {
  userId: "user-a",
  organizationId: "org-a",
  status: "active",
  role: "org-admin",
};

test("resolves principal from verified session and membership from repository", async () => {
  let lookup;
  const result = await resolveTrustedOrganizationContext({
    request: { headers: new Map() },
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async (input) => {
        lookup = input;
        return activeMembership;
      },
    },
  });

  assert.deepEqual(lookup, { userId: "user-a", organizationId: "org-a" });
  assert.deepEqual(result, {
    actorId: "user-a",
    organizationId: "org-a",
    membership: activeMembership,
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.membership), true);
});

test("denies missing or invalid verified principals without querying membership", async () => {
  let queried = false;
  const membershipRepository = {
    findByUserAndOrganization: async () => {
      queried = true;
      return activeMembership;
    },
  };

  for (const principal of [null, {}, { userId: "" }, { userId: " " }, { userId: 7 }]) {
    const result = await resolveTrustedOrganizationContext({
      request: {},
      organizationId: "org-a",
      verifySession: async () => principal,
      membershipRepository,
    });
    assert.equal(result, null);
  }
  assert.equal(queried, false);
});

test("denies mismatched, inactive, and malformed repository memberships", async () => {
  const invalidMemberships = [
    null,
    [],
    { ...activeMembership, userId: "user-b" },
    { ...activeMembership, organizationId: "org-b" },
    { ...activeMembership, status: "suspended" },
    { ...activeMembership, role: " " },
  ];

  for (const membership of invalidMemberships) {
    const result = await resolveTrustedOrganizationContext({
      request: {},
      organizationId: "org-a",
      verifySession: async () => ({ userId: "user-a" }),
      membershipRepository: {
        findByUserAndOrganization: async () => membership,
      },
    });
    assert.equal(result, null);
  }
});

test("fails closed when organization scope or trusted dependencies are missing", async () => {
  const valid = {
    request: {},
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async () => activeMembership,
    },
  };

  assert.equal(await resolveTrustedOrganizationContext({ ...valid, organizationId: " " }), null);
  assert.equal(await resolveTrustedOrganizationContext({ ...valid, verifySession: null }), null);
  assert.equal(await resolveTrustedOrganizationContext({ ...valid, membershipRepository: null }), null);
});

test("propagates session infrastructure failures without querying membership", async () => {
  let queried = false;
  await assert.rejects(
    resolveTrustedOrganizationContext({
      request: {},
      organizationId: "org-a",
      verifySession: async () => { throw new Error("identity provider unavailable"); },
      membershipRepository: {
        findByUserAndOrganization: async () => {
          queried = true;
          return activeMembership;
        },
      },
    }),
    /identity provider unavailable/,
  );
  assert.equal(queried, false);
});

test("propagates membership repository failures instead of treating outages as authorization", async () => {
  await assert.rejects(
    resolveTrustedOrganizationContext({
      request: {},
      organizationId: "org-a",
      verifySession: async () => ({ userId: "user-a" }),
      membershipRepository: {
        findByUserAndOrganization: async () => {
          throw new Error("membership store unavailable");
        },
      },
    }),
    /membership store unavailable/,
  );
});


test("rechecks membership on every request so a revoked member loses access", async () => {
  let membership = activeMembership;
  let lookupCount = 0;
  const dependencies = {
    request: {},
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async () => {
        lookupCount += 1;
        return membership;
      },
    },
  };

  const first = await resolveTrustedOrganizationContext(dependencies);
  assert.equal(first?.actorId, "user-a");

  membership = { ...activeMembership, status: "revoked" };
  const second = await resolveTrustedOrganizationContext(dependencies);

  assert.equal(second, null);
  assert.equal(lookupCount, 2);
});
