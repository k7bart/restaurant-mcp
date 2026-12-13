import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { registerEventsTools } from "./events/tool.js";
import { registerMenuTools } from "./menu/tool.js";

function createServer(): McpServer {
  const server = new McpServer({
    name: "restaurant-mcp",
    version: "1.0.0",
  });

  registerMenuTools(server);
  registerEventsTools(server);

  return server;
}

void serveStdio(createServer);
console.error("restaurant-mcp running on stdio (tools: get-menu, list-events)");
