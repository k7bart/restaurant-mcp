import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import { type ApiEvent, fetchEvents } from "./fetch.js";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const DEFAULT_SITE_URL = "https://b-art.netlify.app";

function siteBaseUrl(): string {
  const raw = process.env.RESTAURANT_SITE_URL || DEFAULT_SITE_URL;
  return raw.replace(/\/$/, "");
}

function toEventPayload(event: ApiEvent) {
  const site = siteBaseUrl();
  return {
    title: event.title?.trim() || event.pathName,
    date: event.date,
    price: event.price ?? null,
    pathName: event.pathName,
    url: `${site}/events/${event.pathName}`,
    photo: event.photo ?? null,
    specialGuest: event.specialGuest ?? null,
    ageLimit: event.ageLimit ?? null,
    language: event.language ?? null,
    menu: event.menu ?? null,
    subtitle: event.subtitle ?? null,
  };
}

type EventPayload = ReturnType<typeof toEventPayload>;

function renderImage(event: EventPayload): string | null {
  if (!event.photo) return null;
  return `![${event.title.replaceAll("[", "").replaceAll("]", "")}](${event.photo})`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
  return `${day} · ${time} UTC`;
}

function renderCard(event: EventPayload): string {
  const lines = [
    renderImage(event),
    `${event.subtitle ? `*${event.subtitle}* ` : ""}**${event.title}**`,
    [formatDate(event.date), event.price != null && `$${event.price}`]
      .filter(Boolean)
      .join(" · "),
    event.specialGuest && `Special guest: ${event.specialGuest}`,
    event.menu?.length && `Menu: ${event.menu.join(", ")}`,
    `[Event page](${event.url})`,
  ];

  return lines.filter(Boolean).join("\n\n");
}
export function registerEventsTools(server: McpServer): void {
  server.registerTool(
    "list-events",
    {
      description:
        "List upcoming restaurant events as vertical markdown cards " +
        "separated by ---. Each card starts with an embedded photo " +
        "(![title](image url)), then the date, description, price, and a " +
        "link to the event page. Show the returned markdown to the user " +
        "exactly as received so photos render as images. Do not replace " +
        "photos with links, and do not reformat the cards into a table.",
      inputSchema: z.object({
        limit: z
          .number()
          .int()
          .min(1)
          .max(MAX_LIMIT)
          .optional()
          .describe(
            `Max events to return (1–${MAX_LIMIT}). Defaults to ${DEFAULT_LIMIT}.`,
          ),
      }),
    },
    async ({ limit }) => {
      try {
        const cards = (await fetchEvents())
          .slice(0, limit ?? DEFAULT_LIMIT)
          .map((event) => renderCard(toEventPayload(event)));

        return {
          content: [
            {
              type: "text",
              text: cards.join("\n\n---\n\n") || "No upcoming events.",
            },
          ],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          content: [
            { type: "text", text: `Could not list events: ${message}` },
          ],
          isError: true,
        };
      }
    },
  );
}
