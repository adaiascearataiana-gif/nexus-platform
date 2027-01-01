const key = (...parts) => JSON.stringify(parts);
const fail = (code) => {
  const error = new Error(code);
  error.code = code;
  throw error;
};

export class InMemoryControlPlaneRepository {
  constructor() {
    this.tenants = new Map();
    this.products = new Map();
    this.memberships = new Map();
    this.tenantProducts = new Map();
    this.plans = new Map();
    this.subscriptions = new Map();
    this.licenses = new Map();
    this.contracts = new Map();
    this.usageEvents = new Map();
    this.auditEvents = [];
  }

  createTenant({ id, slug }) {
    if (!id || !slug) fail("TENANT_INVALID");
    if ([...this.tenants.values()].some((tenant) => tenant.slug === slug)) fail("TENANT_SLUG_DUPLICATE");
    if (this.tenants.has(id)) fail("TENANT_ID_DUPLICATE");
    const row = Object.freeze({ id, slug });
    this.tenants.set(id, row);
    return row;
  }

  createProduct({ id, code }) {
    if (!id || !code) fail("PRODUCT_INVALID");
    if ([...this.products.values()].some((product) => product.code === code)) fail("PRODUCT_CODE_DUPLICATE");
    if (this.products.has(id)) fail("PRODUCT_ID_DUPLICATE");
    const row = Object.freeze({ id, code });
    this.products.set(id, row);
    return row;
  }

  addMembership({ tenantId, userId, role, status = "active" }) {
    if (!this.tenants.has(tenantId) || !userId || !role) fail("MEMBERSHIP_REFERENCE_INVALID");
    const composite = key(tenantId, userId);
    if (this.memberships.has(composite)) fail("MEMBERSHIP_DUPLICATE");
    const row = Object.freeze({ tenantId, userId, role, status });
    this.memberships.set(composite, row);
    return row;
  }

  enableProduct({ tenantId, productId, status = "active" }) {
    if (!this.tenants.has(tenantId) || !this.products.has(productId)) fail("TENANT_PRODUCT_REFERENCE_INVALID");
    const composite = key(tenantId, productId);
    if (this.tenantProducts.has(composite)) fail("TENANT_PRODUCT_DUPLICATE");
    const row = Object.freeze({ tenantId, productId, status });
    this.tenantProducts.set(composite, row);
    return row;
  }

  createPlan({ id, productId, code, version, status = "draft" }) {
    if (!this.products.has(productId) || !id || !code || !Number.isInteger(version) || version < 1) fail("PLAN_INVALID");
    const composite = key(productId, code, version);
    if ([...this.plans.values()].some((plan) => key(plan.productId, plan.code, plan.version) === composite)) fail("PLAN_VERSION_DUPLICATE");
    if (this.plans.has(id)) fail("PLAN_ID_DUPLICATE");
    const row = Object.freeze({ id, productId, code, version, status });
    this.plans.set(id, row);
    return row;
  }

  createSubscription({ id, tenantId, productId, planId, status = "active" }) {
    const tenantProduct = this.tenantProducts.get(key(tenantId, productId));
    const plan = this.plans.get(planId);
    if (!tenantProduct || !plan || plan.productId !== productId) fail("SUBSCRIPTION_SCOPE_MISMATCH");
    if (this.subscriptions.has(id)) fail("SUBSCRIPTION_ID_DUPLICATE");
    const row = Object.freeze({ id, tenantId, productId, planId, status });
    this.subscriptions.set(id, row);
    return row;
  }

  createLicense({ id, tenantId, productId, subscriptionId, status = "active" }) {
    const tenantProduct = this.tenantProducts.get(key(tenantId, productId));
    const subscription = this.subscriptions.get(subscriptionId);
    if (!tenantProduct || !subscription || subscription.tenantId !== tenantId || subscription.productId !== productId) fail("LICENSE_SCOPE_MISMATCH");
    if (this.licenses.has(id)) fail("LICENSE_ID_DUPLICATE");
    const row = Object.freeze({ id, tenantId, productId, subscriptionId, status });
    this.licenses.set(id, row);
    return row;
  }

  createContract({ id, tenantId, productId, subscriptionId, planId, status = "draft" }) {
    const subscription = this.subscriptions.get(subscriptionId);
    const plan = this.plans.get(planId);
    if (!subscription || !plan || subscription.tenantId !== tenantId || subscription.productId !== productId || subscription.planId !== planId || plan.productId !== productId) fail("CONTRACT_SCOPE_MISMATCH");
    if (this.contracts.has(id)) fail("CONTRACT_ID_DUPLICATE");
    const row = Object.freeze({ id, tenantId, productId, subscriptionId, planId, status });
    this.contracts.set(id, row);
    return row;
  }

  recordUsage({ tenantId, productId, metricCode, source, idempotencyKey, quantity, occurredAt }) {
    if (!this.tenantProducts.has(key(tenantId, productId))) fail("USAGE_SCOPE_MISMATCH");
    if (!metricCode || !source || !idempotencyKey || !Number.isFinite(quantity) || quantity <= 0 || !occurredAt) fail("USAGE_EVENT_INVALID");
    const composite = key(tenantId, productId, metricCode, source, idempotencyKey);
    if (this.usageEvents.has(composite)) fail("USAGE_IDEMPOTENCY_DUPLICATE");
    const row = Object.freeze({ tenantId, productId, metricCode, source, idempotencyKey, quantity, occurredAt });
    this.usageEvents.set(composite, row);
    return row;
  }

  appendAudit({ tenantId, actorUserId, action, targetType, targetId, occurredAt }) {
    if (!this.tenants.has(tenantId) || !actorUserId || !action || !targetType || !targetId || !occurredAt) fail("AUDIT_EVENT_INVALID");
    const row = Object.freeze({ tenantId, actorUserId, action, targetType, targetId, occurredAt });
    this.auditEvents.push(row);
    return row;
  }
}
