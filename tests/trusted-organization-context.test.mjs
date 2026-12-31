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


test("freezes copied operator assignment arrays in the trusted membership snapshot", async () => {
  const repositoryMembership = {
    ...activeMembership,
    role: "app-operator",
    applicationIds: ["app-a"],
    environmentIds: ["env-staging"],
  };
  const result = await resolveTrustedOrganizationContext({
    request: {},
    organizationId: "org-a",
    verifySession: async () => ({ userId: "user-a" }),
    membershipRepository: {
      findByUserAndOrganization: async () => repositoryMembership,
    },
  });

  assert.ok(result);
  assert.notEqual(result.membership.applicationIds, repositoryMembership.applicationIds);
  assert.notEqual(result.membership.environmentIds, repositoryMembership.environmentIds);
  assert.equal(Object.isFrozen(result.membership.applicationIds), true);
  assert.equal(Object.isFrozen(result.membership.environmentIds), true);

  repositoryMembership.applicationIds.push("app-b");
  repositoryMembership.environmentIds[0] = "env-production";
  assert.deepEqual(result.membership.applicationIds, ["app-a"]);
  assert.deepEqual(result.membership.environmentIds, ["env-staging"]);
  assert.throws(() => result.membership.applicationIds.push("app-c"), TypeError);
  assert.throws(() => result.membership.environmentIds.push("env-production"), TypeError);
});
