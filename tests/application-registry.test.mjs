import test from "node:test";
import assert from "node:assert/strict";
import {
  applicationBelongsToOrganization,
  canPerformApplicationAction,
  canTransitionApplication,
  environmentBelongsToApplication,
  validateApplicationRegistration,
} from "../src/server/domain/application-registry.mjs";

const validRegistration = {
  organizationId: "org-a",
  name: "Portal de Operações",
  slug: "portal-operacoes",
  description: "Aplicação de operações do cliente.",
};

test("accepts a valid application registration", () => {
  assert.deepEqual(validateApplicationRegistration(validRegistration), {
    valid: true,
    errors: [],
  });
});

test("rejects missing tenant, invalid slug, and blank name", () => {
  const result = validateApplicationRegistration({
    organizationId: " ",
    name: "  ",
    slug: "Portal Operações",
  });
  assert.equal(result.valid, false);
  assert.equal(result.errors.length, 3);
});

test("rejects malformed, repeated-hyphen, uppercase, and oversized slugs", () => {
  for (const slug of ["-portal", "portal-", "portal--admin", "Portal", "a".repeat(64)]) {
    assert.equal(
      validateApplicationRegistration({ ...validRegistration, slug }).valid,
      false,
      `expected slug to be rejected: ${slug}`,
    );
  }
});

test("rejects oversized fields and non-text descriptions", () => {
  assert.equal(
    validateApplicationRegistration({
      ...validRegistration,
      name: "x".repeat(101),
    }).valid,
    false,
  );
  assert.equal(
    validateApplicationRegistration({
      ...validRegistration,
      description: "x".repeat(501),
    }).valid,
    false,
  );
  assert.equal(
    validateApplicationRegistration({
      ...validRegistration,
      description: 42,
    }).valid,
    false,
  );
});

test("rejects non-object registration payloads", () => {
  assert.equal(validateApplicationRegistration(null).valid, false);
  assert.equal(validateApplicationRegistration([]).valid, false);
});

test("application ownership requires nonblank resource and tenant identifiers", () => {
  const application = { id: "app-a", organizationId: "org-a" };
  assert.equal(applicationBelongsToOrganization(application, "org-a"), true);
  assert.equal(applicationBelongsToOrganization(application, "org-b"), false);
  assert.equal(applicationBelongsToOrganization(application, " "), false);
  assert.equal(applicationBelongsToOrganization({ ...application, id: " " }, "org-a"), false);
  assert.equal(applicationBelongsToOrganization({ ...application, organizationId: " " }, " "), false);
  assert.equal(applicationBelongsToOrganization(null, "org-a"), false);
});

test("environment ownership requires nonblank environment and parent identifiers", () => {
  const environment = { id: "env-prod", applicationId: "app-a" };
  assert.equal(environmentBelongsToApplication(environment, "app-a"), true);
  assert.equal(environmentBelongsToApplication(environment, "app-b"), false);
  assert.equal(environmentBelongsToApplication(environment, " "), false);
  assert.equal(environmentBelongsToApplication({ ...environment, id: " " }, "app-a"), false);
  assert.equal(environmentBelongsToApplication({ ...environment, applicationId: " " }, " "), false);
  assert.equal(environmentBelongsToApplication(null, "app-a"), false);
});

test("application lifecycle blocks invalid jumps and archived reactivation", () => {
  assert.equal(canTransitionApplication("draft", "active"), true);
  assert.equal(canTransitionApplication("active", "suspended"), true);
  assert.equal(canTransitionApplication("suspended", "active"), true);
  assert.equal(canTransitionApplication("draft", "archived"), true);
  assert.equal(canTransitionApplication("active", "archived"), true);
  assert.equal(canTransitionApplication("draft", "suspended"), false);
  assert.equal(canTransitionApplication("archived", "active"), false);
  assert.equal(canTransitionApplication("unknown", "active"), false);
});

test("composes tenant ownership, environment parentage, and role policy", () => {
  const application = { id: "app-a", organizationId: "org-a" };
  const environment = { id: "env-staging", applicationId: "app-a" };
  const admin = {
    userId: "user-a",
    organizationId: "org-a",
    status: "active",
    role: "org-admin",
  };
  const operator = {
    ...admin,
    role: "app-operator",
    applicationIds: ["app-a"],
    environmentIds: ["env-staging"],
  };
  const common = {
    actorId: "user-a",
    organizationId: "org-a",
    application,
  };

  assert.equal(canPerformApplicationAction({
    ...common,
    membership: admin,
    permission: "applications:manage",
  }), true);
  assert.equal(canPerformApplicationAction({
    ...common,
    membership: admin,
    permission: "applications:manage",
    application: { ...application, organizationId: "org-b" },
  }), false);
  assert.equal(canPerformApplicationAction({
    ...common,
    membership: operator,
    permission: "applications:operate",
    environment,
  }), true);
  assert.equal(canPerformApplicationAction({
    ...common,
    membership: operator,
    permission: "applications:operate",
  }), false);
  assert.equal(canPerformApplicationAction({
    ...common,
    membership: operator,
    permission: "applications:operate",
    environment: { ...environment, applicationId: "app-b" },
  }), false);
  assert.equal(canPerformApplicationAction({
    ...common,
    membership: operator,
    permission: "applications:operate",
    environment: { id: "env-prod", applicationId: "app-a" },
  }), false);
});
