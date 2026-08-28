import { withUser } from "@/lib/server/handler";
import { deleteTransaction, updateTransaction } from "@/lib/server/notes-repo";
import { userOwnsTransaction } from "@/lib/server/ownership";
import type { Operation } from "@/lib/types";

export const dynamic = "force-dynamic";

export const PATCH = withUser(async (req, { userId, params }) => {
  if (!(await userOwnsTransaction(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    operation?: Operation;
    amountMinor?: number;
  };
  const patch: { operation?: Operation; amountMinor?: number } = {};
  if (body.operation === "+" || body.operation === "-") {
    patch.operation = body.operation;
  }
  if (body.amountMinor !== undefined) {
    const amt = Math.round(Number(body.amountMinor));
    if (!Number.isFinite(amt) || amt < 0) {
      return Response.json({ error: "Invalid amount" }, { status: 400 });
    }
    patch.amountMinor = amt;
  }
  await updateTransaction(params.id, patch);
  return Response.json({ ok: true });
});

export const DELETE = withUser(async (_req, { userId, params }) => {
  if (!(await userOwnsTransaction(userId, params.id))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  await deleteTransaction(params.id);
  return Response.json({ ok: true });
});
