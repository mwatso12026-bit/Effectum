import { createPublicKey, verify } from "node:crypto";
import { canonicalJSON } from "./canonical-json.mjs";

const AUTH_V1_DOMAIN = "OXDEAI_AUTH_V1";

export function authorizationSigningPayload(auth) {
  const payload = {
    auth_id: auth.auth_id,
    issuer: auth.issuer,
    audience: auth.audience,
    intent_hash: auth.intent_hash,
    state_hash: auth.state_hash,
    policy_id: auth.policy_id,
    decision: auth.decision,
    issued_at: auth.issued_at,
    expiry: auth.expiry,
    alg: auth.alg,
    kid: auth.kid,
  };
  if (auth.version !== undefined) payload.version = auth.version;
  if (auth.nonce !== undefined) payload.nonce = auth.nonce;
  if (auth.capability !== undefined) payload.capability = auth.capability;
  return payload;
}

function signatureInput(domain, payload) {
  return Buffer.concat([
    Buffer.from(`${domain}\n`, "utf8"),
    Buffer.from(canonicalJSON(payload), "utf8"),
  ]);
}

function canonicalSignatureBytes(encoded) {
  if (typeof encoded !== "string" || encoded.length === 0) return null;
  const std = Buffer.from(encoded, "base64");
  if (std.length === 64 && std.toString("base64") === encoded) return std;
  const url = Buffer.from(encoded, "base64url");
  if (url.length === 64 && url.toString("base64url") === encoded) return url;
  return null;
}

export function verifyOxDeAIAuthorizationSignature(authorization, publicKeySpkiBase64) {
  if (!authorization.signature) {
    return { ok: false, reason: "authorization missing signature" };
  }
  const sigBytes = canonicalSignatureBytes(
    typeof authorization.signature === "string" ? authorization.signature : "",
  );
  if (!sigBytes) {
    return { ok: false, reason: "invalid OxDeAI authorization signature" };
  }
  const payload = authorizationSigningPayload(authorization);
  const message = signatureInput(AUTH_V1_DOMAIN, payload);
  const key = createPublicKey({
    format: "der",
    type: "spki",
    key: Buffer.from(publicKeySpkiBase64, "base64"),
  });
  const valid = verify(null, message, key, sigBytes);
  return valid
    ? { ok: true }
    : { ok: false, reason: "invalid OxDeAI authorization signature" };
}