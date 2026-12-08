#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPubkeySpkiBase64 } from "../src/load-pubkey.mjs";
import { parseJsonStrict } from "../src/parse-json-strict.mjs";
import { verifyFixtureBundle } from "../src/verify-bundle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = resolve(__dirname, "../fixtures");
const defaultTrustedKeys = join(fixturesDir, "trusted-keys.public.json");

const ALL_FIXTURES = [
  "case-1-executed.json",
  "case-2-deny.json",
  "case-3-expired-unfulfilled.json",
  "case-pending.json",
  "edge-indeterminate.json",
  "edge-auth-reuse-detect.json",
  "edge-digest-mismatch.json",
  "case-untrusted-runtime-key.json",
];

function printUsage() {
  console.error(`Usage:
  effectum-oxdeai-verify [--all | <fixture.json>...]
    [--trusted-keys <path>] [--issuer-pubkey <path|pem|b64>]
    [--runtime-pubkey <path|pem|b64>] [--at <unix_seconds>]`);
}

function parseArgs(argv) {
  const paths = [];
  let all = false;
  let trustedKeysPath = defaultTrustedKeys;
  let issuerPubkeyArg;
  let runtimePubkeyArg;
  let atOverride;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--all") {
      all = true;
      continue;
    }
    if (arg === "--trusted-keys") {
      trustedKeysPath = resolve(argv[++i]);
      continue;
    }
    if (arg === "--issuer-pubkey") {
      issuerPubkeyArg = argv[++i];
      continue;
    }
    if (arg === "--runtime-pubkey") {
      runtimePubkeyArg = argv[++i];
      continue;
    }
    if (arg === "--at") {
      atOverride = Number(argv[++i]);
      if (!Number.isInteger(atOverride)) {
        throw new Error("--at must be an integer unix timestamp in seconds");
      }
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`unknown option ${arg}`);
    }
    paths.push(resolve(arg));
  }

  if (all) {
    for (const name of ALL_FIXTURES) paths.push(join(fixturesDir, name));
  }

  return { paths, trustedKeysPath, issuerPubkeyArg, runtimePubkeyArg, atOverride };
}

async function loadFixture(path) {
  const raw = await readFile(path, "utf8");
  return parseJsonStrict(raw);
}

async function loadTrustedKeys(path, issuerPubkeyArg, runtimePubkeyArg) {
  const trustedRaw = await readFile(path, "utf8");
  const trustedKeys = JSON.parse(trustedRaw);
  const issuerPubkeySpkiBase64 = issuerPubkeyArg
    ? await loadPubkeySpkiBase64(issuerPubkeyArg)
    : trustedKeys.issuer_public_spki_base64 ?? trustedKeys.oxdeai_public_spki_base64;
  const runtimePubkeySpkiBase64 = runtimePubkeyArg
    ? await loadPubkeySpkiBase64(runtimePubkeyArg)
    : trustedKeys.runtime_public_spki_base64 ?? trustedKeys.effectum_public_spki_base64;
  return { trustedKeys, issuerPubkeySpkiBase64, runtimePubkeySpkiBase64 };
}

async function main() {
  let config;
  try {
    config = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    printUsage();
    process.exit(2);
  }

  if (config.paths.length === 0) {
    printUsage();
    process.exit(2);
  }

  const { trustedKeys, issuerPubkeySpkiBase64, runtimePubkeySpkiBase64 } = await loadTrustedKeys(
    config.trustedKeysPath,
    config.issuerPubkeyArg,
    config.runtimePubkeyArg,
  );

  let failed = 0;
  for (const path of config.paths) {
    const bundle = await loadFixture(path);
    const expectFail = bundle.expect?.should_fail_verification === true;
    const at = config.atOverride ?? bundle.at;
    const result = verifyFixtureBundle(bundle, {
      at,
      issuerPubkeySpkiBase64,
      runtimePubkeySpkiBase64,
      trustedKeys,
    });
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