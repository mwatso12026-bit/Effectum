import { createHash, generateKeyPairSync, createPrivateKey, sign } from "node:crypto";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { signAuthorizationEd25519 } from "@oxdeai/core";
import { digestExecutionRecord } from "../src/execution-record.mjs";
import { canonicalJSON } from "../src/canonical-json.mjs";
import { hashPayload, GENESIS } from "../src/merkle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures");

const issuer = generateKeyPairSync("ed25519");
const effectum = generateKeyPairSync("ed25519");
const untrustedRuntime = generateKeyPairSync("ed25519");
const issuerPrivatePem = issuer.privateKey.export({ format: "pem", type: "pkcs8" });

function exportSpki(keypair) {
  return keypair.publicKey.export({ format: "der", type: "spki" }).toString("base64");
}

function exportPkcs8(keypair) {
  return keypair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
}

function signPayload(privatePkcs8Base64, payloadObj, fieldToOmit) {
  const copy = { ...payloadObj };
  if (fieldToOmit) delete copy[fieldToOmit];
  const msg = canonicalJSON(copy);
  const key = createPrivateKey({
    format: "der",
    type: "pkcs8",
    key: Buffer.from(privatePkcs8Base64, "base64"),
  });
  return sign(null, Buffer.from(msg, "utf8"), key).toString("base64");
}

const keys = {
  issuer_public_spki_base64: exportSpki(issuer),
  runtime_public_spki_base64: exportSpki(effectum),
  issuer_private_pem: issuerPrivatePem,
  effectum_private_pkcs8_base64: exportPkcs8(effectum),
  untrusted_runtime_public_spki_base64: exportSpki(untrustedRuntime),
  untrusted_runtime_private_pkcs8_base64: exportPkcs8(untrustedRuntime),
};

mkdirSync(fixturesDir, { recursive: true });

const intentHash = "a".repeat(64);
const executedDigest = intentHash;
const tamperedExecutedDigest = "b".repeat(64);
const stateHash = "c".repeat(64);

const authBase = {
  issuer: "oxdeai-test",
  audience: "effectum-runtime-poc",
  decision: "ALLOW",
  intent_hash: intentHash,
  state_hash: stateHash,
  policy_id: "oxdeai-test.policy.demo",
  issued_at: 1_764_400_000,
  expiry: 1_764_408_000,
  kid: "oxdeai-test-kid-1",
  nonce: "nonce-allow-base",
};

function signedAllow(overrides) {
  return signAuthorizationEd25519({ ...authBase, ...overrides }, issuerPrivatePem);
}

const allowAuth = signedAllow({ auth_id: "auth-case-1", nonce: "nonce-case-1" });

function buildMerkleForRecords(records) {
  let prev = GENESIS;
  const entries = [];
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    const stepPayload = {
      stepId: `step-${i + 1}`,
      effectTag: "demo.effect",
      request: { action: "canonicalization-v1", n: i + 1 },
      result: { ok: true },
      stateDigest: record.executed_digest ?? executedDigest,
      executionRecordCommit: {
        record_id: record.record_id,
        auth_id: record.auth_id,
        record_digest: digestExecutionRecord(record),
      },
    };
    const stepHash = hashPayload(prev, stepPayload);
    entries.push({
      index: i,
      stepId: stepPayload.stepId,
      prevHash: prev,
      stepHash,
      payload: stepPayload,
    });
    prev = stepHash;
  }
  return { entries, logRoot: prev };
}

function attachMerkle(signedRecords) {
  const { entries, logRoot } = buildMerkleForRecords(signedRecords);
  const execution_records = signedRecords.map((record) => ({ ...record, log_root: logRoot }));
  return { execution_records, merkle_entries: entries };
}

function signedRecord(record, privatePkcs8Base64) {
  const copy = { ...record };
  copy.effectum_signature = signPayload(privatePkcs8Base64, copy, "effectum_signature");
  return copy;
}

const record1 = signedRecord(
  {
    record_id: "rec-case-1",
    auth_id: allowAuth.auth_id,
    intent_hash: intentHash,
    executed_digest: executedDigest,
    outcome: "EXECUTED",
    started_at: "2026-12-03T12:00:00.000Z",
    completed_at: "2026-12-03T12:00:01.000Z",
  },
  keys.effectum_private_pkcs8_base64,
);

const case1Merkle = attachMerkle([record1]);

writeFileSync(
  join(fixturesDir, "case-1-executed.json"),
  JSON.stringify(
    {
      case_id: "case-1-executed",
      at: 1_764_400_100,
      expect: { outcome: "EXECUTED" },
      authorization: allowAuth,
      ...case1Merkle,
    },
    null,
    2,
  ),
);

writeFileSync(
  join(fixturesDir, "case-2-deny.json"),
  JSON.stringify(
    {
      case_id: "case-2-deny",
      expect: { deny: true },
      deny_decision: {
        decision: "DENY",
        intent_hash: intentHash,
        policy_id: "oxdeai-test.policy.demo",
        reasons: ["policy.denied_by_fixture"],
        evaluated_at: 1_764_400_100,
      },
    },
    null,
    2,
  ),
);

const expiredAuth = signedAllow({
  auth_id: "auth-case-3",
  nonce: "nonce-case-3",
  issued_at: 1_764_000_000,
  expiry: 1_764_008_000,
});

writeFileSync(
  join(fixturesDir, "case-3-expired-unfulfilled.json"),
  JSON.stringify(
    {
      case_id: "case-3-expired-unfulfilled",
      at: 1_764_010_000,
      expect: { unfulfilled: true },
      authorization: expiredAuth,
      execution_records: [],
    },
    null,
    2,
  ),
);

const pendingAuth = signedAllow({
  auth_id: "auth-case-pending",
  nonce: "nonce-case-pending",
});

writeFileSync(
  join(fixturesDir, "case-pending.json"),
  JSON.stringify(
    {
      case_id: "case-pending",
      at: 1_764_400_100,
      expect: { pending: true },
      authorization: pendingAuth,
      execution_records: [],
    },
    null,
    2,
  ),
);

const indetAuth = signedAllow({ auth_id: "auth-edge-indeterminate", nonce: "nonce-indet" });
const indetRecord = signedRecord(
  {
    ...record1,
    record_id: "rec-indeterminate",
    auth_id: indetAuth.auth_id,
    outcome: "INDETERMINATE",
    completed_at: null,
  },
  keys.effectum_private_pkcs8_base64,
);

const indetMerkle = attachMerkle([indetRecord]);

writeFileSync(
  join(fixturesDir, "edge-indeterminate.json"),
  JSON.stringify(
    {
      case_id: "edge-indeterminate",
      at: 1_764_400_100,
      expect: { outcome: "INDETERMINATE" },
      authorization: indetAuth,
      ...indetMerkle,
    },
    null,
    2,
  ),
);

const indetMismatchRecord = signedRecord(
  {
    record_id: "rec-indeterminate-digest-mismatch",
    auth_id: indetAuth.auth_id,
    intent_hash: intentHash,
    executed_digest: tamperedExecutedDigest,
    outcome: "INDETERMINATE",
    started_at: "2026-12-03T12:00:00.000Z",
    completed_at: null,
  },
  keys.effectum_private_pkcs8_base64,
);

writeFileSync(
  join(fixturesDir, "edge-indeterminate-digest-mismatch.json"),
  JSON.stringify(
    {
      case_id: "edge-indeterminate-digest-mismatch",
      at: 1_764_400_100,
      expect: { should_fail_verification: true },
      authorization: indetAuth,
      ...attachMerkle([indetMismatchRecord]),
    },
    null,
    2,
  ),
);

const reuseRecord2 = signedRecord(
  { ...record1, record_id: "rec-reuse-2" },
  keys.effectum_private_pkcs8_base64,
);

const mismatchRecord = signedRecord(
  {
    ...record1,
    record_id: "rec-digest-mismatch",
    executed_digest: tamperedExecutedDigest,
  },
  keys.effectum_private_pkcs8_base64,
);

writeFileSync(
  join(fixturesDir, "edge-digest-mismatch.json"),
  JSON.stringify(
    {
      case_id: "edge-digest-mismatch",
      at: 1_764_400_100,
      expect: { should_fail_verification: true },
      authorization: allowAuth,
      ...attachMerkle([mismatchRecord]),
    },
    null,
    2,
  ),
);

const reuseMerkle = attachMerkle([record1, reuseRecord2]);

writeFileSync(
  join(fixturesDir, "edge-auth-reuse-detect.json"),
  JSON.stringify(
    {
      case_id: "edge-auth-reuse-detect",
      at: 1_764_400_100,
      expect: { should_fail_verification: true },
      authorization: allowAuth,
      ...reuseMerkle,
    },
    null,
    2,
  ),
);

const reuseSplitRecord = signedRecord(
  {
    ...record1,
    record_id: "rec-reuse-split-b",
    started_at: "2026-12-03T12:00:02.000Z",
    completed_at: "2026-12-03T12:00:03.000Z",
  },
  keys.effectum_private_pkcs8_base64,
);

writeFileSync(
  join(fixturesDir, "edge-auth-reuse-split-b.json"),
  JSON.stringify(
    {
      case_id: "edge-auth-reuse-split-b",
      at: 1_764_400_100,
      expect: { outcome: "EXECUTED" },
      authorization: allowAuth,
      ...attachMerkle([reuseSplitRecord]),
    },
    null,
    2,
  ),
);

const untrustedRecord = signedRecord(
  { ...record1, record_id: "rec-untrusted-runtime" },
  keys.untrusted_runtime_private_pkcs8_base64,
);

writeFileSync(
  join(fixturesDir, "case-untrusted-runtime-key.json"),
  JSON.stringify(
    {
      case_id: "case-untrusted-runtime-key",
      at: 1_764_400_100,
      expect: { should_fail_verification: true },
      keys: {
        effectum_public_spki_base64: keys.untrusted_runtime_public_spki_base64,
      },
      authorization: allowAuth,
      ...attachMerkle([untrustedRecord]),
    },
    null,
    2,
  ),
);

writeFileSync(
  join(fixturesDir, "trusted-keys.public.json"),
  JSON.stringify(
    {
      note: "Trusted verification keys for PoC fixtures (public only).",
      issuer_public_spki_base64: keys.issuer_public_spki_base64,
      runtime_public_spki_base64: keys.runtime_public_spki_base64,
    },
    null,
    2,
  ),
);

writeFileSync(
  join(fixturesDir, "keys.TEST-ONLY.json"),
  JSON.stringify(
    {
      warning: "Test keys for regenerating fixtures only. Do not use in production.",
      ...keys,
    },
    null,
    2,
  ),
);

const vectorPath = join(__dirname, "../vendor/canonicalization-v1.json");
const vectorBytes = readFileSync(vectorPath);
const vectorSha256 = createHash("sha256").update(vectorBytes).digest("hex");

writeFileSync(
  join(__dirname, "../vector-pin.json"),
  JSON.stringify(
    {
      oxdeai_repository: "https://github.com/oxdeai/oxdeai",
      oxdeai_commit: "86e05068f215def654551e292e6fe58c1d4a40ec",
      references: {
        effectum_discussion: "https://github.com/oxdeai/oxdeai/discussions/441",
        canonicalization_vectors: "https://github.com/oxdeai/oxdeai/issues/435",
        canonicalization_vectors_changelog:
          "https://github.com/oxdeai/oxdeai/blob/main/docs/spec/test-vectors/CHANGELOG.md",
      },
      sync_notes:
        "Re-pin oxdeai_commit and canonicalization_v1_vectors.sha256 when docs/spec/test-vectors/canonicalization-v1.json changes on oxdeai main.",
      canonicalization_v1_vectors: {
        vendored_path: "vendor/canonicalization-v1.json",
        upstream_path: "docs/spec/test-vectors/canonicalization-v1.json",
        sha256: vectorSha256,
      },
    },
    null,
    2,
  ),
);

console.log("Wrote fixtures to", fixturesDir);