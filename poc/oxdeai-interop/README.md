# OxDeAI x Effectum interop PoC (MIT)

Standalone **fixtures** and **offline verifier** for [OxDeAI discussion #441](https://github.com/orgs/oxdeai/discussions/441).

- Does **not** require Effectum Pro.
- Validates Ed25519-signed OxDeAI `AuthorizationV1`, Effectum execution records, Merkle chain head (`log_root`), and `auth_id` / `intent_hash` bindings.

## Quick start

```bash
cd poc/oxdeai-interop
npm test
node bin/effectum-oxdeai-verify.mjs --all
```

## Regenerate fixtures (deterministic keys embedded in output)

```bash
npm run bootstrap-fixtures
npm test
```

`fixtures/keys.TEST-ONLY.json` is for dev regeneration only — do not use those keys in production.

## Schema

See [docs/SCHEMA.md](./docs/SCHEMA.md) for ALLOW / unsigned DENY / execution record fields, optional OxDeAI attributes, and Case 1 `executed_digest` binding.

**Cases:** `fixtures/case-*.json` and `fixtures/edge-*.json` (including negative edges for auth reuse and digest mismatch).

## CI

Root workflow `.github/workflows/oxdeai-poc-verify.yml` runs `npm test` in this directory on every PR.