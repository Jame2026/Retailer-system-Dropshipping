import React, { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { AlertTriangle, Mail } from 'lucide-react';
import { STORE_POLICY, POLICY_PAGES, PolicyDetail, missingPolicyDetails } from '../../config/storePolicy.js';

/**
 * Renders a value from STORE_POLICY. A detail the owner has not filled in yet is
 * shown as a visibly unfinished marker, so an incomplete policy reads as
 * incomplete rather than quietly stating something untrue.
 */
export const PolicyValue: React.FC<{ detail: PolicyDetail }> = ({ detail }) =>
  detail.isPlaceholder ? (
    <span className="px-1.5 py-0.5 rounded border border-dashed border-amber-400 bg-amber-50 text-amber-800 text-[0.95em] font-medium">
      {detail.value}
    </span>
  ) : (
    <>{detail.value}</>
  );

export const PolicySection: React.FC<{ heading: string; children: ReactNode }> = ({ heading, children }) => (
  <section className="space-y-2">
    <h2 className="text-base font-bold text-slate-900">{heading}</h2>
    <div className="space-y-2 text-sm leading-relaxed text-slate-600">{children}</div>
  </section>
);

export const PolicyList: React.FC<{ items: ReactNode[] }> = ({ items }) => (
  <ul className="space-y-1.5 pl-4">
    {items.map((item, i) => (
      <li key={i} className="list-disc marker:text-primary-dark">
        {item}
      </li>
    ))}
  </ul>
);

export interface PolicyLayoutProps {
  title: string;
  intro: string;
  children: ReactNode;
}

export const PolicyLayout: React.FC<PolicyLayoutProps> = ({ title, intro, children }) => {
  const missing = missingPolicyDetails();

  return (
    <main className="flex-1 bg-surface px-4 sm:px-6 py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <nav aria-label="Store policies" className="flex flex-wrap gap-2">
          {POLICY_PAGES.map((page) => (
            <NavLink
              key={page.to}
              to={page.to}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isActive
                    ? 'bg-primary border-primary text-on-primary'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-primary hover:text-primary-dark'
                }`
              }
            >
              {page.label}
            </NavLink>
          ))}
        </nav>

        <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <header className="space-y-2 pb-5 border-b border-slate-200">
            <h1 className="text-2xl font-black tracking-tight text-slate-900">{title}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">{intro}</p>
            <p className="text-xs text-slate-600">
              {STORE_POLICY.storeName} · Last updated {STORE_POLICY.lastUpdated}
            </p>
          </header>

          {import.meta.env.DEV && missing.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {missing.length} policy detail{missing.length === 1 ? '' : 's'} still unfilled (dev-only notice)
              </p>
              <p className="leading-relaxed">
                Set <code className="font-mono">{missing.join(', ')}</code> in{' '}
                <code className="font-mono">client/src/config/storePolicy.ts</code> before launch. A payment provider may review these pages before account activation.
              </p>
            </div>
          )}

          {children}

          <footer className="pt-5 border-t border-slate-200 flex flex-wrap items-center gap-3 justify-between">
            <p className="text-xs text-slate-500">Something here unclear? We would rather you asked.</p>
            <a
              href={`mailto:${STORE_POLICY.supportEmail}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" /> {STORE_POLICY.supportEmail}
            </a>
          </footer>
        </article>
      </div>
    </main>
  );
};
