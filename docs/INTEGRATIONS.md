# Integrations — get visible, get adopted

Effectum is designed to sit next to tools teams already use: **npm**, **MCP**, **OxDeAI `canonicalization-v1` vectors (pinned at `86e05068`)**, and (when you need production proof) **[Effectum Pro](https://effectum-pro.com)**.

## Quick map

| You are building… | Start here | Upgrade when… |
|-------------------|------------|---------------|
| Local agents + tests | `npm install @effectumcore/effectum` | You need Merkle audit + spot replay on real job logs → **Pro** |
| Cursor / Claude MCP workflows | [INTEGRATION-MCP.md](./INTEGRATION-MCP.md) | Same + boundary guards + scheduler → **Pro** |
| OxDeAI / execution-time auth | [INTEGRATION-OXDEAI.md](./INTEGRATION-OXDEAI.md) | Live runs + compliance sign-off → **Pro** + services |
| CI / supply chain | OxDeAI PoC workflow badge below | Customer-facing assurance reports → **Pro** |

## GitHub discovery checklist (for maintainers)

1. **Repo About** — Website `https://effectum-pro.com`, description mentions MCP + OxDeAI interop.
2. **Topics** — `agents`, `mcp`, `effectum`, `oxdeai`, `typescript`, `local-first`, `authorization`.
3. **Social preview** — `docs/assets/social-preview.png` in repo Settings → General.
4. **Pin** Effectum on your GitHub profile.
5. **Link shares** — README hero (PNG), badges, and integration docs above.

## Funnel (what we want visitors to do)

```text
GitHub README / OxDeAI #441 / MCP directories
  → npm install OR poc/oxdeai-interop (free proof)
  → effectum-pro.com (license + audit runtime)
  → optional: integration sprint (you bill for wiring)
```

## Links

- **Free npm:** https://www.npmjs.com/package/@effectumcore/effectum  
- **OxDeAI interop PoC:** [poc/oxdeai-interop](../poc/oxdeai-interop/) · [discussion #441](https://github.com/oxdeai/oxdeai/discussions/441)  
- **Pro:** https://effectum-pro.com  
- **Issues / integration questions:** [GitHub Issues](https://github.com/mwatso12026-bit/Effectum/issues/new/choose)