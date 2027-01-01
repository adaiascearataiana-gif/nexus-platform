const PLAN_STATUSES = new Set(["draft", "published", "retired"]);
const BILLING_INTERVALS = new Set(["monthly", "yearly", "one-time"]);

const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * Validate a versioned plan definition. Prices are integer minor units
 * (e.g. cents) and are supplied by configuration; no price is assumed here.
 */
export function validatePlanDefinition(plan) {
  const errors = [];
  if (!isRecord(plan)) {
    return { valid: false, errors: ["plan must be an object"] };
  }
  if (!hasText(plan.productId)) errors.push("productId is required");
  if (!hasText(plan.code) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plan.code)) {
    errors.push("code must be a lowercase URL-safe identifier");
  }
  if (!hasText(plan.name)) errors.push("name is required");
  if (!Number.isInteger(plan.version) || plan.version < 1) errors.push("version must be a positive integer");
  if (!PLAN_STATUSES.has(plan.status)) errors.push("status is invalid");
  if (!BILLING_INTERVALS.has(plan.billingInterval)) errors.push("billingInterval is invalid");
  if (!Number.isInteger(plan.amountMinor) || plan.amountMinor < 0) {
    errors.push("amountMinor must be a non-negative integer");
  }
  if (!hasText(plan.currency) || !/^[A-Z]{3}$/.test(plan.currency)) {
    errors.push("currency must be a three-letter uppercase code");
  }
  if (!isRecord(plan.entitlements)) errors.push("entitlements must be an object");
  if (!isRecord(plan.limits)) errors.push("limits must be an object");
  if (isRecord(plan.entitlements)) {
    for (const [key, enabled] of Object.entries(plan.entitlements)) {
      if (!hasText(key) || typeof enabled !== "boolean") errors.push("entitlements must map capability names to booleans");
    }
  }
  if (isRecord(plan.limits)) {
    for (const [key, limit] of Object.entries(plan.limits)) {
      if (!hasText(key) || !Number.isInteger(limit) || limit < 0) errors.push("limits must map quota names to non-negative integers");
    }
  }
  if (plan.trialDays !== undefined && (!Number.isInteger(plan.trialDays) || plan.trialDays < 0 || plan.trialDays > 365)) {
    errors.push("trialDays must be an integer between 0 and 365");
  }
  return { valid: errors.length === 0, errors };
}

export function canPublishPlan(plan) {
  return validatePlanDefinition(plan).valid && plan.status === "published";
}

export function samePlanVersion(left, right) {
  const hasIdentity = (plan) => isRecord(plan) &&
    hasText(plan.productId) &&
    hasText(plan.code) &&
    Number.isInteger(plan.version) &&
    plan.version >= 1;

  return Boolean(hasIdentity(left) && hasIdentity(right) &&
    left.productId === right.productId &&
    left.code === right.code &&
    left.version === right.version);
}

export function canRetirePlan(plan, activeSubscriptionCount) {
  return Boolean(validatePlanDefinition(plan).valid &&
    plan.status === "published" &&
    Number.isInteger(activeSubscriptionCount) &&
    activeSubscriptionCount >= 0 &&
    activeSubscriptionCount === 0);
}
