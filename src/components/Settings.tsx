"use client";

import { useRef, useState } from "react";
import { useStore } from "@/lib/client/store";
import { useToast, useConfirm } from "./ui";
import { BackIcon } from "./icons";
import {
  clearWorkspace,
  getWorkspaceKey,
  getDisplayName,
  setDisplayName as persistName,
  api,
} from "@/lib/client/api";
import {
  googleSignOut,
  isGoogleConfigured,
  requestDriveAccess,
} from "@/lib/client/google";
import { clearStoredDriveFileId, isDriveConfigured } from "@/lib/client/cloud";
import type { NoteDTO } from "@/lib/types";

const CURRENCIES = ["₹", "$", "€", "£", "¥"];
const DEFAULT_CCY_KEY = "mynotes.defaultCurrency";

export function getDefaultCurrency(): string {
  if (typeof window === "undefined") return "₹";
  return localStorage.getItem(DEFAULT_CCY_KEY) || "₹";
}

export function Settings({
  onBack,
  onSignOut,
}: {
  onBack: () => void;
  onSignOut: () => void;
}) {
  const store = useStore();
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(() => getDisplayName());
  const [currency, setCurrency] = useState(() => getDefaultCurrency());
  const [keyVisible, setKeyVisible] = useState(false);
  const [driveConnected, setDriveConnected] = useState(() => isDriveConfigured());
  const workspaceKey = getWorkspaceKey() ?? "";

  const saveName = () => {
    persistName(name);
    void api.updateMe({ displayName: name }).catch(() => {});
    toast({ message: "Name saved" });
  };

  const applyCurrency = (c: string) => {
    setCurrency(c);
    localStorage.setItem(DEFAULT_CCY_KEY, c);
    // apply to all existing notes for consistency
    for (const n of store.notes) {
      if (n.currency !== c) store.updateNote(n.id, { currency: c });
    }
    toast({ message: `Currency set to ${c}` });
  };

  const doExport = () => {
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      notes: store.notes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mynotes-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { notes?: NoteDTO[] };
      if (!parsed.notes || !Array.isArray(parsed.notes)) {
        toast({ message: "Invalid backup file" });
        return;
      }
      const ok = await confirm({
        title: "Import backup?",
        message: `${parsed.notes.length} note(s) will be added to this account.`,
        confirmLabel: "Import",
      });
      if (!ok) return;
      await api.importNotes(parsed.notes);
      await store.refresh();
      toast({ message: `Imported ${parsed.notes.length} note(s)` });
    } catch {
      toast({ message: "Could not read backup file" });
    }
  };

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(workspaceKey);
      toast({ message: "Workspace key copied" });
    } catch {
      setKeyVisible(true);
    }
  };

  const doSignOut = async () => {
    const ok = await confirm({
      title: "Sign out?",
      message:
        "Your data stays safely in the cloud. Sign back in with the same account to restore it.",
      confirmLabel: "Sign out",
    });
    if (!ok) return;
    googleSignOut();
    clearWorkspace();
    clearStoredDriveFileId();
    localStorage.removeItem("mynotes.cache");
    localStorage.removeItem("mynotes.queue");
    onSignOut();
  };

  const statusLabel = {
    synced: "All changes synced",
    syncing: "Syncing…",
    offline: "Offline — will sync when online",
    error: "Sync failed",
  }[store.syncStatus];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-white/5 px-2 py-2">
        <button
          onClick={onBack}
          className="rounded-full p-2 text-gray-300 hover:bg-white/10"
          aria-label="Back"
        >
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold text-white">Settings</h1>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
        {/* Account */}
        <Section title="Account">
          <div className="flex items-center gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              placeholder="Your name"
              className="flex-1 rounded-xl border border-white/10 bg-[#0f1115] px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div className="mt-3 rounded-xl bg-[#0f1115] p-3">
            <p className="text-xs uppercase tracking-wide text-gray-500">
              Workspace key (your account identity)
            </p>
            <p className="mt-1 break-all font-mono text-xs text-gray-300">
              {keyVisible ? workspaceKey : "•".repeat(24)}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => setKeyVisible((v) => !v)}
                className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-gray-300 hover:bg-white/10"
              >
                {keyVisible ? "Hide" : "Show"}
              </button>
              <button
                onClick={copyKey}
                className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-gray-300 hover:bg-white/10"
              >
                Copy
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-gray-500">
              We use Google Drive to securely save your notes so they can be restored
              after reinstall or on another device. Keep this account identity private.
            </p>
          </div>
          <button
            onClick={doSignOut}
            className="mt-3 w-full rounded-xl border border-red-500/40 py-2.5 text-sm font-semibold text-red-400 hover:bg-red-500/10"
          >
            Sign out
          </button>
        </Section>

        {/* Sync */}
        <Section title="Sync">
          <div className="flex items-center justify-between rounded-xl bg-[#0f1115] px-4 py-3 text-sm">
            <span className="text-gray-400">Status</span>
            <span className="text-gray-200">{statusLabel}</span>
          </div>
          <button
            onClick={() => void store.syncNow()}
            className="mt-2 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Sync now
          </button>
          {!driveConnected && isGoogleConfigured() && (
            <button
              onClick={() => {
                void requestDriveAccess(
                  () => {
                    setDriveConnected(true);
                    void store.refresh();
                    toast({ message: "Google Drive backup enabled" });
                  },
                  (message) => toast({ message }),
                );
              }}
              className="mt-2 w-full rounded-xl border border-blue-500/40 py-2.5 text-sm font-semibold text-blue-300 hover:bg-blue-500/10"
            >
              Enable Google Drive backup
            </button>
          )}
        </Section>

        {/* Currency */}
        <Section title="Currency">
          <div className="flex flex-wrap gap-2">
            {CURRENCIES.map((c) => (
              <button
                key={c}
                onClick={() => applyCurrency(c)}
                className={`flex h-11 w-11 items-center justify-center rounded-xl border text-lg ${
                  currency === c
                    ? "border-blue-500 bg-blue-500/15 text-white"
                    : "border-white/10 bg-[#0f1115] text-gray-400"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </Section>

        {/* Data */}
        <Section title="Data">
          <button
            onClick={doExport}
            className="w-full rounded-xl bg-white/5 py-2.5 text-sm font-medium text-gray-200 hover:bg-white/10"
          >
            Export data (JSON)
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="mt-2 w-full rounded-xl bg-white/5 py-2.5 text-sm font-medium text-gray-200 hover:bg-white/10"
          >
            Import data
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = "";
            }}
          />
        </Section>

        <Section title="About">
          <p className="text-sm text-gray-400">My Notes — Value Tracker</p>
          <p className="text-xs text-gray-600">Version 1.0.0 · schema v1</p>
          <p className="mt-2 text-[11px] leading-relaxed text-gray-600">
            Every amount is stored as a separate record with its own
            created/updated time and full edit history, so you never forget which
            value you entered when.
          </p>
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </h2>
      {children}
    </div>
  );
}
