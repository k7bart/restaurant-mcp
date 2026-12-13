/**
 * Thin HTTP client for restaurant-backend public events.
 *
 * MCP stays an adapter: tools + friendly text here, data + persistence on the BE.
 * Set RESTAURANT_API_URL in the host env (see .cursor/mcp.json) — never hardcode it.
 */

import type { Event, Response } from "@k7bart/restaurant-shared-types";

/**
 * GET /events returns Mongo lean docs: `_id` instead of `id`, and `date` as an
 * ISO string over the wire. Shared `Event` still describes the product fields.
 */
export type ApiEvent = Omit<Event, "id" | "date" | "photo"> & {
  _id?: string;
  id?: string;
  date: string;
  photo?: string;
};

export async function fetchEvents(): Promise<ApiEvent[]> {
  const base = process.env.RESTAURANT_API_URL?.replace(/\/$/, "");
  if (!base) {
    throw new Error(
      "RESTAURANT_API_URL is not set. Add it to .cursor/mcp.json env " +
        '(e.g. "http://localhost:3000") and restart the MCP server.',
    );
  }

  const res = await fetch(new URL("/events", `${base}/`));
  if (!res.ok) {
    throw new Error(`Events API ${res.status} ${res.statusText}`);
  }

  const body = (await res.json()) as Response<ApiEvent[]>;
  if (body.status !== "success" || !Array.isArray(body.data)) {
    throw new Error(body.message ?? "Events API returned an unexpected body");
  }

  return body.data;
}
