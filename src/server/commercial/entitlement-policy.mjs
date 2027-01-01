import { subscriptionGrantsProductAccess } from "./subscription-lifecycle.mjs";

const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * Entitlements are explicit capabilities. Missing or malformed values deny
 * access; UI visibility must never be used as the enforcement boundary.
 */
export function hasEntitlement({ plan, subscription, entitlement, now = Date.now() }) {
  if (!subscriptionGrantsProductAccess(subscription, now)) return false;
  if (!isRecord(plan?.entitlements) || !hasText(entitlement)) return false;
  return plan.entitlements[entitlement] === true;
}

/** A quota is available only when the configured limit is a non-negative integer. */
export function evaluateQuota({ plan, quota, currentUsage, requested = 1 }) {
  if (!isRecord(plan?.limits) || !hasText(quota)) {
    return { allowed: false, reason: "quota_not_configured" };
  }
  const limit = plan.limits[quota];
  if (!Number.isInteger(limit) || limit < 0) return { allowed: false, reason: "quota_not_configured" };
  if (!Number.isInteger(currentUsage) || currentUsage < 0 ||
      !Number.isInteger(requested) || requested < 1) {
    return { allowed: false, reason: "invalid_usage" };
  }
  if (currentUsage + requested > limit) {
    return { allowed: false, reason: "quota_exceeded", limit, currentUsage, requested };
  }
  return { allowed: true, reason: "within_quota", limit, remaining: limit - currentUsage - requested };
}

export function resolvePlanEntitlements({ plan, subscription, usage = {}, now = Date.now() }) {
  if (!subscriptionGrantsProductAccess(subscription, now)) {
    return { active: false, entitlements: {}, limits: {} };
  }
  const entitlements = {};
  const configuredEntitlements = isRecord(plan?.entitlements) ? plan.entitlements : {};
  for (const [key, enabled] of Object.entries(configuredEntitlements)) {
    entitlements[key] = enabled === true;
  }
  const limits = {};
  const configuredLimits = isRecord(plan?.limits) ? plan.limits : {};
  const usageValues = isRecord(usage) ? usage : {};
  for (const [key, limit] of Object.entries(configuredLimits)) {
    const currentUsage = usageValues[key] ?? 0;
    limits[key] = Number.isInteger(limit) && limit >= 0 &&
      Number.isInteger(currentUsage) && currentUsage >= 0
      ? { limit, currentUsage, remaining: Math.max(0, limit - currentUsage) }
      : { configured: false };
  }
  return { active: true, entitlements, limits };
}
