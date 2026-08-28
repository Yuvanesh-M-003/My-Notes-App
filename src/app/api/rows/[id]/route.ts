import { withUser } from "@/lib/server/handler";
import { deleteRow, updateRow } from "@/lib/server/notes-repo";
import { userOwnsRow } from "@/lib/server/ownership";

export const dynamic = "force-dynamic";

export const PATCH = withUser(async (req, { userId, params }) => {
  if (!(await userOwnsRow(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    checked?: boolean;
    sortOrder?: number;
  };
  await updateRow(params.id, body);
  return Response.json({ ok: true });
});

export const DELETE = withUser(async (_req, { userId, params }) => {
  if (!(await userOwnsRow(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  await deleteRow(params.id);
  return Response.json({ ok: true });
});
