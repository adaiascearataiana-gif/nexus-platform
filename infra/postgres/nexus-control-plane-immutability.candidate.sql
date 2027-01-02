-- NEXUS control-plane immutability candidate.
-- Apply only in disposable PostgreSQL until reviewed; not a production migration.

CREATE OR REPLACE FUNCTION nexus_control.reject_published_plan_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = nexus_control, pg_temp
AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'plan table truncation is not allowed' USING ERRCODE = '55000';
  END IF;

  IF OLD.status = 'published' THEN
    RAISE EXCEPTION 'published plan versions are immutable; create a new version'
      USING ERRCODE = '55000';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION nexus_control.reject_append_only_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = nexus_control, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; UPDATE, DELETE and TRUNCATE are not allowed',
    TG_TABLE_NAME USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER nexus_plan_immutable_after_publish
  BEFORE UPDATE OR DELETE ON nexus_control.plan
  FOR EACH ROW EXECUTE FUNCTION nexus_control.reject_published_plan_mutation();

CREATE TRIGGER nexus_plan_no_truncate
  BEFORE TRUNCATE ON nexus_control.plan
  FOR EACH STATEMENT EXECUTE FUNCTION nexus_control.reject_published_plan_mutation();

CREATE TRIGGER nexus_usage_event_append_only
  BEFORE UPDATE OR DELETE ON nexus_control.usage_event
  FOR EACH ROW EXECUTE FUNCTION nexus_control.reject_append_only_mutation();

CREATE TRIGGER nexus_usage_event_no_truncate
  BEFORE TRUNCATE ON nexus_control.usage_event
  FOR EACH STATEMENT EXECUTE FUNCTION nexus_control.reject_append_only_mutation();

CREATE TRIGGER nexus_audit_event_append_only
  BEFORE UPDATE OR DELETE ON nexus_control.audit_event
  FOR EACH ROW EXECUTE FUNCTION nexus_control.reject_append_only_mutation();

CREATE TRIGGER nexus_audit_event_no_truncate
  BEFORE TRUNCATE ON nexus_control.audit_event
  FOR EACH STATEMENT EXECUTE FUNCTION nexus_control.reject_append_only_mutation();
