"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { CloseIcon } from "./icons";

// ---------------- Bottom sheet ----------------

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-black/60 animate-overlay"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-t-3xl border border-white/10 bg-[#1a1d24] p-5 pb-8 shadow-2xl animate-sheet sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        {title && (
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-gray-400 hover:bg-white/10"
              aria-label="Close"
            >
              <CloseIcon width={20} height={20} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

// ---------------- Confirm dialog ----------------

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

const ConfirmContext = createContext<
  ((opts: ConfirmOptions) => Promise<boolean>) | null
>(null);

// ---------------- Toast / Snackbar ----------------

interface Toast {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}
const ToastContext = createContext<((t: Omit<Toast, "id">) => void) | null>(
  null,
);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [confirmState, setConfirmState] = useState<
    (ConfirmOptions & { resolve: (v: boolean) => void }) | null
  >(null);

  const showToast = useCallback((t: Omit<Toast, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setToast({ ...t, id });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 5000);
  }, []);

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...opts, resolve });
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      <ToastContext.Provider value={showToast}>
        {children}

        {toast && (
          <div className="fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 rounded-xl border border-white/10 bg-[#2a2f3a] px-4 py-3 text-sm text-white shadow-xl animate-fade-up">
            <span>{toast.message}</span>
            {toast.actionLabel && (
              <button
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="font-semibold uppercase tracking-wide text-[#e8b923]"
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        )}

        {confirmState && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-6">
            <div
              className="absolute inset-0 bg-black/60 animate-overlay"
              onClick={() => {
                confirmState.resolve(false);
                setConfirmState(null);
              }}
            />
            <div className="relative z-10 w-full max-w-xs rounded-2xl border border-white/10 bg-[#1a1d24] p-5 shadow-2xl animate-fade-up">
              <h3 className="text-base font-semibold text-white">
                {confirmState.title}
              </h3>
              <p className="mt-2 text-sm text-gray-400">
                {confirmState.message}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => {
                    confirmState.resolve(false);
                    setConfirmState(null);
                  }}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    confirmState.resolve(true);
                    setConfirmState(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                    confirmState.danger
                      ? "bg-red-600 hover:bg-red-500"
                      : "bg-blue-600 hover:bg-blue-500"
                  }`}
                >
                  {confirmState.confirmLabel ?? "Confirm"}
                </button>
              </div>
            </div>
          </div>
        )}
      </ToastContext.Provider>
    </ConfirmContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within UIProvider");
  return ctx;
}
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within UIProvider");
  return ctx;
}

// ---------------- Small building blocks ----------------

export function TextField({
  value,
  onChange,
  placeholder,
  autoFocus,
  onEnter,
  type = "text",
  inputMode,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onEnter?: () => void;
  type?: string;
  inputMode?: "text" | "decimal" | "numeric";
}) {
  return (
    <input
      type={type}
      inputMode={inputMode}
      value={value}
      autoFocus={autoFocus}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onEnter) onEnter();
      }}
      className="w-full rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-base text-white placeholder-gray-500 outline-none focus:border-blue-500"
    />
  );
}
