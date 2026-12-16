# OxDeAI x Effectum interop PoC (MIT)

Standalone **fixtures** and **offline verifier** for [OxDeAI discussion #441](https://github.com/oxdeai/oxdeai/discussions/441).

[![OxDeAI PoC verify](https://github.com/mwatso12026-bit/Effectum/actions/workflows/oxdeai-poc-verify.yml/badge.svg)](https://github.com/mwatso12026-bit/Effectum/actions/workflows/oxdeai-poc-verify.yml)
[![OxDeAI discussion #441](https://img.shields.io/badge/OxDeAI-%23441-red?style=flat-square)](https://github.com/oxdeai/oxdeai/discussions/441)

[Interop report (Effectum)](./docs/OXDEAI-EFFECTUM-REPORT.md) · OxDeAI normative spec index is on [`oxdeai/oxdeai` `main`](https://github.com/oxdeai/oxdeai/blob/main/SPEC.md) ([docs PR `#15`](https://github.com/oxdeai/oxdeai/pull/15), merged).

- Does **not** require Effectum Pro.
- Validates Ed25519-signed OxDeAI `AuthorizationV1`, Effectum execution records, Merkle chain head (`log_root`), and `auth_id` / `intent_hash` bindings.
- **Runtime verifier stays zero-dependency** (no npm `dependencies`). Dev-only `@oxdeai/core` signs ALLOW fixtures during `npm run bootstrap-fixtures`.
- Uses external trusted keys; never trusts runtime keys embedded only inside a bundle (`case-untrusted-runtime-key`).
- Merkle steps commit execution records via `executionRecordCommit`. ALLOW bundles that contain records require that chain. `auth_id` reuse is enforced **per bundle** (optional test flag `--allow-auth-reuse`, not bundle `expect`). One `resolves_record_id` may close an earlier `INDETERMINATE` record without counting as reuse.
- `expectedAudience` is out of band (`--audience`). `--all` uses `effectum-runtime-poc` when the flag is omitted. `started_at` must fall inside `[issued_at, expiry)`. `--at` distinguishes pending from expired only when there are no execution records.
- Implements `canonicalization-v1` aligned with vendored [OxDeAI vectors](./vendor/canonicalization-v1.json) ([#435](https://github.com/oxdeai/oxdeai/issues/435)).

## Quick start

```bash
cd poc/oxdeai-interop
npm install
npm test
node bin/effectum-oxdeai-verify.mjs --all
npm run verify:temporal-matrix   # repeat at multiple clocks
npm run audit-lite               # Merkle integrity teaser (Pro does full audit)
```

`--all` loads `fixtures/trusted-keys.public.json` and each fixture's `at` timestamp automatically. **Effectum Pro** adds Merkle + spot replay on *your* agent job logs — see the [report](./docs/OXDEAI-EFFECTUM-REPORT.md).

## Single-fixture verification (fail-closed)

Outside `--all`, trusted keys and `--at` are **required**:

```bash
node bin/effectum-oxdeai-verify.mjs fixtures/case-1-executed.json --at 1764400100
# fails: missing trusted keys

node bin/effectum-oxdeai-verify.mjs fixtures/case-1-executed.json --trusted-keys fixtures/trusted-keys.public.json
# fails: missing --at

node bin/effectum-oxdeai-verify.mjs fixtures/case-1-executed.json \
  --trusted-keys fixtures/trusted-keys.public.json --at 1764400100
# passes
```

## Regenerate fixtures

```bash
npm run bootstrap-fixtures
npm test
```

`fixtures/keys.TEST-ONLY.json` is dev-only. Public verification keys: `fixtures/trusted-keys.public.json`.

## Vector pinning

[`vector-pin.json`](./vector-pin.json) pins the upstream `oxdeai` commit and SHA-256 of `docs/spec/test-vectors/canonicalization-v1.json`. CI runs every vendored vector in `npm test`.

## Schema

See [docs/SCHEMA.md](./docs/SCHEMA.md).

## CI

`.github/workflows/oxdeai-poc-verify.yml` runs `npm install`, `npm test`, `--all`, `verify:temporal-matrix`, and `audit-lite` on every PR.