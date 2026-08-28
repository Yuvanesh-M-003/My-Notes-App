"use client";

import type { NoteDTO } from "@/lib/types";
import { formatCurrency } from "@/lib/money";
import { noteTotalMinor, rowTotalMinor } from "@/lib/client/notes-util";
import { PinIcon } from "./icons";

export function NoteCard({
  note,
  onOpen,
  onTogglePin,
}: {
  note: NoteDTO;
  onOpen: () => void;
  onTogglePin: () => void;
}) {
  const rows = [...note.rows].sort((a, b) => a.sortOrder - b.sortOrder);
  const previewRows = rows.slice(0, 5);
  const isMoney = note.type === "money";

  return (
    <div
      onClick={onOpen}
      className="mb-3 break-inside-avoid cursor-pointer rounded-2xl border border-white/10 bg-[#1a1d24] p-4 transition hover:border-white/25"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 font-semibold text-white">
          {note.title || "Untitled"}
        </h3>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin();
          }}
          className={`-mr-1 -mt-1 shrink-0 rounded-full p-1 ${
            note.pinned ? "text-[#e8b923]" : "text-gray-600 hover:text-gray-300"
          }`}
          aria-label="Pin"
        >
          <PinIcon width={16} height={16} />
        </button>
      </div>

      {note.type === "text" ? (
        <p className="line-clamp-6 whitespace-pre-wrap text-sm text-gray-400">
          {note.textBody || "Empty note"}
        </p>
      ) : (
        <div className="space-y-2">
          {previewRows.map((row) => (
            <div key={row.id} className="text-sm">
              <div className="flex items-center gap-1.5">
                {!isMoney && (
                  <span
                    className={`inline-block h-3 w-3 shrink-0 rounded-sm border ${
                      row.checked
                        ? "border-blue-500 bg-blue-500"
                        : "border-gray-500"
                    }`}
                  />
                )}
                <span
                  className={`truncate ${
                    row.checked && !isMoney
                      ? "text-gray-500 line-through"
                      : "text-gray-200"
                  }`}
                >
                  {row.title || "Untitled"}
                </span>
                {isMoney && (
                  <span className="ml-auto shrink-0 text-xs font-semibold text-gray-400">
                    {formatCurrency(note.currency, rowTotalMinor(row))}
                  </span>
                )}
              </div>
              {isMoney && row.transactions.length > 0 && (
                <p className="ml-0 mt-0.5 line-clamp-1 text-xs text-gray-500">
                  {row.transactions
                    .slice(0, 8)
                    .map(
                      (t) =>
                        `${t.operation}${(t.amountMinor / 100)
                          .toString()
                          .replace(/\.00$/, "")}`,
                    )
                    .join(" ")}
                  {row.transactions.length > 8 ? " …" : ""}
                </p>
              )}
            </div>
          ))}
          {rows.length > previewRows.length && (
            <p className="text-xs text-gray-500">
              +{rows.length - previewRows.length} more
            </p>
          )}
          {rows.length === 0 && (
            <p className="text-sm text-gray-500">No rows yet</p>
          )}
        </div>
      )}

      {isMoney && rows.length > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2">
          <span className="text-[10px] uppercase tracking-wide text-gray-500">
            Note total
          </span>
          <span
            className={`text-sm font-bold ${
              noteTotalMinor(note) < 0 ? "text-red-400" : "text-white"
            }`}
          >
            {formatCurrency(note.currency, noteTotalMinor(note))}
          </span>
        </div>
      )}
    </div>
  );
}
