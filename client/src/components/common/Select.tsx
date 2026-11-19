import { splitProps, type JSX } from 'solid-js';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export interface SelectOption {
  value: string | number;
  label: string;
}
export interface SelectProps extends JSX.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  className?: string;
}
export const Select = (props: SelectProps) => {
  const [local, rest] = splitProps(props, ['label', 'error', 'options', 'className', 'id']);
  const selectId = () => local.id || local.label?.toLowerCase().replace(/\s+/g, '-');
  return <div class="w-full space-y-1.5">
      {local.label && <label for={selectId()} class="block text-xs font-semibold text-slate-700">
          {local.label}
        </label>}
      <select id={selectId()} class={twMerge(clsx('w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-all duration-150 disabled:opacity-50 shadow-sm', local.error && 'border-rose-500 focus:ring-rose-500/20 focus:border-rose-500', local.className))} {...rest}>
        {local.options.map(opt => <option value={opt.value} class="bg-white text-slate-900">
            {opt.label}
          </option>)}
      </select>
      {local.error && <p class="text-xs text-rose-600 font-medium">{local.error}</p>}
    </div>;
};
