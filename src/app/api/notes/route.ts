import { withUser } from "@/lib/server/handler";
import { createNote, getNotesTree } from "@/lib/server/notes-repo";
import type { NoteDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export const GET = withUser(async (_req, { userId }) => {
  const notes = await getNotesTree(userId);
  return Response.json({ notes });
});

export const POST = withUser(async (req, { userId }) => {
  const body = (await req.json().catch(() => ({}))) as Partial<NoteDTO>;
  const id = await createNote(userId, body);
  return Response.json({ id }, { status: 201 });
});
