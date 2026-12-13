# restaurant-mcp

[Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server — a small TypeScript example with two tools: in-memory **`get-menu`**, and **`list-events`** over HTTP to the restaurant backend.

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

1. **Tools** — functions the model can call (`get-menu`, `list-events`).
2. **Resources** — read-only data the host can fetch (not used here yet).
3. **Prompts** — reusable prompt templates (not used here yet).
4. **Transport** — how messages move. For a first local server, use **stdio** (stdin/stdout).

Official TypeScript getting-started guide: [Build your first server](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server).

---

## What this server does

| Tool          | Purpose                                                                         | Data source                              |
| ------------- | ------------------------------------------------------------------------------- | ---------------------------------------- |
| `get-menu`    | Returns the restaurant menu as text. Optional filters: `category`, `veganOnly`. | In-memory [`src/menu/`](src/menu/)       |
| `list-events` | Lists restaurant events (title, date, price, pathName, …).                      | HTTP `GET /events` on restaurant-backend |

Menu categories: `breakfast`, `desserts`, `beverages`.

Menu data is a short in-memory list typed as shared [`Dish`](https://github.com/k7bart/restaurant-types) from `@k7bart/restaurant-shared-types`. There is **no menu API on the backend yet**, so `get-menu` stays local on purpose.

`list-events` is the first **real HTTP tool**: a thin `fetch` to the public events list. The MCP process never talks to Mongo — only to the backend URL you configure.

### `RESTAURANT_API_URL`

Put the backend base URL in the host env (Cursor MCP config), not in source:

```json
"env": {
  "RESTAURANT_API_URL": "http://localhost:3000"
}
```

- Required for **`list-events`** (points at e.g. a local restaurant-backend).
- Not used by **`get-menu`** today — that tool still works offline without the env var.
- Restart the MCP server after changing env values.

---

## Project layout

```
restaurant-mcp/
├── src/
│   ├── index.ts              # MCP server bootstrap + stdio entry
│   ├── menu/
│   │   ├── data.ts           # Sample in-memory menu data
│   │   └── tool.ts           # get-menu registration + formatting
│   └── events/
│       ├── fetch.ts          # HTTP client for GET /events
│       └── tool.ts           # list-events registration + formatting
├── .cursor/
│   └── mcp.json              # Cursor project MCP config (stdio + env)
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
restaurant-mcp running on stdio (tools: get-menu, list-events)
```

Then nothing else happens until a host connects. That is expected.

> **Critical rule:** stdout is the JSON-RPC channel. Never use `console.log` in an MCP stdio server — use `console.error` for logs. One stray `console.log` breaks the connection.

### Scripts

| Script                      | Command                | What it does                      |
| --------------------------- | ---------------------- | --------------------------------- |
| `npm start` / `npm run dev` | `tsx src/index.ts`     | Run the MCP server over stdio     |
| `npm run inspector`         | MCP Inspector + server | Open a local UI to call the tools |
| `npm run typecheck`         | `tsc --noEmit`         | Type-check without emitting JS    |

There is **no build step** for day-to-day use: [`tsx`](https://tsx.is/) runs TypeScript directly (same pattern as the official SDK tutorial).

---

## Try it with MCP Inspector

Inspector is a local web UI that launches your server and lets you call tools without Cursor.

```bash
npm run inspector
```

1. Click **Connect**
2. Open the **Tools** tab
3. Try **`get-menu`** (optional `category` / `veganOnly`) or **`list-events`**
4. For `list-events`, set `RESTAURANT_API_URL` in the environment that launches Inspector (or export it in your shell before `npm run inspector`) and have restaurant-backend running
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
      "args": ["tsx", "src/index.ts"],
      "env": {
        "RESTAURANT_API_URL": "http://localhost:3000"
      }
    }
  }
}
```

1. Open the `restaurant-mcp` folder in Cursor
2. Trust / enable the MCP server when prompted
3. Confirm **`restaurant-mcp`** appears under Cursor **Settings → MCP** with tools `get-menu` and `list-events`
4. In **Agent** chat, ask something like:  
   _“What’s on the breakfast menu?”_ or _“What events are coming up?”_

Cursor should propose calling the matching tool (you approve the tool call).

### Option B — global / absolute path

If the server lives outside the workspace, put an absolute path in your user MCP config (Cursor Settings → MCP), for example:

```json
{
  "mcpServers": {
    "restaurant-mcp": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/restaurant-mcp/src/index.ts"],
      "env": {
        "RESTAURANT_API_URL": "http://localhost:3000"
      }
    }
  }
}
```

Run `npm install` in the project first so `npx tsx` can resolve dependencies.

Official host wiring notes (VS Code / Claude Code / Cursor): [Plug into a real host](https://ts.sdk.modelcontextprotocol.io/v2/get-started/real-host).

---

## How a tool call works (round trip)

When you ask Cursor about the menu or events:

1. The host sends your question to the model **plus** each tool’s name, description, and JSON Schema.
2. The model chooses a tool (`get-menu` or `list-events`) and fills arguments if needed.
3. Cursor’s MCP client sends a `tools/call` request to this process over stdio.
4. The SDK validates arguments against the Zod `inputSchema`, then runs your handler.
5. The handler returns `content` blocks (here: one `text` block). For `list-events`, the handler `fetch`es the backend first.
6. The model reads that text and answers you in chat.

You never hard-code tool names in the user prompt — the model picks them from the tool metadata.

---

## Reading the code

Start in [`src/index.ts`](src/index.ts):

1. **`createServer()`** builds an `McpServer` with `name` + `version`.
2. **`server.registerTool(…)`** registers each tool:
   - `description` — what the model reads to decide when to call it
   - `inputSchema` — Zod schema (the only schema you write; SDK derives JSON Schema + validates)
   - handler — returns `{ content: [{ type: "text", text: "…" }] }`
3. **`serveStdio(createServer)`** wires stdin/stdout and builds one server instance per connection.

[`src/menu/`](src/menu/) holds sample data and the `get-menu` tool.  
[`src/events/`](src/events/) holds the HTTP client and the `list-events` tool.

---

## Design choices (first MCP)

| Choice                                                    | Why                                             |
| --------------------------------------------------------- | ----------------------------------------------- |
| TypeScript + official `@modelcontextprotocol/server` (v2) | Matches current SDK docs                        |
| stdio transport                                           | Simplest for local Cursor / Inspector           |
| In-memory `get-menu`                                      | Learn tools before needing a live API           |
| HTTP `list-events`                                        | First thin client to a real public BE endpoint  |
| `RESTAURANT_API_URL` in MCP env                           | Base URL only — no Mongo URI in the MCP process |
| Zod `inputSchema`                                         | Validation + typed args from one definition     |
| `tsx` (no compile step)                                   | Same as the official “first server” tutorial    |

When you’re ready for more: add `get-event`, a guarded reservation tool, a **resource** for raw JSON, or point `get-menu` at a future `GET /menu` once that API exists.

---

## Troubleshooting

| Symptom                                | Likely cause                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| Server exits immediately with an error | Fix `npm start` in the terminal first; Cursor can’t attach to a crashing process |
| Host connects then drops               | Something wrote to **stdout** (`console.log`) — switch to `console.error`        |
| Tools don’t appear in Cursor           | Check Settings → MCP; reload window; ensure `npm install` was run                |
| Model never calls a tool               | Use **Agent** mode; ask a menu/events question; confirm the tool is enabled      |
| `list-events` says URL is not set      | Add `RESTAURANT_API_URL` under `env` in `.cursor/mcp.json`, then restart MCP     |
| `list-events` fails with network/HTTP  | Start restaurant-backend; confirm `GET {RESTAURANT_API_URL}/events` in a browser |

A healthy manual start prints one stderr line and then waits. That process is what every host attaches to.

---

## License

MIT
