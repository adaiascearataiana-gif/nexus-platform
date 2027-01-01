const transitions = {
  draft: new Set(["pending_signature", "canceled"]),
  pending_signature: new Set(["active", "canceled"]),
  active: new Set(["amending", "suspended", "terminated", "expired"]),
  amending: new Set(["active", "terminated"]),
  suspended: new Set(["active", "terminated"]),
  expired: new Set(),
  terminated: new Set(),
  canceled: new Set(),
};

function optionalDateIsValid(value) {
  if (value === undefined || value === null) return true;
  return typeof value === "string" && value.trim().length > 0 &&
    Number.isFinite(Date.parse(value));
}

export function canTransitionContract(from, to) {
  if (!Object.hasOwn(transitions, from)) return false;
  return transitions[from].has(to);
}

export function validateContract(contract) {
  const errors = [];
  if (!contract || typeof contract !== "object" || Array.isArray(contract)) {
    return { valid: false, errors: ["contract must be an object"] };
  }
  for (const key of ["id", "organizationId", "productId", "subscriptionId", "planCode"]) {
    if (typeof contract[key] !== "string" || !contract[key].trim()) errors.push(`${key} is required`);
  }
  if (!Number.isInteger(contract.planVersion) || contract.planVersion < 1) errors.push("planVersion must be a positive integer");
  if (!["draft", "pending_signature", "active", "amending", "suspended", "expired", "terminated", "canceled"].includes(contract.status)) {
    errors.push("status is invalid");
  }
  if (!optionalDateIsValid(contract.startsAt)) errors.push("startsAt must be a valid date when provided");
  if (!optionalDateIsValid(contract.endsAt)) errors.push("endsAt must be a valid date when provided");
  if (contract.startsAt != null && contract.endsAt != null &&
      Date.parse(contract.endsAt) <= Date.parse(contract.startsAt)) {
    errors.push("endsAt must be after startsAt");
  }
  if (!optionalDateIsValid(contract.acceptedAt)) errors.push("acceptedAt must be a valid date when provided");
  if (contract.status === "active" && !contract.acceptedAt) errors.push("active contracts require acceptedAt");
  return { valid: errors.length === 0, errors };
}
