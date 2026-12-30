/**
 * Minimal tenant-scope policy primitive.
 *
 * This is deliberately framework- and database-agnostic. It is not a complete
 * authentication system: callers must obtain the actor and membership from a
 * trusted server-side session/database lookup, never from browser input.
 */

function hasNonBlankIdentifier(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function canAccessOrganization({ actorId, organizationId, membership }) {
  if (!hasNonBlankIdentifier(actorId) || !hasNonBlankIdentifier(organizationId)) {
    return false;
  }
  if (!membership || typeof membership !== "object") return false;
  if (!hasNonBlankIdentifier(membership.userId)) return false;
  if (!hasNonBlankIdentifier(membership.organizationId)) return false;
  if (membership.userId !== actorId) return false;
  if (membership.organizationId !== organizationId) return false;
  if (membership.status !== "active") return false;
  return true;
}

export function assertOrganizationScope(context) {
  if (!canAccessOrganization(context)) {
    const error = new Error("Organization access denied");
    error.code = "ORGANIZATION_SCOPE_DENIED";
    throw error;
  }
}
