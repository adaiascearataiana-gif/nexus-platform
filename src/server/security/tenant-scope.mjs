/**
 * Minimal tenant-scope policy primitive.
 *
 * This is deliberately framework- and database-agnostic. It is not a complete
 * authentication system: callers must obtain the actor and membership from a
 * trusted server-side session/database lookup, never from browser input.
 */

export function canAccessOrganization({ actorId, organizationId, membership }) {
  if (!actorId || !organizationId || !membership) return false;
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
