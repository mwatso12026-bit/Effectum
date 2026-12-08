# OxDeAI x Effectum interop PoC (MIT)

Standalone **fixtures** and **offline verifier** for [OxDeAI discussion #441](https://github.com/oxdeai/oxdeai/discussions/441).

- Does **not** require Effectum Pro.
- Validates Ed25519-signed OxDeAI `AuthorizationV1`, Effectum execution records, Merkle chain head (`log_root`), temporal state (`at`), and `auth_id` / `intent_hash` bindings.
- Uses external trusted keys (`--issuer-pubkey`, `--runtime-pubkey`, or `fixtures/trusted-keys.public.json`); never trusts runtime keys embedded only inside a bundle (`case-untrusted-runtime-key`).
- Implements `canonicalization-v1` rules aligned with [oxdeai/oxdeai#435](https://github.com/oxdeai/oxdeai/issues/435).

## Quick start

```bash
cd poc/oxdeai-interop
npm test
node bin/effectum-oxdeai-verify.mjs --all
```

Deterministic clock (global override):

```bash
node bin/effectum-oxdeai-verify.mjs fixtures/case-3-expired-unfulfilled.json --at 1764010000
```

## Regenerate fixtures (deterministic keys in `keys.TEST-ONLY.json`)

```bash
npm run bootstrap-fixtures
npm test
```

`fixtures/keys.TEST-ONLY.json` is for dev regeneration only — do not use those keys in production.

Public verification keys: `fixtures/trusted-keys.public.json`.

## Vector pinning

[`vector-pin.json`](./vector-pin.json) pins the referenced `oxdeai` commit (`e288167` baseline used across independent verifier work), links to [#435](https://github.com/oxdeai/oxdeai/issues/435) canonicalization vectors and [oxdeai PR #15](https://github.com/oxdeai/oxdeai/pull/15) normative fixtures. Re-run `npm run bootstrap-fixtures` to refresh per-fixture SHA-256 entries after fixture edits.

## Schema

See [docs/SCHEMA.md](./docs/SCHEMA.md) for ALLOW / unsigned DENY / execution record fields and `AuthorizationV1` verification inputs.

**Cases:** `fixtures/case-*.json` and `fixtures/edge-*.json` (including negative edges for auth reuse, digest mismatch, and untrusted runtime keys).

## CI

Root workflow `.github/workflows/oxdeai-poc-verify.yml` runs `npm test` in this directory on every PR.