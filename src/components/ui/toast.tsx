"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; message: string; kind: ToastKind };

type ToastContextValue = {
  toast: (message: string, kind?: ToastKind) => void;
};

const DURATION = 3200;

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <Toaster />");
  return ctx;
}

// Only the icon (and its soft circle) is coloured. Text always uses the theme's
// foreground: black in light mode, white in dark mode.
const kinds = {
  success: { Icon: CheckCircle2, icon: "bg-success/15 text-success", bar: "bg-success" },
  error: { Icon: XCircle, icon: "bg-destructive/15 text-destructive", bar: "bg-destructive" },
  info: { Icon: Info, icon: "bg-secondary text-pioneer-brand", bar: "bg-primary" },
} satisfies Record<ToastKind, { Icon: React.ComponentType<{ className?: string }>; icon: string; bar: string }>;

export function Toaster({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, kind: ToastKind = "info") => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-4), { id, message, kind }]); // keep at most 5 on screen
      timers.current.set(id, window.setTimeout(() => dismiss(id), DURATION));
    },
    [dismiss]
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-4 sm:w-[360px]"
      >
        {items.map((t) => {
          const { Icon, icon, bar } = kinds[t.kind];
          return (
            <div
              key={t.id}
              role={t.kind === "error" ? "alert" : "status"}
              className="pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-xl border border-gray-200 bg-white p-3 pr-2 text-sm text-black shadow-lg animate-in fade-in slide-in-from-top-2 duration-200 dark:border-gray-800 dark:bg-black dark:text-white"
            >
              <span className={`grid size-8 shrink-0 place-items-center rounded-full ${icon}`}>
                <Icon className="size-4.5" />
              </span>

              <p className="flex-1 self-center font-medium leading-snug text-black dark:text-white">{t.message}</p>

              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="grid size-7 shrink-0 place-items-center rounded-md text-black/60 transition-colors hover:bg-black/5 hover:text-black focus-visible:outline-2 focus-visible:outline-ring dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="size-4" />
              </button>

              {/* Time-left bar */}
              <span
                aria-hidden
                className={`absolute bottom-0 left-0 h-0.5 w-full origin-left opacity-70 ${bar}`}
                style={{ animation: `toast-progress ${DURATION}ms linear forwards` }}
              />
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes toast-progress { from { transform: scaleX(1); } to { transform: scaleX(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="toast-progress"] { animation: none !important; } }
      `}</style>
    </ToastContext.Provider>
  );
}