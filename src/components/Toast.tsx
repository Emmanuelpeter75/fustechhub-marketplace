import { useCallback, useRef, useState, type ReactNode } from 'react';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const STYLES: Record<ToastKind, string> = {
  success: 'bg-navy-deep text-white',
  error: 'bg-error-container text-[#93000A]',
  info: 'bg-sky-tint text-navy-deep',
};

// A tiny toast helper. Call `toast(message)` to show a transient notification; render the
// returned `toasts` node once near the top of the page. Success notices use toasts so they
// don't need to stay pinned on screen like a static banner.
export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = ++counter.current;
      setToasts((list) => [...list, { id, message, kind }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  const toastsNode: ReactNode = (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto w-full max-w-sm rounded-md px-4 py-3 text-sm font-semibold shadow-lg ${STYLES[t.kind]}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );

  return { toast, toasts: toastsNode };
}
