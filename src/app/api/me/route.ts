import { withUser } from "@/lib/server/handler";
import { getUserProfile, ensureUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export const GET = withUser(async (_req, { userId }) => {
  const user = await getUserProfile(userId);
  return Response.json({
    id: userId,
    displayName: user?.displayName ?? "Me",
    email: user?.email ?? null,
  });
});

export const PATCH = withUser(async (req, { userId }) => {
  const body = (await req.json().catch(() => ({}))) as {
    displayName?: string;
    email?: string;
  };
  await ensureUser(userId, body);
  return Response.json({ ok: true });
});
