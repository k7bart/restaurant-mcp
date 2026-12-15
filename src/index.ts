import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import packageJson from "../package.json" with { type: "json" };
import { registerEventsTools } from "./events/tool.js";
import { registerMenuTools } from "./menu/tool.js";

function createServer(): McpServer {
  const server = new McpServer({
    name: packageJson.name,
    version: packageJson.version,
  });

  registerMenuTools(server);
  registerEventsTools(server);

  return server;
}

void serveStdio(createServer);
console.error(
  `${packageJson.name} running on stdio (tools: get-menu, list-events)`,
);
