import { NextRequest } from "next/server";
import { requireUser, UnauthorizedError } from "./auth";

type Handler = (
  req: NextRequest,
  ctx: { userId: string; params: Record<string, string> },
) => Promise<Response>;

// Wraps a route handler with auth + uniform error handling.
export function withUser(handler: Handler) {
  return async (
    req: NextRequest,
    context: { params: Promise<Record<string, string>> },
  ): Promise<Response> => {
    try {
      const userId = await requireUser(req);
      const params = (await context.params) ?? {};
      return await handler(req, { userId, params });
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
      }
      console.error("API error:", err);
      return Response.json({ error: "Internal error" }, { status: 500 });
    }
  };
}
