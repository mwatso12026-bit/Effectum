import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createPublicKey } from "node:crypto";

const PEM_SPKI_RE = /-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/;
const PEM_PKCS8_RE = /-----BEGIN (?:PRIVATE KEY|RSA PRIVATE KEY)-----/;

/** @returns {Promise<string>} SPKI DER base64 */
export async function loadPubkeySpkiBase64(input) {
  const trimmed = input.trim();
  if (existsSync(trimmed)) {
    const raw = await readFile(trimmed, "utf8");
    return normalizePubkeyMaterial(raw);
  }
  if (trimmed.startsWith("{")) {
    return normalizePubkeyMaterial(trimmed);
  }
  return normalizePubkeyMaterial(trimmed);
}

function normalizePubkeyMaterial(raw) {
  const text = raw.trim();
  if (text.startsWith("{")) {
    const obj = JSON.parse(text);
    const b64 =
      obj.issuer_public_spki_base64 ??
      obj.runtime_public_spki_base64 ??
      obj.oxdeai_public_spki_base64 ??
      obj.effectum_public_spki_base64 ??
      obj.public_spki_base64 ??
      obj.spki_base64;
    if (!b64) {
      throw new Error("trusted-keys JSON missing a public SPKI base64 field");
    }
    assertValidSpki(b64);
    return b64;
  }
  if (PEM_SPKI_RE.test(text)) {
    if (PEM_PKCS8_RE.test(text) && !PEM_SPKI_RE.test(text)) {
      throw new Error("refusing private key material where a public key is required");
    }
    const key = createPublicKey(text);
    return key.export({ format: "der", type: "spki" }).toString("base64");
  }
  assertValidSpki(text);
  return text;
}

function assertValidSpki(b64) {
  try {
    createPublicKey({
      format: "der",
      type: "spki",
      key: Buffer.from(b64, "base64"),
    });
  } catch {
    throw new Error("invalid Ed25519 SPKI base64 public key");
  }
}