"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/client/store";
import { BottomSheet, TextField } from "./ui";
import { NoteCard } from "./NoteCard";
import {
  GridIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SortIcon,
} from "./icons";
import { noteMatchesSearch, sortNotes } from "@/lib/client/notes-util";
import type { NoteType, SortMode } from "@/lib/types";
import { SyncBadge } from "./SyncBadge";

const NOTE_TYPES: [NoteType, string, string][] = [
  ["money", "Value tracker", "Rows of + / − amounts with totals & history"],
  ["checklist", "Checklist", "Simple check-off items"],
  ["text", "Text note", "Plain notes, ideas, links"],
];

export function Home({
  onOpenNote,
  onOpenSettings,
  displayName,
}: {
  onOpenNote: (id: string) => void;
  onOpenSettings: () => void;
  displayName: string;
}) {
  const store = useStore();

  const [query, setQuery] = useState("");
  const [grid, setGrid] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>("updated");
  const [sortOpen, setSortOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<NoteType>("money");

  const visible = useMemo(() => {
    const filtered = store.notes
      .filter((n) => !n.archived)
      .filter((n) => noteMatchesSearch(n, query));
    return sortNotes(filtered, sortMode);
  }, [store.notes, query, sortMode]);

  const doCreate = () => {
    const defaultCurrency =
      (typeof window !== "undefined" &&
        localStorage.getItem("mynotes.defaultCurrency")) ||
      "₹";
    const id = store.createNote({
      title: newTitle.trim(),
      type: newType,
      currency: defaultCurrency,
    });
    setNewTitle("");
    setNewType("money");
    setCreateOpen(false);
    onOpenNote(id);
  };

  const initial = (displayName || "M").charAt(0).toUpperCase();

  return (
    <div className="flex h-full flex-col">
      {/* top bar */}
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#1a1d24] px-3 py-2">
          <SearchIcon width={20} height={20} className="text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, rows, amounts…"
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder-gray-500"
          />
          <button
            onClick={onOpenSettings}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white"
            aria-label="Account & settings"
          >
            {initial}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <SyncBadge />
          <div className="flex items-center gap-1 text-gray-400">
            <button
              onClick={() => setSortOpen(true)}
              className="rounded-full p-2 hover:bg-white/10"
              aria-label="Sort"
            >
              <SortIcon width={20} height={20} />
            </button>
            <button
              onClick={() => setGrid((g) => !g)}
              className="rounded-full p-2 hover:bg-white/10"
              aria-label="Toggle layout"
            >
              {grid ? (
                <ListIcon width={20} height={20} />
              ) : (
                <GridIcon width={20} height={20} />
              )}
            </button>
            <button
              onClick={onOpenSettings}
              className="rounded-full p-2 hover:bg-white/10"
              aria-label="Settings"
            >
              <SettingsIcon width={20} height={20} />
            </button>
          </div>
        </div>
      </div>

      {/* notes */}
      <div className="flex-1 overflow-y-auto px-4 pb-28 pt-3">
        {store.loading && store.notes.length === 0 ? (
          <p className="py-16 text-center text-sm text-gray-500">
            Loading your notes…
          </p>
        ) : visible.length === 0 ? (
          <EmptyState hasQuery={!!query} onCreate={() => setCreateOpen(true)} />
        ) : (
          <div className={grid ? "columns-2 gap-3" : "flex flex-col"}>
            {visible.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onOpen={() => onOpenNote(note.id)}
                onTogglePin={() =>
                  store.updateNote(note.id, { pinned: !note.pinned })
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={() => setCreateOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-900/40 hover:bg-blue-500"
        aria-label="New note"
      >
        <PlusIcon width={26} height={26} />
      </button>

      {/* sort sheet */}
      <BottomSheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        <div className="space-y-1">
          {(
            [
              ["updated", "Last updated"],
              ["created", "Created date"],
              ["alpha", "Alphabetical"],
            ] as [SortMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => {
                setSortMode(mode);
                setSortOpen(false);
              }}
              className={`w-full rounded-xl px-4 py-3 text-left text-sm ${
                sortMode === mode
                  ? "bg-blue-600/20 text-blue-300"
                  : "text-gray-300 hover:bg-white/5"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* create sheet */}
      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New note"
      >
        <div className="space-y-4">
          <TextField
            value={newTitle}
            onChange={setNewTitle}
            placeholder="Note title (e.g. Money, Birthday)"
            autoFocus
            onEnter={doCreate}
          />
          <div className="space-y-2">
            {NOTE_TYPES.map(([t, label, desc]) => (
              <button
                key={t}
                onClick={() => setNewType(t)}
                className={`flex w-full flex-col rounded-xl border px-4 py-3 text-left ${
                  newType === t
                    ? "border-blue-500 bg-blue-500/10"
                    : "border-white/10 bg-[#0f1115]"
                }`}
              >
                <span className="text-sm font-semibold text-white">{label}</span>
                <span className="text-xs text-gray-500">{desc}</span>
              </button>
            ))}
          </div>
          <button
            onClick={doCreate}
            className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-500"
          >
            Create note
          </button>
        </div>
      </BottomSheet>

    </div>
  );
}

function EmptyState({
  hasQuery,
  onCreate,
}: {
  hasQuery: boolean;
  onCreate: () => void;
}) {
  if (hasQuery) {
    return (
      <p className="py-16 text-center text-sm text-gray-500">
        No notes match your search.
      </p>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 text-3xl">
        🗒️
      </div>
      <h2 className="text-lg font-semibold text-white">No notes yet</h2>
      <p className="mt-1 max-w-xs text-sm text-gray-500">
        Create your first note to start tracking values, checklists and ideas.
      </p>
      <button
        onClick={onCreate}
        className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500"
      >
        <PlusIcon width={18} height={18} /> Create note
      </button>
    </div>
  );
}
