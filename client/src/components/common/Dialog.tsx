import { createEffect, mergeProps, onCleanup, Show, type JSX, type ParentComponent } from 'solid-js';
import { X } from 'lucide-solid';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: JSX.Element;
  children: JSX.Element;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const maxWidths: Record<NonNullable<DialogProps['maxWidth']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

export const Dialog: ParentComponent<DialogProps> = (props) => {
  const merged = mergeProps({ maxWidth: 'lg' } as const, props);

  createEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') merged.onClose();
    };
    if (merged.isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    onCleanup(() => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    });
  });

  return (
    <Show when={merged.isOpen}>
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={merged.onClose} />
        <div class={`relative w-full ${maxWidths[merged.maxWidth]} bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 z-10 animate-scale-up text-slate-900 max-h-[90vh] overflow-y-auto`}>
          <div class="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 class="text-lg font-bold text-slate-900">{merged.title}</h3>
              {merged.description && <div class="text-xs text-slate-500 mt-0.5">{merged.description}</div>}
            </div>
            <button onClick={merged.onClose} class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"><X class="w-5 h-5" /></button>
          </div>
          <div class="mt-4">{merged.children}</div>
        </div>
      </div>
    </Show>
  );
};
