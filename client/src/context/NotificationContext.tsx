import React, { createContext, useContext, useState, ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

interface NotificationContextValue {
  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  removeToast: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

const TOAST_STYLES: Record<ToastMessage['type'], { box: string; icon: ReactNode }> = {
  success: {
    box: 'bg-card border-emerald-200 text-body-strong',
    icon: <CheckCircle2 className="w-4 h-4 text-primary-dark shrink-0 mt-0.5" aria-hidden="true" />,
  },
  error: {
    box: 'bg-card border-rose-200 text-body-strong',
    icon: <AlertCircle className="w-4 h-4 text-sale shrink-0 mt-0.5" aria-hidden="true" />,
  },
  warning: {
    box: 'bg-card border-amber-200 text-body-strong',
    icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />,
  },
  info: {
    box: 'bg-card border-line text-body-strong',
    icon: <Info className="w-4 h-4 text-primary-dark shrink-0 mt-0.5" aria-hidden="true" />,
  },
};

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (type: ToastMessage['type'], title: string, description?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => removeToast(id), 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <NotificationContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-20 right-4 z-[80] flex flex-col gap-2 pointer-events-none max-w-[calc(100vw-2rem)]"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-card shadow-card-hover border text-ds-body max-w-md transition-all duration-200 ease-out animate-slide-up ${style.box}`}
            >
              {style.icon}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-body-strong">{toast.title}</p>
                {toast.description && (
                  <p className="text-ds-caption text-muted mt-0.5 leading-relaxed">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex items-center justify-center w-9 h-9 -mr-1.5 -mt-1.5 rounded-input text-muted hover:text-body-strong hover:bg-surface transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </NotificationContext.Provider>
  );
};

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within NotificationProvider');
  return context;
}
