const transitions = {
  pending: new Set(["active", "closed"]),
  active: new Set(["suspended", "offboarding"]),
  suspended: new Set(["active", "offboarding"]),
  offboarding: new Set(["closed"]),
  closed: new Set(),
};

/**
 * Validate an organization lifecycle transition.
 * Authorization, persistence, and audit logging remain the caller's duties.
 */
export function canTransitionOrganization(from, to) {
  if (!Object.hasOwn(transitions, from)) return false;
  return transitions[from].has(to);
}

export function assertOrganizationTransition(from, to) {
  if (!canTransitionOrganization(from, to)) {
    const error = new Error(`Invalid organization lifecycle transition: ${from} -> ${to}`);
    error.code = "INVALID_ORGANIZATION_TRANSITION";
    throw error;
  }
}
