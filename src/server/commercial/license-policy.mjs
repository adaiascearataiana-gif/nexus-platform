import { subscriptionGrantsProductAccess } from "./subscription-lifecycle.mjs";
import { samePlanVersion } from "./plan-catalog.mjs";

const LICENSE_STATUSES = new Set(["draft", "active", "suspended", "revoked", "expired"]);

/** License binds a customer organization to one product and immutable plan version. */
export function validateLicense(license) {
  const errors = [];
  if (!license || typeof license !== "object" || Array.isArray(license)) {
    return { valid: false, errors: ["license must be an object"] };
  }
  for (const key of ["id", "organizationId", "productId", "subscriptionId"]) {
    if (typeof license[key] !== "string" || !license[key].trim()) errors.push(`${key} is required`);
  }
  if (!LICENSE_STATUSES.has(license.status)) errors.push("status is invalid");
  if (!license.plan || license.plan.productId !== license.productId ||
      typeof license.plan.code !== "string" || !Number.isInteger(license.plan.version)) {
    errors.push("license must reference a versioned plan for the same product");
  }
  if (license.expiresAt && !Number.isFinite(Date.parse(license.expiresAt))) {
    errors.push("expiresAt must be a valid date");
  }
  return { valid: errors.length === 0, errors };
}

export function licenseGrantsProductAccess({ license, plan, subscription, organizationId, productId, now = Date.now() }) {
  if (!validateLicense(license).valid || !plan || !subscription) return false;
  if (license.status !== "active") return false;
  if (license.organizationId !== organizationId || license.productId !== productId) return false;
  if (!samePlanVersion(license.plan, plan)) return false;
  if (license.expiresAt && Date.parse(license.expiresAt) <= now) return false;
  if (subscription.id !== license.subscriptionId) return false;
  if (subscription.organizationId !== organizationId || subscription.productId !== productId) return false;
  return subscriptionGrantsProductAccess(subscription, now);
}
