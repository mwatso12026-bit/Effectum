# OxDeAI x Effectum PoC schemas

Tracking: [oxdeai/oxdeai#441](https://github.com/oxdeai/oxdeai/discussions/441). Vector pin: [`../vector-pin.json`](../vector-pin.json).

## AuthorizationV1 (OxDeAI ALLOW)

Ed25519-signed artifact verified against a **trusted issuer public key** supplied out-of-band (`--issuer-pubkey` or `fixtures/trusted-keys.public.json`), never inferred from execution bundles alone.

| Field | Type | Notes |
|-------|------|--------|
| `auth_id` | string | Unique authorization id |
| `issuer` | string | OxDeAI issuer id |
| `audience` | string | Intended runtime audience |
| `decision` | `"ALLOW"` | Signed ALLOW only in this PoC (DENY uses `deny_decision`) |
| `intent_hash` | string (64 hex) | SHA-256 of `canonicalization-v1(action)` |
| `state_hash` | string | Authorized state digest |
| `policy_id` | string | Policy reference |
| `issued_at` | number | Unix seconds (safe integer) |
| `expiry` | number | Unix seconds (safe integer) |
| `kid` | string | Issuer key id |
| `nonce` | string | Replay-resistant nonce |
| `alg` | `"Ed25519"` | Signature algorithm |
| `signature` | string (base64) | Ed25519 over `OXDEAI_AUTH_V1` domain + `canonicalization-v1` signing payload |

Verifier clock: each **test fixture** includes `at` (unix seconds) for `--all` runs only. Single-fixture CLI runs must pass explicit `--at`; bundles must not supply their own evaluation clock to the verifier.

## DENY decision record (unsigned)

No authorization artifact is issued. PoC bundles use `deny_decision`:

| Field | Type | Notes |
|-------|------|--------|
| `decision` | `"DENY"` | Required |
| `intent_hash` | string | Required |
| `evaluated_at` | number | Unix seconds |
| `policy_id` | string | Optional |
| `reasons` | string[] | Optional |

Must **not** include `signature`.

## Execution record (Effectum runtime attestation)

Ed25519-signed (`effectum_signature`) under the **trusted runtime public key** supplied out-of-band (`--runtime-pubkey`). The verifier rejects records when the signature does not match that key (`case-untrusted-runtime-key`).

| Field | Type | Notes |
|-------|------|--------|
| `record_id` | string | |
| `auth_id` | string | Must match ALLOW `auth_id` |
| `intent_hash` | string | Must match ALLOW `intent_hash` |
| `executed_digest` | string | SHA-256 of `canonicalization-v1(action actually executed)` |
| `outcome` | enum | `EXECUTED`, `NOT_PRODUCED`, `INDETERMINATE`, `REFUSED` |
| `started_at` | string (ISO-8601) | |
| `completed_at` | string \| null | |
| `log_root` | string | Merkle chain head covering this record |
| `effectum_signature` | string (base64) | |

### Case 1 binding

When `outcome` is `EXECUTED` or `INDETERMINATE`, the verifier requires `executed_digest === intent_hash` (dispatch was authorized for those action bytes). A mismatch indicates the action changed after authorization.

### Merkle `executionRecordCommit`

Each Merkle step payload may include `executionRecordCommit`: `{ record_id, auth_id, record_digest }` where `record_digest` is SHA-256 of the unsigned execution record (all fields except `effectum_signature`). The verifier requires every execution record in the bundle to match a commit in `merkle_entries`. `log_root` on each record must equal the chain head.

### Auth reuse scope

Duplicate `auth_id` within **one** bundle fails unless the CLI passes `--allow-auth-reuse` (test harness only). The bundle field `expect.allow_auth_reuse` is **not** trusted. Reuse across separate bundles is **out of scope** for this PoC verifier.

### Resolution vs reuse (Effectum Pro)

A later **resolution** of an indeterminate dispatch is a new record referencing the earlier `record_id` (continuation), not a second independent dispatch on the same `auth_id`.

## Fixture bundle

Top-level JSON passed to the verifier:

- `case_id`, `expect`, optional `at` (verification clock)
- ALLOW cases: `authorization`, optional `execution_records`, optional `merkle_entries`
- DENY cases: `deny_decision`, no `execution_records`
- Optional legacy `keys` in a bundle are **not** trusted; they may only appear in negative fixtures and must match externally supplied keys or verification fails.

Trusted public keys live in `fixtures/trusted-keys.public.json`.