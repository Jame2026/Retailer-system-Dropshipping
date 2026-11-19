import { mergeProps, createEffect, createSignal, ParentComponent, onCleanup } from "solid-js";
export interface AnimatedCounterProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}
export const AnimatedCounter: ParentComponent<AnimatedCounterProps> = __props => {
  const __propsWithDefaults = mergeProps({
    duration: 1000,
    prefix: '',
    suffix: '',
    decimals: 0,
    className: ''
  } as const, __props);
  const [displayValue, setDisplayValue] = createSignal(0);
  createEffect(() => {
    let startTime: number | null = null;
    let animationFrameId: number;
    const startValue = 0;
    const easeOutCubic = (x: number): number => 1 - Math.pow(1 - x, 3);
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / __propsWithDefaults.duration, 1);
      const easedProgress = easeOutCubic(progress);
      const current = startValue + (__propsWithDefaults.value - startValue) * easedProgress;
      setDisplayValue(current);
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(__propsWithDefaults.value);
      }
    };
    animationFrameId = requestAnimationFrame(step);
    onCleanup(() => cancelAnimationFrame(animationFrameId));
    return;
  });
  const formatted = __propsWithDefaults.decimals > 0 ? displayValue().toLocaleString(undefined, {
    minimumFractionDigits: __propsWithDefaults.decimals,
    maximumFractionDigits: __propsWithDefaults.decimals
  }) : Math.round(displayValue()).toLocaleString();
  return <span class={__propsWithDefaults.className}>
      {__propsWithDefaults.prefix}{formatted}{__propsWithDefaults.suffix}
    </span>;
};
