import { splitProps, type JSX, type ParentComponent } from 'solid-js';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
type TableProps = JSX.HTMLAttributes<HTMLTableElement> & {
  className?: string;
};
export const Table: ParentComponent<TableProps> = props => {
  const [local, rest] = splitProps(props, ['children', 'className']);
  return <div class="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table class={twMerge(clsx('w-full text-left text-sm text-slate-700', local.className))} {...rest}>
        {local.children}
      </table>
    </div>;
};
export const TableHeader: ParentComponent<{
  className?: string;
}> = props => <thead class={clsx('bg-slate-50 text-xs uppercase tracking-wider text-slate-600 border-b border-slate-200', props.className)}>{props.children}</thead>;
export const TableBody: ParentComponent<{
  className?: string;
}> = props => <tbody class={clsx('divide-y divide-slate-100', props.className)}>{props.children}</tbody>;
export const TableRow: ParentComponent<{
  className?: string;
  onClick?: () => void;
}> = props => <tr onClick={props.onClick} class={clsx('transition-colors duration-150 hover:bg-slate-50', props.onClick && 'cursor-pointer', props.className)}>{props.children}</tr>;
export const TableHead: ParentComponent<{
  className?: string;
}> = props => <th class={clsx('px-4 py-3.5 font-bold text-slate-700', props.className)}>{props.children}</th>;
export const TableCell: ParentComponent<{
  className?: string;
  onClick?: JSX.EventHandler<HTMLTableCellElement, MouseEvent>;
}> = props => <td onClick={props.onClick} class={clsx('px-4 py-3.5 align-middle text-slate-800', props.className)}>{props.children}</td>;
