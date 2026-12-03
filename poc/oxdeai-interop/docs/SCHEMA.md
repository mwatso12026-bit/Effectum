# OxDeAI x Effectum PoC schemas

## AuthorizationV1 (OxDeAI ALLOW)

Ed25519-signed artifact. Required fields in PoC fixtures:

| Field | Type | Notes |
|-------|------|--------|
| `auth_id` | string | Unique authorization id |
| `issuer` | string | OxDeAI issuer id |
| `decision` | `"ALLOW"` | |
| `intent_hash` | string (64 hex) | SHA-256 of `canonicalization-v1(action)` |
| `issued_at` | number | Unix seconds |
| `expiry` | number | Unix seconds |
| `signature` | string (base64) | Ed25519 over canonical JSON of all other fields |

Optional fields (full OxDeAI proposal; not all in every fixture yet):

| Field | Type |
|-------|------|
| `audience` | string |
| `state_hash` | string |
| `policy_id` | string |
| `kid` | string |
| `nonce` | string |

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

Ed25519-signed (`effectum_signature`) under the runtime public key in the fixture bundle.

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

When `outcome` is `EXECUTED`, the verifier requires `executed_digest === intent_hash` (authorized action bytes match executed action bytes under `canonicalization-v1`). A mismatch indicates the action changed after authorization.

## Fixture bundle

Top-level JSON passed to the verifier:

- `case_id`, `expect`, `keys` (trusted SPKI base64 public keys)
- ALLOW cases: `authorization`, optional `execution_records`, optional `merkle_entries`
- DENY cases: `deny_decision`, no `execution_records`