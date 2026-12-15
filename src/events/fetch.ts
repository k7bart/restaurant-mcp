import * as z from "zod/v4";

const FETCH_TIMEOUT_MS = 60_000;

const apiEventSchema = z.object({
  _id: z.string().nullish(),
  id: z.string().nullish(),
  title: z.string(),
  subtitle: z.string().nullish(),
  date: z.string(),
  ageLimit: z.number().nullish(),
  language: z.string().nullish(),
  menu: z.array(z.string()).nullish(),
  price: z.number().nullish(),
  specialGuest: z.string().nullish(),
  photo: z.string().nullish(),
  pathName: z.string(),
});

const eventsResponseSchema = z.object({
  status: z.string(),
  message: z.string().optional(),
  data: z.array(apiEventSchema).optional(),
});

export type ApiEvent = z.infer<typeof apiEventSchema>;

export async function fetchEvents(): Promise<ApiEvent[]> {
  const base = process.env.RESTAURANT_API_URL?.replace(/\/$/, "");
  if (!base) {
    throw new Error(
      "RESTAURANT_API_URL is not set. Add it to the MCP server env " +
        "(e.g. in .cursor/mcp.json) and restart the server.",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(new URL("/events", `${base}/`), {
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Events API timed out after ${FETCH_TIMEOUT_MS}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new Error(`Events API ${res.status} ${res.statusText}`);
  }

  const json: unknown = await res.json();
  const body = eventsResponseSchema.parse(json);

  if (body.status !== "success" || !body.data) {
    throw new Error(body.message ?? "Events API returned an unexpected body");
  }

  return body.data;
}
