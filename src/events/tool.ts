import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import { type ApiEvent, fetchEvents } from "./fetch.js";

const SITE_URL =
  process.env.RESTAURANT_SITE_URL?.replace(/\/$/, "") ||
  "https://b-art.netlify.app";

function formatEventDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(new Date(iso));
}

function formatEventDescription(event: ApiEvent): string {
  const parts = [
    event.specialGuest && `Special guest: ${event.specialGuest}`,
    event.ageLimit != null && `Age limit: ${event.ageLimit}+`,
    event.language && `Language: ${event.language}`,
    event.menu?.length && `Menu: ${event.menu.join(", ")}`,
  ].filter(Boolean);

  return parts.length ? `${parts.join(". ")}` : "No description available.";
}

function squarePhotoUrl(url: string, size = 400): string {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith("imagekit.io")) return url;
    if (u.searchParams.has("tr") || u.pathname.includes("/tr:")) return url;

    u.searchParams.set("tr", `w-${size},h-${size},fo-center,q-90`);
    return u.toString();
  } catch {
    return url;
  }
}

function formatEvent(event: ApiEvent): string {
  const title = event.title?.trim() || event.pathName;
  const price = event.price != null ? `$${event.price}` : "price TBA";
  const photo = event.photo
    ? `![${title}](${squarePhotoUrl(event.photo)})`
    : "_No photo_";

  return [
    `### ${title}`,
    "",
    photo,
    "",
    `- Date: ${formatEventDate(event.date)}`,
    `- Price: ${price}`,
    `- Description: ${formatEventDescription(event)}`,
    `- Link: ${SITE_URL}/events/${event.pathName}`,
  ].join("\n");
}

export function registerEventsTools(server: McpServer): void {
  server.registerTool(
    "list-events",
    {
      description:
        "List upcoming restaurant events as vertical markdown cards " +
        "(photo, date, description, price, link, separated by ---). " +
        "Show the returned markdown to the user as-is — do not reformat " +
        "into a table or strip images/links.",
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

        const preamble =
          "Show the following event cards to the user exactly as written. " +
          "Keep each photo, description, and link. Do not convert to a table.\n\n";
        const body = events.map(formatEvent).join("\n\n---\n\n");

        return {
          content: [
            {
              type: "text",
              text: `${preamble}# Events (${events.length})\n\n${body}`,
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
