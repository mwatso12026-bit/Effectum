import { createHash } from "node:crypto";
import { canonicalJSON } from "./canonical-json.mjs";

export const GENESIS = "0".repeat(64);

export function hashPayload(prevHash, payload) {
  const body = prevHash + canonicalJSON(payload);
  return createHash("sha256").update(body).digest("hex");
}

export function verifyMerkleChain(entries) {
  let prev = GENESIS;
  for (const entry of entries) {
    if (entry.prevHash !== prev) {
      return { ok: false, reason: `prevHash mismatch at index ${entry.index}` };
    }
    const expected = hashPayload(prev, entry.payload);
    if (expected !== entry.stepHash) {
      return { ok: false, reason: `stepHash mismatch at index ${entry.index}` };
    }
    prev = entry.stepHash;
  }
  return { ok: true, logRoot: prev };
}