import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import type { Dish } from "@k7bart/restaurant-shared-types";

import { type ApiEvent, fetchEvents } from "./fetchEvents.js";
import { MENU, MENU_CATEGORIES } from "./menu.js";

function formatItem(item: Dish): string {
  const tags = [
    item.isVegan && "vegan",
    item.isDishOfTheDay && "dish of the day",
  ].filter(Boolean);
  const suffix = tags.length ? ` [${tags.join(", ")}]` : "";
  return `- ${item.name} ($${item.price})${suffix}\n  ${item.description}`;
}

function formatEvent(event: ApiEvent): string {
  const when = new Date(event.date)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
  const price = event.price != null ? `$${event.price}` : "price TBA";
  const title = event.title?.trim() || event.pathName;
  const meta = [
    event.subtitle,
    event.specialGuest && `guest: ${event.specialGuest}`,
    event.ageLimit != null && `${event.ageLimit}+`,
    event.language,
  ].filter(Boolean);

  const lines = [
    `- ${title} (${when} UTC) — ${price}`,
    `  path: ${event.pathName}`,
  ];
  if (meta.length) lines.push(`  ${meta.join(" · ")}`);
  return lines.join("\n");
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "restaurant-mcp",
    version: "1.0.0",
  });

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
      const items = MENU.filter(
        (item) =>
          (!category || item.category === category) &&
          (!veganOnly || item.isVegan),
      );

      if (items.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No dishes matched those filters.",
            },
          ],
        };
      }

      const groups = new Map<Dish["category"], Dish[]>();
      for (const item of items) {
        const list = groups.get(item.category);
        if (list) list.push(item);
        else groups.set(item.category, [item]);
      }

      const body = MENU_CATEGORIES.filter((c) => groups.has(c))
        .map((c) => `## ${c}\n${groups.get(c)!.map(formatItem).join("\n")}`)
        .join("\n\n");

      const heading = `${category ? `Menu — ${category}` : "Full menu"}${
        veganOnly ? " (vegan)" : ""
      }`;

      return {
        content: [{ type: "text", text: `# ${heading}\n\n${body}` }],
      };
    },
  );

  // First real HTTP tool: public GET /events on restaurant-backend.
  // get-menu stays in-memory until the BE has a menu/catalog API.
  server.registerTool(
    "list-events",
    {
      description:
        "List upcoming restaurant events from the backend API " +
        "(title, date, price, pathName, and related details).",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const events = await fetchEvents();

        if (events.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: "No events found. The backend returned an empty list.",
              },
            ],
          };
        }

        const body = events.map(formatEvent).join("\n\n");
        return {
          content: [
            {
              type: "text",
              text: `# Events (${events.length})\n\n${body}`,
            },
          ],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          content: [
            {
              type: "text",
              text: `Could not list events: ${message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  return server;
}

void serveStdio(createServer);
console.error("restaurant-mcp running on stdio (tools: get-menu, list-events)");
