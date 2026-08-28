"use client";

import { useStore } from "@/lib/client/store";
import { CloudIcon } from "./icons";

export function SyncBadge() {
  const { syncStatus, pendingCount, syncNow } = useStore();

  const map = {
    synced: { label: "Synced", color: "text-emerald-400" },
    syncing: { label: "Syncing…", color: "text-blue-400" },
    offline: {
      label: pendingCount > 0 ? "Waiting for internet" : "Offline",
      color: "text-amber-400",
    },
    error: { label: "Sync failed — retry", color: "text-red-400" },
  } as const;

  const s = map[syncStatus];

  return (
    <button
      onClick={() => void syncNow()}
      className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${s.color} hover:bg-white/5`}
    >
      <CloudIcon width={16} height={16} />
      {s.label}
      {pendingCount > 0 && (
        <span className="rounded-full bg-white/10 px-1.5 text-[10px] text-gray-300">
          {pendingCount}
        </span>
      )}
    </button>
  );
}
