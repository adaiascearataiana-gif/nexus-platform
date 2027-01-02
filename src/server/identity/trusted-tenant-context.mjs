/**
 * Canonical tenant/product authorization boundary for NEXUS.
 *
 * All dependencies are injected so this contract can be tested with synthetic
 * repositories. Production callers must supply a verified server session and
 * trusted server-side repositories; browser-provided tenant/membership objects
 * are never accepted as authority.
 */
const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export async function resolveTrustedTenantContext({
  request,
  tenantId,
  productId,
  verifySession,
  tenantRepository,
  membershipRepository,
  tenantProductRepository,
}) {
  if (!hasText(tenantId) || typeof verifySession !== "function") return null;
  if (!tenantRepository || typeof tenantRepository.findById !== "function") return null;
  if (!membershipRepository || typeof membershipRepository.findByUserAndTenant !== "function") return null;
  if (productId !== undefined && productId !== null) {
    if (!hasText(productId) || !tenantProductRepository ||
        typeof tenantProductRepository.findByTenantAndProduct !== "function") return null;
  }

  const principal = await verifySession(request);
  if (!isRecord(principal) || !hasText(principal.userId)) return null;

  const tenant = await tenantRepository.findById({ tenantId });
  if (!isRecord(tenant) || tenant.id !== tenantId || tenant.status !== "active") return null;

  const membership = await membershipRepository.findByUserAndTenant({
    userId: principal.userId,
    tenantId,
  });
  if (!isRecord(membership) ||
      membership.userId !== principal.userId ||
      membership.tenantId !== tenantId ||
      membership.status !== "active" ||
      !hasText(membership.roleCode ?? membership.role)) return null;

  let tenantProduct = null;
  if (productId !== undefined && productId !== null) {
    tenantProduct = await tenantProductRepository.findByTenantAndProduct({ tenantId, productId });
    if (!isRecord(tenantProduct) ||
        tenantProduct.tenantId !== tenantId ||
        tenantProduct.productId !== productId ||
        tenantProduct.status !== "active") return null;
  }

  return Object.freeze({
    actorId: principal.userId,
    tenantId,
    productId: productId ?? null,
    tenant: Object.freeze({ ...tenant }),
    membership: Object.freeze({ ...membership }),
    tenantProduct: tenantProduct ? Object.freeze({ ...tenantProduct }) : null,
  });
}
