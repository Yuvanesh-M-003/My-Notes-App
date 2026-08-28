import type { NoteDTO } from "@/lib/types";
import { getWorkspaceKey } from "@/lib/client/api";

export const CLOUD_SCHEMA_VERSION = 1;
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
export const DRIVE_APP_ID = "mynotes-app";

export interface CloudDataEnvelope {
  schemaVersion: number;
  lastModified: string;
  notes: NoteDTO[];
}

function driveStorageKey(): string {
  const userKey = getWorkspaceKey();
  return userKey ? `mynotes.driveFileId.${userKey}` : "mynotes.driveFileId";
}

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("mynotes.driveAccessToken");
}

export function setDriveAccessToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem("mynotes.driveAccessToken", token);
}

export function clearDriveAccessToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("mynotes.driveAccessToken");
}

export function getStoredDriveFileId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(driveStorageKey());
}

export function setStoredDriveFileId(fileId: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(driveStorageKey(), fileId);
}

export function clearStoredDriveFileId() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(driveStorageKey());
}

export function isDriveConfigured(): boolean {
  return !!getAccessToken();
}

async function driveFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Google Drive is not authorized.");
  }

  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);

  return fetch(`https://www.googleapis.com${path}`, {
    ...init,
    headers,
  });
}

export async function findOrCreateDriveFile(): Promise<string | null> {
  const workspaceKey = getWorkspaceKey();
  if (!workspaceKey) return null;

  const storedId = getStoredDriveFileId();
  if (storedId) {
    try {
      const res = await driveFetch(
        `/drive/v3/files/${storedId}?fields=id,name,appProperties`,
      );
      if (res.ok) return storedId;
      clearStoredDriveFileId();
    } catch {
      clearStoredDriveFileId();
    }
  }

  const searchQuery = [
    "trashed = false",
    "mimeType = 'application/json'",
    `appProperties has { key='app' and value='${DRIVE_APP_ID}' }`,
    `appProperties has { key='workspaceKey' and value='${workspaceKey}' }`,
  ].join(" and ");

  const listRes = await driveFetch(
    `/drive/v3/files?q=${encodeURIComponent(searchQuery)}&fields=files(id,name,appProperties)&pageSize=20`,
  );

  if (!listRes.ok) {
    throw new Error("Could not search Google Drive for app data.");
  }

  const listData = (await listRes.json()) as {
    files?: Array<{ id: string; name?: string; appProperties?: Record<string, string> }>;
  };
  const existing = listData.files?.[0];
  if (existing?.id) {
    setStoredDriveFileId(existing.id);
    return existing.id;
  }

  const metadata = {
    name: "notes-data.json",
    mimeType: "application/json",
    parents: ["appDataFolder"],
    appProperties: {
      app: DRIVE_APP_ID,
      workspaceKey,
      schemaVersion: String(CLOUD_SCHEMA_VERSION),
    },
  };

  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" }),
  );
  form.append(
    "file",
    new Blob([JSON.stringify(makeEmptyCloudData())], { type: "application/json" }),
  );

  const createRes = await driveFetch(
    "/upload/drive/v3/files?uploadType=multipart&fields=id,name,appProperties",
    {
      method: "POST",
      body: form,
    },
  );

  if (!createRes.ok) {
    const text = await createRes.text().catch(() => "");
    throw new Error(text || "Could not create Google Drive backup file.");
  }

  const created = (await createRes.json()) as { id?: string };
  if (!created.id) {
    throw new Error("Google Drive file creation did not return an id.");
  }

  setStoredDriveFileId(created.id);
  return created.id;
}

export function makeEmptyCloudData(): CloudDataEnvelope {
  return {
    schemaVersion: CLOUD_SCHEMA_VERSION,
    lastModified: new Date().toISOString(),
    notes: [],
  };
}

export function validateCloudData(value: unknown): value is CloudDataEnvelope {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (data.schemaVersion !== CLOUD_SCHEMA_VERSION) return false;
  if (typeof data.lastModified !== "string") return false;
  if (!Array.isArray(data.notes)) return false;

  return data.notes.every((note) => {
    if (!note || typeof note !== "object") return false;
    const item = note as Record<string, unknown>;
    if (typeof item.id !== "string") return false;
    if (typeof item.title !== "string") return false;
    if (typeof item.type !== "string") return false;
    if (!Array.isArray(item.rows)) return false;
    return item.rows.every((row) => {
      if (!row || typeof row !== "object") return false;
      const r = row as Record<string, unknown>;
      if (typeof r.id !== "string") return false;
      if (typeof r.title !== "string") return false;
      if (!Array.isArray(r.transactions)) return false;
      return r.transactions.every((tx) => {
        if (!tx || typeof tx !== "object") return false;
        const t = tx as Record<string, unknown>;
        if (typeof t.id !== "string") return false;
        if (t.operation !== "+" && t.operation !== "-") return false;
        if (typeof t.amountMinor !== "number") return false;
        if (!Array.isArray(t.history)) return false;
        return true;
      });
    });
  });
}

export async function loadNotesFromDrive(): Promise<NoteDTO[] | null> {
  const workspaceKey = getWorkspaceKey();
  if (!workspaceKey || !isDriveConfigured()) return null;

  try {
    const fileId = await findOrCreateDriveFile();
    if (!fileId) return null;

    const res = await driveFetch(`/drive/v3/files/${fileId}?alt=media`);
    if (!res.ok) {
      if (res.status === 404) {
        clearStoredDriveFileId();
        return null;
      }
      throw new Error("Drive download failed.");
    }

    const text = await res.text();
    if (!text.trim()) {
      return [];
    }

    const parsed = JSON.parse(text) as unknown;
    if (!validateCloudData(parsed)) {
      throw new Error("Cloud data is invalid.");
    }

    return parsed.notes;
  } catch {
    return null;
  }
}

export async function saveNotesToDrive(notes: NoteDTO[]): Promise<boolean> {
  const workspaceKey = getWorkspaceKey();
  if (!workspaceKey || !isDriveConfigured()) return false;

  try {
    const fileId = await findOrCreateDriveFile();
    if (!fileId) return false;

    const payload: CloudDataEnvelope = {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      lastModified: new Date().toISOString(),
      notes,
    };

    const res = await driveFetch(`/upload/drive/v3/files/${fileId}?uploadType=media`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    return res.ok;
  } catch {
    return false;
  }
}
