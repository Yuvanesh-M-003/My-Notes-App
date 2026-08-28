import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { history, notes, rows, transactions } from "@/db/schema";
import { newId } from "@/lib/id";
import type {
  HistoryEntryDTO,
  NoteDTO,
  Operation,
  RowDTO,
  TransactionDTO,
} from "@/lib/types";

const nowIso = () => new Date().toISOString();
const iso = (d: Date) => d.toISOString();

// ---- Shape conversion: DB rows (Date objects) -> API DTOs (ISO strings) ----

type DbHistory = typeof history.$inferSelect;
type DbTransaction = typeof transactions.$inferSelect & { history?: DbHistory[] };
type DbRow = typeof rows.$inferSelect & { transactions?: DbTransaction[] };
type DbNote = typeof notes.$inferSelect & { rows?: DbRow[] };

function toHistoryDTO(h: DbHistory): HistoryEntryDTO {
  return {
    id: h.id,
    operation: h.operation as Operation,
    amountMinor: h.amountMinor,
    changedAt: iso(h.changedAt),
  };
}

function toTransactionDTO(t: DbTransaction): TransactionDTO {
  return {
    id: t.id,
    operation: t.operation as Operation,
    amountMinor: t.amountMinor,
    sortOrder: t.sortOrder,
    createdAt: iso(t.createdAt),
    updatedAt: iso(t.updatedAt),
    history: (t.history ?? []).map(toHistoryDTO),
  };
}

function toRowDTO(r: DbRow): RowDTO {
  return {
    id: r.id,
    title: r.title,
    checked: r.checked,
    sortOrder: r.sortOrder,
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    transactions: (r.transactions ?? []).map(toTransactionDTO),
  };
}

function toNoteDTO(n: DbNote): NoteDTO {
  return {
    id: n.id,
    title: n.title,
    type: n.type as NoteDTO["type"],
    textBody: n.textBody,
    currency: n.currency,
    color: n.color,
    pinned: n.pinned,
    archived: n.archived,
    sortOrder: n.sortOrder,
    createdAt: iso(n.createdAt),
    updatedAt: iso(n.updatedAt),
    rows: (n.rows ?? []).map(toRowDTO),
  };
}

// ---------------------------- Notes ----------------------------

export async function getNotesTree(userId: string): Promise<NoteDTO[]> {
  const result = await db.query.notes.findMany({
    where: eq(notes.userId, userId),
    orderBy: asc(notes.sortOrder),
    with: {
      rows: {
        orderBy: asc(rows.sortOrder),
        with: {
          transactions: {
            orderBy: asc(transactions.sortOrder),
            with: {
              history: { orderBy: asc(history.changedAt) },
            },
          },
        },
      },
    },
  });
  return result.map(toNoteDTO);
}

export async function createNote(
  userId: string,
  input: Partial<NoteDTO>,
): Promise<string> {
  const id = input.id ?? newId("note");
  const timestamp = new Date();

  const [{ minSort }] = await db
    .select({ minSort: sql<number>`coalesce(min(${notes.sortOrder}), 0)` })
    .from(notes)
    .where(eq(notes.userId, userId));

  await db.insert(notes).values({
    id,
    userId,
    title: input.title ?? "",
    type: input.type ?? "money",
    textBody: input.textBody ?? "",
    currency: input.currency ?? "₹",
    color: input.color ?? "default",
    pinned: input.pinned ?? false,
    archived: input.archived ?? false,
    sortOrder: minSort - 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  return id;
}

export async function updateNote(
  userId: string,
  noteId: string,
  patch: Partial<NoteDTO>,
): Promise<void> {
  const set: Partial<typeof notes.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.type !== undefined) set.type = patch.type;
  if (patch.textBody !== undefined) set.textBody = patch.textBody;
  if (patch.currency !== undefined) set.currency = patch.currency;
  if (patch.color !== undefined) set.color = patch.color;
  if (patch.pinned !== undefined) set.pinned = patch.pinned;
  if (patch.archived !== undefined) set.archived = patch.archived;
  if (patch.sortOrder !== undefined) set.sortOrder = patch.sortOrder;

  await db
    .update(notes)
    .set(set)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)));
}

export async function deleteNote(userId: string, noteId: string): Promise<void> {
  await db
    .delete(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)));
}

// ----------------------------- Rows -----------------------------

export async function createRow(
  noteId: string,
  input: { id?: string; title?: string; checked?: boolean },
): Promise<string> {
  const id = input.id ?? newId("row");
  const timestamp = new Date();

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(rows)
    .where(eq(rows.noteId, noteId));

  await db.insert(rows).values({
    id,
    noteId,
    title: input.title ?? "",
    checked: input.checked ?? false,
    sortOrder: Number(count),
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  await touchNoteById(noteId, timestamp);
  return id;
}

export async function updateRow(
  rowId: string,
  patch: { title?: string; checked?: boolean; sortOrder?: number },
): Promise<void> {
  const timestamp = new Date();
  const set: Partial<typeof rows.$inferInsert> = { updatedAt: timestamp };
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.checked !== undefined) set.checked = patch.checked;
  if (patch.sortOrder !== undefined) set.sortOrder = patch.sortOrder;

  const [updated] = await db
    .update(rows)
    .set(set)
    .where(eq(rows.id, rowId))
    .returning({ noteId: rows.noteId });
  if (!updated) return;

  await touchNoteById(updated.noteId, timestamp);
}

export async function deleteRow(rowId: string): Promise<void> {
  const [deleted] = await db
    .delete(rows)
    .where(eq(rows.id, rowId))
    .returning({ noteId: rows.noteId });
  if (!deleted) return;

  await touchNoteById(deleted.noteId, new Date());
}

// -------------------------- Transactions --------------------------

export async function createTransaction(
  rowId: string,
  input: { id?: string; operation: Operation; amountMinor: number },
): Promise<string> {
  const id = input.id ?? newId("tx");
  const timestamp = new Date();

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(transactions)
    .where(eq(transactions.rowId, rowId));

  await db.insert(transactions).values({
    id,
    rowId,
    operation: input.operation,
    amountMinor: input.amountMinor,
    sortOrder: Number(count),
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  await db.insert(history).values({
    id: newId("hist"),
    transactionId: id,
    operation: input.operation,
    amountMinor: input.amountMinor,
    changedAt: timestamp,
  });

  await touchNoteForRow(rowId, timestamp);
  return id;
}

export async function updateTransaction(
  txId: string,
  patch: { operation?: Operation; amountMinor?: number },
): Promise<void> {
  const [current] = await db
    .select({
      operation: transactions.operation,
      amountMinor: transactions.amountMinor,
      rowId: transactions.rowId,
    })
    .from(transactions)
    .where(eq(transactions.id, txId))
    .limit(1);
  if (!current) return;

  const nextOperation = patch.operation ?? (current.operation as Operation);
  const nextAmount = patch.amountMinor ?? current.amountMinor;
  if (nextOperation === current.operation && nextAmount === current.amountMinor) {
    return;
  }

  const timestamp = new Date();
  await db
    .update(transactions)
    .set({ operation: nextOperation, amountMinor: nextAmount, updatedAt: timestamp })
    .where(eq(transactions.id, txId));

  await db.insert(history).values({
    id: newId("hist"),
    transactionId: txId,
    operation: nextOperation,
    amountMinor: nextAmount,
    changedAt: timestamp,
  });

  await touchNoteForRow(current.rowId, timestamp);
}

export async function deleteTransaction(txId: string): Promise<void> {
  const [deleted] = await db
    .delete(transactions)
    .where(eq(transactions.id, txId))
    .returning({ rowId: transactions.rowId });
  if (!deleted) return;

  await touchNoteForRow(deleted.rowId, new Date());
}

// ----------------------------- Import -----------------------------

export async function importNotes(
  userId: string,
  incoming: NoteDTO[],
): Promise<number> {
  await db.transaction(async (tx) => {
    for (const source of incoming) {
      const noteId = newId("note");
      const noteTimestamp = source.createdAt
        ? new Date(source.createdAt)
        : new Date();
      const noteUpdated = source.updatedAt
        ? new Date(source.updatedAt)
        : noteTimestamp;

      await tx.insert(notes).values({
        id: noteId,
        userId,
        title: source.title ?? "",
        type: source.type ?? "money",
        textBody: source.textBody ?? "",
        currency: source.currency ?? "₹",
        color: source.color ?? "default",
        pinned: source.pinned ?? false,
        archived: source.archived ?? false,
        sortOrder: source.sortOrder ?? 0,
        createdAt: noteTimestamp,
        updatedAt: noteUpdated,
      });

      for (const sourceRow of source.rows ?? []) {
        const rowId = newId("row");
        const rowTimestamp = sourceRow.createdAt
          ? new Date(sourceRow.createdAt)
          : noteTimestamp;
        const rowUpdated = sourceRow.updatedAt
          ? new Date(sourceRow.updatedAt)
          : rowTimestamp;

        await tx.insert(rows).values({
          id: rowId,
          noteId,
          title: sourceRow.title ?? "",
          checked: sourceRow.checked ?? false,
          sortOrder: sourceRow.sortOrder ?? 0,
          createdAt: rowTimestamp,
          updatedAt: rowUpdated,
        });

        for (const sourceTransaction of sourceRow.transactions ?? []) {
          const txId = newId("tx");
          const amountMinor = Math.round(Number(sourceTransaction.amountMinor) || 0);
          const txTimestamp = sourceTransaction.createdAt
            ? new Date(sourceTransaction.createdAt)
            : rowTimestamp;
          const txUpdated = sourceTransaction.updatedAt
            ? new Date(sourceTransaction.updatedAt)
            : txTimestamp;

          await tx.insert(transactions).values({
            id: txId,
            rowId,
            operation: sourceTransaction.operation,
            amountMinor,
            sortOrder: sourceTransaction.sortOrder ?? 0,
            createdAt: txTimestamp,
            updatedAt: txUpdated,
          });

          const sourceHistory = sourceTransaction.history?.length
            ? sourceTransaction.history
            : [
                {
                  id: "",
                  operation: sourceTransaction.operation,
                  amountMinor: sourceTransaction.amountMinor,
                  changedAt: sourceTransaction.createdAt ?? nowIso(),
                },
              ];

          for (const entry of sourceHistory) {
            await tx.insert(history).values({
              id: newId("hist"),
              transactionId: txId,
              operation: entry.operation,
              amountMinor: Math.round(Number(entry.amountMinor) || 0),
              changedAt: entry.changedAt ? new Date(entry.changedAt) : txTimestamp,
            });
          }
        }
      }
    }
  });

  return incoming.length;
}

// ---------------------------- Helpers ----------------------------

async function touchNoteById(noteId: string, timestamp: Date): Promise<void> {
  await db.update(notes).set({ updatedAt: timestamp }).where(eq(notes.id, noteId));
}

async function touchNoteForRow(rowId: string, timestamp: Date): Promise<void> {
  const [row] = await db
    .select({ noteId: rows.noteId })
    .from(rows)
    .where(eq(rows.id, rowId))
    .limit(1);
  if (row) await touchNoteById(row.noteId, timestamp);
}
