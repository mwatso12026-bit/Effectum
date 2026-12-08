#!/usr/bin/env node
/**
 * MIT audit-lite: Merkle chain integrity only (no spot replay).
 * Teaser for Effectum Pro full audit CLI on real agent job logs.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseJsonStrict } from "../src/parse-json-strict.mjs";
import { verifyMerkleChain } from "../src/merkle.mjs";

async function loadEntries(path) {
  const raw = await readFile(path, "utf8");
  const data = parseJsonStrict(raw);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.merkle_entries)) return data.merkle_entries;
  throw new Error("expected merkle_entries array or JSON array of entries");
}

async function main() {
  const path = resolve(process.argv[2] ?? "fixtures/case-1-executed.json");
  const entries = await loadEntries(path);
  const chain = verifyMerkleChain(entries);
  if (!chain.ok) {
    console.error(`FAIL: ${chain.reason}`);
    process.exit(1);
  }
  const head = entries.at(-1)?.stepHash ?? chain.logRoot;
  console.log(`OK  Merkle integrity (${entries.length} step(s)); log_root=${head}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});