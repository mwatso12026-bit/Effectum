# OxDeAI integration (MIT)

Effectum publishes an **offline, zero-dependency verifier** and fixtures aligned with [OxDeAI discussion #441](https://github.com/oxdeai/oxdeai/discussions/441). The PoC **passes the OxDeAI `canonicalization-v1` vectors pinned at `86e05068`** (`poc/oxdeai-interop/vector-pin.json`). OxDeAI’s normative spec index and vector suites live on [`oxdeai/oxdeai` `main`](https://github.com/oxdeai/oxdeai/blob/main/SPEC.md).

## What’s in this repo (free)

| Piece | Path |
|-------|------|
| Verifier CLI | `poc/oxdeai-interop/bin/effectum-oxdeai-verify.mjs` |
| Canonicalization vectors (vendored) | `poc/oxdeai-interop/vendor/canonicalization-v1.json` |
| Scope & Pro boundary | `poc/oxdeai-interop/docs/OXDEAI-EFFECTUM-REPORT.md` |
| Vector pin | `poc/oxdeai-interop/vector-pin.json` |

## Reproduce (copy into your README or sales deck)

```bash
git clone https://github.com/mwatso12026-bit/Effectum.git
cd Effectum/poc/oxdeai-interop
npm install
npm test
node bin/effectum-oxdeai-verify.mjs --all
npm run verify:temporal-matrix
```

Single-bundle (fail-closed — explicit trust + clock):

```bash
node bin/effectum-oxdeai-verify.mjs fixtures/case-1-executed.json \
  --trusted-keys fixtures/trusted-keys.public.json \
  --at 1764400100
```

## CI badge (show visitors you’re serious)

```markdown
[![OxDeAI PoC verify](https://github.com/mwatso12026-bit/Effectum/actions/workflows/oxdeai-poc-verify.yml/badge.svg)](https://github.com/mwatso12026-bit/Effectum/actions/workflows/oxdeai-poc-verify.yml)
```

## Architecture story (one paragraph for #441)

OxDeAI issues **`AuthorizationV1`** (`ALLOW` / signed fields). Effectum records **execution** with `auth_id`, `intent_hash`, `executed_digest`, and a Merkle `log_root`. The PoC verifier checks signatures (external keys), temporal state (`--at`), bindings, and chain head — on **fixtures**. **[Effectum Pro](https://effectum-pro.com)** runs the **repeat loop** on your agent job logs: full Merkle verify, spot replay, tamper detection.

## When to mention Effectum in OxDeAI threads

- Independent verifier / execution-record binding work (#441).  
- Link to `main` commit + report — not “coming soon.”  
- Be explicit about **out of scope**: full `authorization-precedence-v1` / PEP corpus (unless you add it later).

## Paid help

Integration sprints (wire OxDeAI + your MCP/agents + Pro audit) → contact via [effectum-pro.com](https://effectum-pro.com).