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
    box: 'bg-white border-emerald-200 text-slate-800',
    icon: <CheckCircle2 className="w-4 h-4 text-[#0E8478] shrink-0 mt-0.5" />,
  },
  error: {
    box: 'bg-white border-rose-200 text-slate-800',
    icon: <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />,
  },
  warning: {
    box: 'bg-white border-amber-200 text-slate-800',
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
  },
  info: {
    box: 'bg-white border-slate-200 text-slate-800',
    icon: <Info className="w-4 h-4 text-[#0E8478] shrink-0 mt-0.5" />,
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
      <div className="fixed top-20 right-5 z-[80] flex flex-col gap-2 pointer-events-none max-w-[calc(100vw-2.5rem)]">
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl shadow-lg border text-sm max-w-md transition-all duration-300 animate-slide-up ${style.box}`}
            >
              {style.icon}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900">{toast.title}</p>
                {toast.description && <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-700 p-0.5 rounded transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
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
