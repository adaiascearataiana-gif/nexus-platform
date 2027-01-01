const transitions = {
  draft: new Set(["trialing", "active", "canceled"]),
  trialing: new Set(["active", "expired", "canceled"]),
  active: new Set(["past_due", "suspended", "canceled"]),
  past_due: new Set(["active", "suspended", "canceled"]),
  suspended: new Set(["active", "canceled"]),
  expired: new Set(),
  canceled: new Set(),
};

export function canTransitionSubscription(from, to) {
  if (!Object.hasOwn(transitions, from)) return false;
  return transitions[from].has(to);
}

export function assertSubscriptionTransition(from, to) {
  if (!canTransitionSubscription(from, to)) {
    const error = new Error(`Invalid subscription transition: ${from} -> ${to}`);
    error.code = "INVALID_SUBSCRIPTION_TRANSITION";
    throw error;
  }
}

function optionalDateIsValid(value) {
  if (value === undefined || value === null) return true;
  return typeof value === "string" && value.trim().length > 0 &&
    Number.isFinite(Date.parse(value));
}

export function subscriptionGrantsProductAccess(subscription, now = Date.now()) {
  if (!subscription || !["trialing", "active"].includes(subscription.status)) return false;
  if (!Number.isFinite(now)) return false;

  // Malformed persisted dates must fail closed instead of silently granting access.
  if (!optionalDateIsValid(subscription.startsAt) ||
      !optionalDateIsValid(subscription.endsAt) ||
      !optionalDateIsValid(subscription.trialEndsAt)) return false;

  if (subscription.startsAt != null && Date.parse(subscription.startsAt) > now) return false;
  if (subscription.endsAt != null && Date.parse(subscription.endsAt) <= now) return false;

  // A trial must have a real expiration. Once converted to active, the historical
  // trialEndsAt value no longer limits the paid subscription.
  if (subscription.status === "trialing") {
    if (subscription.trialEndsAt == null || Date.parse(subscription.trialEndsAt) <= now) return false;
  }

  return true;
}
