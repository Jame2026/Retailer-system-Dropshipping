import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';

export interface GuideStepItem {
  badge?: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'brand' | 'amber' | 'emerald';
}

export interface GuideBannerProps {
  title: string;
  badgeText?: string;
  subtitle: string;
  toggleLabel?: string;
  steps: GuideStepItem[];
}

const TONE_MAP = {
  brand: 'bg-primary-tint text-primary-dark',
  amber: 'bg-amber-50 text-amber-600',
  emerald: 'bg-emerald-50 text-emerald-600',
};

export const GuideBanner: React.FC<GuideBannerProps> = ({
  title,
  badgeText = 'Guide',
  subtitle,
  toggleLabel = 'Show Guide',
  steps,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-primary/25 bg-gradient-to-r from-primary-tint via-white to-slate-50 p-4 shadow-sm transition-all">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-3 text-left select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-xs shrink-0">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
              {title}
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-primary-tint text-primary-dark border border-primary/20">
                {badgeText}
              </span>
            </h2>
            <p className="text-xs text-slate-500 truncate">{subtitle}</p>
          </div>
        </div>

        <span className="text-xs font-semibold text-primary-dark flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 shrink-0">
          {isOpen ? (
            <>Hide <ChevronUp className="w-3.5 h-3.5" /></>
          ) : (
            <>{toggleLabel} <ChevronDown className="w-3.5 h-3.5" /></>
          )}
        </span>
      </button>

      {isOpen && (
        <div className={`mt-3 pt-3 border-t border-slate-200/80 grid grid-cols-1 ${steps.length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'} gap-3`}>
          {steps.map((step) => {
            const Icon = step.icon;
            const toneClass = TONE_MAP[step.tone || 'brand'];
            return (
              <div key={step.title} className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-xs flex items-start gap-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${toneClass}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div>
                  {step.badge && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary-dark block">
                      {step.badge}
                    </span>
                  )}
                  <span className="text-xs font-bold text-slate-900 block">{step.title}</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
