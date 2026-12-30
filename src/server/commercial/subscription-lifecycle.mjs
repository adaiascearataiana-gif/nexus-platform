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

export function subscriptionGrantsProductAccess(subscription, now = Date.now()) {
  if (!subscription || !["trialing", "active"].includes(subscription.status)) return false;
  if (!Number.isFinite(now)) return false;
  if (subscription.startsAt && Date.parse(subscription.startsAt) > now) return false;
  if (subscription.endsAt && Date.parse(subscription.endsAt) <= now) return false;
  if (subscription.trialEndsAt && Date.parse(subscription.trialEndsAt) <= now) return false;
  return true;
}
