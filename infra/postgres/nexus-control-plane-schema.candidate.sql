-- NEXUS HUB — PostgreSQL candidate schema (NOT EXECUTED)
-- Status: review artifact only. Do not apply to production or pilot databases.
-- Target: disposable PostgreSQL database after provider/session/RLS decisions.
-- Canonical control-plane vocabulary: tenant_id. Operational product data stays elsewhere.

CREATE SCHEMA IF NOT EXISTS nexus_control;

CREATE TABLE nexus_control.user_identity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  subject text NOT NULL,
  email_normalized text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, subject)
);

CREATE TABLE nexus_control.tenant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE nexus_control.tenant_membership (
  tenant_id uuid NOT NULL REFERENCES nexus_control.tenant(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES nexus_control.user_identity(id) ON DELETE RESTRICT,
  role_code text NOT NULL,
  status text NOT NULL DEFAULT 'invited'
    CHECK (status IN ('invited', 'active', 'suspended', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);
CREATE INDEX tenant_membership_user_status_idx
  ON nexus_control.tenant_membership (user_id, status);

CREATE TABLE nexus_control.product (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'retired'))
);

CREATE TABLE nexus_control.tenant_product (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES nexus_control.tenant(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES nexus_control.product(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'terminated')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, product_id),
  UNIQUE (id, tenant_id, product_id)
);

CREATE TABLE nexus_control.plan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES nexus_control.product(id) ON DELETE RESTRICT,
  code text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'retired')),
  entitlements_schema jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, code, version),
  UNIQUE (id, product_id)
);

CREATE TABLE nexus_control.subscription (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  tenant_product_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'trialing'
    CHECK (status IN ('trialing', 'active', 'past_due', 'suspended', 'canceled', 'expired')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  trial_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at >= starts_at),
  FOREIGN KEY (tenant_product_id, tenant_id, product_id)
    REFERENCES nexus_control.tenant_product (id, tenant_id, product_id) ON DELETE RESTRICT,
  FOREIGN KEY (plan_id, product_id)
    REFERENCES nexus_control.plan (id, product_id) ON DELETE RESTRICT,
  UNIQUE (id, tenant_id, product_id),
  UNIQUE (id, tenant_id, product_id, plan_id),
  UNIQUE (id, tenant_product_id)
);

CREATE TABLE nexus_control.license (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  tenant_product_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'revoked', 'expired')),
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_until IS NULL OR valid_until >= valid_from),
  FOREIGN KEY (tenant_product_id, tenant_id, product_id)
    REFERENCES nexus_control.tenant_product (id, tenant_id, product_id) ON DELETE RESTRICT,
  FOREIGN KEY (subscription_id, tenant_product_id)
    REFERENCES nexus_control.subscription (id, tenant_product_id) ON DELETE RESTRICT
);

CREATE TABLE nexus_control.contract (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  subscription_id uuid,
  plan_id uuid NOT NULL,
  accepted_plan_snapshot jsonb NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_signature', 'active', 'expired', 'terminated')),
  effective_from timestamptz,
  effective_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_until IS NULL OR effective_from IS NULL OR effective_until >= effective_from),
  FOREIGN KEY (tenant_id, product_id)
    REFERENCES nexus_control.tenant_product (tenant_id, product_id) ON DELETE RESTRICT,
  FOREIGN KEY (plan_id, product_id)
    REFERENCES nexus_control.plan (id, product_id) ON DELETE RESTRICT,
  FOREIGN KEY (subscription_id, tenant_id, product_id, plan_id)
    REFERENCES nexus_control.subscription (id, tenant_id, product_id, plan_id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, product_id, version)
);

CREATE TABLE nexus_control.usage_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  metric_code text NOT NULL,
  source text NOT NULL,
  idempotency_key text NOT NULL,
  quantity numeric(20, 6) NOT NULL CHECK (quantity >= 0),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, product_id)
    REFERENCES nexus_control.tenant_product (tenant_id, product_id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, product_id, metric_code, source, idempotency_key)
);
CREATE INDEX usage_event_tenant_metric_time_idx
  ON nexus_control.usage_event (tenant_id, product_id, metric_code, occurred_at);

CREATE TABLE nexus_control.audit_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES nexus_control.tenant(id) ON DELETE RESTRICT,
  actor_user_id uuid REFERENCES nexus_control.user_identity(id) ON DELETE RESTRICT,
  action_code text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  correlation_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_event_tenant_time_idx
  ON nexus_control.audit_event (tenant_id, occurred_at);
CREATE INDEX audit_event_actor_time_idx
  ON nexus_control.audit_event (actor_user_id, occurred_at);

-- REVIEW REQUIRED BEFORE ANY EXECUTION:
-- 1. Define RLS policies from a verified server-side identity/session contract.
-- 2. Add immutable-published-plan enforcement (trigger/privileges) and append-only
--    privileges/triggers for usage_event and audit_event.
-- 3. Decide whether contracts can exist without subscriptions and formalize
--    snapshot schema, signatures, retention and legal audit requirements.
-- 4. Test all cross-tenant/product FK failures, duplicates, revocation, and
--    immutability in a disposable PostgreSQL instance.
-- 5. This file is not a migration and has not been parsed or executed by PostgreSQL.
