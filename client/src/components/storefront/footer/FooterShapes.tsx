import React from 'react';

/** The cream tab cut into the top of the dark footer, where the newsletter box sits (DS-56). */
export const FooterNotch: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1000 150"
    preserveAspectRatio="none"
    className="pointer-events-none absolute left-1/2 top-0 hidden h-[150px] w-full max-w-[1000px] -translate-x-1/2 fill-surface sm:block"
  >
    <path d="M0 0H1000C955 0 938 24 924 64C906 116 878 150 826 150H174C122 150 94 116 76 64C62 24 45 0 0 0Z" />
  </svg>
);

/** The thin rule above the copyright, rising into a gentle hump around the text. */
export const FooterRule: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative flex items-end">
    <span aria-hidden="true" className="h-px flex-1 bg-white/15" />
    <div className="relative w-full max-w-[560px] shrink-0 px-6 pb-3 pt-4 text-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 560 48"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full fill-none stroke-white/15"
      >
        <path d="M0 47.5C55 47.5 70 0.5 130 0.5H430C490 0.5 505 47.5 560 47.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative">{children}</div>
    </div>
    <span aria-hidden="true" className="h-px flex-1 bg-white/15" />
  </div>
);
