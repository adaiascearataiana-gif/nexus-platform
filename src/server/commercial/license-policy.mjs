import { subscriptionGrantsProductAccess } from "./subscription-lifecycle.mjs";
import { samePlanVersion } from "./plan-catalog.mjs";

const LICENSE_STATUSES = new Set(["draft", "active", "suspended", "revoked", "expired"]);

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
  if (!optionalDateIsValid(license.expiresAt)) {
    errors.push("expiresAt must be a valid date when provided");
  }
  return { valid: errors.length === 0, errors };
}

export function licenseGrantsProductAccess({ license, plan, subscription, organizationId, productId, now = Date.now() }) {
  if (!validateLicense(license).valid || !plan || !subscription) return false;
  if (license.status !== "active") return false;
  if (license.organizationId !== organizationId || license.productId !== productId) return false;
  if (!samePlanVersion(license.plan, plan)) return false;
  if (license.expiresAt != null && Date.parse(license.expiresAt) <= now) return false;
  if (subscription.id !== license.subscriptionId) return false;
  if (subscription.organizationId !== organizationId || subscription.productId !== productId) return false;
  return subscriptionGrantsProductAccess(subscription, now);
}
