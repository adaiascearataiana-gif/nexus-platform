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

test("keeps owner and admin capabilities separated", () => {
  const owner = {
    ...base,
    membership: { ...base.membership, role: "org-owner" },
  };
  assert.equal(
    canPerformOrganizationAction({ ...owner, permission: "members:assign-owner" }),
    true,
  );
  assert.equal(
    canPerformOrganizationAction({ ...base, permission: "members:assign-owner" }),
    false,
  );
});

test("keeps auditors read-only and billing managers within billing scope", () => {
  const auditor = {
    ...base,
    membership: { ...base.membership, role: "auditor" },
  };
  assert.equal(
    canPerformOrganizationAction({ ...auditor, permission: "audit:read" }),
    true,
  );
  assert.equal(
    canPerformOrganizationAction({ ...auditor, permission: "applications:manage" }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({ ...auditor, permission: "billing:manage" }),
    false,
  );

  const billingManager = {
    ...base,
    membership: { ...base.membership, role: "billing-manager" },
  };
  assert.equal(
    canPerformOrganizationAction({ ...billingManager, permission: "billing:manage" }),
    true,
  );
  assert.equal(
    canPerformOrganizationAction({ ...billingManager, permission: "members:invite" }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({ ...billingManager, permission: "applications:manage" }),
    false,
  );
});

test("rejects empty or whitespace-only identity and scope values", () => {
  assert.equal(
    canPerformOrganizationAction({ ...base, actorId: "", permission: "applications:manage" }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      actorId: " ",
      organizationId: " ",
      membership: { ...base.membership, userId: " ", organizationId: " " },
      permission: "applications:manage",
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({ ...base, permission: " " }),
    false,
  );
});

test("rejects blank application and environment scopes for operators", () => {
  const operator = {
    ...base,
    membership: {
      ...base.membership,
      role: "app-operator",
      applicationIds: ["app-a", " "],
      environmentIds: ["env-staging", " "],
    },
  };
  assert.equal(
    canPerformOrganizationAction({
      ...operator,
      permission: "applications:operate",
      applicationId: " ",
      environmentId: "env-staging",
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...operator,
      permission: "applications:operate",
      applicationId: "app-a",
      environmentId: " ",
    }),
    false,
  );
});

test("rejects non-string actor, organization and permission identifiers", () => {
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      actorId: 42,
      permission: "applications:manage",
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      organizationId: null,
      permission: "applications:manage",
    }),
    false,
  );
  assert.equal(
    canPerformOrganizationAction({
      ...base,
      permission: { name: "applications:manage" },
    }),
    false,
  );
});


test("fails closed when operator assignment lists contain malformed identifiers", () => {
  const request = {
    ...base,
    membership: {
      ...base.membership,
      role: "app-operator",
      applicationIds: ["app-a", 42],
      environmentIds: ["env-staging"],
    },
    permission: "applications:operate",
    applicationId: "app-a",
    environmentId: "env-staging",
  };
  assert.equal(canPerformOrganizationAction(request), false);

  assert.equal(
    canPerformOrganizationAction({
      ...request,
      membership: {
        ...request.membership,
        applicationIds: ["app-a"],
        environmentIds: ["env-staging", null],
      },
    }),
    false,
  );
});
