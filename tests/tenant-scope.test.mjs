import test from "node:test";
import assert from "node:assert/strict";
import {
  assertOrganizationScope,
  canAccessOrganization,
} from "../src/server/security/tenant-scope.mjs";

const activeMembership = {
  userId: "user-a",
  organizationId: "org-a",
  status: "active",
};

test("allows a user with active membership in the requested organization", () => {
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: "org-a",
      membership: activeMembership,
    }),
    true,
  );
});

test("denies cross-tenant access even when the user is authenticated", () => {
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: "org-b",
      membership: activeMembership,
    }),
    false,
  );
});

test("denies a membership belonging to a different actor", () => {
  assert.equal(
    canAccessOrganization({
      actorId: "user-b",
      organizationId: "org-a",
      membership: activeMembership,
    }),
    false,
  );
});

test("denies suspended memberships", () => {
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: "org-a",
      membership: { ...activeMembership, status: "suspended" },
    }),
    false,
  );
});

test("denies blank or whitespace-only actor and organization identifiers", () => {
  assert.equal(
    canAccessOrganization({
      actorId: "   ",
      organizationId: "org-a",
      membership: activeMembership,
    }),
    false,
  );
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: " \t ",
      membership: activeMembership,
    }),
    false,
  );
});

test("denies memberships with blank identity fields", () => {
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: "org-a",
      membership: { ...activeMembership, userId: " " },
    }),
    false,
  );
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: "org-a",
      membership: { ...activeMembership, organizationId: "\t" },
    }),
    false,
  );
});

test("denies non-string actor, organization and membership identifiers", () => {
  assert.equal(
    canAccessOrganization({
      actorId: 7,
      organizationId: "org-a",
      membership: activeMembership,
    }),
    false,
  );
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: { id: "org-a" },
      membership: activeMembership,
    }),
    false,
  );
  assert.equal(
    canAccessOrganization({
      actorId: "user-a",
      organizationId: "org-a",
      membership: { ...activeMembership, userId: 7 },
    }),
    false,
  );
});

test("denies null, arrays and incomplete membership records", () => {
  for (const membership of [null, [], {}, { userId: "user-a" }]) {
    assert.equal(
      canAccessOrganization({
        actorId: "user-a",
        organizationId: "org-a",
        membership,
      }),
      false,
    );
  }
});

test("denies missing or incomplete context", () => {
  assert.equal(canAccessOrganization({}), false);
  assert.throws(
    () => assertOrganizationScope({}),
    (error) => error.code === "ORGANIZATION_SCOPE_DENIED",
  );
});
