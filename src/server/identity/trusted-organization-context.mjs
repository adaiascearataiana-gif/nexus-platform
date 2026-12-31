import { canAccessOrganization } from "../security/tenant-scope.mjs";

/**
 * Trusted server-side identity boundary for organization-scoped requests.
 *
 * The caller must pass a verified server session resolver and a repository
 * backed by trusted server-side storage. Never pass browser-provided
 * membership records into this boundary.
 */

const hasText = (value) => typeof value === "string" && value.trim().length > 0;

export async function resolveTrustedOrganizationContext({
  request,
  organizationId,
  verifySession,
  membershipRepository,
}) {
  if (!hasText(organizationId)) return null;
  if (typeof verifySession !== "function") return null;
  if (
    !membershipRepository ||
    typeof membershipRepository.findByUserAndOrganization !== "function"
  ) {
    return null;
  }

  const principal = await verifySession(request);
  if (!principal || !hasText(principal.userId)) return null;

  const membership = await membershipRepository.findByUserAndOrganization({
    userId: principal.userId,
    organizationId,
  });

  if (!membership || typeof membership !== "object" || Array.isArray(membership)) {
    return null;
  }
  if (!canAccessOrganization({ actorId: principal.userId, organizationId, membership })) {
    return null;
  }
  if (!hasText(membership.role)) return null;

  const membershipSnapshot = { ...membership };
  for (const key of ["applicationIds", "environmentIds"]) {
    if (Array.isArray(membershipSnapshot[key])) {
      membershipSnapshot[key] = Object.freeze([...membershipSnapshot[key]]);
    }
  }

  return Object.freeze({
    actorId: principal.userId,
    organizationId,
    membership: Object.freeze(membershipSnapshot),
  });
}
