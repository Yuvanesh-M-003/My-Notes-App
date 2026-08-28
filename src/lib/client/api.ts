"use client";

import { newId } from "@/lib/id";
import type { NoteDTO, Operation } from "@/lib/types";

const KEY_STORAGE = "mynotes.workspaceKey";
const NAME_STORAGE = "mynotes.displayName";

// The workspace key is the stand-in for the Google account identity: signing
// in with the same key on any device / after reinstall recovers the same data.
export function getWorkspaceKey(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(KEY_STORAGE);
}

export function setWorkspaceKey(key: string) {
  localStorage.setItem(KEY_STORAGE, key.trim());
}

export function createWorkspaceKey(): string {
  const key = newId("ws") + newId("k").slice(2);
  setWorkspaceKey(key);
  return key;
}

export function clearWorkspace() {
  localStorage.removeItem(KEY_STORAGE);
}

export function getDisplayName(): string {
  if (typeof window === "undefined") return "Me";
  return localStorage.getItem(NAME_STORAGE) || "Me";
}
export function setDisplayName(name: string) {
  localStorage.setItem(NAME_STORAGE, name);
}

async function req<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const key = getWorkspaceKey();
  if (!key) throw new Error("No workspace key");
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-workspace-key": key,
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status}: ${msg}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  getNotes: () => req<{ notes: NoteDTO[] }>("/api/notes"),
  createNote: (body: Partial<NoteDTO>) =>
    req<{ id: string }>("/api/notes", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateNote: (id: string, patch: Partial<NoteDTO>) =>
    req(`/api/notes/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteNote: (id: string) => req(`/api/notes/${id}`, { method: "DELETE" }),

  createRow: (
    noteId: string,
    body: { id?: string; title?: string; checked?: boolean },
  ) =>
    req<{ id: string }>(`/api/notes/${noteId}/rows`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateRow: (
    rowId: string,
    patch: { title?: string; checked?: boolean; sortOrder?: number },
  ) => req(`/api/rows/${rowId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteRow: (rowId: string) => req(`/api/rows/${rowId}`, { method: "DELETE" }),

  createTx: (
    rowId: string,
    body: { id?: string; operation: Operation; amountMinor: number },
  ) =>
    req<{ id: string }>(`/api/rows/${rowId}/transactions`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateTx: (
    txId: string,
    patch: { operation?: Operation; amountMinor?: number },
  ) =>
    req(`/api/transactions/${txId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteTx: (txId: string) =>
    req(`/api/transactions/${txId}`, { method: "DELETE" }),

  me: () =>
    req<{ id: string; displayName: string; email: string | null }>("/api/me"),
  updateMe: (patch: { displayName?: string; email?: string }) =>
    req("/api/me", { method: "PATCH", body: JSON.stringify(patch) }),

  importNotes: (notes: NoteDTO[]) =>
    req<{ imported: number }>("/api/import", {
      method: "POST",
      body: JSON.stringify({ notes }),
    }),
};
