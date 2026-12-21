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
  "edge-indeterminate-digest-mismatch.json",
  "edge-auth-reuse-detect.json",
  "edge-auth-reuse-split-b.json",
  "edge-digest-mismatch.json",
  "case-untrusted-runtime-key.json",
];

function printUsage() {
  console.error(`Usage:
  effectum-oxdeai-verify --all
    [--trusted-keys <path>] [--issuer-pubkey <path|pem|b64>]
    [--runtime-pubkey <path|pem|b64>] [--audience <string>] [--at <unix_seconds>] [--allow-auth-reuse]

  (Test only: --allow-auth-reuse permits duplicate auth_id within one bundle.)

  effectum-oxdeai-verify <fixture.json>...
    --trusted-keys <path> | (--issuer-pubkey ... [--runtime-pubkey ...])
    --at <unix_seconds>`);
}

function parseArgs(argv) {
  const paths = [];
  let all = false;
  let trustedKeysPath;
  let issuerPubkeyArg;
  let runtimePubkeyArg;
  let atOverride;
  let allowAuthReuse = false;
  let audience;
  let sawTrustedKeysOpt = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--all") {
      all = true;
      continue;
    }
    if (arg === "--trusted-keys") {
      trustedKeysPath = resolve(argv[++i]);
      sawTrustedKeysOpt = true;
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
    if (arg === "--audience") {
      audience = argv[++i];
      continue;
    }
    if (arg === "--allow-auth-reuse") {
      allowAuthReuse = true;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`unknown option ${arg}`);
    }
    paths.push(resolve(arg));
  }

  if (all) {
    for (const name of ALL_FIXTURES) paths.push(join(fixturesDir, name));
    if (!trustedKeysPath && !sawTrustedKeysOpt) {
      trustedKeysPath = defaultTrustedKeys;
    }
  }

  if (all && audience == null) {
    audience = "effectum-runtime-poc";
  }

  return { paths, all, trustedKeysPath, issuerPubkeyArg, runtimePubkeyArg, atOverride, allowAuthReuse, audience };
}

async function loadFixture(path) {
  const raw = await readFile(path, "utf8");
  return parseJsonStrict(raw);
}

async function loadTrustedKeys(trustedKeysPath, issuerPubkeyArg, runtimePubkeyArg) {
  let trustedKeys = {};
  if (trustedKeysPath) {
    const trustedRaw = await readFile(trustedKeysPath, "utf8");
    trustedKeys = JSON.parse(trustedRaw);
  }
  const issuerPubkeySpkiBase64 = issuerPubkeyArg
    ? await loadPubkeySpkiBase64(issuerPubkeyArg)
    : trustedKeys.issuer_public_spki_base64 ?? trustedKeys.oxdeai_public_spki_base64;
  const runtimePubkeySpkiBase64 = runtimePubkeyArg
    ? await loadPubkeySpkiBase64(runtimePubkeyArg)
    : trustedKeys.runtime_public_spki_base64 ?? trustedKeys.effectum_public_spki_base64;
  return { trustedKeys, issuerPubkeySpkiBase64, runtimePubkeySpkiBase64 };
}

function requireTrustOutsideAll(config) {
  if (config.all) return;
  if (!config.trustedKeysPath && !config.issuerPubkeyArg && !config.runtimePubkeyArg) {
    throw new Error(
      "trusted keys required outside --all: pass --trusted-keys and/or --issuer-pubkey / --runtime-pubkey",
    );
  }
  if (config.atOverride === undefined) {
    throw new Error("--at <unix_seconds> is required outside --all");
  }
  if (!config.audience) {
    throw new Error("--audience <string> is required outside --all");
  }
}

async function main() {
  let config;
  try {
    config = parseArgs(process.argv.slice(2));
    requireTrustOutsideAll(config);
  } catch (err) {
    console.error(err.message);
    printUsage();
    process.exit(2);
  }

  if (config.paths.length === 0) {
    printUsage();
    process.exit(2);
  }

  let trustedKeys;
  let issuerPubkeySpkiBase64;
  let runtimePubkeySpkiBase64;
  try {
    ({ trustedKeys, issuerPubkeySpkiBase64, runtimePubkeySpkiBase64 } = await loadTrustedKeys(
      config.trustedKeysPath,
      config.issuerPubkeyArg,
      config.runtimePubkeyArg,
    ));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }

  if (!config.all && !issuerPubkeySpkiBase64 && !runtimePubkeySpkiBase64) {
    console.error("missing trusted issuer/runtime keys after loading trust inputs");
    process.exit(2);
  }

  let failed = 0;
  for (const path of config.paths) {
    const bundle = await loadFixture(path);
    const expectFail = bundle.expect?.should_fail_verification === true;
    const at = config.all ? (config.atOverride ?? bundle.at) : config.atOverride;
    if (config.all && at == null && bundle.expect?.deny !== true) {
      console.error(`FAIL ${bundle.case_id ?? path}: fixture missing at timestamp (${path})`);
      failed += 1;
      continue;
    }
    const result = verifyFixtureBundle(bundle, {
      at,
      issuerPubkeySpkiBase64,
      runtimePubkeySpkiBase64,
      trustedKeys,
      allowAuthReuse: config.allowAuthReuse,
      expectedAudience: config.audience,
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