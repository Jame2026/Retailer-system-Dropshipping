import { Button } from "./Button";
import { mergeProps, createSignal, createEffect, ParentComponent } from "solid-js";
export interface PageJumpFormProps {
  page: number;
  totalPages: number;
  onPageChange: (targetPage: number) => void;
  className?: string;
}
export const PageJumpForm: ParentComponent<PageJumpFormProps> = __props => {
  const __propsWithDefaults = mergeProps({
    className: ''
  } as const, __props);
  const [jumpInput, setJumpInput] = createSignal<string>(String(__propsWithDefaults.page));
  createEffect(() => {
    setJumpInput(String(__propsWithDefaults.page));
  });
  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const target = parseInt(jumpInput(), 10);
    if (!isNaN(target) && target >= 1 && target <= __propsWithDefaults.totalPages) {
      __propsWithDefaults.onPageChange(target);
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    } else {
      setJumpInput(String(__propsWithDefaults.page));
    }
  };
  return <form onSubmit={handleSubmit} class={`flex items-center gap-1.5 ml-2 ${__propsWithDefaults.className}`}>
      <input type="number" min={1} max={__propsWithDefaults.totalPages} value={jumpInput()} onChange={e => setJumpInput(e.target.value)} class="w-12 px-1.5 py-1 text-center bg-white border border-slate-300 rounded-lg text-slate-900 font-mono text-xs focus:outline-none focus:border-teal-600 h-8" aria-label="Target page" />
      <span class="text-slate-400">/ {__propsWithDefaults.totalPages}</span>
      <Button type="submit" variant="outline" size="sm" className="h-8 px-2 text-xs">
        Go
      </Button>
    </form>;
};
