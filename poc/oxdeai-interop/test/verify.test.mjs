import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { verifyFixtureBundle } from "../src/verify-bundle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures");

const trustedKeys = JSON.parse(
  readFileSync(join(fixturesDir, "trusted-keys.public.json"), "utf8"),
);

function load(name) {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8"));
}

function verify(bundle) {
  return verifyFixtureBundle(bundle, {
    trustedKeys,
    at: bundle.at,
    issuerPubkeySpkiBase64: trustedKeys.issuer_public_spki_base64,
    runtimePubkeySpkiBase64: trustedKeys.runtime_public_spki_base64,
  });
}

test("case fixtures verify", () => {
  for (const name of [
    "case-1-executed.json",
    "case-2-deny.json",
    "case-3-expired-unfulfilled.json",
    "case-pending.json",
    "edge-indeterminate.json",
  ]) {
    const bundle = load(name);
    const result = verify(bundle);
    assert.equal(result.ok, true, `${name}: ${result.reason ?? ""}`);
  }
});

test("auth reuse fixture fails closed", () => {
  const bundle = load("edge-auth-reuse-detect.json");
  const result = verify(bundle);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /reuse/i);
});

test("digest mismatch fixture fails closed", () => {
  const bundle = load("edge-digest-mismatch.json");
  const result = verify(bundle);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /executed_digest must equal intent_hash/i);
});

test("untrusted runtime key fixture fails closed", () => {
  const bundle = load("case-untrusted-runtime-key.json");
  const result = verify(bundle);
  assert.equal(result.ok, false);
  assert.match(
    result.reason ?? "",
    /invalid Effectum execution record signature|does not match trusted --runtime-pubkey/i,
  );
});

test("verification requires external trusted keys", () => {
  const bundle = load("case-1-executed.json");
  const result = verifyFixtureBundle(bundle, { at: bundle.at });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /issuer public key required/i);
});

test("verification requires explicit clock in API", () => {
  const bundle = load("case-1-executed.json");
  const result = verifyFixtureBundle(bundle, {
    issuerPubkeySpkiBase64: trustedKeys.issuer_public_spki_base64,
    runtimePubkeySpkiBase64: trustedKeys.runtime_public_spki_base64,
    trustedKeys,
  });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /--at/i);
});