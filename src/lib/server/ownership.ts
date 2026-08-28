import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { notes, rows, transactions } from "@/db/schema";

export async function userOwnsNote(userId: string, noteId: string) {
  const [row] = await db
    .select({ id: notes.id })
    .from(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .limit(1);
  return row !== undefined;
}

export async function userOwnsRow(userId: string, rowId: string) {
  const [row] = await db
    .select({ id: rows.id })
    .from(rows)
    .innerJoin(notes, eq(rows.noteId, notes.id))
    .where(and(eq(rows.id, rowId), eq(notes.userId, userId)))
    .limit(1);
  return row !== undefined;
}

export async function userOwnsTransaction(userId: string, txId: string) {
  const [row] = await db
    .select({ id: transactions.id })
    .from(transactions)
    .innerJoin(rows, eq(transactions.rowId, rows.id))
    .innerJoin(notes, eq(rows.noteId, notes.id))
    .where(and(eq(transactions.id, txId), eq(notes.userId, userId)))
    .limit(1);
  return row !== undefined;
}
