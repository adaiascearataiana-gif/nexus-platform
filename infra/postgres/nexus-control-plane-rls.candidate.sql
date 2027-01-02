-- NEXUS RLS candidate only. Not a migration; never apply to pilot/production as-is.
-- Identity contract assumption for disposable tests: auth.jwt() returns a verified
-- provider + subject pair. The production JWT claim mapping must be approved first.
-- Browser roles receive SELECT only; all writes remain server-side.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'user_identity','tenant','tenant_membership','product','tenant_product','plan',
    'subscription','license','contract','usage_event','audit_event'
  ] LOOP
    EXECUTE format('ALTER TABLE nexus_control.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

CREATE POLICY nexus_identity_self_read ON nexus_control.user_identity
  FOR SELECT TO authenticated
  USING (
    provider = coalesce(auth.jwt()->'app_metadata'->>'provider', auth.jwt()->>'provider')
    AND subject = auth.jwt()->>'sub'
  );

CREATE POLICY nexus_membership_self_read ON nexus_control.tenant_membership
  FOR SELECT TO authenticated
  USING (status = 'active' AND EXISTS (
    SELECT 1 FROM nexus_control.user_identity i
    WHERE i.id = user_id
      AND i.provider = coalesce(auth.jwt()->'app_metadata'->>'provider', auth.jwt()->>'provider')
      AND i.subject = auth.jwt()->>'sub'
      AND i.status = 'active'
  ));

CREATE POLICY nexus_tenant_member_read ON nexus_control.tenant
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM nexus_control.tenant_membership m
    JOIN nexus_control.user_identity i ON i.id=m.user_id
    WHERE m.tenant_id=nexus_control.tenant.id AND m.status='active' AND i.status='active'
      AND i.provider=coalesce(auth.jwt()->'app_metadata'->>'provider', auth.jwt()->>'provider')
      AND i.subject=auth.jwt()->>'sub'
  ));

CREATE POLICY nexus_tenant_product_member_read ON nexus_control.tenant_product
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM nexus_control.tenant_membership m
    JOIN nexus_control.user_identity i ON i.id=m.user_id
    WHERE m.tenant_id=nexus_control.tenant_product.tenant_id AND m.status='active' AND i.status='active'
      AND i.provider=coalesce(auth.jwt()->'app_metadata'->>'provider', auth.jwt()->>'provider')
      AND i.subject=auth.jwt()->>'sub'
  ));

CREATE POLICY nexus_product_scoped_read ON nexus_control.product
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM nexus_control.tenant_product tp
    JOIN nexus_control.tenant_membership m ON m.tenant_id=tp.tenant_id
    JOIN nexus_control.user_identity i ON i.id=m.user_id
    WHERE tp.product_id=nexus_control.product.id AND tp.status='active' AND m.status='active' AND i.status='active'
      AND i.provider=coalesce(auth.jwt()->'app_metadata'->>'provider', auth.jwt()->>'provider')
      AND i.subject=auth.jwt()->>'sub'
  ));

CREATE POLICY nexus_plan_scoped_read ON nexus_control.plan
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM nexus_control.tenant_product tp
    JOIN nexus_control.tenant_membership m ON m.tenant_id=tp.tenant_id
    JOIN nexus_control.user_identity i ON i.id=m.user_id
    WHERE tp.product_id=nexus_control.plan.product_id AND tp.status='active' AND m.status='active' AND i.status='active'
      AND i.provider=coalesce(auth.jwt()->'app_metadata'->>'provider', auth.jwt()->>'provider')
      AND i.subject=auth.jwt()->>'sub'
  ));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['subscription','license','contract','usage_event','audit_event'] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON nexus_control.%I FOR SELECT TO authenticated USING (
        EXISTS (
          SELECT 1 FROM nexus_control.tenant_membership m
          JOIN nexus_control.user_identity i ON i.id=m.user_id
          WHERE m.tenant_id=nexus_control.%I.tenant_id AND m.status=''active'' AND i.status=''active''
            AND i.provider=coalesce(auth.jwt()->''app_metadata''->>''provider'', auth.jwt()->>''provider'')
            AND i.subject=auth.jwt()->>''sub''
        )
      )', 'nexus_'||t||'_tenant_read', t, t
    );
  END LOOP;
END $$;

GRANT USAGE ON SCHEMA nexus_control TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA nexus_control TO authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON ALL TABLES IN SCHEMA nexus_control FROM authenticated;
