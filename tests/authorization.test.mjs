import test from "node:test";
import assert from "node:assert/strict";
import { canPerformOrganizationAction } from "../src/server/security/authorization.mjs";

const base = {
  actorId: "user-a",
  organizationId: "org-a",
  membership: {
    userId: "user-a",
    organizationId: "org-a",
    status: "active",
    role: "org-admin",
  },
};

test("allows an explicitly granted organization permission", () => {
  assert.equal(
    canPerformOrganizationAction({ ...base, permission: "applications:manage" }),
    true,
  );
});

test("denies permissions not assigned to the role", () => {
  assert.equal(
    canPerformOrganizationAction({ ...base, permission: "members:assign-owner" }),
    false,
  );
});

test("denies unknown roles and missing permission context", () => {
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      membership: { ...base.membership, role: "super-admin" },
      permission: "applications:manage",
    }),
    false,
  );
  assert.equal(canPerformOrganizationAction({ ...base }), false);
});

test("denies cross-tenant, mismatched actor, and inactive memberships", () => {
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      organizationId: "org-b",
      permission: "applications:manage",
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      actorId: "user-b",
      permission: "applications:manage",
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      membership: { ...base.membership, status: "suspended" },
      permission: "applications:manage",
    }),
    false,
  );
});

test("limits app operators to assigned applications and environments", () => {
  const operator = {
    ...base,
    membership: {
      ...base.membership,
      role: "app-operator",
      applicationIds: ["app-a"],
      environmentIds: ["env-staging"],
    },
  };
  const request = {
    ...operator,
    permission: "applications:operate",
    applicationId: "app-a",
    environmentId: "env-staging",
  };
  assert.equal(canPerformOrganizationAction(request), true);
  assert.equal(
    canPerformOrganizationAction({ ...request, applicationId: "app-b" }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({ ...request, environmentId: "env-production" }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...request,
      permission: "applications:manage",
    }),
    false,
  );

  assert.equal(
    canPerformOrganizationAction({
      ...request,
      environmentId: undefined,
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...request,
      membership: { ...operator.membership, environmentIds: undefined },
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...request,
      membership: { ...operator.membership, applicationIds: "app-a" },
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...request,
      membership: { ...operator.membership, environmentIds: "env-staging" },
    }),
    false,
  );
});

test("does not grant platform-wide permissions to organization roles", () => {
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      permission: "platform:admin",
    }),
    false,
  );
});
