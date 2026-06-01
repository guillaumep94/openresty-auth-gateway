"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastType = "success" | "error";

interface Toast {
  id:      number;
  message: string;
  type:    ToastType;
  visible: boolean;
}

interface ToastCtx {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastCtx>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

const DURATION   = 3000; // ms visible
const FADE_OUT   = 300;  // ms fade-out before removal

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const toast = useCallback((message: string, type: ToastType = "success") => {
    const id = ++counter.current;
    setToasts(prev => [...prev, { id, message, type, visible: true }]);

    // start fade-out
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, visible: false } : t));
    }, DURATION);

    // remove from DOM after fade completes
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, DURATION + FADE_OUT);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}

      {/* aria-live="polite" announces new toasts to screen readers without interrupting */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none"
           aria-live="polite">
        {toasts.map(t => (
          <div
            key={t.id}
            style={{ transition: `opacity ${FADE_OUT}ms ease`, opacity: t.visible ? 1 : 0 }}
            className={[
              "pointer-events-auto px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white min-w-48",
              t.type === "success"
                ? "bg-green-600 dark:bg-green-700"
                : "bg-red-600 dark:bg-red-700",
            ].join(" ")}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
