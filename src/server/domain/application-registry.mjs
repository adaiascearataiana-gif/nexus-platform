const APPLICATION_NAME_MAX = 100;
const APPLICATION_DESCRIPTION_MAX = 500;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const applicationTransitions = {
  draft: new Set(["active", "archived"]),
  active: new Set(["suspended", "archived"]),
  suspended: new Set(["active", "archived"]),
  archived: new Set(),
};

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

  if (typeof input.organizationId !== "string" || !input.organizationId.trim()) {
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
    typeof organizationId === "string" &&
    organizationId.length > 0 &&
    application.organizationId === organizationId,
  );
}

/** Verify an environment is a child of the selected application. */
export function environmentBelongsToApplication(environment, applicationId) {
  return Boolean(
    environment &&
    typeof applicationId === "string" &&
    applicationId.length > 0 &&
    environment.applicationId === applicationId,
  );
}

export function canTransitionApplication(from, to) {
  if (!Object.hasOwn(applicationTransitions, from)) return false;
  return applicationTransitions[from].has(to);
}
