import { withUser } from "@/lib/server/handler";
import { createTransaction } from "@/lib/server/notes-repo";
import { userOwnsRow } from "@/lib/server/ownership";
import type { Operation } from "@/lib/types";

export const dynamic = "force-dynamic";

export const POST = withUser(async (req, { userId, params }) => {
  if (!(await userOwnsRow(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    operation?: Operation;
    amountMinor?: number;
  };
  const operation: Operation = body.operation === "-" ? "-" : "+";
  const amountMinor = Math.round(Number(body.amountMinor));
  if (!Number.isFinite(amountMinor) || amountMinor < 0) {
    return Response.json({ error: "Invalid amount" }, { status: 400 });
  }
  const id = await createTransaction(params.id, {
    id: body.id,
    operation,
    amountMinor,
  });
  return Response.json({ id }, { status: 201 });
});
