# restaurant-mcp

TypeScript [MCP](https://modelcontextprotocol.io/) server for the restaurant project. Exposes tools so AI hosts (Cursor, Claude, Inspector, …) can read the menu and list events.

## Tools

| Tool          | Source                                       | Notes                                                                                        |
| ------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `get-menu`    | In-memory sample in [`src/menu/`](src/menu/) | Optional filters: `category`, `veganOnly`. Categories: `breakfast`, `desserts`, `beverages`. |
| `list-events` | HTTP `GET /events` on restaurant-backend     | Markdown cards with embedded photos. Optional `limit` (default 20, max 50).                  |

`get-menu` stays local on purpose for showcasing the local tools feature. The MCP process talks only to the backend HTTP API — never to Mongo directly.

## Layout

```
src/
  index.ts           # MCP bootstrap (stdio)
  menu/              # get-menu + sample data
  events/            # list-events + HTTP client
.cursor/mcp.json     # Cursor project MCP config
```

## Setup

Node 20+. Install and run over stdio:

```bash
npm install
npm start
```

Use **stderr** for logs only — stdout is the JSON-RPC channel.

| Script                      | Purpose          |
| --------------------------- | ---------------- |
| `npm start` / `npm run dev` | Run the server   |
| `npm run inspector`         | MCP Inspector UI |
| `npm run typecheck`         | `tsc --noEmit`   |

## Environment

Configure via the host’s MCP env (see [`.cursor/mcp.json`](.cursor/mcp.json)):

| Variable              | Required for  | Purpose                                                                                          |
| --------------------- | ------------- | ------------------------------------------------------------------------------------------------ |
| `RESTAURANT_API_URL`  | `list-events` | Backend base URL (no trailing slash needed)                                                      |
| `RESTAURANT_SITE_URL` | —             | Optional override for event links. Defaults to `https://b-art.netlify.app` in `src/events/tool.ts` |

`get-menu` works without either variable. Event links use that default when `RESTAURANT_SITE_URL` is unset. Restart the MCP server after changing env.

## Design

- Official `@modelcontextprotocol/server` (v2) over **stdio**
- Zod `inputSchema` for tool args; Zod parse for the events API body
- Shared dish/event shapes from `@k7bart/restaurant-shared-types`
- `tsx` runs TypeScript directly (no build step for local use)

## License

MIT
