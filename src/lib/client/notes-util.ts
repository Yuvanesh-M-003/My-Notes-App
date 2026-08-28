import type { NoteDTO, RowDTO, SortMode } from "@/lib/types";
import { signedMinor } from "@/lib/money";

export function rowTotalMinor(row: RowDTO): number {
  return row.transactions.reduce(
    (sum, t) => sum + signedMinor(t.operation, t.amountMinor),
    0,
  );
}

export function noteTotalMinor(note: NoteDTO): number {
  return note.rows.reduce((sum, r) => sum + rowTotalMinor(r), 0);
}

export function noteMatchesSearch(note: NoteDTO, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  if (note.title.toLowerCase().includes(query)) return true;
  if (note.textBody.toLowerCase().includes(query)) return true;
  for (const r of note.rows) {
    if (r.title.toLowerCase().includes(query)) return true;
    for (const t of r.transactions) {
      // match on the numeric amount where practical
      const asText = (t.amountMinor / 100).toString();
      if (asText.includes(query)) return true;
    }
  }
  return false;
}

export function sortNotes(notes: NoteDTO[], mode: SortMode): NoteDTO[] {
  const pinned = notes.filter((n) => n.pinned);
  const rest = notes.filter((n) => !n.pinned);
  const cmp = (a: NoteDTO, b: NoteDTO): number => {
    switch (mode) {
      case "created":
        return b.createdAt.localeCompare(a.createdAt);
      case "alpha":
        return (a.title || "Untitled").localeCompare(b.title || "Untitled");
      case "updated":
      default:
        return b.updatedAt.localeCompare(a.updatedAt);
    }
  };
  return [...pinned.sort(cmp), ...rest.sort(cmp)];
}
