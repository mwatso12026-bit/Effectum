import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { verifyMerkleChain } from "../src/merkle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures");

test("audit-lite verifies case-1 merkle chain", () => {
  const bundle = JSON.parse(readFileSync(join(fixturesDir, "case-1-executed.json"), "utf8"));
  const chain = verifyMerkleChain(bundle.merkle_entries);
  assert.equal(chain.ok, true);
  assert.equal(bundle.execution_records[0].log_root, chain.logRoot);
});