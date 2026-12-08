import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalJSON, compareUtf8Keys } from "../src/canonical-json.mjs";
import { parseJsonStrict } from "../src/parse-json-strict.mjs";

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