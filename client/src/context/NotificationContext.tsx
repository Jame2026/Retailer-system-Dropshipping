import { createContext, useContext, createSignal, ParentComponent, type Accessor, type JSX } from "solid-js";
export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
interface NotificationContextValue {
  toasts: Accessor<ToastMessage[]>;
  showToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  removeToast: (id: string) => void;
}
const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);
export const NotificationProvider: ParentComponent<{
  children: JSX.Element;
}> = __props => {
  const [toasts, setToasts] = createSignal<ToastMessage[]>([]);
  const showToast = (type: ToastMessage['type'], title: string, description?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastMessage = {
      id,
      type,
      title,
      description
    };
    setToasts(prev => [...prev, newToast]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };
  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };
  return <NotificationContext.Provider value={{
    toasts,
    showToast,
    removeToast
  }}>
      {__props.children}
      <div class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts().map(toast => <div class={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-2xl border text-sm max-w-md transition-all duration-300 animate-slide-up ${toast.type === 'success' ? 'bg-teal-950/90 border-teal-500/40 text-teal-200' : toast.type === 'error' ? 'bg-rose-950/90 border-rose-500/40 text-rose-200' : toast.type === 'warning' ? 'bg-amber-950/90 border-amber-500/40 text-amber-200' : 'bg-white/95 border-slate-200 text-slate-700'}`}>
            <div class="flex-1">
              <p class="font-semibold">{toast.title}</p>
              {toast.description && <p class="text-xs mt-1 opacity-80">{toast.description}</p>}
            </div>
            <button onClick={() => removeToast(toast.id)} class="opacity-70 hover:opacity-100 text-xs px-1">
              ✕
            </button>
          </div>)}
      </div>
    </NotificationContext.Provider>;
};
export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within NotificationProvider');
  return context;
}
