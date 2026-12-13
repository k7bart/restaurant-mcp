/**
 * restaurant-mcp — a first Model Context Protocol (MCP) server.
 *
 * MCP concepts this file demonstrates:
 * 1. Server  — the process that exposes capabilities to a host (Cursor, etc.).
 * 2. Tool    — a named function the model can call (`get-menu`).
 * 3. Schema  — Zod inputSchema; the SDK validates args before the handler runs.
 * 4. Transport — stdio: JSON-RPC on stdin/stdout (simplest local setup).
 *
 * Important: stdout is the protocol channel. Always log with console.error.
 */

import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import type { Dish } from "@k7bart/restaurant-shared-types";

import { MENU, MENU_CATEGORIES } from "./menu.js";

function formatItem(item: Dish): string {
  const tags = [
    item.isVegan ? "vegan" : null,
    item.isDishOfTheDay ? "dish of the day" : null,
  ].filter(Boolean);

  const tagSuffix = tags.length > 0 ? ` [${tags.join(", ")}]` : "";
  return `- ${item.name} ($${item.price})${tagSuffix}\n  ${item.description}`;
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "restaurant-mcp",
    version: "1.0.0",
  });

  // A tool is something the model can invoke. registerTool takes:
  // - name: stable id the host/model use (kebab-case is conventional)
  // - config: human description + Zod inputSchema
  // - handler: async function that returns content blocks for the model
  server.registerTool(
    "get-menu",
    {
      description:
        "Get the restaurant menu. Optionally filter by category " +
        `(${MENU_CATEGORIES.join(", ")}) and/or vegan-only dishes.`,
      inputSchema: z.object({
        category: z
          .enum(MENU_CATEGORIES)
          .optional()
          .describe("Menu category to return. Omit to return the full menu."),
        veganOnly: z
          .boolean()
          .optional()
          .describe("When true, only return vegan dishes."),
      }),
    },
    async ({ category, veganOnly }) => {
      let items = MENU;

      if (category) {
        items = items.filter((item) => item.category === category);
      }
      if (veganOnly) {
        items = items.filter((item) => item.isVegan);
      }

      if (items.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No dishes matched those filters. Try another category or drop veganOnly.",
            },
          ],
        };
      }

      const heading = category
        ? `Menu — ${category}${veganOnly ? " (vegan)" : ""}`
        : `Full menu${veganOnly ? " (vegan)" : ""}`;

      const byCategory = MENU_CATEGORIES.filter((c) =>
        items.some((item) => item.category === c),
      )
        .map((c) => {
          const section = items
            .filter((item) => item.category === c)
            .map(formatItem)
            .join("\n");
          return `## ${c}\n${section}`;
        })
        .join("\n\n");

      return {
        content: [
          {
            type: "text",
            text: `# ${heading}\n\n${byCategory}`,
          },
        ],
      };
    },
  );

  return server;
}

// serveStdio owns the transport: reads JSON-RPC on stdin, writes on stdout,
// and calls createServer() once per connection.
void serveStdio(createServer);
console.error("restaurant-mcp running on stdio (tool: get-menu)");
