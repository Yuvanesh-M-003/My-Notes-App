import { withUser } from "@/lib/server/handler";
import { deleteNote, updateNote } from "@/lib/server/notes-repo";
import { userOwnsNote } from "@/lib/server/ownership";
import type { NoteDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export const PATCH = withUser(async (req, { userId, params }) => {
  if (!(await userOwnsNote(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as Partial<NoteDTO>;
  await updateNote(userId, params.id, body);
  return Response.json({ ok: true });
});

export const DELETE = withUser(async (_req, { userId, params }) => {
  if (!(await userOwnsNote(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  await deleteNote(userId, params.id);
  return Response.json({ ok: true });
});
