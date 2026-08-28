// Drizzle ORM schema — mirrors the shapes in src/lib/types.ts.
// One Postgres table per level of the notes -> rows -> transactions -> history tree.

import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  // Workspace key: either a locally-generated key ("local mode") or
  // `google_<sub>` derived from a verified Google ID token.
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull().default("Me"),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notes = pgTable(
  "notes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default(""),
    type: text("type").notNull().default("money"), // "money" | "checklist" | "text"
    textBody: text("text_body").notNull().default(""),
    currency: text("currency").notNull().default("₹"),
    color: text("color").notNull().default("default"),
    pinned: boolean("pinned").notNull().default(false),
    archived: boolean("archived").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("notes_user_id_idx").on(table.userId)],
);

export const rows = pgTable(
  "rows",
  {
    id: text("id").primaryKey(),
    noteId: text("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    title: text("title").notNull().default(""),
    checked: boolean("checked").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("rows_note_id_idx").on(table.noteId)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    rowId: text("row_id")
      .notNull()
      .references(() => rows.id, { onDelete: "cascade" }),
    operation: text("operation").notNull(), // "+" | "-"
    amountMinor: integer("amount_minor").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("transactions_row_id_idx").on(table.rowId)],
);

export const history = pgTable(
  "history",
  {
    id: text("id").primaryKey(),
    transactionId: text("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    operation: text("operation").notNull(),
    amountMinor: integer("amount_minor").notNull().default(0),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("history_transaction_id_idx").on(table.transactionId)],
);

// Relations power the relational query API (db.query.notes.findMany({ with: ... })).
export const usersRelations = relations(users, ({ many }) => ({
  notes: many(notes),
}));

export const notesRelations = relations(notes, ({ one, many }) => ({
  user: one(users, { fields: [notes.userId], references: [users.id] }),
  rows: many(rows),
}));

export const rowsRelations = relations(rows, ({ one, many }) => ({
  note: one(notes, { fields: [rows.noteId], references: [notes.id] }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(
  transactions,
  ({ one, many }) => ({
    row: one(rows, { fields: [transactions.rowId], references: [rows.id] }),
    history: many(history),
  }),
);

export const historyRelations = relations(history, ({ one }) => ({
  transaction: one(transactions, {
    fields: [history.transactionId],
    references: [transactions.id],
  }),
}));
