import { createHash } from "node:crypto";
import { canonicalJSON } from "./canonical-json.mjs";

const DISPATCH_OUTCOMES = new Set(["EXECUTED", "INDETERMINATE"]);

export { DISPATCH_OUTCOMES };

/** Digest of execution record fields (excludes signatures and chain head pointer). */
export function digestExecutionRecord(record) {
  const { effectum_signature: _sig, log_root: _root, ...unsigned } = record;
  return createHash("sha256").update(canonicalJSON(unsigned)).digest("hex");
}

export function digestBindingViolatesIntent(record) {
  if (!DISPATCH_OUTCOMES.has(record.outcome)) {
    return false;
  }
  return record.executed_digest !== record.intent_hash;
}