import { createPublicKey, verify } from "node:crypto";

export function verifyEd25519(publicKeySpkiBase64, messageUtf8, signatureBase64) {
  const key = createPublicKey({
    format: "der",
    type: "spki",
    key: Buffer.from(publicKeySpkiBase64, "base64"),
  });
  return verify(
    null,
    Buffer.from(messageUtf8, "utf8"),
    key,
    Buffer.from(signatureBase64, "base64"),
  );
}