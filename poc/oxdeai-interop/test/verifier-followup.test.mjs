import assert from "node:assert/strict";
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { canonicalJSON } from "../src/canonical-json.mjs";
import { digestExecutionRecord } from "../src/execution-record.mjs";
import { GENESIS, hashPayload } from "../src/merkle.mjs";
import { verifyFixtureBundle } from "../src/verify-bundle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures");
const trustedKeys = JSON.parse(readFileSync(join(fixturesDir, "trusted-keys.public.json"), "utf8"));
const testKeys = JSON.parse(readFileSync(join(fixturesDir, "keys.TEST-ONLY.json"), "utf8"));

function load(name) {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8"));
}

function verify(bundle, extra = {}) {
  return verifyFixtureBundle(bundle, {
    trustedKeys,
    at: bundle.at ?? 1_764_400_100,
    issuerPubkeySpkiBase64: trustedKeys.issuer_public_spki_base64,
    runtimePubkeySpkiBase64: trustedKeys.runtime_public_spki_base64,
    expectedAudience: "effectum-runtime-poc",
    ...extra,
  });
}

function signRecord(record) {
  const copy = { ...record };
  const key = createPrivateKey({
    format: "der",
    type: "pkcs8",
    key: Buffer.from(testKeys.effectum_private_pkcs8_base64, "base64"),
  });
  copy.effectum_signature = sign(null, Buffer.from(canonicalJSON(copy), "utf8"), key).toString("base64");
  return copy;
}

function withChain(records) {
  let prev = GENESIS;
  const merkle_entries = [];
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    const payload = {
      stepId: `step-${i + 1}`,
      effectTag: "demo.effect",
      request: { action: "canonicalization-v1", n: i + 1 },
      result: { ok: true },
      stateDigest: record.executed_digest,
      executionRecordCommit: {
        record_id: record.record_id,
        auth_id: record.auth_id,
        record_digest: digestExecutionRecord(record),
      },
    };
    const stepHash = hashPayload(prev, payload);
    merkle_entries.push({ index: i, stepId: payload.stepId, prevHash: prev, stepHash, payload });
    prev = stepHash;
  }
  return {
    execution_records: records.map((record) => ({ ...record, log_root: prev })),
    merkle_entries,
  };
}

test("lowercase outcome fails closed before a digest excuse", () => {
  const bundle = load("case-1-executed.json");
  const source = bundle.execution_records[0];
  const resigned = signRecord({
    record_id: source.record_id,
    auth_id: source.auth_id,
    intent_hash: source.intent_hash,
    executed_digest: source.executed_digest,
    outcome: "executed",
    started_at: source.started_at,
    completed_at: source.completed_at,
  });
  const result = verify({ ...bundle, ...withChain([resigned]) });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /invalid_outcome/);
});

test("missing merkle chain fails closed", () => {
  const bundle = load("case-1-executed.json");
  const result = verify({ ...bundle, merkle_entries: [] });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /missing_merkle_chain/);
});

test("audience must be supplied out of band", () => {
  const bundle = load("case-1-executed.json");
  const missing = verify(bundle, { expectedAudience: undefined });
  assert.equal(missing.ok, false);
  assert.match(missing.reason ?? "", /expected audience required/);
  const mismatch = verify(bundle, { expectedAudience: "some-other-runtime" });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.reason ?? "", /audience_mismatch/);
});

test("completed bundle stays valid when audited after expiry", () => {
  const bundle = load("case-1-executed.json");
  const result = verify(bundle, { at: bundle.authorization.expiry + 10 });
  assert.equal(result.ok, true, result.reason ?? "");
  assert.equal(result.decision, "ALLOW");
  assert.equal(result.chain, "verified");
  assert.equal(result.outcome, "EXECUTED");
});

test("empty bundle after expiry is expired_unfulfilled", () => {
  const bundle = load("case-pending.json");
  const result = verify(bundle, { at: bundle.authorization.expiry });
  assert.equal(result.ok, true, result.reason ?? "");
  assert.equal(result.phase, "expired_unfulfilled");
  assert.equal(result.decision, "ALLOW");
});

test("deny_decision returns decision DENY", () => {
  const result = verify(load("case-2-deny.json"));
  assert.equal(result.ok, true, result.reason ?? "");
  assert.equal(result.decision, "DENY");
});

test("one resolution of an earlier INDETERMINATE record is not reuse", () => {
  const bundle = load("edge-indeterminate.json");
  const first = bundle.execution_records[0];
  const resolution = signRecord({
    record_id: "rec-resolution",
    auth_id: first.auth_id,
    intent_hash: first.intent_hash,
    executed_digest: first.executed_digest,
    outcome: "EXECUTED",
    started_at: first.started_at,
    completed_at: "2025-11-29T07:06:55.000Z",
    resolves_record_id: first.record_id,
  });
  const unsignedFirst = { ...first };
  delete unsignedFirst.effectum_signature;
  delete unsignedFirst.log_root;
  const result = verify({
    ...bundle,
    ...withChain([signRecord(unsignedFirst), resolution]),
  });
  assert.equal(result.ok, true, result.reason ?? "");
  assert.equal(result.outcome, "EXECUTED");
  assert.equal(result.chain, "verified");

  const { effectum_signature: _sig, log_root: _root, ...resolutionBody } = resolution;
  const twice = signRecord({ ...resolutionBody, record_id: "rec-resolution-2" });
  const doubled = verify({
    ...bundle,
    ...withChain([signRecord(unsignedFirst), resolution, twice]),
  });
  assert.equal(doubled.ok, false);
  assert.match(doubled.reason ?? "", /already_resolved/);
});
