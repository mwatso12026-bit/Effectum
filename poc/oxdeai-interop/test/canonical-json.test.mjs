import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  canonicalJSON,
  compareUtf8Keys,
  sha256HexFromCanonical,
} from "../src/canonical-json.mjs";
import { parseJsonStrict } from "../src/parse-json-strict.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const vectors = JSON.parse(
  readFileSync(join(__dirname, "../vendor/canonicalization-v1.json"), "utf8"),
);

test("UTF-8 byte order sorts object keys", () => {
  assert.ok(compareUtf8Keys("z", "é") < 0);
  assert.equal(canonicalJSON({ z: 1, é: 2 }), '{"z":1,"é":2}');
});

test("rejects unsafe integers", () => {
  assert.throws(() => canonicalJSON({ n: 9007199254740993 }), /UNSAFE_INTEGER_NUMBER/);
});

test("rejects duplicate keys when parsing fixture JSON", () => {
  assert.throws(() => parseJsonStrict('{"a":1,"a":2}'), /DUPLICATE_KEY/);
});

test("NFC duplicate keys fail closed in strict JSON parse", () => {
  assert.throws(() => parseJsonStrict('{"e\\u0301":1,"\\u00e9":2}'), /DUPLICATE_KEY/);
});

test("NFC duplicate keys fail closed in canonicalJSON", () => {
  assert.throws(
    () => canonicalJSON({ "e\u0301": 1, "\u00e9": 2 }),
    /DUPLICATE_KEY/,
  );
});

test("canonical JSON emits NFC string values", () => {
  assert.equal(canonicalJSON({ text: "e\u0301" }), '{"text":"é"}');
});

test("oxdeai canonicalization-v1 vectors", () => {
  for (const vector of vectors) {
    if (vector.status === "ok") {
      assert.equal(
        canonicalJSON(vector.input),
        vector.expected_canonical_json,
        vector.id,
      );
      assert.equal(
        sha256HexFromCanonical(vector.input),
        vector.expected_sha256,
        `${vector.id} sha256`,
      );
      continue;
    }
    assert.throws(
      () => canonicalJSON(vector.input),
      (err) => err.message === vector.expected_error,
      vector.id,
    );
  }
});