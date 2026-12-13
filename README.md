# restaurant-mcp

[Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server — a small TypeScript example that exposes one tool, **`get-menu`**, for a restaurant menu.

---

## What is MCP?

**MCP** is an open protocol that lets AI hosts (Cursor, Claude, VS Code Copilot, …) talk to external **servers** in a standard way.

Think of three roles:

| Role       | What it is                                | In this repo        |
| ---------- | ----------------------------------------- | ------------------- |
| **Host**   | The app with the model (e.g. Cursor)      | Cursor Agent chat   |
| **Client** | The MCP connector inside the host         | Cursor’s MCP client |
| **Server** | Your process that exposes tools/resources | `src/index.ts`      |

The host launches your server as a child process and speaks **JSON-RPC** with it. You don’t invent a custom plugin API — you implement MCP once, and any MCP-capable host can use it.

### Core building blocks

1. **Tools** — functions the model can call (this repo’s focus: `get-menu`).
2. **Resources** — read-only data the host can fetch (not used here yet).
3. **Prompts** — reusable prompt templates (not used here yet).
4. **Transport** — how messages move. For a first local server, use **stdio** (stdin/stdout).

Official TypeScript getting-started guide: [Build your first server](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server).

---

## What this server does

| Tool       | Purpose                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| `get-menu` | Returns the restaurant menu as text. Optional filters: `category`, `veganOnly`. |

Menu categories: `breakfast`, `desserts`, `beverages`.

Data lives in [`src/menu.ts`](src/menu.ts) — a short in-memory list typed as shared [`Dish`](https://github.com/k7bart/restaurant-types) from `@k7bart/restaurant-shared-types`. No database required.

---

## Project layout

```
restaurant-mcp/
├── src/
│   ├── index.ts      # MCP server + get-menu tool + stdio entry
│   └── menu.ts       # Sample menu data
├── .cursor/
│   └── mcp.json      # Cursor project MCP config (stdio launch)
├── package.json
├── tsconfig.json
└── README.md
```

---

## Prerequisites

- **Node.js 20+**
- npm (comes with Node)

---

## Install and run

```bash
git clone https://github.com/k7bart/restaurant-mcp.git
cd restaurant-mcp
npm install
```

Start the server (stdio — it waits for a client on stdin):

```bash
npm start
# same as: npx tsx src/index.ts
```

You should see **only on stderr**:

```text
restaurant-mcp running on stdio (tool: get-menu)
```

Then nothing else happens until a host connects. That is expected.

> **Critical rule:** stdout is the JSON-RPC channel. Never use `console.log` in an MCP stdio server — use `console.error` for logs. One stray `console.log` breaks the connection.

### Scripts

| Script                      | Command                | What it does                       |
| --------------------------- | ---------------------- | ---------------------------------- |
| `npm start` / `npm run dev` | `tsx src/index.ts`     | Run the MCP server over stdio      |
| `npm run inspector`         | MCP Inspector + server | Open a local UI to call `get-menu` |
| `npm run typecheck`         | `tsc --noEmit`         | Type-check without emitting JS     |

There is **no build step** for day-to-day use: [`tsx`](https://tsx.is/) runs TypeScript directly (same pattern as the official SDK tutorial).

---

## Try it with MCP Inspector

Inspector is a local web UI that launches your server and lets you call tools without Cursor.

```bash
npm run inspector
```

1. Click **Connect**
2. Open the **Tools** tab
3. Select **`get-menu`**
4. Optionally set `category` to `breakfast` or `veganOnly` to `true`
5. Run the tool and read the text result

---

## Connect from Cursor

Cursor launches the same command a human would run, then talks over stdio.

### Option A — this project (already included)

This repo ships [`.cursor/mcp.json`](.cursor/mcp.json):

```json
{
  "mcpServers": {
    "restaurant-mcp": {
      "command": "npx",
      "args": ["tsx", "src/index.ts"]
    }
  }
}
```

1. Open the `restaurant-mcp` folder in Cursor
2. Trust / enable the MCP server when prompted
3. Confirm **`restaurant-mcp`** appears under Cursor **Settings → MCP** with tool `get-menu`
4. In **Agent** chat, ask something like:  
   _“What’s on the breakfast menu?”_ or _“Show me vegan dishes.”_

Cursor should propose calling `get-menu` (you approve the tool call).

### Option B — global / absolute path

If the server lives outside the workspace, put an absolute path in your user MCP config (Cursor Settings → MCP), for example:

```json
{
  "mcpServers": {
    "restaurant-mcp": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/restaurant-mcp/src/index.ts"]
    }
  }
}
```

Run `npm install` in the project first so `npx tsx` can resolve dependencies.

Official host wiring notes (VS Code / Claude Code / Cursor): [Plug into a real host](https://ts.sdk.modelcontextprotocol.io/v2/get-started/real-host).

---

## How a tool call works (round trip)

When you ask Cursor about the menu:

1. The host sends your question to the model **plus** each tool’s name, description, and JSON Schema.
2. The model chooses `get-menu` and fills arguments (`category`, `veganOnly`, …).
3. Cursor’s MCP client sends a `tools/call` request to this process over stdio.
4. The SDK validates arguments against the Zod `inputSchema`, then runs your handler.
5. The handler returns `content` blocks (here: one `text` block).
6. The model reads that text and answers you in chat.

You never hard-code “call get-menu” in the user prompt — the model picks it from the tool metadata.

---

## Reading the code

Start in [`src/index.ts`](src/index.ts):

1. **`createServer()`** builds an `McpServer` with `name` + `version`.
2. **`server.registerTool("get-menu", …)`** registers the tool:
   - `description` — what the model reads to decide when to call it
   - `inputSchema` — Zod schema (the only schema you write; SDK derives JSON Schema + validates)
   - handler — returns `{ content: [{ type: "text", text: "…" }] }`
3. **`serveStdio(createServer)`** wires stdin/stdout and builds one server instance per connection.

[`src/menu.ts`](src/menu.ts) is plain data — keep it boring so the MCP parts stay clear.

---

## Design choices (first MCP)

| Choice                                                    | Why                                          |
| --------------------------------------------------------- | -------------------------------------------- |
| TypeScript + official `@modelcontextprotocol/server` (v2) | Matches current SDK docs                     |
| stdio transport                                           | Simplest for local Cursor / Inspector        |
| One tool                                                  | Learn tools before resources/prompts/HTTP    |
| In-memory menu                                            | No API keys or DB for the first win          |
| Zod `inputSchema`                                         | Validation + typed args from one definition  |
| `tsx` (no compile step)                                   | Same as the official “first server” tutorial |

When you’re ready for more: add a second tool, a **resource** for the raw menu JSON, or serve the same `createServer` factory over **HTTP** for remote clients.

---

## Troubleshooting

| Symptom                                | Likely cause                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| Server exits immediately with an error | Fix `npm start` in the terminal first; Cursor can’t attach to a crashing process |
| Host connects then drops               | Something wrote to **stdout** (`console.log`) — switch to `console.error`        |
| Tools don’t appear in Cursor           | Check Settings → MCP; reload window; ensure `npm install` was run                |
| Model never calls `get-menu`           | Use **Agent** mode; ask a menu-specific question; confirm the tool is enabled    |

A healthy manual start prints one stderr line and then waits. That process is what every host attaches to.

---

## License

MIT
