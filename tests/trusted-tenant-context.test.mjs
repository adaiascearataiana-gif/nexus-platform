import test from "node:test";
import assert from "node:assert/strict";
import { resolveTrustedTenantContext } from "../src/server/identity/trusted-tenant-context.mjs";

function repositories({ tenantStatus = "active", membership = {}, productStatus = "active", omitProduct = false } = {}) {
  const tenant = { id: "tenant-a", status: tenantStatus, displayName: "Tenant A" };
  const member = {
    userId: "user-a",
    tenantId: "tenant-a",
    status: "active",
    roleCode: "tenant-admin",
    ...membership,
  };
  const tenantProduct = {
    tenantId: "tenant-a",
    productId: "fast-log",
    status: productStatus,
  };
  return {
    tenantRepository: { findById: async ({ tenantId }) => tenantId === "tenant-a" ? tenant : null },
    membershipRepository: { findByUserAndTenant: async () => member },
    tenantProductRepository: {
      findByTenantAndProduct: async () => omitProduct ? null : tenantProduct,
    },
  };
}

const base = (overrides = {}) => ({
  request: { untrustedTenantId: "tenant-attacker" },
  tenantId: "tenant-a",
  productId: "fast-log",
  verifySession: async () => ({ userId: "user-a" }),
  ...repositories(),
  ...overrides,
});

test("resolves only an active tenant, active membership and active tenant-product", async () => {
  const context = await resolveTrustedTenantContext(base());
  assert.equal(context?.actorId, "user-a");
  assert.equal(context?.tenantId, "tenant-a");
  assert.equal(context?.productId, "fast-log");
  assert.equal(context?.tenant.status, "active");
  assert.equal(context?.membership.roleCode, "tenant-admin");
  assert.equal(context?.tenantProduct.status, "active");
  assert.equal(Object.isFrozen(context), true);
});

test("fails closed for missing tenant or inactive tenant", async () => {
  assert.equal(await resolveTrustedTenantContext(base({
    tenantRepository: { findById: async () => null },
  })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories({ tenantStatus: "suspended" }),
  })), null);
});

test("fails closed for missing, inactive or cross-tenant membership", async () => {
  assert.equal(await resolveTrustedTenantContext(base({
    membershipRepository: { findByUserAndTenant: async () => null },
  })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories({ membership: { status: "revoked" } }),
  })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories({ membership: { tenantId: "tenant-b" } }),
  })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories({ membership: { userId: "user-b" } }),
  })), null);
});

test("fails closed for missing, inactive or cross-tenant product enablement", async () => {
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories({ omitProduct: true }),
  })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories({ productStatus: "suspended" }),
  })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    ...repositories(),
    tenantProductRepository: {
      findByTenantAndProduct: async () => ({
        tenantId: "tenant-b",
        productId: "fast-log",
        status: "active",
      }),
    },
  })), null);
});

test("fails closed when session or trusted repositories are unavailable", async () => {
  assert.equal(await resolveTrustedTenantContext(base({ verifySession: async () => null })), null);
  assert.equal(await resolveTrustedTenantContext(base({ verifySession: undefined })), null);
  assert.equal(await resolveTrustedTenantContext(base({ tenantRepository: null })), null);
  assert.equal(await resolveTrustedTenantContext(base({ membershipRepository: null })), null);
  assert.equal(await resolveTrustedTenantContext(base({
    tenantProductRepository: null,
  })), null);
});
