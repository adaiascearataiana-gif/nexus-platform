import { canPerformOrganizationAction } from "../security/authorization.mjs";

const APPLICATION_NAME_MAX = 100;
const APPLICATION_DESCRIPTION_MAX = 500;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const applicationTransitions = {
  draft: new Set(["active", "archived"]),
  active: new Set(["suspended", "archived"]),
  suspended: new Set(["active", "archived"]),
  archived: new Set(),
};

function hasIdentifier(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Validate the server-side application registration payload.
 * This function performs shape validation only; uniqueness, authorization,
 * persistence, and audit logging belong to the trusted service layer.
 */
export function validateApplicationRegistration(input) {
  const errors = [];

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, errors: ["registration must be an object"] };
  }

  if (!hasIdentifier(input.organizationId)) {
    errors.push("organizationId is required");
  }

  if (typeof input.name !== "string" || !input.name.trim()) {
    errors.push("name is required");
  } else if (input.name.trim().length > APPLICATION_NAME_MAX) {
    errors.push(`name must be at most ${APPLICATION_NAME_MAX} characters`);
  }

  if (
    typeof input.slug !== "string" ||
    input.slug.length > 63 ||
    !SLUG_PATTERN.test(input.slug)
  ) {
    errors.push("slug must be at most 63 characters, using lowercase alphanumeric words separated by single hyphens");
  }

  if (
    input.description !== undefined &&
    (typeof input.description !== "string" ||
      input.description.length > APPLICATION_DESCRIPTION_MAX)
  ) {
    errors.push(`description must be text of at most ${APPLICATION_DESCRIPTION_MAX} characters`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Verify resource ownership before permission evaluation or data access.
 * Never infer ownership from a client-supplied organization identifier alone.
 */
export function applicationBelongsToOrganization(application, organizationId) {
  return Boolean(
    application &&
    hasIdentifier(application.id) &&
    hasIdentifier(application.organizationId) &&
    hasIdentifier(organizationId) &&
    application.organizationId === organizationId,
  );
}

/** Verify an environment is a child of the selected application. */
export function environmentBelongsToApplication(environment, applicationId) {
  return Boolean(
    environment &&
    hasIdentifier(environment.id) &&
    hasIdentifier(environment.applicationId) &&
    hasIdentifier(applicationId) &&
    environment.applicationId === applicationId,
  );
}

export function canTransitionApplication(from, to) {
  if (!Object.hasOwn(applicationTransitions, from)) return false;
  return applicationTransitions[from].has(to);
}

/**
 * Compose tenant ownership, parent-child environment scope, and role policy.
 * The caller must supply application/environment records loaded from trusted
 * server-side storage, never request-body objects.
 */
export function canPerformApplicationAction({
  actorId,
  organizationId,
  membership,
  permission,
  application,
  environment,
}) {
  if (!applicationBelongsToOrganization(application, organizationId)) return false;

  if (environment && !environmentBelongsToApplication(environment, application.id)) {
    return false;
  }

  if (permission === "applications:operate" && !environment) return false;

  return canPerformOrganizationAction({
    actorId,
    organizationId,
    membership,
    permission,
    applicationId: application.id,
    environmentId: environment?.id,
  });
}
