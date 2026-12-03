import { canonicalJSON } from "./canonical-json.mjs";
import { verifyEd25519 } from "./crypto-ed25519.mjs";
import { verifyMerkleChain } from "./merkle.mjs";

function stripField(obj, field) {
  const copy = { ...obj };
  delete copy[field];
  return copy;
}

function verifyOxDeAISignature(authorization, publicKeySpkiBase64) {
  const payload = stripField(authorization, "signature");
  const message = canonicalJSON(payload);
  if (!authorization.signature) {
    return { ok: false, reason: "authorization missing signature" };
  }
  const valid = verifyEd25519(publicKeySpkiBase64, message, authorization.signature);
  return valid ? { ok: true } : { ok: false, reason: "invalid OxDeAI authorization signature" };
}

function verifyEffectumRecordSignature(record, publicKeySpkiBase64) {
  const payload = stripField(record, "effectum_signature");
  const message = canonicalJSON(payload);
  if (!record.effectum_signature) {
    return { ok: false, reason: "execution record missing effectum_signature" };
  }
  const valid = verifyEd25519(publicKeySpkiBase64, message, record.effectum_signature);
  return valid ? { ok: true } : { ok: false, reason: "invalid Effectum execution record signature" };
}

function bindingsMatch(authorization, record) {
  if (authorization.auth_id !== record.auth_id) {
    return { ok: false, reason: "auth_id mismatch" };
  }
  if (authorization.intent_hash !== record.intent_hash) {
    return { ok: false, reason: "intent_hash mismatch" };
  }
  return { ok: true };
}

function verifyDenyDecision(denyDecision) {
  if (!denyDecision || denyDecision.decision !== "DENY") {
    return { ok: false, reason: "deny_decision must have decision DENY" };
  }
  if (!denyDecision.intent_hash) {
    return { ok: false, reason: "deny_decision missing intent_hash" };
  }
  if (denyDecision.evaluated_at == null) {
    return { ok: false, reason: "deny_decision missing evaluated_at" };
  }
  if (denyDecision.signature != null) {
    return { ok: false, reason: "DENY decision records must be unsigned" };
  }
  return { ok: true };
}

/** @param {import('./types.js').FixtureBundle} bundle */
export function verifyFixtureBundle(bundle) {
  const { case_id, expect, keys, authorization, deny_decision, execution_records, merkle_entries } =
    bundle;

  if (expect?.deny === true) {
    const deny = verifyDenyDecision(deny_decision);
    if (!deny.ok) return { ok: false, case_id, reason: deny.reason };
    if (execution_records?.length) {
      return { ok: false, case_id, reason: "DENY must not include execution records" };
    }
    return { ok: true, case_id };
  }

  if (!authorization) {
    return { ok: false, case_id, reason: "fixture missing authorization" };
  }

  const authSig = verifyOxDeAISignature(authorization, keys.oxdeai_public_spki_base64);
  if (!authSig.ok) return { ok: false, case_id, reason: authSig.reason };

  if (authorization.decision === "DENY") {
    return { ok: false, case_id, reason: "DENY must use deny_decision, not signed authorization" };
  }

  if (!execution_records?.length) {
    if (expect?.unfulfilled === true) return { ok: true, case_id };
    return { ok: false, case_id, reason: "ALLOW/expect execution requires records" };
  }

  if (merkle_entries?.length) {
    const chain = verifyMerkleChain(merkle_entries);
    if (!chain.ok) return { ok: false, case_id, reason: chain.reason };
    const head = execution_records[0].log_root;
    if (head && head !== chain.logRoot) {
      return { ok: false, case_id, reason: "log_root does not match Merkle chain head" };
    }
  }

  const authIds = new Set();
  for (const record of execution_records) {
    const bind = bindingsMatch(authorization, record);
    if (!bind.ok) return { ok: false, case_id, reason: bind.reason };

    const recSig = verifyEffectumRecordSignature(record, keys.effectum_public_spki_base64);
    if (!recSig.ok) return { ok: false, case_id, reason: recSig.reason };

    if (authIds.has(record.auth_id) && expect?.allow_auth_reuse !== true) {
      return { ok: false, case_id, reason: "duplicate auth_id reuse detected" };
    }
    authIds.add(record.auth_id);

    if (
      record.outcome === "EXECUTED" &&
      record.executed_digest !== record.intent_hash
    ) {
      return {
        ok: false,
        case_id,
        reason: "executed_digest must equal intent_hash when outcome is EXECUTED",
      };
    }
  }

  if (expect?.outcome && execution_records[0].outcome !== expect.outcome) {
    return { ok: false, case_id, reason: `expected outcome ${expect.outcome}` };
  }

  return { ok: true, case_id };
}