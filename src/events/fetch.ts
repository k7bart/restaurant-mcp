import type { Event, Response } from "@k7bart/restaurant-shared-types";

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
        '(e.g. "http://localhost:8080") and restart the MCP server.',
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
