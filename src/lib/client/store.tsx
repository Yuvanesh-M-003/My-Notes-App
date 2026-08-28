"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  HistoryEntryDTO,
  NoteDTO,
  Operation,
  RowDTO,
  TransactionDTO,
} from "@/lib/types";
import { newId } from "@/lib/id";
import { getWorkspaceKey } from "@/lib/client/api";
import {
  isDriveConfigured,
  loadNotesFromDrive,
  saveNotesToDrive,
} from "@/lib/client/cloud";

export type SyncStatus = "synced" | "syncing" | "offline" | "error";

const CACHE_KEY = "mynotes.cache";

interface StoreValue {
  notes: NoteDTO[];
  loading: boolean;
  syncStatus: SyncStatus;
  pendingCount: number;
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
  createNote: (input: Partial<NoteDTO>) => string;
  updateNote: (id: string, patch: Partial<NoteDTO>) => void;
  deleteNote: (id: string) => void;
  restoreNote: (note: NoteDTO) => void;
  createRow: (noteId: string, title: string, checked?: boolean) => string;
  updateRow: (rowId: string, patch: Partial<RowDTO>) => void;
  deleteRow: (rowId: string) => void;
  createTx: (rowId: string, operation: Operation, amountMinor: number) => string;
  updateTx: (
    txId: string,
    patch: { operation?: Operation; amountMinor?: number },
  ) => void;
  deleteTx: (txId: string) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function loadCache(): NoteDTO[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as NoteDTO[]) : [];
  } catch {
    return [];
  }
}

function saveCache(notes: NoteDTO[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(notes));
  } catch {
    /* ignore quota */
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [notes, setNotes] = useState<NoteDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("synced");
  const [pendingCount, setPendingCount] = useState(0);

  const notesRef = useRef<NoteDTO[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commit = useCallback((updater: (prev: NoteDTO[]) => NoteDTO[]) => {
    setNotes((prev) => {
      const next = updater(prev);
      notesRef.current = next;
      saveCache(next);
      return next;
    });
  }, []);

  const flush = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    if (!getWorkspaceKey() || !isDriveConfigured()) {
      setSyncStatus("offline");
      return;
    }

    setSyncStatus("syncing");
    try {
      const ok = await saveNotesToDrive(notesRef.current);
      if (!ok) {
        setSyncStatus("error");
        return;
      }
      setSyncStatus("synced");
      setPendingCount(0);
    } catch {
      setSyncStatus("error");
    }
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => {
      void flush();
    }, 1200);
  }, [flush]);

  const refresh = useCallback(async () => {
    setLoading(true);
    const cached = loadCache();
    if (cached.length > 0) {
      notesRef.current = cached;
      setNotes(cached);
    }

    try {
      const workspaceKey = getWorkspaceKey();
      if (!workspaceKey || !isDriveConfigured()) {
        setLoading(false);
        return;
      }

      const remoteNotes = await loadNotesFromDrive();
      if (Array.isArray(remoteNotes)) {
        notesRef.current = remoteNotes;
        setNotes(remoteNotes);
        saveCache(remoteNotes);
      }
    } catch {
      setSyncStatus("error");
    } finally {
      setLoading(false);
      setPendingCount(0);
    }
  }, []);

  useEffect(() => {
    const cached = loadCache();
    if (cached.length > 0) {
      notesRef.current = cached;
      setNotes(cached);
    }
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => {
      setSyncStatus("syncing");
      void flush();
    };
    const onOffline = () => setSyncStatus("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [flush]);

  const createNote: StoreValue["createNote"] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const note: NoteDTO = {
        id: newId("note"),
        title: input.title ?? "",
        type: input.type ?? "money",
        textBody: input.textBody ?? "",
        currency: input.currency ?? "₹",
        color: input.color ?? "default",
        pinned: false,
        archived: false,
        sortOrder: -Date.now(),
        createdAt: now,
        updatedAt: now,
        rows: [],
      };
      commit((prev) => [note, ...prev]);
      scheduleFlush();
      return note.id;
    },
    [commit, scheduleFlush],
  );

  const updateNote: StoreValue["updateNote"] = useCallback(
    (id, patch) => {
      commit((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, ...patch, updatedAt: new Date().toISOString() }
            : n,
        ),
      );
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const deleteNote: StoreValue["deleteNote"] = useCallback(
    (id) => {
      commit((prev) => prev.filter((n) => n.id !== id));
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const restoreNote: StoreValue["restoreNote"] = useCallback(
    (note) => {
      commit((prev) => [note, ...prev]);
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const createRow: StoreValue["createRow"] = useCallback(
    (noteId, title, checked = false) => {
      const now = new Date().toISOString();
      const row: RowDTO = {
        id: newId("row"),
        title,
        checked,
        sortOrder: Date.now(),
        createdAt: now,
        updatedAt: now,
        transactions: [],
      };
      commit((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? { ...n, rows: [...n.rows, row], updatedAt: now }
            : n,
        ),
      );
      scheduleFlush();
      return row.id;
    },
    [commit, scheduleFlush],
  );

  const updateRow: StoreValue["updateRow"] = useCallback(
    (rowId, patch) => {
      const now = new Date().toISOString();
      commit((prev) =>
        prev.map((n) => ({
          ...n,
          rows: n.rows.map((r) =>
            r.id === rowId ? { ...r, ...patch, updatedAt: now } : r,
          ),
        })),
      );
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const deleteRow: StoreValue["deleteRow"] = useCallback(
    (rowId) => {
      commit((prev) =>
        prev.map((n) => ({
          ...n,
          rows: n.rows.filter((r) => r.id !== rowId),
        })),
      );
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const createTx: StoreValue["createTx"] = useCallback(
    (rowId, operation, amountMinor) => {
      const now = new Date().toISOString();
      const tx: TransactionDTO = {
        id: newId("tx"),
        operation,
        amountMinor,
        sortOrder: Date.now(),
        createdAt: now,
        updatedAt: now,
        history: [
          {
            id: newId("hist"),
            operation,
            amountMinor,
            changedAt: now,
          },
        ],
      };
      commit((prev) =>
        prev.map((n) => ({
          ...n,
          updatedAt: n.rows.some((r) => r.id === rowId) ? now : n.updatedAt,
          rows: n.rows.map((r) =>
            r.id === rowId
              ? { ...r, transactions: [...r.transactions, tx], updatedAt: now }
              : r,
          ),
        })),
      );
      scheduleFlush();
      return tx.id;
    },
    [commit, scheduleFlush],
  );

  const updateTx: StoreValue["updateTx"] = useCallback(
    (txId, patch) => {
      const now = new Date().toISOString();
      commit((prev) =>
        prev.map((n) => ({
          ...n,
          rows: n.rows.map((r) => ({
            ...r,
            transactions: r.transactions.map((t) => {
              if (t.id !== txId) return t;
              const nextOp = patch.operation ?? t.operation;
              const nextAmt =
                patch.amountMinor !== undefined
                  ? patch.amountMinor
                  : t.amountMinor;
              if (nextOp === t.operation && nextAmt === t.amountMinor) return t;
              const hist: HistoryEntryDTO = {
                id: newId("hist"),
                operation: nextOp,
                amountMinor: nextAmt,
                changedAt: now,
              };
              return {
                ...t,
                operation: nextOp,
                amountMinor: nextAmt,
                updatedAt: now,
                history: [...t.history, hist],
              };
            }),
          })),
        })),
      );
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const deleteTx: StoreValue["deleteTx"] = useCallback(
    (txId) => {
      commit((prev) =>
        prev.map((n) => ({
          ...n,
          rows: n.rows.map((r) => ({
            ...r,
            transactions: r.transactions.filter((t) => t.id !== txId),
          })),
        })),
      );
      scheduleFlush();
    },
    [commit, scheduleFlush],
  );

  const value: StoreValue = {
    notes,
    loading,
    syncStatus,
    pendingCount,
    refresh,
    syncNow: flush,
    createNote,
    updateNote,
    deleteNote,
    restoreNote,
    createRow,
    updateRow,
    deleteRow,
    createTx,
    updateTx,
    deleteTx,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
