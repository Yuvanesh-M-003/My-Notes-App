import { withUser } from "@/lib/server/handler";
import { importNotes } from "@/lib/server/notes-repo";
import type { NoteDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export const POST = withUser(async (req, { userId }) => {
  const body = (await req.json().catch(() => null)) as {
    notes?: NoteDTO[];
  } | null;
  if (!body || !Array.isArray(body.notes)) {
    return Response.json({ error: "Invalid backup file" }, { status: 400 });
  }
  const count = await importNotes(userId, body.notes);
  return Response.json({ imported: count });
});
