# OxDeAI × Effectum — what we built and why

**Audience:** OxDeAI discussion [#441](https://github.com/oxdeai/oxdeai/discussions/441), independent verifiers, and Effectum Pro buyers.

## What we did (MIT, public `Effectum`)

| Deliverable | Purpose |
|-------------|---------|
| **Offline `AuthorizationV1` + execution-record verifier** | Shows Effectum can verify `AuthorizationV1` and execution-record bindings **without depending on `@oxdeai/core` at runtime** — aligned with independent-verifier work (e.g. [#426](https://github.com/oxdeai/oxdeai/issues/426)). |
| **Fail-closed trust** (`--issuer-pubkey` / `--runtime-pubkey`, no bundle self-asserted keys) | Matches the security model OxDeAI reviewers asked for on #441. |
| **Deterministic `--at` clock** | Temporal cases (pending, expired, active) are reproducible in CI and across machines. |
| **`canonicalization-v1` + vendored vectors** | `vendor/canonicalization-v1.json` pinned in `vector-pin.json`; `npm test` runs every OxDeAI vector. |
| **`@oxdeai/core` in bootstrap only** | ALLOW fixtures signed the same way as production OxDeAI; runtime verifier stays zero npm dependencies. |
| **Conformance loop** | `npm test`, `verify:fixtures`, `verify:temporal-matrix`, GitHub Action on every PR. |
| **`effectum-audit-lite`** | Merkle chain integrity on fixture logs — **teaser only** (no spot replay, no full job audit). |

## Why Effectum built this

OxDeAI is standardizing **execution-time authorization** and **canonical, cross-language verification**. Effectum’s public PoC is our evidence that:

1. A third party can implement verification from spec + vectors, not from OxDeAI’s internal packages at runtime.
2. Negative fixtures (untrusted runtime key, digest mismatch, auth reuse) fail closed.
3. We pin upstream commit and vector checksums so drift is visible.

We are not claiming full `authorization-precedence-v1` or PEP corpus coverage — this PoC is the **Effectum execution-record binding** slice of #441. OxDeAI’s normative spec index and vector harnesses already live on [`oxdeai/oxdeai` `main`](https://github.com/oxdeai/oxdeai/blob/main/SPEC.md) ([`docs: stabilize spec status…` #15](https://github.com/oxdeai/oxdeai/pull/15), merged); our next alignment work is matching those conventions, not waiting on that PR.

## Effectum Pro vs free (honest line)

| | **Free MIT (`poc/oxdeai-interop` + npm harness)** | **Effectum Pro** |
|---|--------------------------------------------------|------------------|
| OxDeAI fixture / vector conformance | ✅ Repeat in CI (`--all`, temporal matrix) | Same interop; not the product pitch |
| Merkle integrity on **your** agent runs | audit-lite on bundled fixtures only | Full-file `audit --verify` on job logs |
| Spot replay / drift detection | ❌ | ✅ `-k`, `--seed`, manifest runs |
| Scheduler, parallel laws, tamper demos | ❌ | ✅ |
| Proof path for customers | “We pass the OxDeAI `canonicalization-v1` vectors pinned at `86e05068`” (see `vector-pin.json`) | `npm run proof` — integrity + replay + tamper FAIL |

**Pro was always meant to own the repeat loop on real execution logs.** The free line implements the pinned vector harness and gives developers a zero-cost way to re-run those checks in CI. Polishing the free side (matrix runs, audit-lite, CI) builds **credibility**; Pro still sells **assurance on production agent work**.

## How to run the loop (free)

```bash
cd poc/oxdeai-interop
npm install
npm test
npm run verify:fixtures
npm run verify:temporal-matrix
node bin/effectum-audit-lite.mjs fixtures/case-1-executed.json
```

## Worth it? (Effectum’s view)

From Effectum’s perspective, the PoC is worth maintaining as **independent, pinned, fail-closed interop evidence** for discussion [#441](https://github.com/oxdeai/oxdeai/discussions/441).  
For Effectum Pro sales: interop alone does not replace checkout; the site should show **Pro’s proof transcript** (integrity → spot replay → tamper FAIL) while linking here as “step 0 — pinned-vector free verifier.”

---

*Last updated with temporal matrix, audit-lite, and vector pinning on `main`.*