#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyFixtureBundle } from "../src/verify-bundle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = resolve(__dirname, "../fixtures");

async function loadFixture(path) {
  const raw = await readFile(path, "utf8");
  return JSON.parse(raw);
}

async function main() {
  const args = process.argv.slice(2);
  const paths = [];
  if (args.includes("--all")) {
    const names = [
      "case-1-executed.json",
      "case-2-deny.json",
      "case-3-expired-unfulfilled.json",
      "edge-indeterminate.json",
      "edge-auth-reuse-detect.json",
      "edge-digest-mismatch.json",
    ];
    for (const name of names) paths.push(join(fixturesDir, name));
  } else {
    for (const arg of args) {
      paths.push(resolve(arg));
    }
  }

  if (paths.length === 0) {
    console.error("Usage: effectum-oxdeai-verify <fixture.json>... | --all");
    process.exit(2);
  }

  let failed = 0;
  for (const path of paths) {
    const bundle = await loadFixture(path);
    const expectFail = bundle.expect?.should_fail_verification === true;
    const result = verifyFixtureBundle(bundle);
    if (expectFail) {
      if (!result.ok) {
        console.log(`OK  ${result.case_id} (expected verification failure) (${path})`);
      } else {
        console.error(`FAIL ${result.case_id}: expected verification to fail (${path})`);
        failed += 1;
      }
      continue;
    }
    if (result.ok) {
      console.log(`OK  ${result.case_id} (${path})`);
    } else {
      console.error(`FAIL ${result.case_id}: ${result.reason} (${path})`);
      failed += 1;
    }
  }
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});