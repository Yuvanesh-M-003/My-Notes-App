import { NextRequest } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";

// The client sends a stable workspace key (persisted in localStorage). This
// stands in for the Google account identity in a native build: signing in with
// the same key on any device / after reinstall recovers the same data.
export const WORKSPACE_HEADER = "x-workspace-key";

export function getWorkspaceKey(req: NextRequest): string | null {
  const key = req.headers.get(WORKSPACE_HEADER);
  if (!key || key.length < 8 || key.length > 128) return null;
  return key;
}

/** Ensure a user row exists for the workspace key and return its id. */
export async function ensureUser(
  key: string,
  meta?: { displayName?: string; email?: string },
): Promise<string> {
  await db
    .insert(users)
    .values({
      id: key,
      displayName: meta?.displayName ?? "Me",
      email: meta?.email ?? null,
    })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        // Only overwrite when the caller actually supplied a value —
        // otherwise keep whatever is already stored.
        displayName: meta?.displayName ?? sql`${users.displayName}`,
        email: meta?.email ?? sql`${users.email}`,
      },
    });
  return key;
}

export async function getUserProfile(
  userId: string,
): Promise<{ displayName: string; email: string | null } | undefined> {
  const [row] = await db
    .select({ displayName: users.displayName, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row;
}

/** Resolve the authenticated user id or throw a 401-style error. */
export async function requireUser(req: NextRequest): Promise<string> {
  const key = getWorkspaceKey(req);
  if (!key) {
    throw new UnauthorizedError();
  }
  return ensureUser(key);
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}
