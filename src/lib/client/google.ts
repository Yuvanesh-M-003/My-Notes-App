"use client";

import {
  setWorkspaceKey,
  setDisplayName,
} from "@/lib/client/api";
import {
  clearDriveAccessToken,
  setDriveAccessToken,
  clearStoredDriveFileId,
} from "@/lib/client/cloud";

export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

export function isGoogleConfigured(): boolean {
  return GOOGLE_CLIENT_ID.trim().length > 0;
}

interface CredentialResponse {
  credential: string;
}

interface TokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (resp: CredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    ux_mode?: "popup" | "redirect";
  }): void;
  prompt(momentListener?: (notification: PromptMoment) => void): void;
  renderButton(
    parent: HTMLElement,
    options: Record<string, unknown>,
  ): void;
  disableAutoSelect(): void;
}

interface GoogleTokenClient {
  requestAccessToken: () => void;
}

interface PromptMoment {
  isNotDisplayed(): boolean;
  isSkippedMoment(): boolean;
  isDismissedMoment(): boolean;
  getNotDisplayedReason(): string;
  getSkippedReason(): string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: GoogleAccountsId;
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: TokenResponse) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("no window"));
      return;
    }
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load Google script")),
      );
      return;
    }
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(s);
  });
}

export interface GoogleUser {
  userId: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

export async function requestDriveAccess(
  onSuccess?: (token: string) => void,
  onError?: (message: string) => void,
): Promise<boolean> {
  if (!isGoogleConfigured()) {
    onError?.("Google Sign-In is not configured.");
    return false;
  }

  try {
    await loadScript();
  } catch {
    onError?.("Could not reach Google. Check your connection.");
    return false;
  }

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    onError?.("Google Drive access is unavailable in this browser.");
    return false;
  }

  return new Promise((resolve) => {
    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_DRIVE_SCOPE,
      callback: (resp: TokenResponse) => {
        if (resp.error || !resp.access_token) {
          onError?.("Google Drive permission was not granted.");
          clearDriveAccessToken();
          resolve(false);
          return;
        }
        setDriveAccessToken(resp.access_token);
        onSuccess?.(resp.access_token);
        resolve(true);
      },
    });

    try {
      client.requestAccessToken();
    } catch {
      onError?.("Google Drive access could not be requested.");
      resolve(false);
    }
  });
}

export async function renderGoogleButton(
  container: HTMLElement,
  onSuccess: (user: GoogleUser) => void,
  onError: (message: string) => void,
): Promise<void> {
  if (!isGoogleConfigured()) {
    onError("Google Sign-In is not configured.");
    return;
  }
  try {
    await loadScript();
  } catch {
    onError("Could not reach Google. Check your connection.");
    return;
  }
  const id = window.google!.accounts.id;

  id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    ux_mode: "popup",
    cancel_on_tap_outside: true,
    callback: async (resp: CredentialResponse) => {
      try {
        const res = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential: resp.credential }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          onError(data.message || "Google verification failed.");
          return;
        }
        const user = (await res.json()) as GoogleUser;
        setWorkspaceKey(user.userId);
        if (user.name) setDisplayName(user.name);
        await requestDriveAccess(undefined, onError);
        onSuccess(user);
      } catch {
        onError("Sign-in failed. Please try again.");
      }
    },
  });

  container.innerHTML = "";
  id.renderButton(container, {
    theme: "outline",
    size: "large",
    type: "standard",
    shape: "pill",
    text: "continue_with",
    logo_alignment: "center",
    width: 280,
  });

  id.prompt();
}

export function googleSignOut() {
  try {
    window.google?.accounts.id.disableAutoSelect();
  } catch {
    /* ignore */
  }
  clearDriveAccessToken();
  clearStoredDriveFileId();
}
