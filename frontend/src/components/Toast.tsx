"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastVariant = "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TOAST_DURATION_MS = 4000;

/**
 * Provider toast bersama. Setiap toast punya timer sendiri yang disimpan di
 * ref dan dibersihkan saat unmount; timer toast lain tidak menutup toast ini.
 * Posisi responsif (bawah di desktop, atas di ponsel) murni lewat kelas
 * Tailwind — tanpa membaca window saat render.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, variant: ToastVariant) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev, { id, message, variant }]);
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, TOAST_DURATION_MS)
      );
    },
    []
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const success = useCallback((message: string) => push(message, "success"), [push]);
  const error = useCallback((message: string) => push(message, "error"), [push]);
  const toastApi: ToastApi = { success, error };

  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 top-16 z-[60] flex flex-col gap-2 md:inset-x-auto md:bottom-4 md:left-auto md:right-4 md:top-auto"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 rounded-card border border-hairline-strong bg-canvas px-4 py-3 shadow-overlay"
            >
              <p
                className={`text-sm ${
                  t.variant === "error" ? "text-danger" : "text-body"
                }`}
              >
                {t.message}
              </p>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => dismiss(t.id)}
                className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:size-6"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus dipakai di dalam <ToastProvider>.");
  }
  return ctx;
}