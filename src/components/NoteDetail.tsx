"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/client/store";
import { useConfirm, useToast, BottomSheet, TextField } from "./ui";
import {
  AddTransactionSheet,
  TransactionDetailSheet,
} from "./TransactionSheets";
import {
  BackIcon,
  CheckIcon,
  DownIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
  UpIcon,
} from "./icons";
import { rowTotalMinor } from "@/lib/client/notes-util";
import { formatCurrency } from "@/lib/money";
import { shortDate } from "@/lib/date";
import type { Operation, RowDTO, TransactionDTO } from "@/lib/types";

export function NoteDetail({
  noteId,
  onBack,
}: {
  noteId: string;
  onBack: () => void;
}) {
  const store = useStore();
  const confirm = useConfirm();
  const toast = useToast();

  const note = store.notes.find((n) => n.id === noteId);

  const [addRowOpen, setAddRowOpen] = useState(false);
  const [newRowTitle, setNewRowTitle] = useState("");
  const [renameRow, setRenameRow] = useState<RowDTO | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [addTxRow, setAddTxRow] = useState<string | null>(null);
  const [detailTx, setDetailTx] = useState<{
    tx: TransactionDTO;
    rowId: string;
  } | null>(null);

  const sortedRows = useMemo(
    () => (note ? [...note.rows].sort((a, b) => a.sortOrder - b.sortOrder) : []),
    [note],
  );

  if (!note) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-gray-400">
        <p>Note not found.</p>
        <button onClick={onBack} className="mt-3 text-blue-400">
          Go back
        </button>
      </div>
    );
  }

  const isMoney = note.type === "money";
  const isText = note.type === "text";

  const moveRow = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sortedRows.length) return;
    const a = sortedRows[index];
    const b = sortedRows[target];
    store.updateRow(a.id, { sortOrder: b.sortOrder });
    store.updateRow(b.id, { sortOrder: a.sortOrder });
  };

  const doAddRow = () => {
    const t = newRowTitle.trim();
    if (!t) return;
    store.createRow(note.id, t, false);
    setNewRowTitle("");
    setAddRowOpen(false);
  };

  const doDeleteRow = async (row: RowDTO) => {
    const ok = await confirm({
      title: "Delete row?",
      message: `"${row.title || "Untitled"}" and all its amounts will be removed.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    store.deleteRow(row.id);
    toast({
      message: "Row deleted",
      actionLabel: "Undo",
      onAction: () => {
        const id = store.createRow(note.id, row.title, row.checked);
        for (const t of row.transactions) {
          store.createTx(id, t.operation, t.amountMinor);
        }
      },
    });
  };

  const doDeleteTx = async (rowId: string, tx: TransactionDTO) => {
    const ok = await confirm({
      title: "Delete transaction?",
      message: `${tx.operation}${formatCurrency(note.currency, tx.amountMinor)} will be removed.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    store.deleteTx(tx.id);
    setDetailTx(null);
    toast({
      message: "Transaction deleted",
      actionLabel: "Undo",
      onAction: () => store.createTx(rowId, tx.operation, tx.amountMinor),
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* header */}
      <div className="flex items-center gap-2 border-b border-white/5 px-2 py-2">
        <button
          onClick={onBack}
          className="rounded-full p-2 text-gray-300 hover:bg-white/10"
          aria-label="Back"
        >
          <BackIcon />
        </button>
        <input
          value={note.title}
          onChange={(e) => store.updateNote(note.id, { title: e.target.value })}
          placeholder="Title"
          className="flex-1 bg-transparent text-lg font-semibold text-white outline-none placeholder-gray-600"
        />
        <button
          onClick={() =>
            store.updateNote(note.id, { pinned: !note.pinned })
          }
          className={`rounded-full p-2 hover:bg-white/10 ${
            note.pinned ? "text-[#e8b923]" : "text-gray-400"
          }`}
          aria-label="Pin"
        >
          <PinDot pinned={note.pinned} />
        </button>
      </div>

      {/* type switcher */}
      <div className="flex gap-1 px-4 pt-3">
        {(
          [
            ["money", "Value tracker"],
            ["checklist", "Checklist"],
            ["text", "Text"],
          ] as const
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => store.updateNote(note.id, { type: t })}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              note.type === t
                ? "bg-blue-600 text-white"
                : "bg-white/5 text-gray-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* body */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {isText ? (
          <textarea
            value={note.textBody}
            onChange={(e) =>
              store.updateNote(note.id, { textBody: e.target.value })
            }
            placeholder="Write anything… notes, links, ideas"
            className="min-h-[50vh] w-full resize-none bg-transparent text-base leading-relaxed text-gray-200 outline-none placeholder-gray-600"
          />
        ) : (
          <div className="space-y-4">
            {sortedRows.length === 0 && (
              <p className="py-10 text-center text-sm text-gray-500">
                No rows yet. Tap “Add row” to begin.
              </p>
            )}
            {sortedRows.map((row, index) => (
              <RowCard
                key={row.id}
                row={row}
                index={index}
                total={sortedRows.length}
                isMoney={isMoney}
                currency={note.currency}
                onMove={moveRow}
                onRename={() => {
                  setRenameRow(row);
                  setRenameValue(row.title);
                }}
                onDelete={() => doDeleteRow(row)}
                onToggleCheck={() =>
                  store.updateRow(row.id, { checked: !row.checked })
                }
                onAddTx={() => setAddTxRow(row.id)}
                onOpenTx={(tx) => setDetailTx({ tx, rowId: row.id })}
              />
            ))}

            <button
              onClick={() => setAddRowOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 py-3 text-sm font-medium text-gray-300 hover:bg-white/5"
            >
              <PlusIcon width={18} height={18} /> Add row
            </button>
          </div>
        )}
      </div>

      {/* Add row sheet */}
      <BottomSheet
        open={addRowOpen}
        onClose={() => setAddRowOpen(false)}
        title="Add row"
      >
        <div className="space-y-4">
          <TextField
            value={newRowTitle}
            onChange={setNewRowTitle}
            placeholder="Row title (e.g. Vignesh)"
            autoFocus
            onEnter={doAddRow}
          />
          <div className="flex gap-2">
            <button
              onClick={() => setAddRowOpen(false)}
              className="flex-1 rounded-xl border border-white/10 py-3 font-medium text-gray-300 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              onClick={doAddRow}
              className="flex-1 rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500"
            >
              Save
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Rename row sheet */}
      <BottomSheet
        open={!!renameRow}
        onClose={() => setRenameRow(null)}
        title="Edit row title"
      >
        <div className="space-y-4">
          <TextField
            value={renameValue}
            onChange={setRenameValue}
            autoFocus
            onEnter={() => {
              if (renameRow) store.updateRow(renameRow.id, { title: renameValue });
              setRenameRow(null);
            }}
          />
          <button
            onClick={() => {
              if (renameRow)
                store.updateRow(renameRow.id, { title: renameValue });
              setRenameRow(null);
            }}
            className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500"
          >
            Save
          </button>
        </div>
      </BottomSheet>

      {/* Add transaction */}
      <AddTransactionSheet
        open={!!addTxRow}
        onClose={() => setAddTxRow(null)}
        currency={note.currency}
        onSave={(operation: Operation, amountMinor: number) => {
          if (addTxRow) store.createTx(addTxRow, operation, amountMinor);
        }}
      />

      {/* Transaction details */}
      <TransactionDetailSheet
        open={!!detailTx}
        tx={detailTx?.tx ?? null}
        currency={note.currency}
        onClose={() => setDetailTx(null)}
        onSave={(patch) => {
          if (detailTx) store.updateTx(detailTx.tx.id, patch);
          setDetailTx(null);
        }}
        onDelete={() => {
          if (detailTx) doDeleteTx(detailTx.rowId, detailTx.tx);
        }}
      />
    </div>
  );
}

function PinDot({ pinned }: { pinned: boolean }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d={pinned ? "M9 10.5V4h6v6.5l2 3.5H7l2-3.5z" : "M9 10.5V4h6v6.5l2 3.5H7l2-3.5z"} fill={pinned ? "currentColor" : "none"} />
    </svg>
  );
}

function RowCard({
  row,
  index,
  total,
  isMoney,
  currency,
  onMove,
  onRename,
  onDelete,
  onToggleCheck,
  onAddTx,
  onOpenTx,
}: {
  row: RowDTO;
  index: number;
  total: number;
  isMoney: boolean;
  currency: string;
  onMove: (index: number, dir: -1 | 1) => void;
  onRename: () => void;
  onDelete: () => void;
  onToggleCheck: () => void;
  onAddTx: () => void;
  onOpenTx: (tx: TransactionDTO) => void;
}) {
  const totalMinor = rowTotalMinor(row);
  const sortedTx = [...row.transactions].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#1a1d24] p-4">
      <div className="flex items-center gap-2">
        {!isMoney && (
          <button
            onClick={onToggleCheck}
            className={`flex h-5 w-5 items-center justify-center rounded border ${
              row.checked
                ? "border-blue-500 bg-blue-500 text-white"
                : "border-gray-500"
            }`}
            aria-label="Toggle"
          >
            {row.checked && <CheckIcon width={14} height={14} />}
          </button>
        )}
        <h3
          className={`flex-1 font-semibold ${
            row.checked && !isMoney
              ? "text-gray-500 line-through"
              : "text-white"
          }`}
        >
          {row.title || "Untitled"}
        </h3>
        <div className="flex items-center gap-1 text-gray-400">
          <button
            disabled={index === 0}
            onClick={() => onMove(index, -1)}
            className="rounded p-1 hover:bg-white/10 disabled:opacity-30"
            aria-label="Move up"
          >
            <UpIcon width={16} height={16} />
          </button>
          <button
            disabled={index === total - 1}
            onClick={() => onMove(index, 1)}
            className="rounded p-1 hover:bg-white/10 disabled:opacity-30"
            aria-label="Move down"
          >
            <DownIcon width={16} height={16} />
          </button>
          <button
            onClick={onRename}
            className="rounded p-1 hover:bg-white/10"
            aria-label="Edit"
          >
            <EditIcon width={16} height={16} />
          </button>
          <button
            onClick={onDelete}
            className="rounded p-1 text-red-400 hover:bg-white/10"
            aria-label="Delete"
          >
            <TrashIcon width={16} height={16} />
          </button>
        </div>
      </div>

      {isMoney && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {sortedTx.map((tx) => (
              <button
                key={tx.id}
                onClick={() => onOpenTx(tx)}
                className={`group flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-sm font-medium ${
                  tx.operation === "-"
                    ? "border-red-500/30 bg-red-500/10 text-red-300"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                }`}
                title={`Updated ${shortDate(tx.updatedAt)}`}
              >
                <span>
                  {tx.operation}
                  {formatCurrency(currency, tx.amountMinor)}
                </span>
                {tx.history.length > 1 && (
                  <span className="text-[9px] text-gray-400">
                    ✎{tx.history.length}
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={onAddTx}
              className="flex items-center gap-1 rounded-lg border border-dashed border-white/20 px-2.5 py-1.5 text-sm text-gray-400 hover:bg-white/5"
            >
              <PlusIcon width={14} height={14} /> Amount
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2">
            <span className="text-xs uppercase tracking-wide text-gray-500">
              Total ({row.transactions.length} entries)
            </span>
            <span
              className={`text-lg font-bold ${
                totalMinor < 0 ? "text-red-400" : "text-white"
              }`}
            >
              {formatCurrency(currency, totalMinor)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
