const hasText = (value) => typeof value === "string" && value.trim().length > 0;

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

const isValidDateString = isoDateStringIsValid;

/**
 * Validate an append-only usage event. Authentication of the emitting
 * integration, tenant resolution, idempotent persistence and audit logging
 * must happen in the trusted service layer.
 */
export function validateUsageEvent(event) {
  const errors = [];
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return { valid: false, errors: ["usage event must be an object"] };
  }
  for (const key of ["idempotencyKey", "organizationId", "productId", "metric", "source"]) {
    if (!hasText(event[key])) errors.push(`${key} is required`);
  }
  if (!Number.isFinite(event.quantity) || event.quantity <= 0) errors.push("quantity must be positive");
  if (!isValidDateString(event.occurredAt)) errors.push("occurredAt must be a valid date string");
  if (event.metadata !== undefined &&
      (!event.metadata || typeof event.metadata !== "object" || Array.isArray(event.metadata))) {
    errors.push("metadata must be an object");
  }
  return { valid: errors.length === 0, errors };
}

/** Sum only validated events matching the requested tenant/product/metric scope. */
export function sumUsage({ events, organizationId, productId, metric, from, to }) {
  if (!Array.isArray(events) || !hasText(organizationId) || !hasText(productId) ||
      !hasText(metric) || !isValidDateString(from) ||
      !isValidDateString(to) || Date.parse(to) <= Date.parse(from)) {
    return { valid: false, total: 0 };
  }
  let total = 0;
  for (const event of events) {
    if (!validateUsageEvent(event).valid) continue;
    const time = Date.parse(event.occurredAt);
    if (event.organizationId === organizationId && event.productId === productId &&
        event.metric === metric && time >= Date.parse(from) && time < Date.parse(to)) {
      total += event.quantity;
      if (!Number.isFinite(total)) return { valid: false, total: 0 };
    }
  }
  return { valid: true, total };
}
