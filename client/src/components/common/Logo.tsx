import { mergeProps, ParentComponent } from "solid-js";
export interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  variant?: 'horizontal' | 'stacked';
}
export const Logo: ParentComponent<LogoProps> = __props => {
  const __propsWithDefaults = mergeProps({
    className: '',
    size: 'md',
    showText: true,
    variant: 'horizontal'
  } as const, __props);
  const iconSizes = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-10 h-10',
    xl: 'w-14 h-14'
  };
  const textSizes = {
    sm: {
      dropship: 'text-[11px] leading-tight font-extrabold tracking-tight',
      core: 'text-[12px] leading-none font-black',
      sub: 'text-[7px] leading-[9px] font-bold tracking-wider'
    },
    md: {
      dropship: 'text-xs leading-tight font-extrabold tracking-tight',
      core: 'text-sm leading-none font-black',
      sub: 'text-[8px] leading-[10px] font-bold tracking-wider'
    },
    lg: {
      dropship: 'text-sm leading-tight font-extrabold tracking-tight',
      core: 'text-base leading-none font-black',
      sub: 'text-[8px] leading-[10px] font-bold tracking-wider'
    },
    xl: {
      dropship: 'text-xl leading-tight font-extrabold tracking-tight',
      core: 'text-2xl leading-none font-black',
      sub: 'text-[11px] leading-[13px] font-bold tracking-wider'
    }
  };
  const tSize = textSizes[__propsWithDefaults.size];
  const IconElement = <img src="/dropship-logo-emblem.png" alt="Dropship Core Logo" class={`${iconSizes[__propsWithDefaults.size]} object-contain shrink-0`} onError={e => {
    // Fallback to SVG if image fails to load
    e.currentTarget.style.display = 'none';
  }} />;
  if (__propsWithDefaults.variant === 'stacked') {
    return <div class={`flex flex-col items-center text-center ${__propsWithDefaults.className}`}>
        {IconElement}
        {__propsWithDefaults.showText && <div class="mt-2 flex flex-col items-center">
            <span class={`${tSize.dropship} text-[#111827] uppercase`}>DROPSHIP</span>
            <div class="flex items-center gap-1 mt-0.5">
              <span class={`${tSize.core} text-[#0E8478] tracking-tight`}>CORE</span>
              <div class="flex flex-col text-left">
                <span class={`${tSize.sub} text-[#4B5563] uppercase`}>STORE</span>
                <span class={`${tSize.sub} text-[#4B5563] uppercase`}>MANAGER</span>
              </div>
            </div>
          </div>}
      </div>;
  }
  return <div class={`flex items-center gap-2.5 ${__propsWithDefaults.className}`}>
      {IconElement}
      {__propsWithDefaults.showText && <div class="flex flex-col text-left select-none">
          <span class={`${tSize.dropship} text-[#111827] uppercase`}>DROPSHIP</span>
          <div class="flex items-center gap-1.5">
            <span class={`${tSize.core} text-[#0E8478] tracking-tight`}>CORE</span>
            <div class="flex flex-col text-left">
              <span class={`${tSize.sub} text-[#4B5563] uppercase font-bold`}>STORE</span>
              <span class={`${tSize.sub} text-[#4B5563] uppercase font-bold`}>MANAGER</span>
            </div>
          </div>
        </div>}
    </div>;
};
