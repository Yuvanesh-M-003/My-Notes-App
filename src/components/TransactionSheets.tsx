"use client";

import { useState } from "react";
import { BottomSheet } from "./ui";
import { EditIcon, TrashIcon } from "./icons";
import type { Operation, TransactionDTO } from "@/lib/types";
import { formatCurrency, formatMinor, parseAmountToMinor } from "@/lib/money";
import { friendlyDateTime } from "@/lib/date";

function OperationPicker({
  value,
  onChange,
}: {
  value: Operation;
  onChange: (op: Operation) => void;
}) {
  return (
    <div className="flex gap-3">
      {(["+", "-"] as Operation[]).map((op) => {
        const active = value === op;
        const isPlus = op === "+";
        return (
          <button
            key={op}
            onClick={() => onChange(op)}
            className={`flex h-12 flex-1 items-center justify-center rounded-xl border text-2xl font-bold transition ${
              active
                ? isPlus
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                  : "border-red-500 bg-red-500/15 text-red-400"
                : "border-white/10 bg-[#0f1115] text-gray-500"
            }`}
          >
            {op}
          </button>
        );
      })}
    </div>
  );
}

function AmountInput({
  value,
  onChange,
  onEnter,
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
      inputMode="decimal"
      placeholder="0.00"
      autoFocus
      className="w-full rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-2xl font-semibold text-white placeholder-gray-600 outline-none focus:border-blue-500"
    />
  );
}

// -------- Add transaction --------

export function AddTransactionSheet({
  open,
  onClose,
  currency,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  onSave: (operation: Operation, amountMinor: number) => void;
}) {
  if (!open) return null;
  return (
    <AddTransactionForm
      onClose={onClose}
      currency={currency}
      onSave={onSave}
    />
  );
}

function AddTransactionForm({
  onClose,
  currency,
  onSave,
}: {
  onClose: () => void;
  currency: string;
  onSave: (operation: Operation, amountMinor: number) => void;
}) {
  const [op, setOp] = useState<Operation>("+");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const minor = parseAmountToMinor(amount);
    if (minor === null || minor <= 0) {
      setError("Enter a valid amount");
      return;
    }
    onSave(op, minor);
    onClose();
  };

  return (
    <BottomSheet open onClose={onClose} title="Add amount">
      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-xs uppercase tracking-wide text-gray-500">
            Operation
          </label>
          <OperationPicker value={op} onChange={setOp} />
        </div>
        <div>
          <label className="mb-2 block text-xs uppercase tracking-wide text-gray-500">
            Amount ({currency})
          </label>
          <AmountInput value={amount} onChange={setAmount} onEnter={submit} />
          {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
        </div>
        <button
          onClick={submit}
          className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500"
        >
          Save
        </button>
      </div>
    </BottomSheet>
  );
}

// -------- Transaction details + edit + history --------

export function TransactionDetailSheet({
  open,
  tx,
  currency,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  tx: TransactionDTO | null;
  currency: string;
  onClose: () => void;
  onSave: (patch: { operation: Operation; amountMinor: number }) => void;
  onDelete: () => void;
}) {
  if (!open || !tx) return null;
  return (
    <TransactionDetailContent
      tx={tx}
      currency={currency}
      onClose={onClose}
      onSave={onSave}
      onDelete={onDelete}
    />
  );
}

function TransactionDetailContent({
  tx,
  currency,
  onClose,
  onSave,
  onDelete,
}: {
  tx: TransactionDTO;
  currency: string;
  onClose: () => void;
  onSave: (patch: { operation: Operation; amountMinor: number }) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [op, setOp] = useState<Operation>(tx.operation);
  const [amount, setAmount] = useState(() => formatMinor(tx.amountMinor));
  const [error, setError] = useState("");

  const submit = () => {
    const minor = parseAmountToMinor(amount);
    if (minor === null || minor <= 0) {
      setError("Enter a valid amount");
      return;
    }
    onSave({ operation: op, amountMinor: minor });
    setEditing(false);
  };

  const history = [...tx.history].reverse(); // newest first

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={editing ? "Edit transaction" : "Transaction details"}
    >
      {editing ? (
        <div className="space-y-4">
          <OperationPicker value={op} onChange={setOp} />
          <AmountInput value={amount} onChange={setAmount} onEnter={submit} />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={() => setEditing(false)}
              className="flex-1 rounded-xl border border-white/10 py-3 font-medium text-gray-300 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              onClick={submit}
              className="flex-1 rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500"
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#0f1115] p-4 text-center">
            <p className="text-xs uppercase tracking-wide text-gray-500">
              Current value
            </p>
            <p
              className={`mt-1 text-4xl font-bold ${
                tx.operation === "-" ? "text-red-400" : "text-emerald-400"
              }`}
            >
              {tx.operation}
              {formatCurrency(currency, tx.amountMinor)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-[#0f1115] p-3">
              <p className="text-xs uppercase tracking-wide text-gray-500">
                Created
              </p>
              <p className="mt-1 text-gray-200">
                {friendlyDateTime(tx.createdAt)}
              </p>
            </div>
            <div className="rounded-xl bg-[#0f1115] p-3">
              <p className="text-xs uppercase tracking-wide text-gray-500">
                Last updated
              </p>
              <p className="mt-1 text-gray-200">
                {friendlyDateTime(tx.updatedAt)}
              </p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-gray-500">
              History ({history.length})
            </p>
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {history.map((h, idx) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-lg bg-[#0f1115] px-3 py-2"
                >
                  <span
                    className={`font-semibold ${
                      h.operation === "-" ? "text-red-400" : "text-emerald-400"
                    }`}
                  >
                    {h.operation}
                    {formatCurrency(currency, h.amountMinor)}
                    {idx === 0 && (
                      <span className="ml-2 rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] uppercase text-blue-300">
                        current
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-gray-500">
                    {friendlyDateTime(h.changedAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setEditing(true)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500"
            >
              <EditIcon width={18} height={18} /> Edit
            </button>
            <button
              onClick={onDelete}
              className="flex items-center justify-center gap-2 rounded-xl border border-red-500/40 px-4 py-3 font-semibold text-red-400 hover:bg-red-500/10"
            >
              <TrashIcon width={18} height={18} />
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
