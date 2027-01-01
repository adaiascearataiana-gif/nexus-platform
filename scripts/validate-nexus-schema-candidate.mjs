import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const path = new URL('../infra/postgres/nexus-control-plane-schema.candidate.sql', import.meta.url);
const sql = readFileSync(path, 'utf8');

const required = [
  /CREATE SCHEMA IF NOT EXISTS nexus_control/i,
  /CREATE TABLE nexus_control\.tenant_membership/i,
  /PRIMARY KEY \(tenant_id, user_id\)/i,
  /CREATE TABLE nexus_control\.tenant_product/i,
  /UNIQUE \(tenant_id, product_id\)/i,
  /CREATE TABLE nexus_control\.plan/i,
  /UNIQUE \(product_id, code, version\)/i,
  /CREATE TABLE nexus_control\.subscription/i,
  /FOREIGN KEY \(plan_id, product_id\)/i,
  /FOREIGN KEY \(tenant_product_id, tenant_id, product_id\)/i,
  /CREATE TABLE nexus_control\.license/i,
  /FOREIGN KEY \(subscription_id, tenant_product_id\)/i,
  /FOREIGN KEY \(subscription_id, tenant_id, product_id, plan_id\)[\s\S]*REFERENCES nexus_control\.subscription \(id, tenant_id, product_id, plan_id\)/i,
  /CREATE TABLE nexus_control\.contract/i,
  /CREATE TABLE nexus_control\.usage_event/i,
  /UNIQUE \(tenant_id, product_id, metric_code, source, idempotency_key\)/i,
  /FOREIGN KEY \(tenant_product_id, tenant_id, product_id\)[\s\S]*REFERENCES nexus_control\.tenant_product \(id, tenant_id, product_id\)/i,
  /FOREIGN KEY \(subscription_id, tenant_product_id\)[\s\S]*REFERENCES nexus_control\.subscription \(id, tenant_product_id\)/i,
  /FOREIGN KEY \(tenant_id, product_id\)[\s\S]*REFERENCES nexus_control\.tenant_product \(tenant_id, product_id\)/i,
  /quantity numeric\(20, 6\) NOT NULL CHECK \(quantity >= 0\)/i,
  /FOREIGN KEY \(actor_user_id\)[\s\S]*REFERENCES nexus_control\.user_identity \(id\)/i,
  /CREATE TABLE nexus_control\.audit_event/i,
  /NOT EXECUTED/i,
];

for (const pattern of required) {
  assert.match(sql, pattern, `Missing required candidate-schema invariant: ${pattern}`);
}

assert.doesNotMatch(sql, /DROP\s+(SCHEMA|TABLE|DATABASE)|TRUNCATE\s+/i,
  'Candidate schema must not contain destructive DDL.');
assert.match(sql, /RLS policies.*verified server-side identity/is,
  'Candidate must explicitly document that RLS is still pending.');
console.log(`NEXUS schema candidate static contract: ${required.length + 2} assertions passed.`);
