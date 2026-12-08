import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { verifyFixtureBundle } from "../src/verify-bundle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures");

function load(name) {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8"));
}

test("case fixtures verify", () => {
  for (const name of [
    "case-1-executed.json",
    "case-2-deny.json",
    "case-3-expired-unfulfilled.json",
    "edge-indeterminate.json",
  ]) {
    const bundle = load(name);
    const result = verifyFixtureBundle(bundle);
    assert.equal(result.ok, true, `${name}: ${result.reason ?? ""}`);
  }
});

test("auth reuse fixture fails closed", () => {
  const bundle = load("edge-auth-reuse-detect.json");
  const result = verifyFixtureBundle(bundle);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /reuse/i);
});

test("digest mismatch fixture fails closed", () => {
  const bundle = load("edge-digest-mismatch.json");
  const result = verifyFixtureBundle(bundle);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /executed_digest must equal intent_hash/i);
});