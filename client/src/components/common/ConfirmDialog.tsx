import { Show, createEffect, mergeProps, onCleanup, type ParentComponent } from 'solid-js';
import { Portal } from 'solid-js/web';
import { AlertTriangle, X } from 'lucide-solid';
import { Button } from './Button';
export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}
export const ConfirmDialog: ParentComponent<ConfirmDialogProps> = props => {
  const merged = mergeProps({
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    destructive: false
  } as const, props);
  createEffect(() => {
    if (!merged.open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') merged.onCancel();
    };
    window.addEventListener('keydown', onKey);
    onCleanup(() => window.removeEventListener('keydown', onKey));
  });
  return <Show when={merged.open}>
      <Portal>
        <div class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm" onClick={merged.onCancel} role="dialog" aria-modal="true" aria-label={merged.title}>
          <div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl p-5 space-y-4 animate-slide-up" onClick={event => event.stopPropagation()}>
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <div class={`w-9 h-9 rounded-xl flex items-center justify-center ${merged.destructive ? 'bg-rose-500/10 border border-rose-500/30' : 'bg-teal-500/10 border border-teal-500/30'}`}>
                  <AlertTriangle class={`w-4.5 h-4.5 ${merged.destructive ? 'text-rose-400' : 'text-teal-400'}`} style={{
                  width: '18px',
                  height: '18px'
                }} />
                </div>
                <h3 class="text-sm font-bold text-slate-900">{merged.title}</h3>
              </div>
              <button type="button" onClick={merged.onCancel} class="text-slate-500 hover:text-slate-900 transition-colors" aria-label="Close">
                <X class="w-4 h-4" />
              </button>
            </div>
            <p class="text-xs text-slate-400 leading-relaxed">{merged.message}</p>
            <div class="flex items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={merged.onCancel}>{merged.cancelLabel}</Button>
              <Button variant={merged.destructive ? 'danger' : 'primary'} size="sm" onClick={merged.onConfirm}>{merged.confirmLabel}</Button>
            </div>
          </div>
        </div>
      </Portal>
    </Show>;
};
export default ConfirmDialog;
