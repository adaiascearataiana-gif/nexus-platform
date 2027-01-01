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

function isoDateStringIsValid(value) {
  if (typeof value !== "string" || value.trim().length === 0) return false;
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})(?:T.*)?$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1] && Number.isFinite(Date.parse(value));
}

function optionalDateIsValid(value) {
  if (value === undefined || value === null) return true;
  return isoDateStringIsValid(value);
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
