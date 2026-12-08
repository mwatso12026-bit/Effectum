import { canonicalJSON } from "./canonical-json.mjs";
import { verifyEd25519 } from "./crypto-ed25519.mjs";
import { verifyMerkleChain } from "./merkle.mjs";

const AUTH_REQUIRED = [
  "auth_id",
  "issuer",
  "audience",
  "decision",
  "intent_hash",
  "state_hash",
  "policy_id",
  "issued_at",
  "expiry",
  "kid",
  "nonce",
  "signature",
];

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

function validateAuthorizationV1(authorization) {
  for (const field of AUTH_REQUIRED) {
    if (field === "signature") continue;
    if (authorization[field] == null || authorization[field] === "") {
      return { ok: false, reason: `authorization missing required field ${field}` };
    }
  }
  if (authorization.decision !== "ALLOW" && authorization.decision !== "DENY") {
    return { ok: false, reason: "authorization decision must be ALLOW or DENY" };
  }
  if (!authorization.signature) {
    return { ok: false, reason: "authorization missing signature" };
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

function resolveTrustedKeys(bundle, options) {
  const issuer =
    options.issuerPubkeySpkiBase64 ??
    options.trustedKeys?.issuer_public_spki_base64 ??
    options.trustedKeys?.oxdeai_public_spki_base64;
  const runtime =
    options.runtimePubkeySpkiBase64 ??
    options.trustedKeys?.runtime_public_spki_base64 ??
    options.trustedKeys?.effectum_public_spki_base64;

  if (bundle.keys) {
    const bundleIssuer = bundle.keys.oxdeai_public_spki_base64;
    const bundleRuntime = bundle.keys.effectum_public_spki_base64;
    if (issuer && bundleIssuer && bundleIssuer !== issuer) {
      return { ok: false, reason: "bundle embeds issuer key that does not match trusted --issuer-pubkey" };
    }
    if (runtime && bundleRuntime && bundleRuntime !== runtime) {
      return { ok: false, reason: "bundle embeds runtime key that does not match trusted --runtime-pubkey" };
    }
  }

  return { ok: true, issuer, runtime };
}

function resolveClock(bundle, options) {
  const at = options.at ?? bundle.at;
  if (at == null || !Number.isInteger(at)) {
    return { ok: false, reason: "verification clock required (--at or fixture at)" };
  }
  return { ok: true, at };
}

function evaluateTemporal(authorization, at, hasRecords, expect) {
  if (at < authorization.issued_at) {
    return { ok: false, reason: "authorization not yet valid at verification time" };
  }
  const expired = at >= authorization.expiry;
  if (!hasRecords) {
    if (expect?.unfulfilled === true) {
      if (!expired) return { ok: false, reason: "expected expired unfulfilled authorization" };
      return { ok: true, phase: "expired_unfulfilled" };
    }
    if (expect?.pending === true) {
      if (expired) return { ok: false, reason: "expected pending authorization but authorization expired" };
      return { ok: true, phase: "pending" };
    }
    return { ok: false, reason: "ALLOW without execution records requires expect.pending or expect.unfulfilled" };
  }
  if (expired) {
    return { ok: false, reason: "authorization expired before execution at verification time" };
  }
  return { ok: true, phase: "active" };
}

/**
 * @param {object} bundle
 * @param {{
 *   at?: number,
 *   issuerPubkeySpkiBase64?: string,
 *   runtimePubkeySpkiBase64?: string,
 *   trustedKeys?: { issuer_public_spki_base64?: string, runtime_public_spki_base64?: string }
 * }} options
 */
export function verifyFixtureBundle(bundle, options = {}) {
  const { case_id, expect, authorization, deny_decision, execution_records, merkle_entries } =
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

  const shape = validateAuthorizationV1(authorization);
  if (!shape.ok) return { ok: false, case_id, reason: shape.reason };

  const keys = resolveTrustedKeys(bundle, options);
  if (!keys.ok) return { ok: false, case_id, reason: keys.reason };
  if (!keys.issuer) {
    return { ok: false, case_id, reason: "trusted OxDeAI issuer public key required (--issuer-pubkey)" };
  }

  const clock = resolveClock(bundle, options);
  if (!clock.ok) return { ok: false, case_id, reason: clock.reason };

  const authSig = verifyOxDeAISignature(authorization, keys.issuer);
  if (!authSig.ok) return { ok: false, case_id, reason: authSig.reason };

  if (authorization.decision === "DENY") {
    return { ok: false, case_id, reason: "DENY must use deny_decision, not signed authorization" };
  }

  const hasRecords = Boolean(execution_records?.length);
  const temporal = evaluateTemporal(authorization, clock.at, hasRecords, expect);
  if (!temporal.ok) return { ok: false, case_id, reason: temporal.reason };
  if (!hasRecords) {
    return { ok: true, case_id, phase: temporal.phase };
  }

  if (!keys.runtime) {
    return { ok: false, case_id, reason: "trusted Effectum runtime public key required (--runtime-pubkey)" };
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

    const recSig = verifyEffectumRecordSignature(record, keys.runtime);
    if (!recSig.ok) return { ok: false, case_id, reason: recSig.reason };

    if (authIds.has(record.auth_id) && expect?.allow_auth_reuse !== true) {
      return { ok: false, case_id, reason: "duplicate auth_id reuse detected" };
    }
    authIds.add(record.auth_id);

    if (record.outcome === "EXECUTED" && record.executed_digest !== record.intent_hash) {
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

  return { ok: true, case_id, phase: temporal.phase };
}