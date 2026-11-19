import { createEffect, createSignal, onCleanup, type Accessor } from 'solid-js';
export function useDebounce<T>(value: Accessor<T>, delay = 300): Accessor<T> {
  const [debouncedValue, setDebouncedValue] = createSignal<T>(value());
  createEffect(() => {
    const nextValue = value();
    const handler = setTimeout(() => setDebouncedValue(() => nextValue), delay);
    onCleanup(() => clearTimeout(handler));
  });
  return debouncedValue;
}
