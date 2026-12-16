#!/usr/bin/env node
/**
 * Repeat verifier runs at multiple clocks (conformance loop for OxDeAI #441).
 * Pro owns Merkle + spot replay on real agent logs; this exercises fixture temporal edges.
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const bin = join(root, "bin/effectum-oxdeai-verify.mjs");
const fixtures = join(root, "fixtures");
const trusted = join(fixtures, "trusted-keys.public.json");

function run(args, label) {
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: root,
    encoding: "utf8",
  });
  const ok = result.status === 0;
  console.log(`${ok ? "OK" : "FAIL"}  ${label}`);
  if (!ok) {
    process.stderr.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
  }
  return ok;
}

let failed = 0;

if (!run(["--all"], "fixture suite (--all, per-fixture at)")) failed += 1;

const cases = [
  {
    label: "case-1 active window",
    args: [
      join(fixtures, "case-1-executed.json"),
      "--trusted-keys",
      trusted,
      "--audience",
      "effectum-runtime-poc",
      "--at",
      "1764400100",
    ],
    expectOk: true,
  },
  {
    label: "case-1 before issued_at (fail closed)",
    args: [
      join(fixtures, "case-1-executed.json"),
      "--trusted-keys",
      trusted,
      "--audience",
      "effectum-runtime-poc",
      "--at",
      "1764399000",
    ],
    expectOk: false,
  },
  {
    label: "case-3 expired unfulfilled",
    args: [
      join(fixtures, "case-3-expired-unfulfilled.json"),
      "--trusted-keys",
      trusted,
      "--audience",
      "effectum-runtime-poc",
      "--at",
      "1764010000",
    ],
    expectOk: true,
  },
  {
    label: "case-pending inside window",
    args: [
      join(fixtures, "case-pending.json"),
      "--trusted-keys",
      trusted,
      "--audience",
      "effectum-runtime-poc",
      "--at",
      "1764400100",
    ],
    expectOk: true,
  },
];

for (const c of cases) {
  const result = spawnSync(process.execPath, [bin, ...c.args], {
    cwd: root,
    encoding: "utf8",
  });
  const ok = (result.status === 0) === c.expectOk;
  console.log(`${ok ? "OK" : "FAIL"}  temporal matrix: ${c.label}`);
  if (!ok) {
    process.stderr.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    failed += 1;
  }
}

process.exit(failed > 0 ? 1 : 0);