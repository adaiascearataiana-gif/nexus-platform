const organizationRolePermissions = {
  "org-owner": new Set([
    "organization:read",
    "organization:lifecycle:request",
    "members:invite",
    "members:remove",
    "members:assign-owner",
    "applications:manage",
    "integrations:manage",
    "audit:read",
    "billing:manage",
  ]),
  "org-admin": new Set([
    "organization:read",
    "members:invite",
    "members:remove",
    "applications:manage",
    "integrations:read",
    "audit:read",
    "billing:read",
  ]),
  "app-operator": new Set([
    "organization:read",
    "applications:operate",
  ]),
  auditor: new Set([
    "organization:read",
    "applications:read",
    "audit:read",
  ]),
  "billing-manager": new Set([
    "organization:read",
    "billing:read",
    "billing:manage",
  ]),
};

/**
 * Evaluate an organization-scoped permission.
 *
 * The caller must load membership and assignments from trusted server-side
 * storage after authenticating the principal. This function is a policy
 * primitive, not an authentication or persistence boundary.
 */
export function canPerformOrganizationAction({
  actorId,
  organizationId,
  membership,
  permission,
  applicationId,
  environmentId,
}) {
  const hasText = (value) => typeof value === "string" && value.trim().length > 0;
  if (!hasText(actorId) || !hasText(organizationId) || !membership || !hasText(permission)) {
    return false;
  }
  if (membership.userId !== actorId) return false;
  if (membership.organizationId !== organizationId) return false;
  if (membership.status !== "active") return false;

  const rolePermissions = organizationRolePermissions[membership.role];
  if (!rolePermissions?.has(permission)) return false;

  if (membership.role === "app-operator") {
    const hasValidAssignments = (value) =>
      Array.isArray(value) && value.length > 0 && value.every(hasText);

    if (permission !== "applications:operate") return false;
    if (!hasText(applicationId) || !hasValidAssignments(membership.applicationIds)) return false;
    if (!membership.applicationIds.includes(applicationId)) return false;
    // App operations must always be bound to an explicitly assigned environment.
    if (!hasText(environmentId) || !hasValidAssignments(membership.environmentIds)) return false;
    if (!membership.environmentIds.includes(environmentId)) return false;
  }

  return true;
}
