# OxDeAI x Effectum interop PoC (MIT)

Standalone **fixtures** and **offline verifier** for [0xdeai/oxdeal#141](https://github.com/0xdeai/oxdeal/discussions/141).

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

## Schema (summary)

**Authorization (OxDeAI):** `auth_id`, `issuer`, `decision`, `intent_hash`, `issued_at` / `expiry` or `evaluated_at`, `signature`.

**Execution record (Effectum PoC):** `record_id`, `auth_id`, `intent_hash`, `executed_digest`, `outcome`, timestamps, `log_root`, `effectum_signature`.

**Cases:** see `fixtures/case-*.json` and `edge-*.json`.

## CI

Root workflow `.github/workflows/oxdeai-poc-verify.yml` runs `npm test` in this directory on every PR.