import { generateKeyPairSync, createPrivateKey, sign } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalJSON } from "../src/canonical-json.mjs";
import { hashPayload, GENESIS } from "../src/merkle.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures");

const oxdeai = generateKeyPairSync("ed25519");
const effectum = generateKeyPairSync("ed25519");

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
  oxdeai_public_spki_base64: exportSpki(oxdeai),
  effectum_public_spki_base64: exportSpki(effectum),
  oxdeai_private_pkcs8_base64: exportPkcs8(oxdeai),
  effectum_private_pkcs8_base64: exportPkcs8(effectum),
};

mkdirSync(fixturesDir, { recursive: true });

const intentHash = "a".repeat(64);
const executedDigest = intentHash;
const tamperedExecutedDigest = "b".repeat(64);

const allowAuth = {
  auth_id: "auth-case-1",
  issuer: "oxdeai-test",
  decision: "ALLOW",
  intent_hash: intentHash,
  issued_at: 1_764_400_000,
  expiry: 1_764_408_000,
};
allowAuth.signature = signPayload(keys.oxdeai_private_pkcs8_base64, allowAuth, "signature");

const stepPayload = {
  stepId: "step-1",
  effectTag: "demo.effect",
  request: { action: "canonicalization-v1", n: 1 },
  result: { ok: true },
  stateDigest: executedDigest,
};
const stepHash = hashPayload(GENESIS, stepPayload);
const merkleEntries = [
  {
    index: 0,
    stepId: "step-1",
    prevHash: GENESIS,
    stepHash,
    payload: stepPayload,
  },
];

const record1 = {
  record_id: "rec-case-1",
  auth_id: allowAuth.auth_id,
  intent_hash: intentHash,
  executed_digest: executedDigest,
  outcome: "EXECUTED",
  started_at: "2026-12-03T12:00:00.000Z",
  completed_at: "2026-12-03T12:00:01.000Z",
  log_root: stepHash,
};
record1.effectum_signature = signPayload(keys.effectum_private_pkcs8_base64, record1, "effectum_signature");

writeFileSync(
  join(fixturesDir, "case-1-executed.json"),
  JSON.stringify(
    {
      case_id: "case-1-executed",
      expect: { outcome: "EXECUTED" },
      keys: {
        oxdeai_public_spki_base64: keys.oxdeai_public_spki_base64,
        effectum_public_spki_base64: keys.effectum_public_spki_base64,
      },
      authorization: allowAuth,
      execution_records: [record1],
      merkle_entries: merkleEntries,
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
      keys: {
        oxdeai_public_spki_base64: keys.oxdeai_public_spki_base64,
        effectum_public_spki_base64: keys.effectum_public_spki_base64,
      },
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

const expiredAuth = { ...allowAuth, auth_id: "auth-case-3", expiry: 1_764_000_000 };
expiredAuth.signature = signPayload(keys.oxdeai_private_pkcs8_base64, expiredAuth, "signature");

writeFileSync(
  join(fixturesDir, "case-3-expired-unfulfilled.json"),
  JSON.stringify(
    {
      case_id: "case-3-expired-unfulfilled",
      expect: { unfulfilled: true },
      keys: {
        oxdeai_public_spki_base64: keys.oxdeai_public_spki_base64,
        effectum_public_spki_base64: keys.effectum_public_spki_base64,
      },
      authorization: expiredAuth,
      execution_records: [],
    },
    null,
    2,
  ),
);

const indetAuth = { ...allowAuth, auth_id: "auth-edge-indeterminate" };
const indetRecord = {
  ...record1,
  record_id: "rec-indeterminate",
  auth_id: indetAuth.auth_id,
  outcome: "INDETERMINATE",
  completed_at: null,
};
indetAuth.signature = signPayload(keys.oxdeai_private_pkcs8_base64, indetAuth, "signature");
indetRecord.effectum_signature = signPayload(keys.effectum_private_pkcs8_base64, indetRecord, "effectum_signature");

writeFileSync(
  join(fixturesDir, "edge-indeterminate.json"),
  JSON.stringify(
    {
      case_id: "edge-indeterminate",
      expect: { outcome: "INDETERMINATE" },
      keys: {
        oxdeai_public_spki_base64: keys.oxdeai_public_spki_base64,
        effectum_public_spki_base64: keys.effectum_public_spki_base64,
      },
      authorization: indetAuth,
      execution_records: [indetRecord],
      merkle_entries: merkleEntries,
    },
    null,
    2,
  ),
);

const reuseRecord2 = {
  ...record1,
  record_id: "rec-reuse-2",
};
reuseRecord2.effectum_signature = signPayload(keys.effectum_private_pkcs8_base64, reuseRecord2, "effectum_signature");

const mismatchRecord = {
  ...record1,
  record_id: "rec-digest-mismatch",
  executed_digest: tamperedExecutedDigest,
};
mismatchRecord.effectum_signature = signPayload(
  keys.effectum_private_pkcs8_base64,
  mismatchRecord,
  "effectum_signature",
);

writeFileSync(
  join(fixturesDir, "edge-digest-mismatch.json"),
  JSON.stringify(
    {
      case_id: "edge-digest-mismatch",
      expect: { should_fail_verification: true },
      keys: {
        oxdeai_public_spki_base64: keys.oxdeai_public_spki_base64,
        effectum_public_spki_base64: keys.effectum_public_spki_base64,
      },
      authorization: allowAuth,
      execution_records: [mismatchRecord],
      merkle_entries: merkleEntries,
    },
    null,
    2,
  ),
);

writeFileSync(
  join(fixturesDir, "edge-auth-reuse-detect.json"),
  JSON.stringify(
    {
      case_id: "edge-auth-reuse-detect",
      expect: { allow_auth_reuse: false, should_fail_verification: true },
      keys: {
        oxdeai_public_spki_base64: keys.oxdeai_public_spki_base64,
        effectum_public_spki_base64: keys.effectum_public_spki_base64,
      },
      authorization: allowAuth,
      execution_records: [record1, reuseRecord2],
      merkle_entries: merkleEntries,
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

console.log("Wrote fixtures to", fixturesDir);