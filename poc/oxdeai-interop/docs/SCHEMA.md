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
| `outcome` | `"EXECUTED"` \| `"INDETERMINATE"` | Closed enum. Any other value, casing, or omission fails verification before digest binding. |
| `started_at` | string (ISO-8601) | Dispatch time. Unix seconds must satisfy `issued_at <= started_at < expiry`. |
| `completed_at` | string \| null | |
| `resolves_record_id` | string | Optional. Earlier `record_id` in this bundle whose outcome is `INDETERMINATE`. |
| `log_root` | string | Merkle chain head covering this record |
| `effectum_signature` | string (base64) | |

### Case 1 binding

`outcome` is checked against `{"EXECUTED", "INDETERMINATE"}` before digest binding. For both of those outcomes, `executed_digest` must equal `intent_hash`. A mismatch indicates the action changed after authorization.

### Dispatch time vs verification clock

Every execution record's `started_at` must fall inside `[authorization.issued_at, authorization.expiry)`. The verification clock `at` decides pending vs expired only when `execution_records` is empty. A bundle whose records started inside that window stays valid when audited after `expiry`.

### Audience

`expectedAudience` is an out-of-band verifier input, with the issuer and runtime public keys. `authorization.audience` must equal it. A missing or different value fails closed. `--all` passes the fixture audience `effectum-runtime-poc` when `--audience` is omitted. `expect.allow_auth_reuse` and `expect.deny` are fixture metadata. They do not authorize reuse and they do not replace a verified `deny_decision`.

### Resolution

A record may set `resolves_record_id` once for an earlier `INDETERMINATE` record in the same bundle. Both records must share `auth_id`, `intent_hash`, and `executed_digest`. That resolution does not count as authorization reuse. Resolving an `EXECUTED` record, a missing or later record, or the same indeterminate record twice fails.

### Result payloads

- Executed ALLOW: `{ ok: true, decision: "ALLOW", outcome, chain: "verified", authorization: "<auth_id>" }`. `outcome` is the final record.
- Pending ALLOW (no records, `at < expiry`): `{ ok: true, decision: "ALLOW", phase: "pending", authorization: "<auth_id>" }`.
- Expired with no records: `{ ok: true, decision: "ALLOW", phase: "expired_unfulfilled", authorization: "<auth_id>" }`.
- Unsigned `deny_decision`: `{ ok: true, decision: "DENY" }`.
- Failure: `{ ok: false, reason }`.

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