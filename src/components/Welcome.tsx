"use client";

import { useEffect, useRef, useState } from "react";
import {
  createWorkspaceKey,
  setWorkspaceKey,
  setDisplayName,
} from "@/lib/client/api";
import {
  isGoogleConfigured,
  renderGoogleButton,
} from "@/lib/client/google";
import { GoogleIcon } from "./icons";

// AUTH
// "Continue with Google" (Option A) uses the real Google Identity Services
// ID-token flow: the returned token is verified server-side and the Google
// account's stable subject id becomes the workspace key — so the same Google
// account recovers the same data on any device / after reinstall.
//
// Real Google Sign-In activates only when NEXT_PUBLIC_GOOGLE_CLIENT_ID is set
// (Google requires a registered OAuth client id). Where it is not configured
// (e.g. this preview sandbox) a clearly-labelled local mode keeps the app
// usable and offers the workspace-key recovery path.
export function Welcome({ onDone }: { onDone: () => void }) {
  const [recovering, setRecovering] = useState(false);
  const [existingKey, setExistingKey] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [googleReady, setGoogleReady] = useState(false);
  const btnRef = useRef<HTMLDivElement>(null);
  const configured = isGoogleConfigured();

  // Render the real Google button when configured and not in recovery view.
  useEffect(() => {
    if (!configured || recovering) return;
    let cancelled = false;
    const el = btnRef.current;
    if (!el) return;
    void renderGoogleButton(
      el,
      (user) => {
        if (cancelled) return;
        // workspace key + display name already persisted by the helper
        if (name.trim() && !user.name) setDisplayName(name.trim());
        onDone();
      },
      (msg) => {
        if (!cancelled) setError(msg);
      },
    ).then(() => {
      if (!cancelled) setGoogleReady(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured, recovering]);

  const startLocal = () => {
    createWorkspaceKey();
    if (name.trim()) setDisplayName(name.trim());
    onDone();
  };

  const recover = () => {
    const key = existingKey.trim();
    if (key.length < 8) {
      setError("Enter a valid workspace key.");
      return;
    }
    setWorkspaceKey(key);
    if (name.trim()) setDisplayName(name.trim());
    onDone();
  };

  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-blue-400 text-3xl shadow-lg">
        📒
      </div>
      <h1 className="text-3xl font-bold text-white">My Notes</h1>
      <p className="mt-3 max-w-xs text-base leading-relaxed text-gray-400">
        Your notes. Your data. Every amount keeps its own timestamp and history —
        synced with your account.
      </p>

      <div className="mt-8 w-full max-w-xs space-y-3">
        {!recovering ? (
          <>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full rounded-xl border border-white/10 bg-[#1a1d24] px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:border-blue-500"
            />

            {configured ? (
              <>
                {/* Real Google Identity Services button renders here */}
                <div
                  ref={btnRef}
                  className="flex min-h-[44px] justify-center"
                />
                {!googleReady && (
                  <p className="text-xs text-gray-500">Loading Google…</p>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={startLocal}
                  className="flex w-full items-center justify-center gap-3 rounded-xl bg-white py-3.5 font-semibold text-gray-800 hover:bg-gray-100"
                >
                  <GoogleIcon /> Continue with Google
                </button>
                <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-left text-[11px] leading-relaxed text-amber-300/90">
                  Google Sign-In isn’t configured in this environment, so this
                  starts a local account. Set{" "}
                  <span className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</span>{" "}
                  to enable real Google authentication.
                </p>
              </>
            )}

            {error && <p className="text-sm text-red-400">{error}</p>}

            <button
              onClick={() => {
                setError("");
                setRecovering(true);
              }}
              className="w-full py-2 text-sm text-gray-400 hover:text-gray-200"
            >
              Recover data from another device
            </button>
          </>
        ) : (
          <>
            <p className="text-left text-xs text-gray-500">
              Paste the workspace key from your other device (Settings →
              Account) to restore all your notes here.
            </p>
            <input
              value={existingKey}
              onChange={(e) => setExistingKey(e.target.value)}
              placeholder="Workspace key"
              className="w-full rounded-xl border border-white/10 bg-[#1a1d24] px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:border-blue-500"
            />
            {error && <p className="text-left text-sm text-red-400">{error}</p>}
            <button
              onClick={recover}
              className="w-full rounded-xl bg-blue-600 py-3.5 font-semibold text-white hover:bg-blue-500"
            >
              Restore my notes
            </button>
            <button
              onClick={() => {
                setError("");
                setRecovering(false);
              }}
              className="w-full py-2 text-sm text-gray-400 hover:text-gray-200"
            >
              Back
            </button>
          </>
        )}
      </div>

      <p className="mt-8 max-w-xs text-xs leading-relaxed text-gray-600">
        Your notes are stored in your account so they can be restored if you
        reinstall the app or change devices.
      </p>
    </div>
  );
}
