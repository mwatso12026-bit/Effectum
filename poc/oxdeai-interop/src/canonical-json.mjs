const SAFE_INT_MIN = -9007199254740991;
const SAFE_INT_MAX = 9007199254740991;

function compareUtf8Keys(a, b) {
  return Buffer.from(a, "utf8").compare(Buffer.from(b, "utf8"));
}

/** Stable JSON for hashing (canonicalization-v1). */
export function canonicalJSON(value) {
  return JSON.stringify(sortKeys(assertCanonicalizable(value)));
}

function assertCanonicalizable(value) {
  canonicalizeValue(value);
  return value;
}

function canonicalizeValue(value) {
  if (value === null) return;
  const t = typeof value;
  if (t === "string" || t === "boolean") return;
  if (t === "number") {
    if (!Number.isFinite(value)) throw new Error("FLOAT_NOT_ALLOWED");
    if (!Number.isInteger(value)) throw new Error("FLOAT_NOT_ALLOWED");
    if (value < SAFE_INT_MIN || value > SAFE_INT_MAX) throw new Error("UNSAFE_INTEGER_NUMBER");
    return;
  }
  if (t === "bigint") throw new Error("UNSUPPORTED_TYPE");
  if (Array.isArray(value)) {
    for (const el of value) canonicalizeValue(el);
    return;
  }
  if (t === "object") {
    for (const key of Object.keys(value)) {
      if (key === "ts") {
        const ts = value[key];
        if (typeof ts !== "number" || !Number.isInteger(ts) || ts < SAFE_INT_MIN || ts > SAFE_INT_MAX) {
          throw new Error("INVALID_TIMESTAMP");
        }
      }
      canonicalizeValue(value[key]);
    }
    return;
  }
  throw new Error("UNSUPPORTED_TYPE");
}

function sortKeys(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sortKeys);
  const obj = value;
  const sorted = {};
  for (const key of Object.keys(obj).sort(compareUtf8Keys)) {
    sorted[key] = sortKeys(obj[key]);
  }
  return sorted;
}

export { compareUtf8Keys, SAFE_INT_MIN, SAFE_INT_MAX };