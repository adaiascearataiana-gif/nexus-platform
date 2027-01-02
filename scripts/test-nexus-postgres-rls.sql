-- Disposable RLS integration test. All subjects/data are synthetic; rollback at end.
\set ON_ERROR_STOP on
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
END $test$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb
LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.jwt() TO authenticated;

BEGIN;
INSERT INTO nexus_control.user_identity (id,provider,subject,status) VALUES
 ('10000000-0000-4000-8000-000000000001','test','synthetic-a','active'),
 ('10000000-0000-4000-8000-000000000002','test','synthetic-b','active');
INSERT INTO nexus_control.tenant (id,slug,display_name,status) VALUES
 ('20000000-0000-4000-8000-000000000001','tenant-a','Tenant A synthetic','active'),
 ('20000000-0000-4000-8000-000000000002','tenant-b','Tenant B synthetic','active');
INSERT INTO nexus_control.tenant_membership (tenant_id,user_id,role_code,status) VALUES
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner','active'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','owner','active');
INSERT INTO nexus_control.product (id,code,name) VALUES ('30000000-0000-4000-8000-000000000001','synthetic','Synthetic product');
INSERT INTO nexus_control.tenant_product (id,tenant_id,product_id,status) VALUES
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','active'),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','active');
INSERT INTO nexus_control.plan (id,product_id,code,version,status) VALUES
 ('50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','bronze',1,'published');
INSERT INTO nexus_control.subscription (id,tenant_id,product_id,tenant_product_id,plan_id,status,starts_at) VALUES
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','active',now()),
 ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001','active',now());
INSERT INTO nexus_control.license (tenant_id,product_id,tenant_product_id,subscription_id,status,valid_from) VALUES
 ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','active',now()),
 ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000002','active',now());
INSERT INTO nexus_control.contract (tenant_id,product_id,subscription_id,plan_id,accepted_plan_snapshot,version,status) VALUES
 ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','{"plan":"bronze"}',1,'active'),
 ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001','{"plan":"bronze"}',1,'active');
INSERT INTO nexus_control.usage_event (tenant_id,product_id,metric_code,source,idempotency_key,quantity,occurred_at) VALUES
 ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','synthetic','test','a-1',1,now()),
 ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','synthetic','test','b-1',1,now());
INSERT INTO nexus_control.audit_event (tenant_id,action_code,target_type,target_id) VALUES
 ('20000000-0000-4000-8000-000000000001','test','tenant','a'),
 ('20000000-0000-4000-8000-000000000002','test','tenant','b');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.user_identity;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected only its own identity, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_membership;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected only its own membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible tenant product, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible product, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible plan, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible tenant, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible subscription, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible license, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible contract, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible usage event, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant A expected 1 visible audit event, got %',n; END IF;
  BEGIN
    INSERT INTO nexus_control.usage_event (tenant_id,product_id,metric_code,source,idempotency_key,quantity,occurred_at)
    VALUES ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','synthetic','browser','denied',1,now());
    RAISE EXCEPTION 'Browser role unexpectedly inserted usage';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $test$;

SELECT set_config('request.jwt.claims','{"sub":"synthetic-b","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.user_identity;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected only its own identity, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_membership;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected only its own membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible tenant product, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible product, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible plan, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible tenant, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible subscription, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible license, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible contract, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible usage event, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>1 THEN RAISE EXCEPTION 'Tenant B expected 1 visible audit event, got %',n; END IF;
END $test$;
RESET ROLE;
UPDATE nexus_control.tenant_membership SET status='revoked'
WHERE tenant_id='20000000-0000-4000-8000-000000000001'
  AND user_id='10000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.tenant_membership;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero memberships, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero tenants, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero tenant products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero subscriptions, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero licenses, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero contracts, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero usage events, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked membership must expose zero audit events, got %',n; END IF;
END $test$;
RESET ROLE;
-- Reactivate the membership, then test suspended membership independently.
UPDATE nexus_control.tenant_membership SET status='active'
WHERE tenant_id='20000000-0000-4000-8000-000000000001'
  AND user_id='10000000-0000-4000-8000-000000000001';
UPDATE nexus_control.tenant_membership SET status='suspended'
WHERE tenant_id='20000000-0000-4000-8000-000000000001'
  AND user_id='10000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.tenant_membership;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero memberships, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero tenants, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero tenant products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero plans, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero subscriptions, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero licenses, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero contracts, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero usage events, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended membership must expose zero audit events, got %',n; END IF;
END $test$;
RESET ROLE;
UPDATE nexus_control.tenant_membership SET status='active'
WHERE tenant_id='20000000-0000-4000-8000-000000000001'
  AND user_id='10000000-0000-4000-8000-000000000001';
UPDATE nexus_control.user_identity SET status='revoked'
WHERE id='10000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer; identity_status text;
BEGIN
  SELECT count(*), max(status) INTO n, identity_status
  FROM nexus_control.user_identity;
  IF n<>1 OR identity_status<>'revoked' THEN
    RAISE EXCEPTION 'Revoked identity should only retain self identity visibility, count %, status %',n,identity_status;
  END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_membership;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero memberships, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero tenants, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero tenant products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero subscriptions, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero licenses, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero contracts, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero usage events, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero audit events, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>0 THEN RAISE EXCEPTION 'Revoked identity must expose zero plans, got %',n; END IF;
END $test$;
RESET ROLE;
UPDATE nexus_control.user_identity SET status='suspended'
WHERE id='10000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer; identity_status text;
BEGIN
  SELECT count(*), max(status) INTO n, identity_status
  FROM nexus_control.user_identity;
  IF n<>1 OR identity_status<>'suspended' THEN
    RAISE EXCEPTION 'Suspended identity should only retain self identity visibility, count %, status %',n,identity_status;
  END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_membership;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero memberships, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero tenants, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero tenant products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero subscriptions, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero licenses, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero contracts, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero usage events, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero audit events, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero products, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>0 THEN RAISE EXCEPTION 'Suspended identity must expose zero plans, got %',n; END IF;
END $test$;
RESET ROLE;

-- Restore the synthetic principal after the preceding suspended-identity test.
UPDATE nexus_control.user_identity SET status='active'
WHERE id='10000000-0000-4000-8000-000000000001';
UPDATE nexus_control.tenant_membership SET status='active'
WHERE tenant_id='20000000-0000-4000-8000-000000000001'
  AND user_id='10000000-0000-4000-8000-000000000001';

-- Lifecycle probes document the exact current candidate-policy semantics.
-- They deliberately do not invent deny rules: tenant and tenant_product policies
-- do not currently filter their own status; product/plan policies filter only
-- tenant_product.status='active', not product.status or plan.status.
UPDATE nexus_control.tenant SET status='suspended'
WHERE id='20000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>1 THEN RAISE EXCEPTION 'Current tenant policy should still expose suspended tenant under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>1 THEN RAISE EXCEPTION 'Current tenant_product policy should still expose active link for suspended tenant, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>1 THEN RAISE EXCEPTION 'Current product policy should expose product while tenant_product is active, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>1 THEN RAISE EXCEPTION 'Current plan policy should expose plan while tenant_product is active, got %',n; END IF;
END $test$;
RESET ROLE;

UPDATE nexus_control.tenant SET status='closed'
WHERE id='20000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.tenant;
  IF n<>1 THEN RAISE EXCEPTION 'Current tenant policy should still expose closed tenant under active membership, got %',n; END IF;
END $test$;
RESET ROLE;

UPDATE nexus_control.tenant SET status='active'
WHERE id='20000000-0000-4000-8000-000000000001';
UPDATE nexus_control.product SET status='retired'
WHERE id='30000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>1 THEN RAISE EXCEPTION 'Current product policy should expose retired product while an active tenant_product exists, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>1 THEN RAISE EXCEPTION 'Current plan policy should expose plan for retired product while tenant_product is active, got %',n; END IF;
END $test$;
RESET ROLE;

UPDATE nexus_control.product SET status='active'
WHERE id='30000000-0000-4000-8000-000000000001';
UPDATE nexus_control.tenant_product SET status='suspended'
WHERE id='40000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>1 THEN RAISE EXCEPTION 'Current tenant_product policy should expose suspended link under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>0 THEN RAISE EXCEPTION 'Current product policy should hide product when tenant_product is suspended, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>0 THEN RAISE EXCEPTION 'Current plan policy should hide plans when tenant_product is suspended, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>1 THEN RAISE EXCEPTION 'Current subscription policy still exposes subscription for suspended tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>1 THEN RAISE EXCEPTION 'Current license policy still exposes license for suspended tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>1 THEN RAISE EXCEPTION 'Current contract policy still exposes contract for suspended tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>1 THEN RAISE EXCEPTION 'Current usage_event policy still exposes usage for suspended tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>1 THEN RAISE EXCEPTION 'Current audit_event policy still exposes audit event for suspended tenant_product under active membership, got %',n; END IF;
END $test$;
RESET ROLE;

UPDATE nexus_control.tenant_product SET status='terminated'
WHERE id='40000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"synthetic-a","provider":"test"}',true);
DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM nexus_control.tenant_product;
  IF n<>1 THEN RAISE EXCEPTION 'Current tenant_product policy should expose terminated link under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.product;
  IF n<>0 THEN RAISE EXCEPTION 'Current product policy should hide product when tenant_product is terminated, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.plan;
  IF n<>0 THEN RAISE EXCEPTION 'Current plan policy should hide plans when tenant_product is terminated, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.subscription;
  IF n<>1 THEN RAISE EXCEPTION 'Current subscription policy still exposes subscription for terminated tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.license;
  IF n<>1 THEN RAISE EXCEPTION 'Current license policy still exposes license for terminated tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.contract;
  IF n<>1 THEN RAISE EXCEPTION 'Current contract policy still exposes contract for terminated tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.usage_event;
  IF n<>1 THEN RAISE EXCEPTION 'Current usage_event policy still exposes usage for terminated tenant_product under active membership, got %',n; END IF;
  SELECT count(*) INTO n FROM nexus_control.audit_event;
  IF n<>1 THEN RAISE EXCEPTION 'Current audit_event policy still exposes audit event for terminated tenant_product under active membership, got %',n; END IF;
END $test$;
RESET ROLE;

-- Negative integrity tests: these assert only declared schema constraints.
-- They do not introduce new business or authorization semantics.
INSERT INTO nexus_control.product (id,code,name,status) VALUES
 ('30000000-0000-4000-8000-000000000002','synthetic-other','Synthetic other product','active');
INSERT INTO nexus_control.tenant_product (id,tenant_id,product_id,status) VALUES
 ('40000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','active');
INSERT INTO nexus_control.plan (id,product_id,code,version,status) VALUES
 ('50000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','silver',1,'published');

DO $test$
BEGIN
  BEGIN
    INSERT INTO nexus_control.subscription
      (id,tenant_id,product_id,tenant_product_id,plan_id,status,starts_at)
    VALUES
      ('60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001',
       '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002',
       '50000000-0000-4000-8000-000000000001','active',now());
    RAISE EXCEPTION 'Cross-tenant tenant_product reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.subscription
      (id,tenant_id,product_id,tenant_product_id,plan_id,status,starts_at)
    VALUES
      ('60000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001',
       '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',
       '50000000-0000-4000-8000-000000000002','active',now());
    RAISE EXCEPTION 'Cross-product plan reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.license
      (tenant_id,product_id,tenant_product_id,subscription_id,status,valid_from)
    VALUES
      ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
       '40000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002',
       'active',now());
    RAISE EXCEPTION 'License linked to another tenant product unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.contract
      (tenant_id,product_id,subscription_id,plan_id,accepted_plan_snapshot,version,status)
    VALUES
      ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
       '60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001',
       '{"plan":"bronze"}',2,'active');
    RAISE EXCEPTION 'Contract linked to another tenant subscription unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.usage_event
      (tenant_id,product_id,metric_code,source,idempotency_key,quantity,occurred_at)
    VALUES
      ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002',
       'synthetic','test','cross-product',1,now());
    RAISE EXCEPTION 'Usage event for an unassociated tenant/product unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.usage_event
      (tenant_id,product_id,metric_code,source,idempotency_key,quantity,occurred_at)
    VALUES
      ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
       'synthetic','test','a-1',1,now());
    RAISE EXCEPTION 'Duplicate usage idempotency key unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.usage_event
      (tenant_id,product_id,metric_code,source,idempotency_key,quantity,occurred_at)
    VALUES
      ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
       'synthetic','test','negative-quantity',-1,now());
    RAISE EXCEPTION 'Negative usage quantity unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.subscription
      (id,tenant_id,product_id,tenant_product_id,plan_id,status,starts_at,ends_at)
    VALUES
      ('60000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000001',
       '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',
       '50000000-0000-4000-8000-000000000001','active',now(),now()-interval '1 second');
    RAISE EXCEPTION 'Subscription ending before start unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO nexus_control.plan (product_id,code,version,status)
    VALUES ('30000000-0000-4000-8000-000000000002','invalid-version',0,'draft');
    RAISE EXCEPTION 'Non-positive plan version unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $test$;
ROLLBACK;
