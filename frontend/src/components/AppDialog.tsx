"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function AppDialog({ labelledBy, onClose, busy = false, className, children }: {
  labelledBy: string;
  onClose: () => void;
  busy?: boolean;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      data-app-dialog
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className={`m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain rounded-card border border-hairline-strong bg-canvas p-4 text-ink shadow-overlay backdrop:bg-scrim/30 sm:p-6 ${className}`}
    >
      {children}
    </dialog>
  );
}
