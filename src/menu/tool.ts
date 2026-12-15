import type { McpServer } from "@modelcontextprotocol/server";
import type { Dish } from "@k7bart/restaurant-shared-types";
import * as z from "zod/v4";

import { MENU, MENU_CATEGORIES, type MenuCategory } from "./data.js";

function formatItem(item: Dish): string {
  const tags = [
    item.isVegan && "vegan",
    item.isDishOfTheDay && "dish of the day",
  ].filter(Boolean);
  const suffix = tags.length ? ` [${tags.join(", ")}]` : "";
  return `- ${item.name} ($${item.price})${suffix}\n  ${item.description}`;
}

function renderMenu(items: Dish[]): string {
  const groups = new Map<MenuCategory, Dish[]>();
  for (const item of items) {
    const list = groups.get(item.category);
    if (list) list.push(item);
    else groups.set(item.category, [item]);
  }

  return MENU_CATEGORIES.flatMap((c) => {
    const dishes = groups.get(c);
    if (!dishes) return [];
    return [`## ${c}\n${dishes.map(formatItem).join("\n")}`];
  }).join("\n\n");
}

export function registerMenuTools(server: McpServer): void {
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
          content: [{ type: "text", text: "No dishes matched those filters." }],
        };
      }

      const heading = `${category ? `Menu — ${category}` : "Full menu"}${
        veganOnly ? " (vegan)" : ""
      }`;

      return {
        content: [
          { type: "text", text: `# ${heading}\n\n${renderMenu(items)}` },
        ],
      };
    },
  );
}
