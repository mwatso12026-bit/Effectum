# MCP integration (Cursor, Claude Desktop, etc.)

Effectum ships a **local stdio MCP server** with memory, state, logs, mock agent, and effect traces. No cloud account required for the MIT tools.

## From a clone (development)

```bash
git clone https://github.com/mwatso12026-bit/Effectum.git
cd Effectum
npm install
npm run build
npm run mcp
```

## From npm (after `npm install -g` or `npx`)

```bash
npm install @effectumcore/effectum
# bin: effectum-mcp (requires built dist/ in package)
node node_modules/@effectumcore/effectum/dist/mcp.js
```

## Example: Cursor MCP config fragment

Add under **Cursor Settings → MCP** (adjust paths):

```json
{
  "mcpServers": {
    "effectum": {
      "command": "node",
      "args": [
        "C:\\path\\to\\Effectum\\dist\\mcp.js"
      ],
      "cwd": "C:\\path\\to\\Effectum"
    }
  }
}
```

Or from repo root after build:

```json
{
  "mcpServers": {
    "effectum": {
      "command": "npm",
      "args": ["run", "mcp"],
      "cwd": "C:\\path\\to\\Effectum"
    }
  }
}
```

## Tools exposed

| Tool | Use |
|------|-----|
| `memory_write` / `memory_read` / `memory_list` / `memory_search` | Durable-ish agent memory (in-process) |
| `state_get` / `state_set` | Step counter |
| `log` / `get_logs` | Trace narration |
| `run_mock_agent` | Offline demo agent |
| `effect_trace` | Inspect reified effect steps |

## Marketing angle

> “Drop Effectum MCP beside your existing LLM — effects stay explicit, mockable, and loggable before you pay for Pro audit.”

## Next step for production teams

[Merkle job logs + spot replay](https://effectum-pro.com) are **not** in the MIT MCP server; that’s Effectum Pro.