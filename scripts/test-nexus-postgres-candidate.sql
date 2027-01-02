-- Synthetic-only constraint tests for the NEXUS candidate schema.
-- Runs only against the ephemeral PostgreSQL service in GitHub Actions.
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO nexus_control.user_identity (id, provider, subject, email_normalized)
VALUES ('10000000-0000-4000-8000-000000000001', 'test', 'synthetic-user-a', 'a@example.invalid');
INSERT INTO nexus_control.user_identity (id, provider, subject, email_normalized)
VALUES ('10000000-0000-4000-8000-000000000002', 'test', 'synthetic-user-b', 'b@example.invalid');
INSERT INTO nexus_control.tenant (id, slug, display_name, status)
VALUES
 ('20000000-0000-4000-8000-000000000001', 'synthetic-a', 'Synthetic Tenant A', 'active'),
 ('20000000-0000-4000-8000-000000000002', 'synthetic-b', 'Synthetic Tenant B', 'active');
INSERT INTO nexus_control.tenant_membership (tenant_id, user_id, role_code, status)
VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'owner', 'active');
INSERT INTO nexus_control.product (id, code, name)
VALUES ('30000000-0000-4000-8000-000000000001', 'synthetic-product', 'Synthetic Product');
INSERT INTO nexus_control.tenant_product (id, tenant_id, product_id, status)
VALUES
 ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'active'),
 ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'active');
INSERT INTO nexus_control.plan (id, product_id, code, version, status, entitlements_schema)
VALUES ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'bronze', 1, 'published', '{"modules":["core"]}');
INSERT INTO nexus_control.subscription (
 id, tenant_id, product_id, tenant_product_id, plan_id, status, starts_at
) VALUES (
 '60000000-0000-4000-8000-000000000001',
 '20000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000001',
 '40000000-0000-4000-8000-000000000001',
 '50000000-0000-4000-8000-000000000001',
 'active', now()
);
INSERT INTO nexus_control.license (
 id, tenant_id, product_id, tenant_product_id, subscription_id, status, valid_from
) VALUES (
 '70000000-0000-4000-8000-000000000001',
 '20000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000001',
 '40000000-0000-4000-8000-000000000001',
 '60000000-0000-4000-8000-000000000001',
 'active', now()
);
INSERT INTO nexus_control.contract (
 id, tenant_id, product_id, subscription_id, plan_id, accepted_plan_snapshot, version, status
) VALUES (
 '80000000-0000-4000-8000-000000000001',
 '20000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000001',
 '60000000-0000-4000-8000-000000000001',
 '50000000-0000-4000-8000-000000000001',
 '{"plan":"bronze","version":1}', 1, 'active'
);
INSERT INTO nexus_control.usage_event (
 tenant_id, product_id, metric_code, source, idempotency_key, quantity, occurred_at
) VALUES (
 '20000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000001',
 'active_users', 'synthetic-test', 'event-1', 1, now()
);
INSERT INTO nexus_control.audit_event (
 tenant_id, actor_user_id, action_code, target_type, target_id
) VALUES (
 '20000000-0000-4000-8000-000000000001',
 '10000000-0000-4000-8000-000000000001',
 'synthetic.create', 'tenant', 'synthetic-a'
);

DO $$
BEGIN
  BEGIN
    INSERT INTO nexus_control.tenant_membership (tenant_id, user_id, role_code)
    VALUES ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'owner');
    RAISE EXCEPTION 'expected duplicate membership to fail';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.subscription (
      id, tenant_id, product_id, tenant_product_id, plan_id, status, starts_at
    ) VALUES (
      '60000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000001',
      'active', now()
    );
    RAISE EXCEPTION 'expected cross-tenant subscription to fail';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.usage_event (
      tenant_id, product_id, metric_code, source, idempotency_key, quantity, occurred_at
    ) VALUES (
      '20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      'active_users', 'synthetic-test', 'event-1', 1, now()
    );
    RAISE EXCEPTION 'expected duplicate usage idempotency key to fail';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.usage_event (
      tenant_id, product_id, metric_code, source, idempotency_key, quantity, occurred_at
    ) VALUES (
      '20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      'active_users', 'synthetic-test', 'negative-quantity', -1, now()
    );
    RAISE EXCEPTION 'expected negative usage quantity to fail';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

DO $immutability$
BEGIN
  -- Published plan versions cannot be edited or deleted.
  BEGIN
    UPDATE nexus_control.plan
      SET entitlements_schema = '{"modules":["changed"]}'::jsonb
      WHERE code = 'bronze' AND version = 1;
    RAISE EXCEPTION 'expected published plan update to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  BEGIN
    DELETE FROM nexus_control.plan WHERE code = 'bronze' AND version = 1;
    RAISE EXCEPTION 'expected published plan delete to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  -- Usage and audit ledgers reject UPDATE, DELETE and TRUNCATE.
  BEGIN
    UPDATE nexus_control.usage_event SET quantity = 2
      WHERE id = (SELECT id FROM nexus_control.usage_event ORDER BY id LIMIT 1);
    RAISE EXCEPTION 'expected usage event update to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  BEGIN
    DELETE FROM nexus_control.usage_event
      WHERE id = (SELECT id FROM nexus_control.usage_event ORDER BY id LIMIT 1);
    RAISE EXCEPTION 'expected usage event delete to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  BEGIN
    TRUNCATE TABLE nexus_control.usage_event;
    RAISE EXCEPTION 'expected usage event truncate to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  BEGIN
    UPDATE nexus_control.audit_event SET details = '{"changed":true}'::jsonb
      WHERE id = (SELECT id FROM nexus_control.audit_event ORDER BY id LIMIT 1);
    RAISE EXCEPTION 'expected audit event update to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  BEGIN
    DELETE FROM nexus_control.audit_event
      WHERE id = (SELECT id FROM nexus_control.audit_event ORDER BY id LIMIT 1);
    RAISE EXCEPTION 'expected audit event delete to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  BEGIN
    TRUNCATE TABLE nexus_control.audit_event;
    RAISE EXCEPTION 'expected audit event truncate to be blocked';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
END $immutability$;

ROLLBACK;
