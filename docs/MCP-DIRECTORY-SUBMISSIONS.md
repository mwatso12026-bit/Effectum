# MCP directory submissions (Effectum + Token Time Machine)

Checklist for listing **local stdio MCP servers** on public directories. Update URLs if your org or repo names change.

**Prerequisite:** `@effectumcore/effectum@0.1.3` (or later) on npm with `dist/mcp.js` published.

---

## Effectum MCP (`@effectumcore/effectum`)

| Field | Value |
| --- | --- |
| **Name** | Effectum |
| **Tagline** | Local sealed-effect runtime — explicit agent tools, memory, mock agent, effect traces |
| **Transport** | stdio |
| **Command** | `node` |
| **Args** | `node_modules/@effectumcore/effectum/dist/mcp.js` |
| **Install** | `npm install @effectumcore/effectum` |
| **Repo** | https://github.com/mwatso12026-bit/Effectum |
| **Docs** | https://github.com/mwatso12026-bit/Effectum/blob/main/docs/INTEGRATION-MCP.md |
| **License** | MIT |
| **Categories** | agents, developer-tools, local-first, authorization |

### Cursor / Claude Desktop snippet (npm)

```json
{
  "mcpServers": {
    "effectum": {
      "command": "node",
      "args": ["node_modules/@effectumcore/effectum/dist/mcp.js"],
      "cwd": "/path/to/your/project"
    }
  }
}
```

### Tools to list

`memory_write`, `memory_read`, `memory_list`, `memory_search`, `state_get`, `state_set`, `log`, `get_logs`, `run_mock_agent`, `effect_trace`

---

## Token Time Machine MCP

| Field | Value |
| --- | --- |
| **Name** | Token Time Machine (token brain) |
| **Tagline** | Durable checkpoints, recover, and decision memory for long agent sessions |
| **Repo** | https://github.com/mwatso12026-bit/token-time-machine |
| **Transport** | stdio |
| **Command** | `npx` / `ttm-mcp` after `npm run build` in repo |
| **Bin** | `ttm-mcp` → `dist/mcp/token-brain-server.js` |
| **Docs** | `docs/mcp-cursor.example.json` |

### Tools to list

`ttm_checkpoint`, `ttm_recover`, `ttm_context`, `ttm_why`

---

## Where to submit

| Directory | URL | Notes |
| --- | --- | --- |
| **Smithery** | https://smithery.ai/ | “Add server” / publish flow; often wants GitHub + stdio manifest |
| **Glama** | https://glama.ai/mcp/servers | Server listing form |
| **mcp.so** | https://mcp.so/ | Community index |

After each listing:

1. Add the public directory URL to `docs/INTEGRATIONS.md` (optional).
2. Link from README **Integrations** table if approved.

---

## Post-submission distribution (manual)

- OxDeAI [#441](https://github.com/oxdeai/oxdeai/discussions/441) — reply only when relevant; no hard sell.
- GitHub topics on **Effectum**: `mcp`, `model-context-protocol`, `agents`, `oxdeai`.
- npm keywords already include `mcp` and `model-context-protocol`.