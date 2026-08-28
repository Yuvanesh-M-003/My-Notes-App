"use client";

import { useState, useSyncExternalStore } from "react";
import { StoreProvider } from "@/lib/client/store";
import { UIProvider } from "@/components/ui";
import { Welcome } from "@/components/Welcome";
import { Home } from "@/components/Home";
import { NoteDetail } from "@/components/NoteDetail";
import { Settings } from "@/components/Settings";
import { getWorkspaceKey, getDisplayName } from "@/lib/client/api";

type View =
  | { name: "home" }
  | { name: "detail"; noteId: string }
  | { name: "settings" };

const noopSubscribe = () => () => {};

function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export default function Page() {
  const hydrated = useHydrated();
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [view, setView] = useState<View>({ name: "home" });
  const [displayName, setName] = useState("Me");

  if (hydrated && !ready) {
    setReady(true);
    setSignedIn(!!getWorkspaceKey());
    setName(getDisplayName());
  }

  if (!ready) {
    return (
      <main className="mx-auto flex h-[100dvh] max-w-md items-center justify-center">
        <p className="text-sm text-gray-500">Loading…</p>
      </main>
    );
  }

  if (!signedIn) {
    return (
      <main className="mx-auto h-[100dvh] max-w-md">
        <Welcome
          onDone={() => {
            setName(getDisplayName());
            setSignedIn(true);
            setView({ name: "home" });
          }}
        />
      </main>
    );
  }

  return (
    <UIProvider>
      <StoreProvider>
        <main className="mx-auto h-[100dvh] max-w-md overflow-hidden">
          {view.name === "home" && (
            <Home
              displayName={displayName}
              onOpenNote={(id) => setView({ name: "detail", noteId: id })}
              onOpenSettings={() => setView({ name: "settings" })}
            />
          )}
          {view.name === "detail" && (
            <NoteDetail
              noteId={view.noteId}
              onBack={() => setView({ name: "home" })}
            />
          )}
          {view.name === "settings" && (
            <Settings
              onBack={() => {
                setName(getDisplayName());
                setView({ name: "home" });
              }}
              onSignOut={() => {
                setSignedIn(false);
                setView({ name: "home" });
              }}
            />
          )}
        </main>
      </StoreProvider>
    </UIProvider>
  );
}
