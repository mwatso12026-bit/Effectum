import { createHash } from "node:crypto";

const SAFE_INT_MIN = -9007199254740991;
const SAFE_INT_MAX = 9007199254740991;

function normalizeString(value) {
  return value.normalize("NFC");
}

function compareUtf8Keys(a, b) {
  return Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function canonicalizeToJson(value) {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(normalizeString(value));
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isInteger(value)) throw new Error("FLOAT_NOT_ALLOWED");
    if (!Number.isSafeInteger(value)) throw new Error("UNSAFE_INTEGER_NUMBER");
    return String(value);
  }
  if (typeof value === "bigint") return JSON.stringify(String(value));
  if (typeof value === "undefined" || typeof value === "function" || typeof value === "symbol") {
    throw new Error("UNSUPPORTED_TYPE");
  }
  if (Array.isArray(value)) return `[${value.map(canonicalizeToJson).join(",")}]`;
  if (isPlainObject(value)) {
    const normalizedEntries = Object.entries(value).map(([k, v]) => [normalizeString(k), v]);
    const seen = new Set();
    for (const [k] of normalizedEntries) {
      if (seen.has(k)) throw new Error("DUPLICATE_KEY");
      seen.add(k);
    }
    const sortedKeys = [...normalizedEntries.map(([k]) => k)].sort(compareUtf8Keys);
    const parts = sortedKeys.map((key) => {
      const entry = normalizedEntries.find(([k]) => k === key);
      if (!entry) throw new Error("KEY_RESOLUTION_FAILED");
      const [, child] = entry;
      if (key === "ts") {
        if (
          typeof child !== "number" ||
          !Number.isInteger(child) ||
          !Number.isSafeInteger(child)
        ) {
          throw new Error("INVALID_TIMESTAMP");
        }
      }
      return `${JSON.stringify(key)}:${canonicalizeToJson(child)}`;
    });
    return `{${parts.join(",")}}`;
  }
  throw new Error("UNSUPPORTED_TYPE");
}

/** Stable JSON for hashing (canonicalization-v1). */
export function canonicalJSON(value) {
  return canonicalizeToJson(value);
}

export function sha256HexFromCanonical(value) {
  return createHash("sha256").update(canonicalJSON(value), "utf8").digest("hex");
}

export { compareUtf8Keys, SAFE_INT_MIN, SAFE_INT_MAX, normalizeString };