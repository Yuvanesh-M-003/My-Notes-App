import { withUser } from "@/lib/server/handler";
import { createRow } from "@/lib/server/notes-repo";
import { userOwnsNote } from "@/lib/server/ownership";

export const dynamic = "force-dynamic";

export const POST = withUser(async (req, { userId, params }) => {
  if (!(await userOwnsNote(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    title?: string;
    checked?: boolean;
  };
  const id = await createRow(params.id, body);
  return Response.json({ id }, { status: 201 });
});
