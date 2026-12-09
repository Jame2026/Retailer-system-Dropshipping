import React, { useState } from 'react';

export interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  variant?: 'horizontal' | 'stacked';
  mode?: 'admin' | 'storefront';
  inverted?: boolean;
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showText = true,
  variant = 'horizontal',
  mode = 'admin',
  inverted = false,
}) => {
  // The emblem files are not in client/public yet, and a missing one previously
  // rendered as the browser's broken-image glyph on every page. Fall back to the
  // wordmark's own initial until the real asset is added.
  const [emblemFailed, setEmblemFailed] = useState(false);

  const iconSizes = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-10 h-10',
    xl: 'w-14 h-14',
  };

  const textSizes = {
    sm: {
      dropship: 'text-[11px] leading-tight font-extrabold tracking-tight',
      core: 'text-[12px] leading-none font-black',
      sub: 'text-[7px] leading-[9px] font-bold tracking-wider',
    },
    md: {
      dropship: 'text-xs leading-tight font-extrabold tracking-tight',
      core: 'text-sm leading-none font-black',
      sub: 'text-[8px] leading-[10px] font-bold tracking-wider',
    },
    lg: {
      dropship: 'text-sm leading-tight font-extrabold tracking-tight',
      core: 'text-base leading-none font-black',
      sub: 'text-[8px] leading-[10px] font-bold tracking-wider',
    },
    xl: {
      dropship: 'text-xl leading-tight font-extrabold tracking-tight',
      core: 'text-2xl leading-none font-black',
      sub: 'text-[11px] leading-[13px] font-bold tracking-wider',
    },
  };

  const tSize = textSizes[size];

  if (mode === 'storefront') {
    const storeSizes = {
      sm: { box: 'w-7 h-7 rounded-lg', title: 'text-sm', sub: 'text-[11px]' },
      md: { box: 'w-9 h-9 rounded-xl', title: 'text-base', sub: 'text-[11px]' },
      lg: { box: 'w-10 h-10 rounded-xl', title: 'text-lg', sub: 'text-[11px]' },
      xl: { box: 'w-12 h-12 rounded-2xl', title: 'text-2xl', sub: 'text-xs' },
    }[size];

    return (
      <div
        className={`flex ${
          variant === 'stacked' ? 'flex-col items-center text-center gap-2' : 'items-center gap-2.5'
        } ${className}`}
      >
        <div
          className={`${storeSizes.box} overflow-hidden flex items-center justify-center shrink-0 ${
            inverted ? 'bg-slate-700/60' : 'bg-zinc-900'
          }`}
        >
          {emblemFailed ? (
            <span aria-hidden="true" className="font-black text-white leading-none">
              V
            </span>
          ) : (
            <img
              src="/voisen-logo-emblem.png"
              alt="VOISEN Direct Store Logo"
              onError={() => setEmblemFailed(true)}
              className="w-full h-full object-contain p-0.5"
            />
          )}
        </div>
        {showText && (
          <div className="flex flex-col text-left select-none">
            <span
              className={`${storeSizes.title} font-black tracking-wider uppercase leading-none ${
                inverted ? 'text-white' : 'text-slate-900'
              }`}
            >
              VOISEN
            </span>
            <span
              className={`${storeSizes.sub} font-semibold tracking-widest uppercase mt-0.5 ${
                inverted ? 'text-[#0E8478]' : 'text-[#0E8478]'
              }`}
            >
              Direct Store
            </span>
          </div>
        )}
      </div>
    );
  }

  const IconElement = (
    <img
      src="/dropship-logo-emblem.png"
      alt="Dropship Core Logo"
      className={`${iconSizes[size]} object-contain shrink-0`}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );

  if (variant === 'stacked') {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        {IconElement}
        {showText && (
          <div className="mt-2 flex flex-col items-center">
            <span className={`${tSize.dropship} text-slate-900 uppercase`}>DROPSHIP</span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className={`${tSize.core} text-[#0E8478] tracking-tight`}>CORE</span>
              <div className="flex flex-col text-left">
                <span className={`${tSize.sub} text-slate-600 uppercase`}>STORE</span>
                <span className={`${tSize.sub} text-slate-600 uppercase`}>MANAGER</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {IconElement}
      {showText && (
        <div className="flex flex-col text-left select-none">
          <span className={`${tSize.dropship} text-slate-900 uppercase`}>DROPSHIP</span>
          <div className="flex items-center gap-1.5">
            <span className={`${tSize.core} text-[#0E8478] tracking-tight`}>CORE</span>
            <div className="flex flex-col text-left">
              <span className={`${tSize.sub} text-slate-600 uppercase font-bold`}>STORE</span>
              <span className={`${tSize.sub} text-slate-600 uppercase font-bold`}>MANAGER</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
